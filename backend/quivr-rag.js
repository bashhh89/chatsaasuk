/**
 * Quivr-like RAG Implementation for Multi-Niche Chatbot SaaS
 * Handles document processing, embeddings, and retrieval-augmented generation
 */

const { createClient } = require('@supabase/supabase-js');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const cheerio = require('cheerio');
const crypto = require('crypto');

class QuivrRAGEngine {
  constructor(supabaseUrl, supabaseKey, aiProviderUrl, aiProviderKey) {
    this.supabase = createClient(supabaseUrl, supabaseKey);
    this.aiProviderUrl = aiProviderUrl || process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1';
    this.aiProviderKey = aiProviderKey || process.env.OPENROUTER_API_KEY;
    this.primaryModel = process.env.OPENROUTER_PRIMARY_MODEL || 'deepseek/deepseek-r1-0528:free';
    this.fallbackModel = process.env.OPENROUTER_FALLBACK_MODEL || 'z-ai/glm-4.5-air:free';
  }

  // ============================================================================
  // DOCUMENT PROCESSING
  // ============================================================================

  /**
   * Extract text content from various document types
   */
  async extractTextFromBuffer(buffer, mimeType) {
    try {
      switch (mimeType) {
        case 'application/pdf':
          const pdfData = await pdfParse(buffer);
          return pdfData.text;

        case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
        case 'application/msword':
          const docxResult = await mammoth.extractRawText({ buffer });
          return docxResult.value;

        case 'text/plain':
        case 'text/markdown':
        case 'application/json':
          return buffer.toString('utf-8');

        case 'text/html':
          const $ = cheerio.load(buffer.toString('utf-8'));
          return $.text();

        case 'text/csv':
          // Simple CSV to text conversion
          const csvText = buffer.toString('utf-8');
          return csvText.replace(/,/g, ' ').replace(/\n/g, ' ');

        default:
          throw new Error(`Unsupported file type: ${mimeType}`);
      }
    } catch (error) {
      console.error('Text extraction error:', error);
      throw new Error(`Failed to extract text: ${error.message}`);
    }
  }

  /**
   * Split text into chunks for processing
   */
  chunkText(text, chunkSize = 1000, overlap = 200) {
    const chunks = [];
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    
    let currentChunk = '';
    let currentSize = 0;

    for (const sentence of sentences) {
      const sentenceSize = sentence.length;
      
      if (currentSize + sentenceSize > chunkSize && currentChunk.length > 0) {
        // Save current chunk
        chunks.push({
          content: currentChunk.trim(),
          size: currentSize,
          id: crypto.randomUUID()
        });

        // Start new chunk with overlap
        const overlapText = currentChunk.slice(-overlap);
        currentChunk = overlapText + ' ' + sentence;
        currentSize = overlapText.length + sentenceSize;
      } else {
        currentChunk += ' ' + sentence;
        currentSize += sentenceSize;
      }
    }

    // Add final chunk
    if (currentChunk.trim().length > 0) {
      chunks.push({
        content: currentChunk.trim(),
        size: currentSize,
        id: crypto.randomUUID()
      });
    }

    return chunks;
  }

  /**
   * Generate embeddings using OpenAI (via OpenRouter)
   */
  async generateEmbedding(text) {
    try {
      const response = await fetch(`${this.aiProviderUrl}/embeddings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.aiProviderKey}`,
          'HTTP-Referer': 'http://localhost:3001',
          'X-Title': 'Multi-Niche Chatbot SaaS'
        },
        body: JSON.stringify({
          model: 'text-embedding-ada-002', // Standard embedding model
          input: text
        })
      });

      if (!response.ok) {
        console.warn(`Embedding API error: ${response.status}, falling back to dummy embedding`);
        // Return a dummy embedding for development
        return Array(1536).fill(0).map(() => Math.random() - 0.5);
      }

      const data = await response.json();
      return data.data[0].embedding;
    } catch (error) {
      console.error('Embedding generation error:', error);
      // Return a dummy embedding for development
      return Array(1536).fill(0).map(() => Math.random() - 0.5);
    }
  }

  // ============================================================================
  // DOCUMENT TRAINING
  // ============================================================================

  /**
   * Process and train a document for a chatbot
   */
  async processDocument(chatbotId, documentId, buffer, mimeType, filename) {
    try {
      console.log(`Processing document ${filename} for chatbot ${chatbotId}`);

      // Extract text content
      const text = await this.extractTextFromBuffer(buffer, mimeType);
      
      if (!text || text.trim().length === 0) {
        throw new Error('No text content found in document');
      }

      // Split into chunks
      const chunks = this.chunkText(text);
      console.log(`Created ${chunks.length} chunks from document`);

      // Process each chunk
      const processedChunks = [];
      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];
        
        // Generate embedding
        const embedding = await this.generateEmbedding(chunk.content);
        
        processedChunks.push({
          chunk_id: chunk.id,
          content: chunk.content,
          embedding: embedding,
          chunk_index: i,
          metadata: {
            source_document: filename,
            chunk_size: chunk.size
          }
        });

        // Add small delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      // Update document in database
      const { error: updateError } = await this.supabase
        .from('kb_docs')
        .update({
          content: text,
          chunk_count: chunks.length,
          processing_status: 'completed',
          metadata: {
            ...{ processing_timestamp: new Date().toISOString() },
            total_characters: text.length,
            total_chunks: chunks.length
          }
        })
        .eq('id', documentId);

      if (updateError) {
        console.error('Document update error:', updateError);
      }

      // Store chunks (in a real implementation, you'd store these in a vector database)
      // For now, we'll store them as JSON in the document metadata
      const { error: chunkError } = await this.supabase
        .from('kb_docs')
        .update({
          metadata: {
            chunks: processedChunks.map(chunk => ({
              id: chunk.chunk_id,
              content: chunk.content,
              index: chunk.chunk_index,
              metadata: chunk.metadata
            }))
          }
        })
        .eq('id', documentId);

      if (chunkError) {
        console.error('Chunk storage error:', chunkError);
      }

      console.log(`Successfully processed document ${filename}`);
      return {
        success: true,
        chunks_created: chunks.length,
        total_characters: text.length
      };

    } catch (error) {
      console.error('Document processing error:', error);
      
      // Update document status to failed
      await this.supabase
        .from('kb_docs')
        .update({
          processing_status: 'failed',
          processing_error: error.message
        })
        .eq('id', documentId);

      throw error;
    }
  }

  /**
   * Train/retrain a chatbot with all its documents
   */
  async trainChatbot(chatbotId) {
    try {
      console.log(`Training chatbot ${chatbotId}`);

      // Get all processed documents for this chatbot
      const { data: documents, error } = await this.supabase
        .from('kb_docs')
        .select('*')
        .eq('chatbot_id', chatbotId)
        .eq('processing_status', 'completed');

      if (error) throw error;

      if (!documents || documents.length === 0) {
        throw new Error('No processed documents found for training');
      }

      // Combine all chunks from all documents
      let allChunks = [];
      documents.forEach(doc => {
        if (doc.metadata && doc.metadata.chunks) {
          allChunks = allChunks.concat(doc.metadata.chunks);
        }
      });

      // Create training summary
      const trainingSummary = {
        total_documents: documents.length,
        total_chunks: allChunks.length,
        total_characters: documents.reduce((sum, doc) => sum + (doc.content?.length || 0), 0),
        last_trained: new Date().toISOString(),
        training_version: crypto.randomUUID()
      };

      // Update chatbot training status
      const { error: updateError } = await this.supabase
        .from('chatbots')
        .update({
          is_trained: true,
          training_status: 'completed',
          last_trained_at: new Date().toISOString(),
          metadata: {
            training_summary: trainingSummary
          }
        })
        .eq('id', chatbotId);

      if (updateError) throw updateError;

      console.log(`Successfully trained chatbot ${chatbotId}`);
      return trainingSummary;

    } catch (error) {
      console.error('Chatbot training error:', error);
      
      // Update chatbot status to failed
      await this.supabase
        .from('chatbots')
        .update({
          training_status: 'failed',
          metadata: {
            training_error: error.message,
            failed_at: new Date().toISOString()
          }
        })
        .eq('id', chatbotId);

      throw error;
    }
  }

  // ============================================================================
  // RETRIEVAL AND GENERATION
  // ============================================================================

  /**
   * Find relevant chunks for a query using Haystack service
   */
  async findRelevantChunks(chatbotId, query, limit = 5) {
    try {
      // Check if Haystack service is available
      const haystackServiceUrl = process.env.HAYSTACK_SERVICE_URL || 'http://localhost:5000';
      
      // Send request to Haystack service
      const response = await fetch(`${haystackServiceUrl}/api/haystack`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          action: 'search',
          chatbot_id: chatbotId,
          data: {
            query: query,
            top_k: limit,
            method: 'hybrid'
          }
        })
      });

      if (!response.ok) {
        console.warn(`Haystack service error: ${response.status}, falling back to original method`);
        // Fallback to original keyword-based matching
        const { data: documents, error } = await this.supabase
          .from('kb_docs')
          .select('content, metadata')
          .eq('chatbot_id', chatbotId)
          .eq('processing_status', 'completed');

        if (error) throw error;

        if (!documents || documents.length === 0) {
          return [];
        }

        const queryWords = query.toLowerCase().split(/\s+/);
        const relevantChunks = [];

        documents.forEach(doc => {
          if (doc.metadata && doc.metadata.chunks) {
            doc.metadata.chunks.forEach(chunk => {
              const content = chunk.content.toLowerCase();
              const matches = queryWords.filter(word => content.includes(word));
              const relevanceScore = matches.length / queryWords.length;

              if (relevanceScore > 0.1) { // At least 10% keyword match
                relevantChunks.push({
                  content: chunk.content,
                  score: relevanceScore,
                  metadata: chunk.metadata
                });
              }
            });
          }
        });

        return relevantChunks
          .sort((a, b) => b.score - a.score)
          .slice(0, limit)
          .map(chunk => chunk.content);
      }

      const data = await response.json();
      
      if (!data.success) {
        console.warn('Haystack search failed:', data.error);
        // Fallback to original method
        const { data: documents, error } = await this.supabase
          .from('kb_docs')
          .select('content, metadata')
          .eq('chatbot_id', chatbotId)
          .eq('processing_status', 'completed');

        if (error) throw error;

        if (!documents || documents.length === 0) {
          return [];
        }

        const queryWords = query.toLowerCase().split(/\s+/);
        const relevantChunks = [];

        documents.forEach(doc => {
          if (doc.metadata && doc.metadata.chunks) {
            doc.metadata.chunks.forEach(chunk => {
              const content = chunk.content.toLowerCase();
              const matches = queryWords.filter(word => content.includes(word));
              const relevanceScore = matches.length / queryWords.length;

              if (relevanceScore > 0.1) { // At least 10% keyword match
                relevantChunks.push({
                  content: chunk.content,
                  score: relevanceScore,
                  metadata: chunk.metadata
                });
              }
            });
          }
        });

        return relevantChunks
          .sort((a, b) => b.score - a.score)
          .slice(0, limit)
          .map(chunk => chunk.content);
      }

      // Extract content from Haystack results
      return data.results.map(result => result.content);

    } catch (error) {
      console.error('Haystack chunk retrieval error:', error);
      
      // Fallback to original method
      const { data: documents, error: docError } = await this.supabase
        .from('kb_docs')
        .select('content, metadata')
        .eq('chatbot_id', chatbotId)
        .eq('processing_status', 'completed');

      if (docError) throw docError;

      if (!documents || documents.length === 0) {
        return [];
      }

      const queryWords = query.toLowerCase().split(/\s+/);
      const relevantChunks = [];

      documents.forEach(doc => {
        if (doc.metadata && doc.metadata.chunks) {
          doc.metadata.chunks.forEach(chunk => {
            const content = chunk.content.toLowerCase();
            const matches = queryWords.filter(word => content.includes(word));
            const relevanceScore = matches.length / queryWords.length;

            if (relevanceScore > 0.1) { // At least 10% keyword match
              relevantChunks.push({
                content: chunk.content,
                score: relevanceScore,
                metadata: chunk.metadata
              });
            }
          });
        }
      });

      return relevantChunks
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map(chunk => chunk.content);
    }
  }

  /**
   * Generate response using RAG (Retrieval-Augmented Generation)
   */
  async generateRAGResponse(chatbotId, messages, systemPrompt = '') {
    try {
      // Get the user's latest message
      const userMessage = messages[messages.length - 1];
      if (!userMessage || userMessage.role !== 'user') {
        throw new Error('No user message found');
      }

      // Find relevant chunks
      const relevantChunks = await this.findRelevantChunks(chatbotId, userMessage.content);

      // Build context from relevant chunks
      let context = '';
      if (relevantChunks.length > 0) {
        context = '\n\nRelevant information from knowledge base:\n' + 
                  relevantChunks.map((chunk, i) => `${i + 1}. ${chunk}`).join('\n\n');
      }

      // Build enhanced system prompt
      const enhancedSystemPrompt = systemPrompt + context + 
        '\n\nPlease answer based on the provided information. If the information doesn\'t contain the answer, say so politely.';

      // Prepare messages for LLM
      const llmMessages = [
        { role: 'system', content: enhancedSystemPrompt },
        ...messages
      ];

      // Try primary model first
      let response = await this.callOpenRouter(llmMessages, this.primaryModel);
      
      // If primary model fails, try fallback
      if (!response) {
        console.log('Primary model failed, trying fallback...');
        response = await this.callOpenRouter(llmMessages, this.fallbackModel);
      }
      
      if (!response) {
        throw new Error('Both primary and fallback models failed');
      }

      return response;

    } catch (error) {
      console.error('RAG response generation error:', error);
      throw error;
    }
  }

  /**
   * Call OpenRouter API with proper headers and error handling
   */
  async callOpenRouter(messages, model) {
    try {
      const response = await fetch(`${this.aiProviderUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.aiProviderKey}`,
          'HTTP-Referer': 'http://localhost:3001',
          'X-Title': 'Multi-Niche Chatbot SaaS'
        },
        body: JSON.stringify({
          model: model,
          messages: messages,
          max_tokens: 500,
          temperature: 0.7
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`OpenRouter API error (${model}):`, response.status, errorText);
        return null;
      }

      const data = await response.json();
      return data;

    } catch (error) {
      console.error(`OpenRouter call error (${model}):`, error);
      return null;
    }
  }

  // ============================================================================
  // BATCH PROCESSING
  // ============================================================================

  /**
   * Process all pending documents for a chatbot
   */
  async processPendingDocuments(chatbotId) {
    try {
      const { data: pendingDocs, error } = await this.supabase
        .from('kb_docs')
        .select('*')
        .eq('chatbot_id', chatbotId)
        .eq('processing_status', 'pending');

      if (error) throw error;

      if (!pendingDocs || pendingDocs.length === 0) {
        console.log('No pending documents to process');
        return [];
      }

      const results = [];
      for (const doc of pendingDocs) {
        try {
          // Download file from Supabase Storage
          const { data: fileData, error: downloadError } = await this.supabase.storage
            .from('chatbot-documents')
            .download(doc.storage_path);

          if (downloadError) {
            console.error(`Failed to download ${doc.filename}:`, downloadError);
            continue;
          }

          const buffer = await fileData.arrayBuffer();
          const result = await this.processDocument(
            chatbotId,
            doc.id,
            Buffer.from(buffer),
            doc.mime_type,
            doc.original_filename
          );

          results.push({ document: doc.original_filename, result });
        } catch (docError) {
          console.error(`Failed to process ${doc.original_filename}:`, docError);
          results.push({ document: doc.original_filename, error: docError.message });
        }
      }

      // After processing all documents, retrain the chatbot
      if (results.some(r => r.result && r.result.success)) {
        await this.trainChatbot(chatbotId);
      }

      return results;
    } catch (error) {
      console.error('Batch processing error:', error);
      throw error;
    }
  }
}

module.exports = { QuivrRAGEngine };
