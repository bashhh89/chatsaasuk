/**
 * Backend API Server for Multi-Niche Chatbot SaaS
 * Handles document management, chatbot operations, and multi-tenant functionality
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { createClient } = require('@supabase/supabase-js');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { QivrEngine } = require('./qivr-engine');

// Initialize Stripe only if the secret key is available
let stripe = null;
if (process.env.STRIPE_SECRET_KEY) {
  stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
  console.log('✅ Stripe initialized successfully');
} else {
  console.log('⚠️  Stripe not initialized - STRIPE_SECRET_KEY missing');
}

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3001;

// Initialize Supabase client
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

// Initialize Qivr-Compatible Engine
const qivrEngine = new QivrEngine(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY,
  {
    baseUrl: process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1',
    apiKey: process.env.OPENROUTER_API_KEY,
    primaryModel: process.env.OPENROUTER_PRIMARY_MODEL || 'deepseek/deepseek-r1-0528:free',
    fallbackModel: process.env.OPENROUTER_FALLBACK_MODEL || 'z-ai/glm-4.5-air:free'
  }
);

// Middleware
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? process.env.FRONTEND_URL 
    : 'http://localhost:8080',
  credentials: true
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Authentication middleware
const authenticateUser = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No authorization token provided' });
    }

    const token = authHeader.substring(7);
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      return res.status(401).json({ error: 'Invalid authorization token' });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(500).json({ error: 'Authentication failed' });
  }
};

// Team access middleware
const checkTeamAccess = async (req, res, next) => {
  try {
    const teamId = req.params.teamId || req.body.team_id;
    const userId = req.user.id;

    const { data: membership, error } = await supabase
      .from('team_members')
      .select('role')
      .eq('team_id', teamId)
      .eq('user_id', userId)
      .single();

    if (error || !membership) {
      return res.status(403).json({ error: 'Access denied to this team' });
    }

    req.teamRole = membership.role;
    next();
  } catch (error) {
    console.error('Team access check error:', error);
    res.status(500).json({ error: 'Failed to verify team access' });
  }
};

// Configure multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Allow common document types
    const allowedTypes = [
      'application/pdf',
      'text/plain',
      'text/markdown',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/csv',
      'application/json'
    ];
    
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PDF, TXT, MD, DOC, DOCX, CSV, and JSON files are allowed.'));
    }
  }
});

// ============================================================================
// HEALTH CHECK
// ============================================================================

app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// ============================================================================
// INDUSTRY DATA & SERPER API INTEGRATION  
// ============================================================================

// Get industry-specific data using Serper API
app.post('/api/industry/search', async (req, res) => {
  try {
    const { query, industry, type = 'trends' } = req.body;

    if (!query) {
      return res.status(400).json({ error: 'Search query is required' });
    }

    const serperApiKey = process.env.SERPER_API_KEY;
    if (!serperApiKey) {
      return res.status(500).json({ error: 'Serper API key not configured' });
    }

    // Construct search query based on type
    let searchQuery = query;
    if (industry) {
      switch (type) {
        case 'trends':
          searchQuery = `${industry} industry trends 2024 ${query}`;
          break;
        case 'regulations':
          searchQuery = `${industry} regulations compliance requirements 2024 ${query}`;
          break;
        case 'best-practices':
          searchQuery = `${industry} best practices standards procedures 2024 ${query}`;
          break;
        default:
          searchQuery = `${industry} ${query} 2024`;
      }
    }

    console.log(`🔍 Serper search: ${searchQuery}`);

    // Make request to Serper API
    const axios = require('axios');
    const response = await axios.post('https://google.serper.dev/search', {
      q: searchQuery,
      num: 10,
      hl: 'en',
      gl: 'us'
    }, {
      headers: {
        'X-API-KEY': serperApiKey,
        'Content-Type': 'application/json'
      }
    });

    const data = response.data;
    
    // Process and format results
    const processedResults = {
      query: searchQuery,
      industry,
      type,
      searchInformation: data.searchInformation,
      organic: data.organic?.slice(0, 5).map(result => ({
        title: result.title,
        snippet: result.snippet,
        link: result.link,
        source: result.source || new URL(result.link).hostname,
        position: result.position,
        date: result.date
      })) || [],
      answerBox: data.answerBox ? {
        answer: data.answerBox.answer,
        snippet: data.answerBox.snippet,
        title: data.answerBox.title
      } : null,
      knowledgeGraph: data.knowledgeGraph || null,
      timestamp: new Date().toISOString()
    };

    console.log(`✅ Found ${processedResults.organic.length} results for ${industry} ${type}`);
    
    res.json(processedResults);
  } catch (error) {
    console.error('Serper API error:', error.response?.data || error.message);
    res.status(500).json({ 
      error: 'Failed to fetch industry data',
      details: error.response?.data || error.message
    });
  }
});

// Get comprehensive industry knowledge
app.post('/api/industry/comprehensive', async (req, res) => {
  try {
    const { industry, keywords = [] } = req.body;

    if (!industry) {
      return res.status(400).json({ error: 'Industry is required' });
    }

    // Fetch different types of industry data in parallel
    const axios = require('axios');
    const serperApiKey = process.env.SERPER_API_KEY;
    
    if (!serperApiKey) {
      return res.status(500).json({ error: 'Serper API key not configured' });
    }

    const searches = [
      {
        type: 'trends',
        query: `${industry} industry trends 2024 market analysis ${keywords.join(' ')}`
      },
      {
        type: 'regulations', 
        query: `${industry} regulations compliance requirements 2024 ${keywords.join(' ')}`
      },
      {
        type: 'best-practices',
        query: `${industry} best practices standards procedures 2024 ${keywords.join(' ')}`
      }
    ];

    const searchPromises = searches.map(async (search) => {
      try {
        const response = await axios.post('https://google.serper.dev/search', {
          q: search.query,
          num: 5,
          hl: 'en',
          gl: 'us'
        }, {
          headers: {
            'X-API-KEY': serperApiKey,
            'Content-Type': 'application/json'
          }
        });
        
        return {
          type: search.type,
          query: search.query,
          results: response.data.organic?.slice(0, 3) || [],
          answerBox: response.data.answerBox || null
        };
      } catch (error) {
        console.warn(`Failed to fetch ${search.type} for ${industry}:`, error.message);
        return {
          type: search.type,
          query: search.query,
          results: [],
          answerBox: null,
          error: error.message
        };
      }
    });

    const results = await Promise.all(searchPromises);
    
    const comprehensiveData = {
      industry,
      keywords,
      searches: results,
      summary: generateIndustrySummary(results),
      lastUpdated: new Date().toISOString()
    };

    console.log(`✅ Comprehensive industry data collected for ${industry}`);
    res.json(comprehensiveData);
  } catch (error) {
    console.error('Comprehensive industry data error:', error);
    res.status(500).json({ 
      error: 'Failed to fetch comprehensive industry data',
      details: error.message
    });
  }
});

// Helper function to generate industry summary
function generateIndustrySummary(searchResults) {
  const summaryParts = [];
  
  searchResults.forEach(search => {
    if (search.answerBox?.answer) {
      summaryParts.push(`${search.type.toUpperCase()}: ${search.answerBox.answer}`);
    } else if (search.results.length > 0) {
      const topSnippet = search.results[0].snippet;
      if (topSnippet) {
        summaryParts.push(`${search.type.toUpperCase()}: ${topSnippet.substring(0, 200)}...`);
      }
    }
  });
  
  return summaryParts.join('\n\n');
}

// ============================================================================
// DOCUMENT MANAGEMENT
// ============================================================================

// Process uploaded document
app.post('/api/documents/process', express.json(), async (req, res) => {
  try {
    const { documentId, teamId } = req.body;

    if (!documentId || !teamId) {
      return res.status(400).json({ error: 'Document ID and Team ID are required' });
    }

    // Get document details
    const { data: document, error: docError } = await supabase
      .from('kb_docs')
      .select('*')
      .eq('id', documentId)
      .eq('team_id', teamId)
      .single();

    if (docError || !document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    // Update status to processing
    await supabase
      .from('kb_docs')
      .update({ status: 'processing' })
      .eq('id', documentId);

    // Process document asynchronously
    processDocumentAsync(document);

    res.json({ 
      message: 'Document processing started',
      documentId: documentId,
      status: 'processing'
    });
  } catch (error) {
    console.error('Document processing error:', error);
    res.status(500).json({ error: 'Failed to start document processing' });
  }
});

// Async document processing function
async function processDocumentAsync(document) {
  try {
    console.log(`Processing document: ${document.filename}`);
    
    // Download file from Supabase Storage
    const { data: fileData, error: downloadError } = await supabase.storage
      .from('documents')
      .download(document.file_path);

    if (downloadError) {
      throw new Error(`Failed to download file: ${downloadError.message}`);
    }

    // Convert to text based on file type
    let extractedText = '';
    const fileBuffer = Buffer.from(await fileData.arrayBuffer());
    
    if (document.file_type === 'text/plain') {
      extractedText = fileBuffer.toString('utf-8');
    } else if (document.file_type === 'application/pdf') {
      // Basic PDF text extraction (in production, use pdf-parse)
      const pdfParse = require('pdf-parse');
      const pdfData = await pdfParse(fileBuffer);
      extractedText = pdfData.text;
    } else if (document.file_type.includes('word')) {
      // Basic DOCX extraction (in production, use mammoth)
      const mammoth = require('mammoth');
      const result = await mammoth.extractRawText({ buffer: fileBuffer });
      extractedText = result.value;
    } else {
      throw new Error(`Unsupported file type: ${document.file_type}`);
    }

    // Simple text chunking (split by paragraphs)
    const chunks = extractedText
      .split(/\n\s*\n/)
      .filter(chunk => chunk.trim().length > 50)
      .map((chunk, index) => ({
        content: chunk.trim(),
        chunk_index: index,
        word_count: chunk.trim().split(/\s+/).length
      }));

    // Update document with processing results
    await supabase
      .from('kb_docs')
      .update({
        status: 'completed',
        processed_at: new Date().toISOString(),
        chunk_count: chunks.length,
        content_preview: extractedText.substring(0, 500) + '...'
      })
      .eq('id', document.id);

    // Store chunks for RAG (in production, would also generate embeddings)
    for (const chunk of chunks) {
      await supabase
        .from('document_chunks')
        .upsert({
          document_id: document.id,
          chunk_index: chunk.chunk_index,
          content: chunk.content,
          word_count: chunk.word_count,
          team_id: document.team_id
        });
    }

    console.log(`Document processed successfully: ${document.filename} (${chunks.length} chunks)`);
  } catch (error) {
    console.error(`Document processing failed for ${document.filename}:`, error);
    
    // Update status to failed
    await supabase
      .from('kb_docs')
      .update({ 
        status: 'failed',
        error_message: error.message
      })
      .eq('id', document.id);
  }
}

// Get documents for a team
app.get('/api/teams/:teamId/documents', authenticateUser, checkTeamAccess, async (req, res) => {
  try {
    const { teamId } = req.params;
    
    const { data, error } = await supabase
      .from('kb_docs')
      .select(`
        id,
        filename,
        file_type,
        file_size,
        status,
        chunk_count,
        created_at,
        processed_at,
        chatbot_id,
        chatbots(name)
      `)
      .eq('team_id', teamId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    res.json({ data: data || [] });
  } catch (error) {
    console.error('Get documents error:', error);
    res.status(500).json({ error: 'Failed to fetch documents' });
  }
});

// Delete document
app.delete('/api/teams/:teamId/documents/:documentId', authenticateUser, checkTeamAccess, async (req, res) => {
  try {
    const { teamId, documentId } = req.params;
    
    // Get document to get file path
    const { data: document } = await supabase
      .from('kb_docs')
      .select('file_path')
      .eq('id', documentId)
      .eq('team_id', teamId)
      .single();

    if (document?.file_path) {
      // Delete from storage
      await supabase.storage
        .from('documents')
        .remove([document.file_path]);
    }

    // Delete document record and chunks
    await supabase
      .from('document_chunks')
      .delete()
      .eq('document_id', documentId);
      
    const { error } = await supabase
      .from('kb_docs')
      .delete()
      .eq('id', documentId)
      .eq('team_id', teamId);

    if (error) throw error;

    res.json({ message: 'Document deleted successfully' });
  } catch (error) {
    console.error('Delete document error:', error);
    res.status(500).json({ error: 'Failed to delete document' });
  }
});

// ============================================================================
// CHATBOT MANAGEMENT
// ============================================================================

// Get chatbots for a team
app.get('/api/teams/:teamId/chatbots', authenticateUser, checkTeamAccess, async (req, res) => {
  try {
    const { teamId } = req.params;
    
    const { data, error } = await supabase
      .from('chatbots')
      .select(`
        id,
        name,
        description,
        industry,
        is_active,
        config,
        created_at,
        updated_at
      `)
      .eq('team_id', teamId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    res.json({ data: data || [] });
  } catch (error) {
    console.error('Get chatbots error:', error);
    res.status(500).json({ error: 'Failed to fetch chatbots' });
  }
});

// Update chatbot
app.put('/api/teams/:teamId/chatbots/:chatbotId', authenticateUser, checkTeamAccess, async (req, res) => {
  try {
    const { teamId, chatbotId } = req.params;
    const { name, description, industry, config, is_active } = req.body;

    const updateData = {};
    if (name !== undefined) updateData.name = name.trim();
    if (description !== undefined) updateData.description = description.trim();
    if (industry !== undefined) updateData.industry = industry;
    if (config !== undefined) updateData.config = config;
    if (is_active !== undefined) updateData.is_active = is_active;
    updateData.updated_at = new Date().toISOString();

    const { data: chatbot, error } = await supabase
      .from('chatbots')
      .update(updateData)
      .eq('id', chatbotId)
      .eq('team_id', teamId)
      .select()
      .single();

    if (error) throw error;

    if (!chatbot) {
      return res.status(404).json({ error: 'Chatbot not found' });
    }

    res.json({ data: chatbot });
  } catch (error) {
    console.error('Update chatbot error:', error);
    res.status(500).json({ error: 'Failed to update chatbot' });
  }
});

// Delete chatbot
app.delete('/api/teams/:teamId/chatbots/:chatbotId', authenticateUser, checkTeamAccess, async (req, res) => {
  try {
    const { teamId, chatbotId } = req.params;

    // Delete related conversations first
    await supabase
      .from('conversations')
      .delete()
      .eq('chatbot_id', chatbotId);

    // Delete chatbot
    const { error } = await supabase
      .from('chatbots')
      .delete()
      .eq('id', chatbotId)
      .eq('team_id', teamId);

    if (error) throw error;

    res.json({ message: 'Chatbot deleted successfully' });
  } catch (error) {
    console.error('Delete chatbot error:', error);
    res.status(500).json({ error: 'Failed to delete chatbot' });
  }
});

// ============================================================================
// STRIPE SUBSCRIPTION MANAGEMENT
// ============================================================================

// Get subscription plans
app.get('/api/subscription-plans', async (req, res) => {
  try {
    const plans = [
      {
        id: 'starter',
        name: 'Starter',
        price: 29,
        interval: 'month',
        features: [
          'Up to 3 chatbots',
          '1,000 messages/month',
          'Basic analytics',
          'Email support'
        ],
        stripe_price_id: 'price_starter_monthly'
      },
      {
        id: 'professional',
        name: 'Professional', 
        price: 79,
        interval: 'month',
        features: [
          'Up to 10 chatbots',
          '5,000 messages/month',
          'Advanced analytics',
          'Priority support',
          'Custom branding'
        ],
        stripe_price_id: 'price_professional_monthly'
      },
      {
        id: 'enterprise',
        name: 'Enterprise',
        price: 199,
        interval: 'month',
        features: [
          'Unlimited chatbots',
          '25,000 messages/month',
          'Full analytics suite',
          '24/7 support',
          'Custom integrations',
          'White-label options'
        ],
        stripe_price_id: 'price_enterprise_monthly'
      }
    ];
    
    res.json({ data: plans });
  } catch (error) {
    console.error('Get plans error:', error);
    res.status(500).json({ error: 'Failed to fetch subscription plans' });
  }
});

// Create checkout session
app.post('/api/teams/:teamId/create-checkout', authenticateUser, checkTeamAccess, async (req, res) => {
  try {
    if (!stripe) {
      return res.status(503).json({ error: 'Payment processing is not available. Stripe configuration missing.' });
    }
    
    const { teamId } = req.params;
    const { price_id, success_url, cancel_url } = req.body;

    if (!price_id) {
      return res.status(400).json({ error: 'Price ID is required' });
    }

    // Get team info
    const { data: team, error: teamError } = await supabase
      .from('teams')
      .select('*')
      .eq('id', teamId)
      .single();

    if (teamError || !team) {
      return res.status(404).json({ error: 'Team not found' });
    }

    // Create Stripe checkout session
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [
        {
          price: price_id,
          quantity: 1,
        },
      ],
      success_url: success_url || `${process.env.FRONTEND_URL}/dashboard?success=true`,
      cancel_url: cancel_url || `${process.env.FRONTEND_URL}/dashboard?canceled=true`,
      metadata: {
        team_id: teamId,
        user_id: req.user.id
      },
      customer_email: req.user.email
    });

    res.json({ checkout_url: session.url });
  } catch (error) {
    console.error('Create checkout error:', error);
    res.status(500).json({ error: 'Failed to create checkout session' });
  }
});

// Get team subscription status
app.get('/api/teams/:teamId/subscription', authenticateUser, checkTeamAccess, async (req, res) => {
  try {
    const { teamId } = req.params;
    
    const { data: subscription, error } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('team_id', teamId)
      .eq('status', 'active')
      .single();

    if (error && error.code !== 'PGRST116') {
      throw error;
    }

    res.json({ data: subscription || null });
  } catch (error) {
    console.error('Get subscription error:', error);
    res.status(500).json({ error: 'Failed to fetch subscription' });
  }
});

// Stripe webhook handler
app.post('/api/stripe/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  if (!stripe) {
    return res.status(503).json({ error: 'Stripe webhook processing is not available' });
  }
  
  const sig = req.headers['stripe-signature'];
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed':
        const session = event.data.object;
        await handleSuccessfulPayment(session);
        break;
        
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
        const subscription = event.data.object;
        await handleSubscriptionChange(subscription);
        break;
        
      case 'invoice.payment_succeeded':
        const invoice = event.data.object;
        await handleSuccessfulPayment(invoice);
        break;
        
      case 'invoice.payment_failed':
        const failedInvoice = event.data.object;
        await handleFailedPayment(failedInvoice);
        break;
        
      default:
        console.log(`Unhandled event type ${event.type}`);
    }
    
    res.json({ received: true });
  } catch (error) {
    console.error('Webhook processing error:', error);
    res.status(500).json({ error: 'Webhook processing failed' });
  }
});

// Helper functions for webhook processing
async function handleSuccessfulPayment(session) {
  try {
    const teamId = session.metadata?.team_id;
    if (!teamId) return;

    // Get subscription details from Stripe
    const subscription = await stripe.subscriptions.retrieve(session.subscription);
    
    // Update subscription in database
    await supabase
      .from('subscriptions')
      .upsert({
        team_id: teamId,
        stripe_subscription_id: subscription.id,
        stripe_customer_id: subscription.customer,
        status: subscription.status,
        current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
        current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
        plan_id: subscription.items.data[0]?.price?.lookup_key || 'unknown'
      });
      
    console.log(`Subscription activated for team ${teamId}`);
  } catch (error) {
    console.error('Handle successful payment error:', error);
  }
}

async function handleSubscriptionChange(subscription) {
  try {
    // Find team by stripe customer ID
    const { data: existingSub } = await supabase
      .from('subscriptions')
      .select('team_id')
      .eq('stripe_subscription_id', subscription.id)
      .single();
      
    if (existingSub) {
      await supabase
        .from('subscriptions')
        .update({
          status: subscription.status,
          current_period_start: new Date(subscription.current_period_start * 1000).toISOString(),
          current_period_end: new Date(subscription.current_period_end * 1000).toISOString(),
        })
        .eq('stripe_subscription_id', subscription.id);
        
      console.log(`Subscription updated for ${subscription.id}`);
    }
  } catch (error) {
    console.error('Handle subscription change error:', error);
  }
}

async function handleFailedPayment(invoice) {
  try {
    console.log(`Payment failed for invoice ${invoice.id}`);
    // Here you could send email notifications, update team status, etc.
  } catch (error) {
    console.error('Handle failed payment error:', error);
  }
}

// ============================================================================
// TEAM MANAGEMENT
// ============================================================================
app.get('/api/teams', authenticateUser, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('team_members')
      .select(`
        team_id,
        role,
        teams (
          id,
          name,
          slug,
          description,
          subscription_tier,
          max_chatbots,
          max_monthly_messages,
          created_at
        )
      `)
      .eq('user_id', req.user.id);

    if (error) throw error;

    res.json({ data: data || [] });
  } catch (error) {
    console.error('Get teams error:', error);
    res.status(500).json({ error: 'Failed to fetch teams' });
  }
});

// Create new team
app.post('/api/teams', authenticateUser, async (req, res) => {
  try {
    const { name, slug, description } = req.body;

    // Validate input
    if (!name || !slug) {
      return res.status(400).json({ error: 'Name and slug are required' });
    }

    // Check if slug is unique
    const { data: existingTeam } = await supabase
      .from('teams')
      .select('id')
      .eq('slug', slug)
      .single();

    if (existingTeam) {
      return res.status(400).json({ error: 'Team slug already exists' });
    }

    // Create team
    const { data: team, error: teamError } = await supabase
      .from('teams')
      .insert({
        name,
        slug,
        description,
        owner_id: req.user.id
      })
      .select()
      .single();

    if (teamError) throw teamError;

    // Add creator as team owner
    const { error: memberError } = await supabase
      .from('team_members')
      .insert({
        team_id: team.id,
        user_id: req.user.id,
        role: 'owner'
      });

    if (memberError) throw memberError;

    res.status(201).json({ data: team });
  } catch (error) {
    console.error('Create team error:', error);
    res.status(500).json({ error: 'Failed to create team' });
  }
});

// ============================================================================
// CHATBOT MANAGEMENT
// ============================================================================

// Get team's chatbots
app.get('/api/teams/:teamId/chatbots', authenticateUser, checkTeamAccess, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('chatbots')
      .select('*')
      .eq('team_id', req.params.teamId)
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    if (error) throw error;

    res.json({ data: data || [] });
  } catch (error) {
    console.error('Get chatbots error:', error);
    res.status(500).json({ error: 'Failed to fetch chatbots' });
  }
});

// Create new chatbot
app.post('/api/teams/:teamId/chatbots', authenticateUser, checkTeamAccess, async (req, res) => {
  try {
    const { name, description, niche, welcome_message, booking_calendar_url } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Chatbot name is required' });
    }

    const { data, error } = await supabase
      .from('chatbots')
      .insert({
        team_id: req.params.teamId,
        name,
        description,
        niche,
        welcome_message: welcome_message || 'Hi! How can I help you today?',
        booking_calendar_url
      })
      .select()
      .single();

    if (error) throw error;

    res.status(201).json({ data });
  } catch (error) {
    console.error('Create chatbot error:', error);
    res.status(500).json({ error: 'Failed to create chatbot' });
  }
});

// Update chatbot
app.put('/api/teams/:teamId/chatbots/:chatbotId', authenticateUser, checkTeamAccess, async (req, res) => {
  try {
    const updates = req.body;
    delete updates.id; // Prevent ID modification
    delete updates.team_id; // Prevent team change

    const { data, error } = await supabase
      .from('chatbots')
      .update(updates)
      .eq('id', req.params.chatbotId)
      .eq('team_id', req.params.teamId)
      .select()
      .single();

    if (error) throw error;

    if (!data) {
      return res.status(404).json({ error: 'Chatbot not found' });
    }

    res.json({ data });
  } catch (error) {
    console.error('Update chatbot error:', error);
    res.status(500).json({ error: 'Failed to update chatbot' });
  }
});

// ============================================================================
// DOCUMENT MANAGEMENT
// ============================================================================

// Get chatbot's documents
app.get('/api/teams/:teamId/chatbots/:chatbotId/documents', authenticateUser, checkTeamAccess, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('kb_docs')
      .select('id, filename, original_filename, file_size, mime_type, processing_status, created_at, metadata, chunk_count')
      .eq('chatbot_id', req.params.chatbotId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    res.json({ data: data || [] });
  } catch (error) {
    console.error('Get documents error:', error);
    res.status(500).json({ error: 'Failed to fetch documents' });
  }
});

// Upload document
app.post('/api/teams/:teamId/chatbots/:chatbotId/documents', 
  authenticateUser, 
  checkTeamAccess, 
  upload.single('file'), 
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      const file = req.file;
      const chatbotId = req.params.chatbotId;
      const filename = `${crypto.randomUUID()}-${file.originalname}`;
      const storagePath = `chatbots/${chatbotId}/documents/${filename}`;

      // Upload file to Supabase Storage
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('chatbot-documents')
        .upload(storagePath, file.buffer, {
          contentType: file.mimetype,
          duplex: 'half'
        });

      if (uploadError) {
        console.error('Storage upload error:', uploadError);
        throw uploadError;
      }

      // Extract text content (basic implementation)
      let content = '';
      if (file.mimetype === 'text/plain' || file.mimetype === 'text/markdown') {
        content = file.buffer.toString('utf-8');
      } else if (file.mimetype === 'application/json') {
        content = file.buffer.toString('utf-8');
      }
      // For PDF and DOC files, we'll implement proper extraction later

      // Save document metadata to database
      const { data: docData, error: dbError } = await supabase
        .from('kb_docs')
        .insert({
          chatbot_id: chatbotId,
          filename,
          original_filename: file.originalname,
          file_size: file.size,
          mime_type: file.mimetype,
          storage_path: storagePath,
          content,
          processing_status: 'pending', // Will be processed by RAG engine
          metadata: {
            uploaded_by: req.user.id,
            upload_timestamp: new Date().toISOString()
          }
        })
        .select()
        .single();

      if (dbError) throw dbError;

      // Process document with Qivr Brain
      try {
        const brain = await qivrEngine.getOrCreateBrain(chatbotId, `Chatbot ${chatbotId}`);
        await brain.addDocuments([{
          filename: docData.filename,
          originalFilename: file.originalname,
          buffer: file.buffer,
          mimeType: file.mimetype
        }]);
        
        // Update processing status
        await supabase
          .from('kb_docs')
          .update({ processing_status: 'completed' })
          .eq('id', docData.id);
          
      } catch (qivrError) {
        console.error('Qivr processing error:', qivrError);
        // Document is saved but processing failed - will retry later
        await supabase
          .from('kb_docs')
          .update({ processing_status: 'failed' })
          .eq('id', docData.id);
      }

      // Mark chatbot as needing retraining
      await supabase
        .from('chatbots')
        .update({ 
          is_trained: false, 
          training_status: 'pending' 
        })
        .eq('id', chatbotId);

      res.status(201).json({ 
        data: {
          id: docData.id,
          filename: docData.filename,
          original_filename: docData.original_filename,
          file_size: docData.file_size,
          mime_type: docData.mime_type,
          processing_status: docData.processing_status,
          created_at: docData.created_at
        }
      });
    } catch (error) {
      console.error('Upload document error:', error);
      res.status(500).json({ error: 'Failed to upload document' });
    }
  }
);

// Delete document
app.delete('/api/teams/:teamId/chatbots/:chatbotId/documents/:documentId', 
  authenticateUser, 
  checkTeamAccess, 
  async (req, res) => {
    try {
      // Get document info
      const { data: doc, error: fetchError } = await supabase
        .from('kb_docs')
        .select('storage_path')
        .eq('id', req.params.documentId)
        .eq('chatbot_id', req.params.chatbotId)
        .single();

      if (fetchError || !doc) {
        return res.status(404).json({ error: 'Document not found' });
      }

      // Delete from storage
      const { error: storageError } = await supabase.storage
        .from('chatbot-documents')
        .remove([doc.storage_path]);

      if (storageError) {
        console.error('Storage delete error:', storageError);
      }

      // Delete from database
      const { error: dbError } = await supabase
        .from('kb_docs')
        .delete()
        .eq('id', req.params.documentId)
        .eq('chatbot_id', req.params.chatbotId);

      if (dbError) throw dbError;

      // Mark chatbot as needing retraining
      await supabase
        .from('chatbots')
        .update({ 
          is_trained: false, 
          training_status: 'pending' 
        })
        .eq('id', req.params.chatbotId);

      res.json({ message: 'Document deleted successfully' });
    } catch (error) {
      console.error('Delete document error:', error);
      res.status(500).json({ error: 'Failed to delete document' });
    }
  }
);

// ============================================================================
// WIDGET SERVING ROUTES
// ============================================================================

// Serve the demo page for testing
app.get('/demo', (req, res) => {
  try {
    const demoPath = path.join(__dirname, '..', 'public', 'demo.html')
    res.sendFile(demoPath)
  } catch (error) {
    console.error('Demo serve error:', error)
    res.status(500).json({ error: 'Failed to serve demo page' })
  }
})

// Serve the embeddable widget script
app.get('/widget.js', (req, res) => {
  try {
    const widgetPath = path.join(__dirname, '..', 'public', 'widget.js')
    
    // Set appropriate headers for JavaScript
    res.setHeader('Content-Type', 'application/javascript')
    res.setHeader('Cache-Control', 'public, max-age=3600') // Cache for 1 hour
    res.setHeader('Access-Control-Allow-Origin', '*') // Allow cross-origin
    
    res.sendFile(widgetPath)
  } catch (error) {
    console.error('Widget serve error:', error)
    res.status(500).json({ error: 'Failed to serve widget script' })
  }
})

// Widget configuration endpoint (for dynamic config)
app.get('/api/widget/config/:chatbotId', async (req, res) => {
  try {
    const { chatbotId } = req.params
    
    // Get chatbot configuration
    const { data: chatbot, error } = await supabase
      .from('chatbots')
      .select('*')
      .eq('id', chatbotId)
      .eq('is_active', true)
      .single()
    
    if (error || !chatbot) {
      return res.status(404).json({ error: 'Chatbot not found' })
    }
    
    // Return widget configuration
    res.json({
      chatbotId: chatbot.id,
      teamId: chatbot.team_id,
      name: chatbot.name,
      welcomeMessage: chatbot.welcome_message,
      primaryColor: chatbot.model_config?.primaryColor || '#3B82F6',
      enableBooking: chatbot.booking_enabled,
      bookingUrl: chatbot.booking_calendar_url,
      showBranding: true
    })
  } catch (error) {
    console.error('Widget config error:', error)
    res.status(500).json({ error: 'Failed to get widget configuration' })
  }
})

// ============================================================================
// QIVR TRAINING INTERFACE API ENDPOINTS
// ============================================================================

// Get brain information
app.get('/api/qivr/brain/:chatbotId/info', authenticateUser, async (req, res) => {
  try {
    const { chatbotId } = req.params;
    
    // Get or create brain
    const brain = await qivrEngine.getOrCreateBrain(chatbotId, `Chatbot ${chatbotId}`);
    const brainInfo = await brain.getInfo();
    
    res.json(brainInfo);
  } catch (error) {
    console.error('Get brain info error:', error);
    res.status(500).json({ error: 'Failed to get brain information' });
  }
});

// Start training session
app.post('/api/qivr/brain/:chatbotId/train', authenticateUser, async (req, res) => {
  try {
    const { chatbotId } = req.params;
    
    // Get documents for this chatbot
    const { data: documents, error } = await supabase
      .from('kb_docs')
      .select('*')
      .eq('chatbot_id', chatbotId)
      .eq('processing_status', 'completed');
    
    if (error) throw error;
    
    // Create training session record
    const sessionId = crypto.randomUUID();
    const trainingSession = {
      id: sessionId,
      brain_id: chatbotId,
      status: 'pending',
      progress: 0,
      documents_processed: 0,
      total_documents: documents.length,
      started_at: new Date().toISOString()
    };
    
    // Update chatbot training status
    await supabase
      .from('chatbots')
      .update({ 
        training_status: 'training',
        is_trained: false
      })
      .eq('id', chatbotId);
    
    // Simulate training completion (in real Qivr, this would be handled by the SDK)
    setTimeout(async () => {
      try {
        await supabase
          .from('chatbots')
          .update({ 
            training_status: 'completed',
            is_trained: true,
            last_trained_at: new Date().toISOString()
          })
          .eq('id', chatbotId);
      } catch (error) {
        console.error('Training completion error:', error);
      }
    }, 5000); // 5 second training simulation
    
    res.json(trainingSession);
  } catch (error) {
    console.error('Start training error:', error);
    res.status(500).json({ error: 'Failed to start training session' });
  }
});

// Get training session status
app.get('/api/qivr/training/:sessionId/status', authenticateUser, async (req, res) => {
  try {
    const { sessionId } = req.params;
    
    // In a real implementation, this would query the training session from database
    // For now, we'll return a mock completed status
    const mockSession = {
      id: sessionId,
      status: 'completed',
      progress: 100,
      documents_processed: 10,
      total_documents: 10,
      started_at: new Date(Date.now() - 5000).toISOString(),
      completed_at: new Date().toISOString()
    };
    
    res.json(mockSession);
  } catch (error) {
    console.error('Get training status error:', error);
    res.status(500).json({ error: 'Failed to get training status' });
  }
});

// Test brain with question
app.post('/api/qivr/brain/:chatbotId/ask', authenticateUser, async (req, res) => {
  try {
    const { chatbotId } = req.params;
    const { question, maxChunks = 3 } = req.body;
    
    if (!question) {
      return res.status(400).json({ error: 'Question is required' });
    }
    
    // Get brain and ask question
    const brain = await qivrEngine.getOrCreateBrain(chatbotId, `Chatbot ${chatbotId}`);
    const response = await brain.ask(question, {
      maxChunks: maxChunks
    });
    
    res.json(response);
  } catch (error) {
    console.error('Brain ask error:', error);
    res.status(500).json({ error: 'Failed to get response from brain' });
  }
});

// Migrate/sync existing documents to Qivr brain
app.post('/api/qivr/brain/:chatbotId/sync-documents', authenticateUser, async (req, res) => {
  try {
    const { chatbotId } = req.params;
    
    // Get all completed documents for this chatbot
    const { data: documents, error } = await supabase
      .from('kb_docs')
      .select('*')
      .eq('chatbot_id', chatbotId)
      .eq('processing_status', 'completed');
    
    if (error) throw error;
    
    if (!documents || documents.length === 0) {
      return res.json({ 
        success: true, 
        message: 'No documents to sync',
        synced_count: 0
      });
    }
    
    // Get or create brain
    const brain = await qivrEngine.getOrCreateBrain(chatbotId, `Chatbot ${chatbotId}`);
    
    let syncedCount = 0;
    const syncResults = [];
    
    for (const doc of documents) {
      try {
        // Skip if document is already processed in brain
        if (doc.metadata && doc.metadata.brain_id === chatbotId) {
          syncResults.push({
            filename: doc.filename,
            status: 'already_synced'
          });
          continue;
        }
        
        // Download document from storage if needed
        let content = doc.content;
        if (!content && doc.storage_path) {
          try {
            const { data: fileData, error: downloadError } = await supabase.storage
              .from('chatbot-documents')
              .download(doc.storage_path);
            
            if (!downloadError && fileData) {
              const buffer = await fileData.arrayBuffer();
              const brain = await qivrEngine.getOrCreateBrain(chatbotId, `Chatbot ${chatbotId}`);
              content = await brain.extractTextFromBuffer(Buffer.from(buffer), doc.mime_type);
            }
          } catch (downloadError) {
            console.warn(`Could not download ${doc.filename}:`, downloadError);
          }
        }
        
        if (content) {
          // Add document to brain
          await brain.addDocuments([{
            filename: doc.filename,
            originalFilename: doc.original_filename,
            buffer: Buffer.from(content, 'utf-8'),
            mimeType: doc.mime_type || 'text/plain'
          }]);
          
          // Update document metadata to mark as synced
          await supabase
            .from('kb_docs')
            .update({
              metadata: {
                ...doc.metadata,
                brain_id: chatbotId,
                synced_at: new Date().toISOString(),
                qivr_compatible: true
              }
            })
            .eq('id', doc.id);
          
          syncedCount++;
          syncResults.push({
            filename: doc.filename,
            status: 'synced',
            chunks: doc.chunk_count || 0
          });
        } else {
          syncResults.push({
            filename: doc.filename,
            status: 'failed',
            error: 'No content available'
          });
        }
      } catch (docError) {
        console.error(`Failed to sync document ${doc.filename}:`, docError);
        syncResults.push({
          filename: doc.filename,
          status: 'failed',
          error: docError.message
        });
      }
    }
    
    // Update chatbot status if documents were synced
    if (syncedCount > 0) {
      await supabase
        .from('chatbots')
        .update({
          is_trained: true,
          training_status: 'completed',
          last_trained_at: new Date().toISOString()
        })
        .eq('id', chatbotId);
    }
    
    res.json({
      success: true,
      synced_count: syncedCount,
      total_documents: documents.length,
      results: syncResults
    });
  } catch (error) {
    console.error('Document sync error:', error);
    res.status(500).json({ error: 'Failed to sync documents to brain' });
  }
});

// ============================================================================
// CHAT COMPLETION ENDPOINT
// ============================================================================

// Chat with chatbot (proxy to LiteLLM)
app.post('/api/teams/:teamId/chatbots/:chatbotId/chat', async (req, res) => {
  try {
    const { messages, stream = false } = req.body;
    const chatbotId = req.params.chatbotId;
    const teamId = req.params.teamId;

    // Get chatbot configuration
    const { data: chatbot, error: chatbotError } = await supabase
      .from('chatbots')
      .select('*')
      .eq('id', chatbotId)
      .eq('team_id', teamId)
      .single();

    if (chatbotError || !chatbot) {
      return res.status(404).json({ error: 'Chatbot not found' });
    }

    // Prepare messages with system prompt
    const systemPrompt = chatbot.system_prompt || `You are a helpful assistant for ${chatbot.name}. ${chatbot.description || ''}`;
    
    // Use Qivr Brain for enhanced responses
    const brain = await qivrEngine.getOrCreateBrain(chatbotId, chatbot.name);
    const response = await brain.ask(messages[messages.length - 1].content, {
      systemPrompt: systemPrompt,
      maxChunks: 5
    });
    
    // Convert Brain response to expected format
    const data = {
      choices: [{
        message: {
          content: response.answer,
          role: 'assistant'
        }
      }],
      usage: {
        prompt_tokens: 0,
        completion_tokens: 0,
        total_tokens: 0
      },
      model: qivrEngine.aiConfig.primaryModel
    };
      
    // Track usage in database
    if (data.usage) {
      await supabase
        .from('api_usage_tracking')
        .insert({
          team_id: teamId,
          chatbot_id: chatbotId,
          provider: 'openrouter',
          model: data.model || 'deepseek/deepseek-r1-0528:free',
          endpoint: '/chat/completions',
          prompt_tokens: data.usage.prompt_tokens || 0,
          completion_tokens: data.usage.completion_tokens || 0,
          total_tokens: data.usage.total_tokens || 0,
          cost_usd: 0, // Free model
          cached: false,
          response_time_ms: 0,
          request_id: data.id
        });
    }

    res.json(data);
  } catch (error) {
    console.error('Chat completion error:', error);
    res.status(500).json({ error: 'Failed to process chat request' });
  }
});

// ============================================================================
// USAGE ANALYTICS
// ============================================================================

// Get team usage statistics
app.get('/api/teams/:teamId/analytics/usage', authenticateUser, checkTeamAccess, async (req, res) => {
  try {
    const { period = 'month' } = req.query;
    const teamId = req.params.teamId;

    const periodStart = new Date();
    if (period === 'day') {
      periodStart.setHours(0, 0, 0, 0);
    } else if (period === 'week') {
      periodStart.setDate(periodStart.getDate() - 7);
    } else {
      periodStart.setMonth(periodStart.getMonth() - 1);
    }

    const { data, error } = await supabase
      .from('api_usage_tracking')
      .select('*')
      .eq('team_id', teamId)
      .gte('created_at', periodStart.toISOString());

    if (error) throw error;

    const stats = {
      total_requests: data.length,
      total_tokens: data.reduce((sum, record) => sum + record.total_tokens, 0),
      total_cost: data.reduce((sum, record) => sum + record.cost_usd, 0),
      average_response_time: data.reduce((sum, record) => sum + (record.response_time_ms || 0), 0) / data.length || 0,
      by_chatbot: data.reduce((acc, record) => {
        if (!acc[record.chatbot_id]) {
          acc[record.chatbot_id] = { requests: 0, tokens: 0, cost: 0 };
        }
        acc[record.chatbot_id].requests++;
        acc[record.chatbot_id].tokens += record.total_tokens;
        acc[record.chatbot_id].cost += record.cost_usd;
        return acc;
      }, {})
    };

    res.json({ data: stats });
  } catch (error) {
    console.error('Get usage analytics error:', error);
    res.status(500).json({ error: 'Failed to fetch usage analytics' });
  }
});

// ============================================================================
// WEBSITE SCRAPER
// ============================================================================

// Helper function to extract basic company name from website content
function extractBasicCompanyName(textContent) {
  // Try to find company name in title or common patterns
  const titleMatch = textContent.match(/<title[^>]*>([^<]+)<\/title>/i);
  if (titleMatch) {
    const title = titleMatch[1].trim();
    // Remove common suffixes like "- Home", "| Welcome", etc.
    const cleanTitle = title.replace(/\s*[|-]\s*(Home|Welcome|About|Services|Contact).*$/i, '').trim();
    if (cleanTitle && cleanTitle.length < 50) {
      return cleanTitle;
    }
  }
  
  // Look for h1 tags
  const h1Match = textContent.match(/<h1[^>]*>([^<]+)<\/h1>/i);
  if (h1Match) {
    const h1Text = h1Match[1].trim();
    if (h1Text && h1Text.length < 50) {
      return h1Text;
    }
  }
  
  // Look for company name patterns in text
  const companyPatterns = [
    /(?:Welcome to|About)\s+([A-Z][a-zA-Z\s&]+)(?:\s+Inc|\s+LLC|\s+Ltd)?/,
    /([A-Z][a-zA-Z\s&]+)\s+(?:Inc|LLC|Ltd|Corporation|Corp)/,
    /^([A-Z][a-zA-Z\s&]+)(?:\s+-\s+|\s+\|)/
  ];
  
  for (const pattern of companyPatterns) {
    const match = textContent.match(pattern);
    if (match && match[1]) {
      const name = match[1].trim();
      if (name.length > 2 && name.length < 50) {
        return name;
      }
    }
  }
  
  return null;
}

// Helper function to extract industry from content
function extractIndustryFromContent(textContent) {
  const industryKeywords = {
    healthcare: ['health', 'medical', 'hospital', 'clinic', 'doctor', 'patient', 'treatment', 'therapy', 'medicine', 'pharmaceutical'],
    ecommerce: ['ecommerce', 'online store', 'retail', 'shop', 'products', 'marketplace', 'buying', 'selling', 'commerce', 'cart'],
    legal: ['legal', 'law', 'attorney', 'lawyer', 'court', 'litigation', 'compliance', 'contracts', 'judicial'],
    'real-estate': ['real estate', 'property', 'homes', 'houses', 'apartments', 'rental', 'buying', 'selling', 'broker', 'realtor'],
    restaurant: ['restaurant', 'food', 'dining', 'cafe', 'catering', 'menu', 'chef', 'cooking', 'cuisine', 'bar'],
    education: ['education', 'school', 'university', 'learning', 'teaching', 'course', 'training', 'academic', 'student'],
    finance: ['finance', 'banking', 'investment', 'insurance', 'loan', 'credit', 'financial', 'money', 'accounting'],
    technology: ['technology', 'software', 'app', 'development', 'IT', 'tech', 'digital', 'programming', 'system'],
    consulting: ['consulting', 'advisory', 'strategy', 'expert', 'guidance', 'professional services']
  };
  
  const content = textContent.toLowerCase();
  
  for (const [industry, keywords] of Object.entries(industryKeywords)) {
    if (keywords.some(keyword => content.includes(keyword))) {
      return industry;
    }
  }
  
  return null;
}

// Helper function to extract description from content
function extractDescription(textContent) {
  // Look for common description patterns
  const descriptionPatterns = [
    /(?:We are|We're)\s+([^.]{20,200})\./i,
    /(?:About us|About)\s*:?\s*([^.]{20,200})\./i,
    /(?:Our company|Our mission)\s+([^.]{20,200})\./i
  ];
  
  for (const pattern of descriptionPatterns) {
    const match = textContent.match(pattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  
  // Fallback: use first meaningful paragraph
  const sentences = textContent.split('.').filter(s => s.trim().length > 50);
  if (sentences.length > 0) {
    return sentences[0].trim() + '.';
  }
  
  return null;
}

// Helper function to extract team size from content
function extractTeamSize(textContent) {
  const teamPatterns = [
    /(\d+)\s*(?:employees|team members|staff|people)/i,
    /team of\s*(\d+)/i,
    /(?:over|more than)\s*(\d+)\s*(?:employees|people)/i
  ];
  
  for (const pattern of teamPatterns) {
    const match = textContent.match(pattern);
    if (match && match[1]) {
      const size = parseInt(match[1]);
      if (size <= 5) return '1-5';
      if (size <= 20) return '6-20';
      if (size <= 50) return '21-50';
      if (size <= 200) return '51-200';
      return '200+';
    }
  }
  
  return null;
}

// Helper function to extract services from content
function extractServices(textContent) {
  const servicePatterns = [
    /(?:We offer|Our services|Services include)\s*:?\s*([^.]{20,200})/i,
    /(?:Specializing in|We specialize in)\s+([^.]{20,200})/i
  ];
  
  const services = [];
  
  for (const pattern of servicePatterns) {
    const match = textContent.match(pattern);
    if (match && match[1]) {
      // Split by common delimiters and clean up
      const serviceList = match[1]
        .split(/[,;&]|\sand\s/)
        .map(s => s.trim())
        .filter(s => s.length > 3 && s.length < 50)
        .slice(0, 5); // Limit to 5 services
      
      services.push(...serviceList);
    }
  }
  
  return services;
}

// Scrape website and extract company information using ScrapingBee + AI
app.post('/api/scrape-website', async (req, res) => {
  try {
    const { url } = req.body;
    
    if (!url) {
      return res.status(400).json({ error: 'Website URL is required' });
    }
    
    // Validate URL format
    let websiteUrl;
    try {
      websiteUrl = new URL(url);
      if (!['http:', 'https:'].includes(websiteUrl.protocol)) {
        throw new Error('Invalid protocol');
      }
    } catch (error) {
      return res.status(400).json({ error: 'Invalid URL format' });
    }
    
    console.log(`Scraping website: ${websiteUrl.href}`);
    
    // Use ScrapingBee to fetch website content
    const scrapingBeeUrl = `https://app.scrapingbee.com/api/v1/?api_key=${process.env.SCRAPINGBEE_API_KEY}&url=${encodeURIComponent(websiteUrl.href)}&render_js=false&premium_proxy=false`;
    
    const fetchResponse = await fetch(scrapingBeeUrl, {
      method: 'GET',
      headers: {
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
      }
    });
    
    if (!fetchResponse.ok) {
      throw new Error(`ScrapingBee API error: ${fetchResponse.status} ${fetchResponse.statusText}`);
    }
    
    const htmlContent = await fetchResponse.text();
    
    // Clean and extract text content
    const textContent = htmlContent
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '') // Remove scripts
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '') // Remove styles
      .replace(/<[^>]*>/g, ' ') // Remove HTML tags
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim()
      .substring(0, 4000); // Limit content to prevent token overflow
    
    if (!textContent || textContent.length < 50) {
      return res.status(400).json({ error: 'Unable to extract meaningful content from website' });
    }
    
    // Extract company information using rule-based approach + AI fallback
    let result;
    
    try {
      // Try AI analysis with OpenRouter (with rate limit handling)
      const systemPrompt = `You are a business intelligence assistant. Analyze the provided website content and extract company information. Return your response as a JSON object with the following structure:

{
  "companyName": "extracted company name or null",
  "industry": "one of: healthcare, ecommerce, legal, real-estate, restaurant, education, finance, technology, consulting, other, or null",
  "description": "brief 1-2 sentence company description or null",
  "teamSize": "one of: 1-5, 6-20, 21-50, 51-200, 200+, or null",
  "services": ["list of main services/products offered"],
  "confidence": "high/medium/low based on clarity of information found"
}

Only extract information that is clearly stated or strongly implied. Use null for any field where information is unclear or missing.`;
      
      const messages = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `Analyze this website content and extract company information:\n\n${textContent}` }
      ];
      
      // Try OpenRouter API with timeout
      const aiResponse = await fetch(`${process.env.OPENROUTER_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`
        },
        body: JSON.stringify({
          model: process.env.OPENROUTER_FALLBACK_MODEL || 'z-ai/glm-4.5-air:free',
          messages: messages,
          max_tokens: 800,
          temperature: 0.3
        }),
        signal: AbortSignal.timeout(10000) // 10 second timeout
      });
      
      if (aiResponse.ok) {
        const aiData = await aiResponse.json();
        const aiContent = aiData.choices?.[0]?.message?.content;
        
        if (aiContent) {
          // Parse AI response as JSON
          let extractedInfo;
          try {
            const jsonMatch = aiContent.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              extractedInfo = JSON.parse(jsonMatch[0]);
            } else {
              extractedInfo = JSON.parse(aiContent);
            }
            
            // Validate and use AI result
            result = {
              companyName: extractedInfo.companyName || null,
              industry: ['healthcare', 'ecommerce', 'legal', 'real-estate', 'restaurant', 'education', 'finance', 'technology', 'consulting', 'other'].includes(extractedInfo.industry) 
                ? extractedInfo.industry : null,
              description: extractedInfo.description || null,
              teamSize: ['1-5', '6-20', '21-50', '51-200', '200+'].includes(extractedInfo.teamSize) 
                ? extractedInfo.teamSize : null,
              services: Array.isArray(extractedInfo.services) ? extractedInfo.services.slice(0, 5) : [],
              confidence: ['high', 'medium', 'low'].includes(extractedInfo.confidence) 
                ? extractedInfo.confidence : 'medium',
              websiteUrl: websiteUrl.href
            };
          } catch (parseError) {
            console.warn('Failed to parse AI response, using fallback extraction');
            throw parseError;
          }
        } else {
          throw new Error('No AI content received');
        }
      } else {
        throw new Error(`OpenRouter API error: ${aiResponse.status}`);
      }
    } catch (aiError) {
      console.warn('AI analysis failed, using rule-based extraction:', aiError.message);
      
      // Fallback to rule-based extraction
      result = {
        companyName: extractBasicCompanyName(htmlContent),
        industry: extractIndustryFromContent(textContent),
        description: extractDescription(textContent),
        teamSize: extractTeamSize(textContent),
        services: extractServices(textContent),
        confidence: 'low',
        websiteUrl: websiteUrl.href
      };
    }
    
    console.log('Website scraping completed:', result);
    res.json({ data: result });
    
  } catch (error) {
    console.error('Website scraping error:', error);
    res.status(500).json({ 
      error: 'Failed to scrape website',
      details: error.message 
    });
  }
});

// ============================================================================
// ERROR HANDLER
// ============================================================================

app.use((error, req, res, next) => {
  console.error('Unhandled error:', error);
  
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File too large. Maximum size is 10MB.' });
    }
  }
  
  res.status(500).json({ error: 'Internal server error' });
});

// ============================================================================
// START SERVER
// ============================================================================

app.listen(PORT, () => {
  console.log(`🚀 Backend server running on port ${PORT}`);
  console.log(`📡 Health check: http://localhost:${PORT}/health`);
  console.log(`🔗 LiteLLM URL: ${process.env.LITELLM_BASE_URL}`);
});

module.exports = app;