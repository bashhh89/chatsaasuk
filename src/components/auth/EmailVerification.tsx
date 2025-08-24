/**
 * Email Verification Component
 * Handles email verification flow and resending verification emails
 */

import React, { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { Button } from '../ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card'
import { Alert, AlertDescription } from '../ui/alert'
import { Mail, CheckCircle, AlertCircle, Loader2, RefreshCw } from 'lucide-react'
import { supabase } from '../../lib/supabase'

export default function EmailVerification() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [status, setStatus] = useState<'pending' | 'verifying' | 'success' | 'error'>('pending')
  const [message, setMessage] = useState('')
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  // Check if we have verification tokens in URL
  const accessToken = searchParams.get('access_token')
  const refreshToken = searchParams.get('refresh_token')
  const type = searchParams.get('type')

  useEffect(() => {
    // If user is already verified and signed in, redirect to dashboard
    if (user && user.email_confirmed_at) {
      navigate('/')
      return
    }

    // If we have verification tokens, process them
    if (accessToken && refreshToken && type === 'signup') {
      handleEmailVerification()
    }
  }, [user, accessToken, refreshToken, type])

  // Cooldown timer for resend button
  useEffect(() => {
    if (cooldown > 0) {
      const timer = setTimeout(() => setCooldown(cooldown - 1), 1000)
      return () => clearTimeout(timer)
    }
  }, [cooldown])

  const handleEmailVerification = async () => {
    setStatus('verifying')
    setMessage('Verifying your email address...')

    try {
      const { data, error } = await supabase.auth.verifyOtp({
        token_hash: accessToken!,
        type: 'signup'
      })

      if (error) {
        setStatus('error')
        setMessage(error.message || 'Verification failed. The link may be expired or invalid.')
      } else {
        setStatus('success')
        setMessage('Email verified successfully! You can now sign in.')
        // Redirect to login after 3 seconds
        setTimeout(() => navigate('/login'), 3000)
      }
    } catch (err: any) {
      setStatus('error')
      setMessage('An unexpected error occurred during verification.')
    }
  }

  const resendVerificationEmail = async () => {
    if (!user?.email) {
      setMessage('No email address found. Please try signing up again.')
      return
    }

    setResending(true)
    setMessage('')

    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: user.email
      })

      if (error) {
        setMessage(error.message || 'Failed to resend verification email.')
      } else {
        setMessage('Verification email sent! Please check your inbox.')
        setCooldown(60) // 60 second cooldown
      }
    } catch (err: any) {
      setMessage('Failed to resend verification email. Please try again later.')
    } finally {
      setResending(false)
    }
  }

  const handleSignOut = async () => {
    await signOut()
    navigate('/login')
  }

  const getStatusIcon = () => {
    switch (status) {
      case 'verifying':
        return <Loader2 className="h-12 w-12 text-blue-600 animate-spin" />
      case 'success':
        return <CheckCircle className="h-12 w-12 text-green-600" />
      case 'error':
        return <AlertCircle className="h-12 w-12 text-red-600" />
      default:
        return <Mail className="h-12 w-12 text-blue-600" />
    }
  }

  const getStatusColor = () => {
    switch (status) {
      case 'success':
        return 'border-green-200 bg-green-50'
      case 'error':
        return 'border-red-200 bg-red-50'
      default:
        return 'border-blue-200 bg-blue-50'
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            {getStatusIcon()}
          </div>
          <CardTitle className="text-2xl font-bold">
            {status === 'success' ? 'Email Verified!' : 
             status === 'error' ? 'Verification Failed' : 
             status === 'verifying' ? 'Verifying Email' : 
             'Verify Your Email'}
          </CardTitle>
          <CardDescription>
            {status === 'success' ? 'Your email has been successfully verified.' :
             status === 'error' ? 'There was a problem verifying your email.' :
             status === 'verifying' ? 'Please wait while we verify your email address.' :
             'Please check your email and click the verification link to activate your account.'}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {message && (
            <Alert className={getStatusColor()}>
              <AlertDescription className={
                status === 'success' ? 'text-green-700' :
                status === 'error' ? 'text-red-700' : 'text-blue-700'
              }>
                {message}
              </AlertDescription>
            </Alert>
          )}

          {status === 'pending' && user && !user.email_confirmed_at && (
            <div className="space-y-4">
              <div className="text-sm text-gray-600 text-center">
                We sent a verification email to:{' '}
                <span className="font-medium text-gray-900">{user.email}</span>
              </div>

              <div className="text-center space-y-2">
                <p className="text-sm text-gray-600">
                  Didn't receive the email? Check your spam folder or:
                </p>
                <Button
                  onClick={resendVerificationEmail}
                  disabled={resending || cooldown > 0}
                  variant="outline"
                  className="w-full"
                >
                  {resending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Sending...
                    </>
                  ) : cooldown > 0 ? (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Resend in {cooldown}s
                    </>
                  ) : (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Resend verification email
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}

          {status === 'success' && (
            <div className="text-center">
              <p className="text-sm text-gray-600 mb-4">
                Redirecting to login page in 3 seconds...
              </p>
              <Button onClick={() => navigate('/login')} className="w-full">
                Continue to Login
              </Button>
            </div>
          )}

          {status === 'error' && (
            <div className="space-y-2">
              <Button onClick={() => navigate('/login')} className="w-full">
                Back to Login
              </Button>
              <Button onClick={() => navigate('/register')} variant="outline" className="w-full">
                Try Registering Again
              </Button>
            </div>
          )}

          {(status === 'pending' || status === 'error') && (
            <div className="text-center pt-4 border-t">
              <Button onClick={handleSignOut} variant="ghost" size="sm">
                Sign out and try different account
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}