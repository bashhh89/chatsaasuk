/**
 * LiteLLM API Client for Multi-Niche Chatbot SaaS
 * Handles AI requests with cost tracking and multi-provider routing
 */

import { supabase } from './supabase'

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
}

export interface ChatCompletionRequest {
  model?: string
  messages: ChatMessage[]
  max_tokens?: number
  temperature?: number
  stream?: boolean
  user?: string
  metadata?: Record<string, any>
}

export interface ChatCompletionResponse {
  id: string
  object: string
  created: number
  model: string
  choices: Array<{
    index: number
    message: ChatMessage
    finish_reason: string
  }>
  usage: {
    prompt_tokens: number
    completion_tokens: number
    total_tokens: number
  }
  cost?: number
}

export interface UsageTrackingData {
  team_id: string
  chatbot_id: string
  conversation_id?: string
  provider: string
  model: string
  endpoint: string
  prompt_tokens: number
  completion_tokens: number
  total_tokens: number
  cost_usd: number
  cached: boolean
  response_time_ms: number
  request_id?: string
  metadata?: Record<string, any>
}

class LiteLLMClient {
  private baseURL: string
  private apiKey: string
  private defaultModel: string
  private fallbackModel: string

  constructor() {
    this.baseURL = import.meta.env.VITE_LITELLM_BASE_URL || 'http://localhost:4000'
    this.apiKey = import.meta.env.VITE_LITELLM_MASTER_KEY || process.env.LITELLM_MASTER_KEY
    this.defaultModel = 'deepseek-r1'
    this.fallbackModel = 'z-ai-glm'
  }

  async chatCompletion(
    request: ChatCompletionRequest,
    trackingData?: Partial<UsageTrackingData>
  ): Promise<ChatCompletionResponse> {
    const startTime = Date.now()
    
    const payload = {
      model: request.model || this.defaultModel,
      messages: request.messages,
      max_tokens: request.max_tokens || 500,
      temperature: request.temperature || 0.7,
      stream: request.stream || false,
      user: request.user,
      ...request.metadata
    }

    try {
      const response = await fetch(`${this.baseURL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
          'X-Customer-ID': trackingData?.team_id || 'anonymous'
        },
        body: JSON.stringify(payload)
      })

      const responseTime = Date.now() - startTime

      if (!response.ok) {
        const errorData = await response.text()
        throw new Error(`LiteLLM API Error: ${response.status} - ${errorData}`)
      }

      const data: ChatCompletionResponse = await response.json()

      // Track usage in our database
      if (trackingData) {
        await this.trackUsage({
          ...trackingData,
          provider: 'openrouter',
          model: data.model,
          endpoint: '/chat/completions',
          prompt_tokens: data.usage?.prompt_tokens || 0,
          completion_tokens: data.usage?.completion_tokens || 0,
          total_tokens: data.usage?.total_tokens || 0,
          cost_usd: data.cost || 0,
          cached: false,
          response_time_ms: responseTime,
          request_id: data.id,
          metadata: request.metadata
        })
      }

      return data
    } catch (error) {
      console.error('LiteLLM request failed:', error)
      
      // Try fallback model if primary fails
      if (payload.model !== this.fallbackModel) {
        console.log(`Retrying with fallback model: ${this.fallbackModel}`)
        return this.chatCompletion({
          ...request,
          model: this.fallbackModel
        }, trackingData)
      }
      
      throw error
    }
  }

  async streamChatCompletion(
    request: ChatCompletionRequest,
    onChunk: (chunk: any) => void,
    trackingData?: Partial<UsageTrackingData>
  ): Promise<void> {
    const startTime = Date.now()
    
    const payload = {
      ...request,
      model: request.model || this.defaultModel,
      stream: true
    }

    try {
      const response = await fetch(`${this.baseURL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
          'X-Customer-ID': trackingData?.team_id || 'anonymous'
        },
        body: JSON.stringify(payload)
      })

      if (!response.ok) {
        throw new Error(`LiteLLM Streaming Error: ${response.status}`)
      }

      const reader = response.body?.getReader()
      if (!reader) {
        throw new Error('No response body reader available')
      }

      const decoder = new TextDecoder()
      let totalTokens = 0
      let promptTokens = 0
      let completionTokens = 0

      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          const chunk = decoder.decode(value, { stream: true })
          const lines = chunk.split('\n')

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const data = line.slice(6)
              if (data === '[DONE]') {
                // Track final usage
                if (trackingData) {
                  await this.trackUsage({
                    ...trackingData,
                    provider: 'openrouter',
                    model: payload.model,
                    endpoint: '/chat/completions',
                    prompt_tokens: promptTokens,
                    completion_tokens: completionTokens,
                    total_tokens: totalTokens,
                    cost_usd: 0, // Will be calculated by LiteLLM
                    cached: false,
                    response_time_ms: Date.now() - startTime
                  })
                }
                return
              }

              try {
                const parsed = JSON.parse(data)
                if (parsed.usage) {
                  totalTokens = parsed.usage.total_tokens
                  promptTokens = parsed.usage.prompt_tokens
                  completionTokens = parsed.usage.completion_tokens
                }
                onChunk(parsed)
              } catch (e) {
                // Skip malformed JSON
              }
            }
          }
        }
      } finally {
        reader.releaseLock()
      }
    } catch (error) {
      console.error('LiteLLM streaming failed:', error)
      throw error
    }
  }

  async trackUsage(data: UsageTrackingData): Promise<void> {
    try {
      const { error } = await supabase
        .from('api_usage_tracking')
        .insert(data)

      if (error) {
        console.error('Failed to track API usage:', error.message)
      }
    } catch (error) {
      console.error('Usage tracking error:', error)
    }
  }

  async getUsageStats(teamId: string, period: 'day' | 'week' | 'month' = 'month') {
    try {
      const periodStart = new Date()
      if (period === 'day') {
        periodStart.setHours(0, 0, 0, 0)
      } else if (period === 'week') {
        periodStart.setDate(periodStart.getDate() - 7)
      } else {
        periodStart.setMonth(periodStart.getMonth() - 1)
      }

      const { data, error } = await supabase
        .from('api_usage_tracking')
        .select('*')
        .eq('team_id', teamId)
        .gte('created_at', periodStart.toISOString())

      if (error) {
        throw error
      }

      const stats = {
        total_requests: data.length,
        total_tokens: data.reduce((sum, record) => sum + record.total_tokens, 0),
        total_cost: data.reduce((sum, record) => sum + record.cost_usd, 0),
        cached_requests: data.filter(record => record.cached).length,
        average_response_time: data.reduce((sum, record) => sum + (record.response_time_ms || 0), 0) / data.length,
        by_model: data.reduce((acc, record) => {
          if (!acc[record.model]) {
            acc[record.model] = { requests: 0, tokens: 0, cost: 0 }
          }
          acc[record.model].requests++
          acc[record.model].tokens += record.total_tokens
          acc[record.model].cost += record.cost_usd
          return acc
        }, {} as Record<string, any>)
      }

      return { data: stats, error: null }
    } catch (error) {
      return { data: null, error }
    }
  }

  async createCustomerKey(customerId: string, budget: number, models: string[] = ['deepseek-r1', 'z-ai-glm']) {
    try {
      const response = await fetch(`${this.baseURL}/key/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: JSON.stringify({
          user_id: customerId,
          max_budget: budget,
          models: models,
          budget_duration: 'monthly'
        })
      })

      if (!response.ok) {
        throw new Error(`Failed to create customer key: ${response.status}`)
      }

      const data = await response.json()
      return { data, error: null }
    } catch (error) {
      return { data: null, error }
    }
  }

  async checkHealth(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseURL}/health`)
      return response.ok
    } catch (error) {
      return false
    }
  }
}

// Singleton instance
export const liteLLMClient = new LiteLLMClient()

// Utility functions for common chatbot operations
export const chatbotAPI = {
  async sendMessage(
    chatbotId: string,
    teamId: string,
    messages: ChatMessage[],
    conversationId?: string,
    systemPrompt?: string
  ): Promise<ChatCompletionResponse> {
    const allMessages: ChatMessage[] = []
    
    if (systemPrompt) {
      allMessages.push({ role: 'system', content: systemPrompt })
    }
    
    allMessages.push(...messages)

    return liteLLMClient.chatCompletion(
      {
        messages: allMessages,
        max_tokens: 500,
        temperature: 0.7
      },
      {
        team_id: teamId,
        chatbot_id: chatbotId,
        conversation_id: conversationId
      }
    )
  },

  async streamMessage(
    chatbotId: string,
    teamId: string,
    messages: ChatMessage[],
    onChunk: (chunk: any) => void,
    conversationId?: string,
    systemPrompt?: string
  ): Promise<void> {
    const allMessages: ChatMessage[] = []
    
    if (systemPrompt) {
      allMessages.push({ role: 'system', content: systemPrompt })
    }
    
    allMessages.push(...messages)

    return liteLLMClient.streamChatCompletion(
      {
        messages: allMessages,
        max_tokens: 500,
        temperature: 0.7
      },
      onChunk,
      {
        team_id: teamId,
        chatbot_id: chatbotId,
        conversation_id: conversationId
      }
    )
  }
}

export default liteLLMClient