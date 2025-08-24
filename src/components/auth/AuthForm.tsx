/**
 * Enhanced Authentication Forms Component
 * Handles user registration, login, password reset with improved error handling
 */

import React, { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Label } from '../ui/label'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '../ui/card'
import { Alert, AlertDescription } from '../ui/alert'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs'
import { Eye, EyeOff, Loader2, Mail, Lock, User, AlertCircle, CheckCircle } from 'lucide-react'

interface AuthFormProps {
  onSuccess?: () => void
  redirectTo?: string
}

export const AuthForm: React.FC<AuthFormProps> = ({ onSuccess, redirectTo }) => {
  const { signUp, signIn, resetPassword } = useAuth()
  
  // Form state
  const [activeTab, setActiveTab] = useState<'login' | 'register' | 'reset'>('login')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  
  // Form data
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    fullName: ''
  })

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
    setError(null)
  }

  // Enhanced validation with specific error messages
  const validateForm = () => {
    // Email validation
    if (!formData.email) {
      setError('Email address is required')
      return false
    }
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(formData.email)) {
      setError('Please enter a valid email address')
      return false
    }

    if (activeTab === 'register') {
      // Full name validation
      if (!formData.fullName || formData.fullName.trim().length < 2) {
        setError('Full name must be at least 2 characters long')
        return false
      }
      
      // Password validation
      if (!formData.password) {
        setError('Password is required')
        return false
      }
      
      if (formData.password.length < 8) {
        setError('Password must be at least 8 characters long')
        return false
      }
      
      if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(formData.password)) {
        setError('Password must contain at least one uppercase letter, one lowercase letter, and one number')
        return false
      }
      
      if (formData.password !== formData.confirmPassword) {
        setError('Passwords do not match')
        return false
      }
    } else if (activeTab === 'login') {
      if (!formData.password) {
        setError('Password is required')
        return false
      }
    }

    return true
  }

  // Password strength indicator
  const getPasswordStrength = (password: string) => {
    let strength = 0
    if (password.length >= 8) strength++
    if (/[a-z]/.test(password)) strength++
    if (/[A-Z]/.test(password)) strength++
    if (/\d/.test(password)) strength++
    if (/[^\w\s]/.test(password)) strength++
    
    return {
      score: strength,
      label: ['Very Weak', 'Weak', 'Fair', 'Good', 'Strong'][strength]
    }
  }

  const passwordStrength = getPasswordStrength(formData.password)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!validateForm()) return
    
    setLoading(true)
    setError(null)
    setSuccess(null)

    try {
      if (activeTab === 'register') {
        const { data, error } = await signUp(
          formData.email.toLowerCase().trim(), 
          formData.password,
          {
            full_name: formData.fullName.trim(),
            avatar_url: `https://api.dicebear.com/7.x/initials/svg?seed=${formData.fullName.trim()}`
          }
        )
        
        if (error) {
          // Enhanced error handling for registration
          if (error.message.includes('already registered')) {
            setError('An account with this email already exists. Please sign in instead.')
          } else if (error.message.includes('invalid email')) {
            setError('Please enter a valid email address.')
          } else if (error.message.includes('weak password')) {
            setError('Password is too weak. Please choose a stronger password.')
          } else {
            setError(error.message || 'Registration failed. Please try again.')
          }
        } else {
          setSuccess('Registration successful! Please check your email to verify your account before signing in.')
          // Clear form and switch to login
          setFormData({ email: formData.email, password: '', confirmPassword: '', fullName: '' })
          setTimeout(() => setActiveTab('login'), 2000)
        }
      } else if (activeTab === 'login') {
        const { data, error } = await signIn(formData.email.toLowerCase().trim(), formData.password)
        
        if (error) {
          // Enhanced error handling for login
          if (error.message.includes('Invalid login credentials')) {
            setError('Invalid email or password. Please check your credentials and try again.')
          } else if (error.message.includes('email not confirmed')) {
            setError('Please verify your email address before signing in. Check your inbox for the verification link.')
          } else if (error.message.includes('too many requests')) {
            setError('Too many login attempts. Please wait a few minutes before trying again.')
          } else {
            setError(error.message || 'Login failed. Please try again.')
          }
        } else {
          setSuccess('Login successful! Redirecting...')
          // Clear sensitive data
          setFormData({ email: '', password: '', confirmPassword: '', fullName: '' })
          if (onSuccess) {
            setTimeout(() => onSuccess(), 1000)
          } else if (redirectTo) {
            setTimeout(() => window.location.href = redirectTo, 1000)
          }
        }
      } else if (activeTab === 'reset') {
        const { data, error } = await resetPassword(formData.email.toLowerCase().trim())
        
        if (error) {
          if (error.message.includes('rate limit')) {
            setError('Too many reset requests. Please wait before requesting another reset email.')
          } else {
            setError(error.message || 'Failed to send reset email. Please try again.')
          }
        } else {
          setSuccess('Password reset email sent! Please check your inbox and follow the instructions to reset your password.')
          setFormData({ email: formData.email, password: '', confirmPassword: '', fullName: '' })
        }
      }
    } catch (err: any) {
      console.error('Authentication error:', err)
      setError('An unexpected error occurred. Please try again later.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="w-full max-w-md mx-auto">
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold">
            Welcome to ChatBot SaaS
          </CardTitle>
          <CardDescription>
            Create multi-niche chatbots for your websites
          </CardDescription>
        </CardHeader>
        
        <CardContent>
          <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as any)}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="login">Login</TabsTrigger>
              <TabsTrigger value="register">Register</TabsTrigger>
              <TabsTrigger value="reset">Reset</TabsTrigger>
            </TabsList>
            
            {(error || success) && (
              <Alert className={`mt-4 ${error ? 'border-red-200 bg-red-50' : 'border-green-200 bg-green-50'}`}>
                <AlertDescription className={error ? 'text-red-700' : 'text-green-700'}>
                  {error || success}
                </AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 mt-4">
              <TabsContent value="login" className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      placeholder="Enter your email"
                      value={formData.email}
                      onChange={handleInputChange}
                      className="pl-10"
                      required
                    />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                    <Input
                      id="password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter your password"
                      value={formData.password}
                      onChange={handleInputChange}
                      className="pl-10 pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="register" className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="fullName">Full Name</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                    <Input
                      id="fullName"
                      name="fullName"
                      type="text"
                      placeholder="Enter your full name"
                      value={formData.fullName}
                      onChange={handleInputChange}
                      className="pl-10"
                      required
                    />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      placeholder="Enter your email"
                      value={formData.email}
                      onChange={handleInputChange}
                      className="pl-10"
                      required
                    />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                    <Input
                      id="password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter your password"
                      value={formData.password}
                      onChange={handleInputChange}
                      className="pl-10 pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3 text-gray-400 hover:text-gray-600"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  
                  {/* Password Strength Indicator */}
                  {formData.password && (
                    <div className="mt-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-gray-600">Password strength:</span>
                        <span className={`font-medium ${
                          passwordStrength.score <= 2 ? 'text-red-600' : 
                          passwordStrength.score === 3 ? 'text-yellow-600' : 'text-green-600'
                        }`}>
                          {passwordStrength.label}
                        </span>
                      </div>
                      <div className="flex space-x-1 mt-1">
                        {[...Array(5)].map((_, i) => (
                          <div
                            key={i}
                            className={`h-1 flex-1 rounded ${
                              i < passwordStrength.score
                                ? passwordStrength.score <= 2
                                  ? 'bg-red-500'
                                  : passwordStrength.score === 3
                                  ? 'bg-yellow-500'
                                  : 'bg-green-500'
                                : 'bg-gray-200'
                            }`}
                          />
                        ))}
                      </div>
                      <div className="mt-1 text-xs text-gray-500">
                        Must contain uppercase, lowercase, number (8+ chars)
                      </div>
                    </div>
                  )}
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">Confirm Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                    <Input
                      id="confirmPassword"
                      name="confirmPassword"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Confirm your password"
                      value={formData.confirmPassword}
                      onChange={handleInputChange}
                      className="pl-10"
                      required
                    />
                  </div>
                  {/* Password Match Indicator */}
                  {formData.confirmPassword && (
                    <div className="flex items-center mt-1 text-xs">
                      {formData.password === formData.confirmPassword ? (
                        <>
                          <CheckCircle className="h-3 w-3 text-green-600 mr-1" />
                          <span className="text-green-600">Passwords match</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="h-3 w-3 text-red-600 mr-1" />
                          <span className="text-red-600">Passwords don't match</span>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="reset" className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      placeholder="Enter your email"
                      value={formData.email}
                      onChange={handleInputChange}
                      className="pl-10"
                      required
                    />
                  </div>
                </div>
                <p className="text-sm text-gray-600">
                  We'll send you a link to reset your password.
                </p>
              </TabsContent>

              <Button
                type="submit"
                className="w-full"
                disabled={loading}
              >
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {activeTab === 'login' && 'Sign In'}
                {activeTab === 'register' && 'Create Account'}
                {activeTab === 'reset' && 'Send Reset Email'}
              </Button>
            </form>
          </Tabs>
        </CardContent>
        
        <CardFooter className="text-center">
          <div className="text-sm text-gray-600">
            {activeTab === 'login' && (
              <>
                Don't have an account?{' '}
                <button
                  type="button"
                  onClick={() => setActiveTab('register')}
                  className="text-blue-600 hover:underline"
                >
                  Sign up
                </button>
              </>
            )}
            {activeTab === 'register' && (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => setActiveTab('login')}
                  className="text-blue-600 hover:underline"
                >
                  Sign in
                </button>
              </>
            )}
          </div>
        </CardFooter>
      </Card>
    </div>
  )
}

export default AuthForm