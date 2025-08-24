/**
 * Qivr-Compatible RAG Engine for Multi-Niche Chatbot SaaS
 * This replaces the custom QuivrRAGEngine with a Qivr-compatible implementation
 * Following Qivr's Brain pattern for document management and RAG operations
 */

const { createClient } = require('@supabase/supabase-js');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const cheerio = require('cheerio');
const crypto = require('crypto');

class QivrBrain {
  constructor(brainId, name, supabaseClient, aiConfig) {
    this.id = brainId;
    this.name = name;
    this.supabase = supabaseClient;
    this.aiConfig = aiConfig;
    this.documents = new Map(); // Local document cache
  }

  /**
   * Add documents to this brain (Qivr-style)
   */
  async addDocuments(documents) {
    const results = [];
    
    for (const doc of documents) {
      try {
        const result = await this.processDocument(doc);
        results.push(result);
      } catch (error) {
        console.error(`Failed to process document ${doc.filename}:`, error);
        results.push({
          success: false,
          filename: doc.filename,
          error: error.message
        });
      }
    }
    
    return results;
  }

  /**
   * Process a single document
   */
  async processDocument(doc) {
    try {
      // Extract text content
      const text = await this.extractTextFromBuffer(doc.buffer, doc.mimeType);
      
      if (!text || text.trim().length === 0) {
        throw new Error('No text content found in document');
      }

      // Split into chunks using Qivr-style chunking
      const chunks = this.chunkText(text);
      
      // Store in Supabase with Qivr-compatible metadata
      const { data: docRecord, error: dbError } = await this.supabase
        .from('kb_docs')
        .insert({
          chatbot_id: this.id,
          filename: doc.filename,
          original_filename: doc.originalFilename || doc.filename,
          file_size: doc.buffer.length,
          mime_type: doc.mimeType,
          content: text,
          chunk_count: chunks.length,
          processing_status: 'completed',
          metadata: {
            brain_id: this.id,
            processing_timestamp: new Date().toISOString(),
            total_characters: text.length,
            total_chunks: chunks.length,
            chunks: chunks.map((chunk, index) => ({
              id: chunk.id,
              content: chunk.content,
              index: index,
              metadata: chunk.metadata
            }))
          }
        })
        .select()
        .single();

      if (dbError) {
        throw new Error(`Database error: ${dbError.message}`);
      }

      // Cache locally
      this.documents.set(doc.filename, {
        content: text,
        chunks: chunks,
        metadata: docRecord.metadata
      });

      console.log(`✅ Processed document ${doc.filename} with ${chunks.length} chunks`);
      return {
        success: true,
        filename: doc.filename,
        chunks_created: chunks.length,
        total_characters: text.length
      };

    } catch (error) {
      console.error(`Document processing error:`, error);
      throw error;
    }
  }

  /**
   * Ask a question to this brain (Qivr-style)
   */
  async ask(question, options = {}) {
    try {
      // Find relevant chunks using Qivr-style retrieval
      const relevantChunks = await this.findRelevantChunks(question, options.maxChunks || 5);
      
      // Build context from relevant chunks
      let context = '';
      if (relevantChunks.length > 0) {
        context = '\n\nRelevant information from knowledge base:\n' + 
                  relevantChunks.map((chunk, i) => `${i + 1}. ${chunk}`).join('\n\n');
      }

      // Build enhanced system prompt (Qivr-style)
      const systemPrompt = options.systemPrompt || 
        `You are an AI assistant for ${this.name}. Answer questions based on the provided knowledge base.`;
      
      const enhancedSystemPrompt = systemPrompt + context + 
        '\n\nPlease answer based on the provided information. If the information doesn\'t contain the answer, say so politely.';

      // Prepare messages for LLM
      const messages = [
        { role: 'system', content: enhancedSystemPrompt },
        { role: 'user', content: question }
      ];

      // Call LLM with fallback strategy
      const response = await this.callLLM(messages);
      
      if (!response) {
        throw new Error('Failed to generate response');
      }

      // Return Qivr-style response
      return {
        answer: response.choices[0].message.content,
        sources: relevantChunks.map((chunk, i) => ({
          content: chunk.substring(0, 200) + '...',
          index: i
        })),
        brain_id: this.id,
        question: question
      };

    } catch (error) {
      console.error('Brain ask error:', error);
      throw error;
    }
  }

  /**
   * Get brain information (Qivr-style)
   */
  async getInfo() {
    try {
      const { data: docs, error } = await this.supabase
        .from('kb_docs')
        .select('filename, chunk_count, created_at')
        .eq('chatbot_id', this.id)
        .eq('processing_status', 'completed');

      if (error) throw error;

      const totalChunks = docs.reduce((sum, doc) => sum + (doc.chunk_count || 0), 0);

      return {
        brain_id: this.id,
        name: this.name,
        document_count: docs.length,
        total_chunks: totalChunks,
        documents: docs,
        created_at: new Date().toISOString()
      };

    } catch (error) {
      console.error('Get brain info error:', error);
      throw error;
    }
  }

  // ============================================================================
  // UTILITY METHODS (from original QuivrRAGEngine)
  // ============================================================================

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

  chunkText(text, chunkSize = 1000, overlap = 200) {
    const chunks = [];
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    
    let currentChunk = '';
    let currentSize = 0;

    for (const sentence of sentences) {
      const sentenceSize = sentence.length;
      
      if (currentSize + sentenceSize > chunkSize && currentChunk.length > 0) {
        chunks.push({
          content: currentChunk.trim(),
          size: currentSize,
          id: crypto.randomUUID(),
          metadata: {
            source_brain: this.id,
            chunk_size: currentSize
          }
        });

        const overlapText = currentChunk.slice(-overlap);
        currentChunk = overlapText + ' ' + sentence;
        currentSize = overlapText.length + sentenceSize;
      } else {
        currentChunk += ' ' + sentence;
        currentSize += sentenceSize;
      }
    }

    if (currentChunk.trim().length > 0) {
      chunks.push({
        content: currentChunk.trim(),
        size: currentSize,
        id: crypto.randomUUID(),
        metadata: {
          source_brain: this.id,
          chunk_size: currentSize
        }
      });
    }

    return chunks;
  }

  async findRelevantChunks(query, limit = 5) {
    try {
      const { data: documents, error } = await this.supabase
        .from('kb_docs')
        .select('content, metadata')
        .eq('chatbot_id', this.id)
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

            if (relevanceScore > 0.1) {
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

    } catch (error) {
      console.error('Chunk retrieval error:', error);
      return [];
    }
  }

  async callLLM(messages) {
    try {
      const response = await fetch(`${this.aiConfig.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.aiConfig.apiKey}`,
          'HTTP-Referer': 'http://localhost:3001',
          'X-Title': 'Multi-Niche Chatbot SaaS'
        },
        body: JSON.stringify({
          model: this.aiConfig.primaryModel,
          messages: messages,
          max_tokens: 500,
          temperature: 0.7
        })
      });

      if (!response.ok) {
        // Try fallback model
        console.log('Primary model failed, trying fallback...');
        const fallbackResponse = await fetch(`${this.aiConfig.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.aiConfig.apiKey}`,
            'HTTP-Referer': 'http://localhost:3001',
            'X-Title': 'Multi-Niche Chatbot SaaS'
          },
          body: JSON.stringify({
            model: this.aiConfig.fallbackModel,
            messages: messages,
            max_tokens: 500,
            temperature: 0.7
          })
        });

        if (!fallbackResponse.ok) {
          throw new Error('Both primary and fallback models failed');
        }

        return await fallbackResponse.json();
      }

      return await response.json();

    } catch (error) {
      console.error('LLM call error:', error);
      throw error;
    }
  }
}

/**
 * Qivr-Compatible Engine Manager
 * Manages multiple brains (chatbots) in Qivr style
 */
class QivrEngine {
  constructor(supabaseUrl, supabaseKey, aiConfig) {
    this.supabase = createClient(supabaseUrl, supabaseKey);
    this.aiConfig = aiConfig || {
      baseUrl: process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
      apiKey: process.env.OPENROUTER_API_KEY,
      primaryModel: process.env.OPENROUTER_PRIMARY_MODEL || 'deepseek/deepseek-r1-0528:free',
      fallbackModel: process.env.OPENROUTER_FALLBACK_MODEL || 'z-ai/glm-4.5-air:free'
    };
    this.brains = new Map();
  }

  /**
   * Create a new brain (Qivr-style)
   */
  async createBrain(brainId, name) {
    try {
      const brain = new QivrBrain(brainId, name, this.supabase, this.aiConfig);
      this.brains.set(brainId, brain);
      
      console.log(`✅ Created brain: ${brainId} (${name})`);
      return brain;
    } catch (error) {
      console.error(`Failed to create brain ${brainId}:`, error);
      throw error;
    }
  }

  /**
   * Get an existing brain
   */
  getBrain(brainId) {
    return this.brains.get(brainId);
  }

  /**
   * Get or create a brain
   */
  async getOrCreateBrain(brainId, name) {
    let brain = this.getBrain(brainId);
    if (!brain) {
      brain = await this.createBrain(brainId, name);
    }
    return brain;
  }

  /**
   * Delete a brain
   */
  async deleteBrain(brainId) {
    try {
      // Delete from database
      const { error } = await this.supabase
        .from('kb_docs')
        .delete()
        .eq('chatbot_id', brainId);

      if (error) {
        console.warn(`Warning deleting brain documents: ${error.message}`);
      }

      // Remove from memory
      this.brains.delete(brainId);
      
      console.log(`✅ Deleted brain: ${brainId}`);
      return true;
    } catch (error) {
      console.error(`Failed to delete brain ${brainId}:`, error);
      throw error;
    }
  }

  /**
   * List all brains
   */
  async listBrains() {
    try {
      const { data: chatbots, error } = await this.supabase
        .from('chatbots')
        .select('id, name, created_at');

      if (error) throw error;

      return chatbots.map(bot => ({
        brain_id: bot.id,
        name: bot.name,
        created_at: bot.created_at
      }));

    } catch (error) {
      console.error('Failed to list brains:', error);
      throw error;
    }
  }
}

module.exports = { QivrEngine, QivrBrain };