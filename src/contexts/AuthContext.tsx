/**
 * Authentication Context and Hooks
 * Provides authentication state management for the React application
 */

import React, { createContext, useContext, useEffect, useState } from 'react'
import { User, Session } from '@supabase/supabase-js'
import { supabase, auth, profiles } from '../lib/supabase'
import type { Database } from '../lib/database.types'

type Profile = Database['public']['Tables']['profiles']['Row']

interface AuthContextType {
  user: User | null
  profile: Profile | null
  session: Session | null
  loading: boolean
  signUp: (email: string, password: string, metadata?: Record<string, any>) => Promise<{ data: any; error: any }>
  signIn: (email: string, password: string) => Promise<{ data: any; error: any }>
  signOut: () => Promise<{ error: any }>
  resetPassword: (email: string) => Promise<{ data: any; error: any }>
  updatePassword: (password: string) => Promise<{ data: any; error: any }>
  updateProfile: (updates: Partial<Profile>) => Promise<{ data: any; error: any }>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

interface AuthProviderProps {
  children: React.ReactNode
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  // Bypass mode for development when Supabase is not set up
  const bypassAuth = import.meta.env.VITE_BYPASS_AUTH === 'true'

  const refreshProfile = async () => {
    if (bypassAuth) {
      // Mock profile for bypass mode
      setProfile({
        id: 'bypass-user-123',
        email: 'admin@chatbot-saas.local',
        full_name: 'Admin User',
        avatar_url: null,
        role: 'owner',
        subscription_tier: 'pro',
        stripe_customer_id: null,
        onboarding_completed: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      return
    }

    if (user) {
      try {
        const { data: profileData, error } = await profiles.getProfile(user.id)
        if (profileData && !error) {
          setProfile(profileData)
        } else if (error) {
          console.warn('Profile fetch error:', error)
        }
      } catch (err) {
        console.warn('Profile refresh failed:', err)
      }
    } else {
      setProfile(null)
    }
  }

  useEffect(() => {
    if (bypassAuth) {
      // Bypass mode - create mock user and profile
      const mockUser = {
        id: 'bypass-user-123',
        email: 'admin@chatbot-saas.local',
        email_confirmed_at: new Date().toISOString(),
        user_metadata: { full_name: 'Admin User' }
      } as User
      
      setUser(mockUser)
      setSession({ user: mockUser } as Session)
      refreshProfile()
      setLoading(false)
      return
    }

    // Get initial session
    const getInitialSession = async () => {
      const { session: initialSession } = await auth.getSession()
      setSession(initialSession)
      setUser(initialSession?.user ?? null)
      
      if (initialSession?.user) {
        await refreshProfile()
      }
      
      setLoading(false)
    }

    getInitialSession()

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        setSession(session)
        setUser(session?.user ?? null)
        
        if (event === 'SIGNED_IN' && session?.user) {
          // Get or create profile when user signs in
          let { data: profileData, error } = await profiles.getProfile(session.user.id)
          
          if (error && error.code === 'PGRST116') {
            // Profile doesn't exist, create it
            const { data: newProfile, error: createError } = await profiles.createProfile({
              id: session.user.id,
              email: session.user.email!,
              full_name: session.user.user_metadata?.full_name || null,
              avatar_url: session.user.user_metadata?.avatar_url || null
            })
            
            if (newProfile && !createError) {
              profileData = newProfile
            }
          }
          
          setProfile(profileData)
        } else if (event === 'SIGNED_OUT') {
          setProfile(null)
        }
        
        setLoading(false)
      }
    )

    return () => subscription.unsubscribe()
  }, [bypassAuth])

  const signUp = async (email: string, password: string, metadata?: Record<string, any>) => {
    setLoading(true)
    const result = await auth.signUp(email, password, metadata)
    setLoading(false)
    return result
  }

  const signIn = async (email: string, password: string) => {
    setLoading(true)
    const result = await auth.signIn(email, password)
    setLoading(false)
    return result
  }

  const signOut = async () => {
    setLoading(true)
    const result = await auth.signOut()
    setLoading(false)
    return result
  }

  const resetPassword = async (email: string) => {
    return await auth.resetPassword(email)
  }

  const updatePassword = async (password: string) => {
    return await auth.updatePassword(password)
  }

  const updateProfile = async (updates: Partial<Profile>) => {
    if (!user) {
      return { data: null, error: { message: 'No user logged in' } }
    }

    const { data, error } = await profiles.updateProfile(user.id, updates)
    
    if (data && !error) {
      setProfile(data)
    }
    
    return { data, error }
  }

  const value: AuthContextType = {
    user,
    profile,
    session,
    loading,
    signUp,
    signIn,
    signOut,
    resetPassword,
    updatePassword,
    updateProfile,
    refreshProfile
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// Route protection hook
export const useRequireAuth = (redirectTo: string = '/login') => {
  const { user, loading } = useAuth()
  
  useEffect(() => {
    if (!loading && !user) {
      window.location.href = redirectTo
    }
  }, [user, loading, redirectTo])
  
  return { user, loading }
}

// Profile completion check
export const useProfileCompletion = () => {
  const { profile } = useAuth()
  
  const isProfileComplete = profile && 
    profile.full_name && 
    profile.onboarding_completed
  
  const missingFields = []
  if (!profile?.full_name) missingFields.push('full_name')
  if (!profile?.onboarding_completed) missingFields.push('onboarding')
  
  return {
    isComplete: isProfileComplete,
    missingFields,
    profile
  }
}