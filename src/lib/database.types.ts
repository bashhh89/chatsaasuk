/**
 * Database type definitions for Multi-Niche Chatbot SaaS
 * Generated from Supabase schema
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          email: string
          full_name: string | null
          avatar_url: string | null
          role: string
          subscription_tier: string
          stripe_customer_id: string | null
          onboarding_completed: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email: string
          full_name?: string | null
          avatar_url?: string | null
          role?: string
          subscription_tier?: string
          stripe_customer_id?: string | null
          onboarding_completed?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          full_name?: string | null
          avatar_url?: string | null
          role?: string
          subscription_tier?: string
          stripe_customer_id?: string | null
          onboarding_completed?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      teams: {
        Row: {
          id: string
          name: string
          slug: string
          description: string | null
          owner_id: string
          stripe_customer_id: string | null
          subscription_tier: string
          max_chatbots: number
          max_monthly_messages: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          slug: string
          description?: string | null
          owner_id: string
          stripe_customer_id?: string | null
          subscription_tier?: string
          max_chatbots?: number
          max_monthly_messages?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          description?: string | null
          owner_id?: string
          stripe_customer_id?: string | null
          subscription_tier?: string
          max_chatbots?: number
          max_monthly_messages?: number
          created_at?: string
          updated_at?: string
        }
      }
      team_members: {
        Row: {
          id: string
          team_id: string
          user_id: string
          role: string
          joined_at: string
        }
        Insert: {
          id?: string
          team_id: string
          user_id: string
          role?: string
          joined_at?: string
        }
        Update: {
          id?: string
          team_id?: string
          user_id?: string
          role?: string
          joined_at?: string
        }
      }
      chatbots: {
        Row: {
          id: string
          team_id: string
          name: string
          description: string | null
          niche: string | null
          embedding_code: string | null
          custom_css: Json
          branding: Json
          welcome_message: string
          fallback_message: string
          booking_enabled: boolean
          booking_calendar_url: string | null
          model_config: Json
          system_prompt: string | null
          max_tokens: number
          temperature: number
          is_active: boolean
          is_trained: boolean
          training_status: string
          last_trained_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          team_id: string
          name: string
          description?: string | null
          niche?: string | null
          embedding_code?: string | null
          custom_css?: Json
          branding?: Json
          welcome_message?: string
          fallback_message?: string
          booking_enabled?: boolean
          booking_calendar_url?: string | null
          model_config?: Json
          system_prompt?: string | null
          max_tokens?: number
          temperature?: number
          is_active?: boolean
          is_trained?: boolean
          training_status?: string
          last_trained_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          team_id?: string
          name?: string
          description?: string | null
          niche?: string | null
          embedding_code?: string | null
          custom_css?: Json
          branding?: Json
          welcome_message?: string
          fallback_message?: string
          booking_enabled?: boolean
          booking_calendar_url?: string | null
          model_config?: Json
          system_prompt?: string | null
          max_tokens?: number
          temperature?: number
          is_active?: boolean
          is_trained?: boolean
          training_status?: string
          last_trained_at?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      kb_docs: {
        Row: {
          id: string
          chatbot_id: string
          filename: string
          original_filename: string
          file_size: number
          mime_type: string
          storage_path: string
          storage_bucket: string
          content: string | null
          embedding_vector: number[] | null
          processing_status: string
          processing_error: string | null
          metadata: Json
          chunk_count: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          chatbot_id: string
          filename: string
          original_filename: string
          file_size: number
          mime_type: string
          storage_path: string
          storage_bucket?: string
          content?: string | null
          embedding_vector?: number[] | null
          processing_status?: string
          processing_error?: string | null
          metadata?: Json
          chunk_count?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          chatbot_id?: string
          filename?: string
          original_filename?: string
          file_size?: number
          mime_type?: string
          storage_path?: string
          storage_bucket?: string
          content?: string | null
          embedding_vector?: number[] | null
          processing_status?: string
          processing_error?: string | null
          metadata?: Json
          chunk_count?: number
          created_at?: string
          updated_at?: string
        }
      }
      conversations: {
        Row: {
          id: string
          chatbot_id: string
          session_id: string
          user_ip: string | null
          user_agent: string | null
          referrer: string | null
          messages: Json
          message_count: number
          booking_triggered: boolean
          booking_completed: boolean
          satisfaction_rating: number | null
          started_at: string
          ended_at: string | null
          duration_seconds: number | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          chatbot_id: string
          session_id: string
          user_ip?: string | null
          user_agent?: string | null
          referrer?: string | null
          messages?: Json
          message_count?: number
          booking_triggered?: boolean
          booking_completed?: boolean
          satisfaction_rating?: number | null
          started_at?: string
          ended_at?: string | null
          duration_seconds?: number | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          chatbot_id?: string
          session_id?: string
          user_ip?: string | null
          user_agent?: string | null
          referrer?: string | null
          messages?: Json
          message_count?: number
          booking_triggered?: boolean
          booking_completed?: boolean
          satisfaction_rating?: number | null
          started_at?: string
          ended_at?: string | null
          duration_seconds?: number | null
          created_at?: string
          updated_at?: string
        }
      }
      bookings: {
        Row: {
          id: string
          chatbot_id: string
          conversation_id: string | null
          customer_name: string
          customer_email: string
          customer_phone: string | null
          cal_com_booking_id: string | null
          calendar_event_id: string | null
          scheduled_at: string
          duration_minutes: number
          timezone: string
          status: string
          cancellation_reason: string | null
          metadata: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          chatbot_id: string
          conversation_id?: string | null
          customer_name: string
          customer_email: string
          customer_phone?: string | null
          cal_com_booking_id?: string | null
          calendar_event_id?: string | null
          scheduled_at: string
          duration_minutes?: number
          timezone: string
          status?: string
          cancellation_reason?: string | null
          metadata?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          chatbot_id?: string
          conversation_id?: string | null
          customer_name?: string
          customer_email?: string
          customer_phone?: string | null
          cal_com_booking_id?: string | null
          calendar_event_id?: string | null
          scheduled_at?: string
          duration_minutes?: number
          timezone?: string
          status?: string
          cancellation_reason?: string | null
          metadata?: Json
          created_at?: string
          updated_at?: string
        }
      }
      subscriptions: {
        Row: {
          id: string
          team_id: string
          stripe_subscription_id: string
          stripe_customer_id: string
          stripe_price_id: string
          tier: string
          status: string
          current_period_start: string
          current_period_end: string
          cancel_at_period_end: boolean
          monthly_message_limit: number
          chatbot_limit: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          team_id: string
          stripe_subscription_id: string
          stripe_customer_id: string
          stripe_price_id: string
          tier: string
          status: string
          current_period_start: string
          current_period_end: string
          cancel_at_period_end?: boolean
          monthly_message_limit: number
          chatbot_limit: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          team_id?: string
          stripe_subscription_id?: string
          stripe_customer_id?: string
          stripe_price_id?: string
          tier?: string
          status?: string
          current_period_start?: string
          current_period_end?: string
          cancel_at_period_end?: boolean
          monthly_message_limit?: number
          chatbot_limit?: number
          created_at?: string
          updated_at?: string
        }
      }
      api_usage_tracking: {
        Row: {
          id: string
          team_id: string
          chatbot_id: string
          conversation_id: string | null
          provider: string
          model: string
          endpoint: string
          prompt_tokens: number
          completion_tokens: number
          total_tokens: number
          cost_usd: number
          cached: boolean
          response_time_ms: number | null
          request_id: string | null
          metadata: Json
          created_at: string
        }
        Insert: {
          id?: string
          team_id: string
          chatbot_id: string
          conversation_id?: string | null
          provider: string
          model: string
          endpoint: string
          prompt_tokens?: number
          completion_tokens?: number
          total_tokens?: number
          cost_usd?: number
          cached?: boolean
          response_time_ms?: number | null
          request_id?: string | null
          metadata?: Json
          created_at?: string
        }
        Update: {
          id?: string
          team_id?: string
          chatbot_id?: string
          conversation_id?: string | null
          provider?: string
          model?: string
          endpoint?: string
          prompt_tokens?: number
          completion_tokens?: number
          total_tokens?: number
          cost_usd?: number
          cached?: boolean
          response_time_ms?: number | null
          request_id?: string | null
          metadata?: Json
          created_at?: string
        }
      }
      analytics_events: {
        Row: {
          id: string
          chatbot_id: string
          event_name: string
          properties: Json
          session_id: string | null
          user_ip: string | null
          user_agent: string | null
          referrer: string | null
          page_url: string | null
          page_title: string | null
          created_at: string
        }
        Insert: {
          id?: string
          chatbot_id: string
          event_name: string
          properties?: Json
          session_id?: string | null
          user_ip?: string | null
          user_agent?: string | null
          referrer?: string | null
          page_url?: string | null
          page_title?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          chatbot_id?: string
          event_name?: string
          properties?: Json
          session_id?: string | null
          user_ip?: string | null
          user_agent?: string | null
          referrer?: string | null
          page_url?: string | null
          page_title?: string | null
          created_at?: string
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}