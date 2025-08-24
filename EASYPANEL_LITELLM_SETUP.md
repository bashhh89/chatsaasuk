# 🚀 EasyPanel LiteLLM Integration Guide

## 📋 Overview

Since you already have LiteLLM running on EasyPanel, we need to configure our SaaS platform to connect to your existing instance instead of creating a new one.

## 🔧 Configuration Steps

### 1. Get Your LiteLLM Details

From your EasyPanel LiteLLM deployment, you need:

```bash
# Your LiteLLM URL (something like):
https://your-litellm-app.easypanel.app

# Your Master Key (set in EasyPanel environment variables):
LITELLM_MASTER_KEY=your-actual-master-key
```

### 2. Update Environment Variables

Update these values in your `.env` file:

```bash
# Replace these with your actual EasyPanel LiteLLM details:
LITELLM_BASE_URL=https://your-litellm.easypanel.app
VITE_LITELLM_BASE_URL=https://your-litellm.easypanel.app
LITELLM_MASTER_KEY=your-actual-master-key
VITE_LITELLM_MASTER_KEY=your-actual-master-key
```

### 3. Configure LiteLLM for Our Project

Your EasyPanel LiteLLM needs this configuration (add to your EasyPanel environment or config):

```yaml
# Add OpenRouter configuration
model_list:
  - model_name: deepseek-r1
    litellm_params:
      model: openrouter/deepseek/deepseek-r1-0528:free
      api_base: https://openrouter.ai/api/v1
      api_key: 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
      
  - model_name: z-ai-glm
    litellm_params:
      model: openrouter/z-ai/glm-4.5-air:free
      api_base: https://openrouter.ai/api/v1
      api_key: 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

# Cost management
general_settings:
  database_url: postgresql://postgres:73799@Bash@db.ajpwswalulzdkdckjsxq.supabase.co:5432/postgres
  track_cost_per_tenant: true
  
# Budget limits
budgets:
  - budget_id: "free-tier"
    max_budget: 5.0
    time_period: "1mo"
  - budget_id: "starter-tier"
    max_budget: 25.0
    time_period: "1mo"
  - budget_id: "pro-tier"
    max_budget: 100.0
    time_period: "1mo"
```

### 4. Test Connection

Once configured, test the connection:

```bash
# Test health endpoint
curl https://your-litellm.easypanel.app/health

# Test model routing
curl -X POST https://your-litellm.easypanel.app/chat/completions \
  -H "Authorization: Bearer your-master-key" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "deepseek-r1",
    "messages": [{"role": "user", "content": "Hello!"}],
    "max_tokens": 50
  }'
```

### 5. EasyPanel Environment Variables

Make sure these are set in your EasyPanel LiteLLM app:

```bash
# OpenRouter API Key
OPENROUTER_API_KEY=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

# Supabase for budget tracking
SUPABASE_URL=https://ajpwswalulzdkdckjsxq.supabase.co
SUPABASE_SERVICE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFqcHdzd2FsdWx6ZGtkY2tqc3hxIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1NTk2MDg3NiwiZXhwIjoyMDcxNTM2ODc2fQ.yjAnnm8HHCJ09xY4yA9JP5hsoPDeZBmMOEITM0Ki3yo

# Master key for authentication
LITELLM_MASTER_KEY=your-chosen-master-key

# Database URL for budget tracking
DATABASE_URL=postgresql://postgres:73799@Bash@db.ajpwswalulzdkdckjsxq.supabase.co:5432/postgres
```

## 🎯 Benefits of Using Your EasyPanel LiteLLM

✅ **Already Deployed** - No local installation needed
✅ **SSL Certificate** - Automatic HTTPS via EasyPanel
✅ **High Availability** - EasyPanel handles uptime
✅ **Easy Scaling** - Can scale with your usage
✅ **Monitoring** - EasyPanel provides built-in monitoring

## 🔗 Integration Points

Our SaaS platform will connect to your LiteLLM for:

1. **Chat Completions** - All AI responses go through your LiteLLM
2. **Cost Tracking** - Usage data saved to our Supabase database
3. **Multi-Model Routing** - Automatic fallback between free models
4. **Budget Management** - Per-customer spending limits
5. **Caching** - Reduced API costs via response caching

## 📋 Next Steps

1. **Send me your LiteLLM URL and Master Key**
2. **I'll update the configuration files**
3. **We'll test the connection**
4. **Move to the next development task**

This approach leverages your existing infrastructure while adding the multi-tenant SaaS features we need! 🚀