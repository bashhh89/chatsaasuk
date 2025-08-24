/**
 * Profile Completion Component
 * Guides new users through completing their profile setup
 */

import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Label } from '../ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card'
import { Alert, AlertDescription } from '../ui/alert'
import { Badge } from '../ui/badge'
import { User, Building, Phone, Globe, Loader2, CheckCircle, ArrowRight, Search, Sparkles, AlertCircle } from 'lucide-react'
import { websiteScraper, type ScrapedCompanyInfo } from '../../lib/websiteScraper'

interface ProfileCompletionProps {
  onComplete?: () => void
}

export default function ProfileCompletion({ onComplete }: ProfileCompletionProps) {
  const { user, profile, updateProfile } = useAuth()
  const navigate = useNavigate()
  
  const [formData, setFormData] = useState({
    full_name: profile?.full_name || '',
    company_name: '',
    phone: '',
    website: '',
    role: 'business_owner',
    industry: '',
    team_size: '1-5'
  })
  
  const [currentStep, setCurrentStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [scrapingWebsite, setScrapingWebsite] = useState(false)
  const [scrapedData, setScrapedData] = useState<ScrapedCompanyInfo | null>(null)
  const [scrapeError, setScrapeError] = useState<string | null>(null)
  const [autoPopulatedFields, setAutoPopulatedFields] = useState<Set<string>>(new Set())

  const totalSteps = 3

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
    setError(null)
    setScrapeError(null)
  }

  const handleScrapeWebsite = async () => {
    if (!formData.website.trim()) {
      setScrapeError('Please enter a website URL first')
      return
    }

    setScrapingWebsite(true)
    setScrapeError(null)
    setScrapedData(null)

    try {
      const result = await websiteScraper.scrapeWebsite(formData.website.trim())
      setScrapedData(result)

      // Track which fields were auto-populated
      const populated = new Set<string>()
      
      // Auto-populate form fields with scraped data
      setFormData(prev => {
        const updated = { ...prev }
        
        if (result.companyName && !prev.company_name) {
          updated.company_name = result.companyName
          populated.add('company_name')
        }
        
        if (result.industry && !prev.industry) {
          updated.industry = result.industry
          populated.add('industry')
        }
        
        if (result.teamSize && prev.team_size === '1-5') {
          updated.team_size = result.teamSize
          populated.add('team_size')
        }
        
        return updated
      })
      
      setAutoPopulatedFields(populated)
      console.log('Website scraped successfully:', result)
    } catch (error) {
      console.error('Website scraping failed:', error)
      setScrapeError(error instanceof Error ? error.message : 'Failed to scrape website')
    } finally {
      setScrapingWebsite(false)
    }
  }

  const validateCurrentStep = () => {
    switch (currentStep) {
      case 1:
        if (!formData.full_name.trim()) {
          setError('Full name is required')
          return false
        }
        break
      case 2:
        if (!formData.company_name.trim()) {
          setError('Company name is required')
          return false
        }
        if (!formData.industry) {
          setError('Please select your industry')
          return false
        }
        break
      case 3:
        // Optional step, no validation required
        break
    }
    return true
  }

  const handleNext = () => {
    if (validateCurrentStep()) {
      if (currentStep < totalSteps) {
        setCurrentStep(currentStep + 1)
      } else {
        handleSubmit()
      }
    }
  }

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1)
    }
  }

  const handleSubmit = async () => {
    setLoading(true)
    setError(null)

    try {
      const updates = {
        full_name: formData.full_name.trim(),
        onboarding_completed: true
      }

      const { error } = await updateProfile(updates)
      
      if (error) {
        setError(error.message || 'Failed to update profile')
      } else {
        setSuccess(true)
        setTimeout(() => {
          if (onComplete) {
            onComplete()
          } else {
            navigate('/')
          }
        }, 2000)
      }
    } catch (err: any) {
      setError('An unexpected error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const getStepTitle = () => {
    switch (currentStep) {
      case 1: return 'Personal Information'
      case 2: return 'Company Details'
      case 3: return 'Additional Information'
      default: return 'Profile Setup'
    }
  }

  const getStepDescription = () => {
    switch (currentStep) {
      case 1: return 'Let\'s start with your basic information'
      case 2: return 'Tell us about your company'
      case 3: return 'Help us personalize your experience'
      default: return 'Complete your profile setup'
    }
  }

  const getProgressPercentage = () => {
    return (currentStep / totalSteps) * 100
  }

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CheckCircle className="h-12 w-12 text-green-600 mx-auto mb-4" />
            <CardTitle className="text-2xl font-bold">Welcome aboard!</CardTitle>
            <CardDescription>
              Your profile has been completed successfully.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Alert className="border-green-200 bg-green-50">
              <AlertDescription className="text-green-700">
                Taking you to your dashboard...
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <Card className="w-full max-w-2xl">
        <CardHeader>
          <div className="flex items-center justify-between mb-4">
            <div>
              <CardTitle className="text-2xl font-bold">Complete Your Profile</CardTitle>
              <CardDescription>{getStepDescription()}</CardDescription>
            </div>
            <Badge variant="outline">
              Step {currentStep} of {totalSteps}
            </Badge>
          </div>
          
          {/* Progress Bar */}
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div 
              className="bg-blue-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${getProgressPercentage()}%` }}
            />
          </div>
        </CardHeader>

        <CardContent>
          {error && (
            <Alert className="mb-6 border-red-200 bg-red-50">
              <AlertDescription className="text-red-700">
                {error}
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-6">
            <h3 className="text-lg font-semibold">{getStepTitle()}</h3>

            {/* Step 1: Personal Information */}
            {currentStep === 1 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="full_name">Full Name *</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                    <Input
                      id="full_name"
                      name="full_name"
                      type="text"
                      placeholder="Enter your full name"
                      value={formData.full_name}
                      onChange={handleInputChange}
                      className="pl-10"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number (Optional)</Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                    <Input
                      id="phone"
                      name="phone"
                      type="tel"
                      placeholder="Enter your phone number"
                      value={formData.phone}
                      onChange={handleInputChange}
                      className="pl-10"
                    />
                  </div>
                </div>

                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <p className="text-sm text-blue-700">
                    <strong>Welcome {user?.email}!</strong> We're excited to help you create amazing chatbots for your business.
                  </p>
                </div>
              </div>
            )}

            {/* Step 2: Company Details */}
            {currentStep === 2 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="company_name">Company Name *</Label>
                  <div className="relative">
                    <Building className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                    <Input
                      id="company_name"
                      name="company_name"
                      type="text"
                      placeholder="Enter your company name"
                      value={formData.company_name}
                      onChange={handleInputChange}
                      className={`pl-10 ${
                        autoPopulatedFields.has('company_name') 
                          ? 'ring-2 ring-green-500 border-green-500 bg-green-50' 
                          : ''
                      }`}
                      required
                    />
                    {autoPopulatedFields.has('company_name') && (
                      <div className="absolute right-3 top-3" title="Auto-populated by AI">
                        <Sparkles className="h-4 w-4 text-green-600" />
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="industry">Industry *</Label>
                  <div className="relative">
                    <select
                      id="industry"
                      name="industry"
                      value={formData.industry}
                      onChange={handleInputChange}
                      className={`w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        autoPopulatedFields.has('industry') 
                          ? 'ring-2 ring-green-500 border-green-500 bg-green-50' 
                          : ''
                      }`}
                      required
                    >
                      <option value="">Select your industry</option>
                      <option value="healthcare">Healthcare</option>
                      <option value="ecommerce">E-commerce</option>
                      <option value="legal">Legal Services</option>
                      <option value="real-estate">Real Estate</option>
                      <option value="restaurant">Restaurant & Food</option>
                      <option value="education">Education</option>
                      <option value="finance">Finance & Banking</option>
                      <option value="technology">Technology</option>
                      <option value="consulting">Consulting</option>
                      <option value="other">Other</option>
                    </select>
                    {autoPopulatedFields.has('industry') && (
                      <div className="absolute right-8 top-3" title="Auto-populated by AI">
                        <Sparkles className="h-4 w-4 text-green-600" />
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="team_size">Team Size</Label>
                  <div className="relative">
                    <select
                      id="team_size"
                      name="team_size"
                      value={formData.team_size}
                      onChange={handleInputChange}
                      className={`w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                        autoPopulatedFields.has('team_size') 
                          ? 'ring-2 ring-green-500 border-green-500 bg-green-50' 
                          : ''
                      }`}
                    >
                      <option value="1-5">1-5 employees</option>
                      <option value="6-20">6-20 employees</option>
                      <option value="21-50">21-50 employees</option>
                      <option value="51-200">51-200 employees</option>
                      <option value="200+">200+ employees</option>
                    </select>
                    {autoPopulatedFields.has('team_size') && (
                      <div className="absolute right-8 top-3" title="Auto-populated by AI">
                        <Sparkles className="h-4 w-4 text-green-600" />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Step 3: Additional Information */}
            {currentStep === 3 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="website">Company Website (Optional)</Label>
                  <div className="flex space-x-2">
                    <div className="relative flex-1">
                      <Globe className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                      <Input
                        id="website"
                        name="website"
                        type="url"
                        placeholder="https://yourcompany.com"
                        value={formData.website}
                        onChange={handleInputChange}
                        className="pl-10"
                      />
                    </div>
                    <Button
                      type="button"
                      onClick={handleScrapeWebsite}
                      disabled={scrapingWebsite || !formData.website.trim()}
                      variant="outline"
                      className="flex items-center gap-2 px-4"
                    >
                      {scrapingWebsite ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Analyzing...
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4" />
                          AI Scrape
                        </>
                      )}
                    </Button>
                  </div>
                  
                  {/* Scrape Results */}
                  {scrapeError && (
                    <Alert className="border-red-200 bg-red-50">
                      <AlertCircle className="h-4 w-4 text-red-600" />
                      <AlertDescription className="text-red-700">
                        {scrapeError}
                      </AlertDescription>
                    </Alert>
                  )}
                  
                  {scrapedData && (
                    <Alert className="border-green-200 bg-green-50">
                      <CheckCircle className="h-4 w-4 text-green-600" />
                      <AlertDescription className="text-green-700">
                        <div className="space-y-2">
                          <p className="font-medium">✨ Website analyzed successfully!</p>
                          <div className="text-sm space-y-1">
                            {scrapedData.companyName && (
                              <p>📄 Company: <span className="font-medium">{scrapedData.companyName}</span></p>
                            )}
                            {scrapedData.industry && (
                              <p>🏢 Industry: <span className="font-medium">{scrapedData.industry}</span></p>
                            )}
                            {scrapedData.description && (
                              <p>📝 Description: <span className="font-medium">{scrapedData.description}</span></p>
                            )}
                            {scrapedData.services.length > 0 && (
                              <p>🛠️ Services: <span className="font-medium">{scrapedData.services.slice(0, 3).join(', ')}</span></p>
                            )}
                            <p className="text-xs opacity-75">Fields have been auto-populated where possible.</p>
                          </div>
                        </div>
                      </AlertDescription>
                    </Alert>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="role">Your Role</Label>
                  <select
                    id="role"
                    name="role"
                    value={formData.role}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="business_owner">Business Owner</option>
                    <option value="marketing_manager">Marketing Manager</option>
                    <option value="developer">Developer</option>
                    <option value="customer_service">Customer Service Manager</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <p className="text-sm text-green-700">
                    <strong>Almost done!</strong> This information helps us customize your chatbot experience and provide better recommendations.
                    {formData.website && !scrapedData && (
                      <span className="block mt-2 text-blue-700">
                        💡 <strong>Tip:</strong> Try the AI Scraper to automatically extract your company information!
                      </span>
                    )}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Navigation Buttons */}
          <div className="flex justify-between mt-8 pt-6 border-t">
            <Button
              onClick={handleBack}
              variant="outline"
              disabled={currentStep === 1 || loading}
            >
              Back
            </Button>

            <Button
              onClick={handleNext}
              disabled={loading}
              className="flex items-center gap-2"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {currentStep === totalSteps ? 'Complete Setup' : 'Next'}
              {currentStep < totalSteps && <ArrowRight className="h-4 w-4" />}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}