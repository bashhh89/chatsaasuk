/**
 * Supabase client configuration for Multi-Niche Chatbot SaaS
 * Handles authentication, database, and storage operations
 */

import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables')
}

// Create Supabase client
export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    flowType: 'pkce'
  }
})

// Auth event handlers
export const onAuthStateChange = (callback: (event: string, session: any) => void) => {
  return supabase.auth.onAuthStateChange(callback)
}

// Authentication helpers
export const auth = {
  // Sign up with email and password
  signUp: async (email: string, password: string, metadata?: Record<string, any>) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: metadata
      }
    })
    return { data, error }
  },

  // Sign in with email and password
  signIn: async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    })
    return { data, error }
  },

  // Sign out
  signOut: async () => {
    const { error } = await supabase.auth.signOut()
    return { error }
  },

  // Get current user
  getUser: async () => {
    const { data: { user }, error } = await supabase.auth.getUser()
    return { user, error }
  },

  // Get current session
  getSession: async () => {
    const { data: { session }, error } = await supabase.auth.getSession()
    return { session, error }
  },

  // Reset password
  resetPassword: async (email: string) => {
    const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`
    })
    return { data, error }
  },

  // Update password
  updatePassword: async (password: string) => {
    const { data, error } = await supabase.auth.updateUser({
      password
    })
    return { data, error }
  },

  // Update user metadata
  updateUser: async (attributes: { email?: string; data?: Record<string, any> }) => {
    const { data, error } = await supabase.auth.updateUser(attributes)
    return { data, error }
  }
}

// Database helpers for profiles
export const profiles = {
  // Get user profile
  getProfile: async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()
    return { data, error }
  },

  // Create user profile
  createProfile: async (profile: {
    id: string
    email: string
    full_name?: string
    avatar_url?: string
  }) => {
    const { data, error } = await supabase
      .from('profiles')
      .insert(profile)
      .select()
      .single()
    return { data, error }
  },

  // Update user profile
  updateProfile: async (userId: string, updates: {
    full_name?: string
    avatar_url?: string
    subscription_tier?: string
    onboarding_completed?: boolean
  }) => {
    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', userId)
      .select()
      .single()
    return { data, error }
  }
}

// Database helpers for teams
export const teams = {
  // Get user's teams
  getUserTeams: async (userId: string) => {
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
          max_monthly_messages
        )
      `)
      .eq('user_id', userId)
    return { data, error }
  },

  // Get user's first team (for components that need a single team)
  getUserFirstTeam: async (userId: string) => {
    // Check if we're in bypass mode or if user is bypass user
    const bypassAuth = import.meta.env.VITE_BYPASS_AUTH === 'true'
    
    if (bypassAuth || userId === 'bypass-user-123') {
      // Always return mock team for bypass mode - no Supabase calls
      return {
        data: {
          team_id: 'bypass-team-123',
          role: 'owner',
          teams: {
            id: 'bypass-team-123',
            name: 'Default Team',
            slug: 'default-team',
            description: 'Default team for bypass mode',
            subscription_tier: 'pro',
            max_chatbots: 100,
            max_monthly_messages: 10000
          }
        },
        error: null
      }
    }

    // Only call Supabase for real users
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
            max_monthly_messages
          )
        `)
        .eq('user_id', userId)
        .limit(1)
        .single()
      return { data, error }
    } catch (error) {
      console.warn('Supabase query failed, falling back to mock data:', error)
      // Fallback to mock data if Supabase fails
      return {
        data: {
          team_id: 'fallback-team-123',
          role: 'owner',
          teams: {
            id: 'fallback-team-123',
            name: 'Fallback Team',
            slug: 'fallback-team',
            description: 'Fallback team when database is unavailable',
            subscription_tier: 'pro',
            max_chatbots: 100,
            max_monthly_messages: 10000
          }
        },
        error: null
      }
    }
  },

  // Create new team
  createTeam: async (team: {
    name: string
    slug: string
    description?: string
    owner_id: string
  }) => {
    const { data, error } = await supabase
      .from('teams')
      .insert(team)
      .select()
      .single()
    return { data, error }
  },

  // Add team member
  addTeamMember: async (teamId: string, userId: string, role: string = 'member') => {
    const { data, error } = await supabase
      .from('team_members')
      .insert({
        team_id: teamId,
        user_id: userId,
        role
      })
      .select()
      .single()
    return { data, error }
  }
}

// Database helpers for chatbots
export const chatbots = {
  // Get team's chatbots
  getTeamChatbots: async (teamId: string) => {
    const { data, error } = await supabase
      .from('chatbots')
      .select('*')
      .eq('team_id', teamId)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
    return { data, error }
  },

  // Create new chatbot
  createChatbot: async (chatbot: {
    team_id: string
    name: string
    description?: string
    niche?: string
    welcome_message?: string
    booking_calendar_url?: string
  }) => {
    const { data, error } = await supabase
      .from('chatbots')
      .insert(chatbot)
      .select()
      .single()
    return { data, error }
  },

  // Update chatbot
  updateChatbot: async (chatbotId: string, updates: Record<string, any>) => {
    const { data, error } = await supabase
      .from('chatbots')
      .update(updates)
      .eq('id', chatbotId)
      .select()
      .single()
    return { data, error }
  }
}

// Storage helpers
export const storage = {
  // Upload file to storage
  uploadFile: async (bucket: string, path: string, file: File) => {
    const { data, error } = await supabase.storage
      .from(bucket)
      .upload(path, file)
    return { data, error }
  },

  // Get public URL for file
  getPublicUrl: (bucket: string, path: string) => {
    const { data } = supabase.storage
      .from(bucket)
      .getPublicUrl(path)
    return data.publicUrl
  },

  // Delete file
  deleteFile: async (bucket: string, path: string) => {
    const { data, error } = await supabase.storage
      .from(bucket)
      .remove([path])
    return { data, error }
  }
}

export default supabase