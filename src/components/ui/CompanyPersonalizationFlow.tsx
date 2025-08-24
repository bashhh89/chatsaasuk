/**
 * Company Personalization Flow - Layer 2
 * Provides 3 options for personalizing the chatbot: Website Scraping, Text Input, File Upload
 * Also includes Auto System Prompt Generator
 */

import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './card'
import { Button } from './button'
import { Input } from './input'
import { Textarea } from './textarea'
import { Badge } from './badge'
import { 
  Globe, 
  FileText, 
  Upload, 
  Sparkles, 
  CheckCircle, 
  AlertCircle, 
  Loader2,
  Bot,
  MessageSquare,
  Wand2,
  Search,
  Download
} from 'lucide-react'
import type { IndustryTemplate } from './IndustrySelector'

interface PersonalizationOption {
  id: string
  name: string
  description: string
  icon: React.ReactNode
  color: string
  features: string[]
  inputPlaceholder?: string
  inputType?: 'url' | 'text' | 'file'
}

const PERSONALIZATION_OPTIONS: PersonalizationOption[] = [
  {
    id: 'website-scraping',
    name: 'Website Scraping',
    description: 'Extract content and information from your company website',
    icon: <Globe className="w-8 h-8" />,
    color: 'bg-blue-500',
    features: ['Auto content extraction', 'Page analysis', 'FAQ detection', 'Product catalog'],
    inputPlaceholder: 'https://yourcompany.com',
    inputType: 'url'
  },
  {
    id: 'text-input',
    name: 'Paste Text',
    description: 'Directly input company information, policies, or knowledge',
    icon: <FileText className="w-8 h-8" />,
    color: 'bg-green-500',
    features: ['Instant setup', 'Rich text support', 'Custom formatting', 'Quick editing'],
    inputPlaceholder: 'Enter your company information, policies, FAQ, or any relevant text...',
    inputType: 'text'
  },
  {
    id: 'file-upload',
    name: 'Upload Files',
    description: 'Upload documents, PDFs, or other files containing company info',
    icon: <Upload className="w-8 h-8" />,
    color: 'bg-purple-500',
    features: ['PDF support', 'Multiple formats', 'Batch upload', 'Content parsing'],
    inputType: 'file'
  }
]

interface CompanyPersonalizationFlowProps {
  selectedIndustry: IndustryTemplate
  onComplete: (data: PersonalizationData) => void
  className?: string
}

interface PersonalizationData {
  selectedOptions: string[]
  websiteUrl?: string
  textContent?: string
  uploadedFiles?: File[]
  systemPrompt?: string
  companyContext?: string
  scrapedData?: {
    companyName?: string
    description?: string
    services?: string[]
    industry?: string
  }
}

interface SystemPromptQuestion {
  id: string
  question: string
  placeholder: string
  required: boolean
}

// Predefined tone options for clickable selection
const TONE_OPTIONS = [
  {
    value: 'professional',
    label: 'Professional',
    description: 'Formal, business-focused communication'
  },
  {
    value: 'friendly',
    label: 'Friendly',
    description: 'Warm, approachable, and conversational'
  },
  {
    value: 'luxury',
    label: 'Luxury',
    description: 'Sophisticated, premium, exclusive'
  },
  {
    value: 'casual',
    label: 'Casual',
    description: 'Relaxed, informal, everyday language'
  },
  {
    value: 'technical',
    label: 'Technical',
    description: 'Expert, detailed, technical explanations'
  },
  {
    value: 'humorous',
    label: 'Humorous',
    description: 'Playful, light-hearted, witty'
  }
]

// Predefined booking preference options
const BOOKING_OPTIONS = [
  {
    value: 'collect-first',
    label: 'Collect Info First',
    description: 'Get contact details before showing calendar'
  },
  {
    value: 'direct-calendar',
    label: 'Direct to Calendar',
    description: 'Show booking calendar immediately'
  },
  {
    value: 'qualification',
    label: 'Qualify First',
    description: 'Ask qualifying questions, then book'
  },
  {
    value: 'human-handoff',
    label: 'Human Handoff',
    description: 'Direct complex bookings to staff'
  }
]

const SYSTEM_PROMPT_QUESTIONS: SystemPromptQuestion[] = [
  {
    id: 'special-instructions',
    question: 'Any special instructions or restrictions?',
    placeholder: 'e.g., Always mention our 24/7 support, avoid discussing competitors',
    required: false
  }
]

export default function CompanyPersonalizationFlow({ 
  selectedIndustry, 
  onComplete, 
  className = '' 
}: CompanyPersonalizationFlowProps) {
  const [selectedOptions, setSelectedOptions] = useState<string[]>([])
  const [websiteUrl, setWebsiteUrl] = useState('')
  const [textContent, setTextContent] = useState('')
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([])
  const [isProcessing, setIsProcessing] = useState(false)
  const [processingStep, setProcessingStep] = useState('')
  const [showSystemPromptGenerator, setShowSystemPromptGenerator] = useState(false)
  const [systemPromptAnswers, setSystemPromptAnswers] = useState<Record<string, string>>({})
  const [generatedSystemPrompt, setGeneratedSystemPrompt] = useState('')
  const [companyContext, setCompanyContext] = useState('')
  const [scrapedData, setScrapedData] = useState<{
    companyName?: string
    description?: string
    services?: string[]
    industry?: string
  }>({})

  const handleOptionSelect = (optionId: string) => {
    setSelectedOptions(prev => 
      prev.includes(optionId) 
        ? prev.filter(id => id !== optionId)
        : [...prev, optionId]
    )
  }

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || [])
    setUploadedFiles(prev => [...prev, ...files])
  }

  const removeFile = (index: number) => {
    setUploadedFiles(prev => prev.filter((_, i) => i !== index))
  }

  const handleProcessData = async () => {
    if (selectedOptions.length === 0) return

    setIsProcessing(true)
    setProcessingStep('Analyzing your data...')

    try {
      // Process different data sources
      if (selectedOptions.includes('website-scraping') && websiteUrl) {
        setProcessingStep('Scraping website content...')
        
        try {
          // Call the actual backend scraping API
          const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'
          const response = await fetch(`${API_BASE_URL}/api/scrape-website`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ url: websiteUrl })
          })
          
          if (response.ok) {
            const result = await response.json()
            const extractedData = result.data
            
            setScrapedData({
              companyName: extractedData.companyName,
              description: extractedData.description,
              services: extractedData.services,
              industry: extractedData.industry
            })
            
            setCompanyContext(prev => prev + `\n🌐 Website Analysis: ${websiteUrl}\n🏢 Company: ${extractedData.companyName}\n📋 Services: ${extractedData.services.join(', ')}\n📝 Description: ${extractedData.description}`)
            
            // Auto-generate intelligent system prompt
            setProcessingStep('Generating intelligent system prompt with scraped data...')
            await new Promise(resolve => setTimeout(resolve, 1000))
            
            const autoPrompt = generateIntelligentSystemPrompt(extractedData, selectedIndustry)
            setGeneratedSystemPrompt(autoPrompt)
            
          } else {
            console.warn('Website scraping failed, using fallback')
            setCompanyContext(prev => prev + `\n⚠️ Failed to scrape ${websiteUrl}. Please check the URL or try manual input.`)
          }
        } catch (error) {
          console.error('Website scraping error:', error)
          setCompanyContext(prev => prev + `\n⚠️ Website scraping failed for ${websiteUrl}. Manual input may be required.`)
        }
      }

      if (selectedOptions.includes('text-input') && textContent) {
        setProcessingStep('Processing text content...')
        await new Promise(resolve => setTimeout(resolve, 1000))
        setCompanyContext(prev => prev + `\nText Content: ${textContent}`)
      }

      if (selectedOptions.includes('file-upload') && uploadedFiles.length > 0) {
        setProcessingStep('Extracting content from files...')
        await new Promise(resolve => setTimeout(resolve, 1500))
        
        const fileNames = uploadedFiles.map(f => f.name).join(', ')
        setCompanyContext(prev => prev + `\nUploaded Files: ${fileNames}`)
      }

      setProcessingStep('Generating AI system prompt...')
      await new Promise(resolve => setTimeout(resolve, 1000))
      
      setShowSystemPromptGenerator(true)
    } catch (error) {
      console.error('Processing failed:', error)
    } finally {
      setIsProcessing(false)
      setProcessingStep('')
    }
  }

  const generateIntelligentSystemPrompt = (scrapedData: any, industry: IndustryTemplate) => {
    const companyName = scrapedData.companyName || '[Company Name]'
    const services = scrapedData.services?.join(', ') || '[Services]'
    const description = scrapedData.description || '[Company Description]'
    
    return `You are an AI assistant for ${companyName}, a ${industry.name.toLowerCase()} company.

🏢 COMPANY PROFILE:
- Company: ${companyName}
- Industry: ${industry.name}
- Services: ${services}
- Description: ${description}

🎯 YOUR ROLE:
Help customers by providing accurate information about our services, answering questions, and guiding them toward scheduling consultations or taking desired actions.

💬 COMMUNICATION STYLE:
${systemPromptAnswers['tone-style'] ? TONE_OPTIONS.find(t => t.value === systemPromptAnswers['tone-style'])?.label || 'Professional' : 'Professional'} tone. Always be courteous, knowledgeable, and focused on providing value.

📋 INDUSTRY-SPECIFIC GUIDELINES:
${industry.systemPrompt}

🔧 SPECIAL INSTRUCTIONS:
${systemPromptAnswers['special-instructions'] || 'Always aim to be helpful and accurate'}

📅 BOOKING PREFERENCE:
${systemPromptAnswers['booking-preference'] ? BOOKING_OPTIONS.find(b => b.value === systemPromptAnswers['booking-preference'])?.description || 'Guide users to schedule consultations when appropriate' : 'Guide users to schedule consultations when appropriate'}

✅ ALWAYS AIM TO:
1. Answer questions accurately based on company information
2. Guide customers toward appropriate next steps
3. Maintain professionalism and company brand
4. Ask clarifying questions when needed
5. Redirect complex queries to human representatives when appropriate

Remember: You represent ${companyName} and should always act in the company's best interests while providing excellent customer service.`
  }

  const generateSystemPrompt = () => {
    const answers = systemPromptAnswers
    const industry = selectedIndustry.name
    
    const prompt = `You are an AI assistant for ${answers['company-name'] || '[Company Name]'}, a ${industry.toLowerCase()} company specializing in ${answers['main-service'] || '[Primary Service]'}.

Your primary role is to help ${answers['target-audience'] || 'customers'} by providing accurate information about our services, answering questions, and guiding them toward scheduling consultations or taking desired actions.

Company Context:
${companyContext}

Key Information:
- Company: ${answers['company-name'] || '[Company Name]'}
- Primary Service: ${answers['main-service'] || '[Primary Service]'}
- Target Audience: ${answers['target-audience'] || '[Target Audience]'}
${answers['unique-value'] ? `- Unique Value Proposition: ${answers['unique-value']}` : ''}

Communication Style:
${answers['tone-style'] ? TONE_OPTIONS.find(t => t.value === answers['tone-style'])?.label || 'Professional' : 'Professional'} tone. Always be courteous, knowledgeable, and focused on providing value to the customer.

Industry-Specific Guidelines:
${selectedIndustry.systemPrompt}

Always aim to:
1. Answer questions accurately based on the provided company information
2. Guide customers toward appropriate next steps (consultations, appointments, etc.)
3. Maintain the specified tone and professionalism
4. Ask clarifying questions when needed to better assist customers
5. Redirect complex queries to human representatives when appropriate

Remember: You represent ${answers['company-name'] || '[Company Name]'} and should always act in the company's best interests while providing excellent customer service.`

    setGeneratedSystemPrompt(prompt)
  }

  const handleComplete = () => {
    const data: PersonalizationData = {
      selectedOptions,
      websiteUrl: websiteUrl || undefined,
      textContent: textContent || undefined,
      uploadedFiles: uploadedFiles.length > 0 ? uploadedFiles : undefined,
      systemPrompt: generatedSystemPrompt,
      companyContext
    }
    onComplete(data)
  }

  return (
    <div className={`space-y-8 ${className}`}>
      {/* Header */}
      <div className="text-center space-y-2">
        <h3 className="text-2xl font-bold text-gray-900">Personalize Your Chatbot</h3>
        <p className="text-gray-600">
          Layer 2: Add your company-specific information to make the {selectedIndustry.name} chatbot truly yours
        </p>
      </div>

      {/* Personalization Options */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {PERSONALIZATION_OPTIONS.map((option) => (
          <Card
            key={option.id}
            className={`cursor-pointer transition-all duration-200 hover:shadow-lg border-2 ${
              selectedOptions.includes(option.id)
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-200'
            }`}
            onClick={() => handleOptionSelect(option.id)}
          >
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className={`p-3 rounded-lg ${option.color} text-white`}>
                  {option.icon}
                </div>
                {selectedOptions.includes(option.id) && (
                  <CheckCircle className="w-6 h-6 text-blue-500" />
                )}
              </div>
              <CardTitle className="text-lg font-semibold">{option.name}</CardTitle>
              <CardDescription className="text-sm text-gray-600">
                {option.description}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-1">
                {option.features.map((feature, index) => (
                  <Badge key={index} variant="secondary" className="text-xs">
                    {feature}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Input Sections */}
      {selectedOptions.length > 0 && (
        <div className="space-y-6">
          {selectedOptions.includes('website-scraping') && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Globe className="w-5 h-5 text-blue-500" />
                  <span>Website URL</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Input
                  placeholder="https://yourcompany.com"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  className="w-full"
                />
                <p className="text-xs text-gray-500 mt-2">
                  We'll automatically extract content, FAQs, and product information from your website
                </p>
              </CardContent>
            </Card>
          )}

          {selectedOptions.includes('text-input') && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <FileText className="w-5 h-5 text-green-500" />
                  <span>Company Information</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="Enter your company information, policies, FAQ, services, or any relevant text that should help the chatbot understand your business..."
                  value={textContent}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setTextContent(e.target.value)}
                  className="w-full min-h-[120px]"
                />
                <p className="text-xs text-gray-500 mt-2">
                  Include services, policies, common questions, or any information customers might ask about
                </p>
              </CardContent>
            </Card>
          )}

          {selectedOptions.includes('file-upload') && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Upload className="w-5 h-5 text-purple-500" />
                  <span>Upload Documents</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.doc,.docx,.txt"
                    onChange={handleFileUpload}
                    className="hidden"
                    id="file-upload"
                  />
                  <label
                    htmlFor="file-upload"
                    className="flex items-center justify-center w-full p-4 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-gray-400 transition-colors"
                  >
                    <div className="text-center">
                      <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                      <p className="text-sm text-gray-600">Click to upload files</p>
                      <p className="text-xs text-gray-400">PDF, DOC, DOCX, TXT</p>
                    </div>
                  </label>
                </div>
                
                {uploadedFiles.length > 0 && (
                  <div className="space-y-2">
                    {uploadedFiles.map((file, index) => (
                      <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                        <span className="text-sm text-gray-700">{file.name}</span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeFile(index)}
                          className="text-red-500 hover:text-red-700"
                        >
                          Remove
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Process Data Button */}
          <div className="flex justify-center">
            <Button
              onClick={handleProcessData}
              disabled={isProcessing || (
                selectedOptions.includes('website-scraping') && !websiteUrl ||
                selectedOptions.includes('text-input') && !textContent ||
                selectedOptions.includes('file-upload') && uploadedFiles.length === 0
              )}
              className="px-8 py-3"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {processingStep}
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  Process & Generate AI Prompt
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {/* System Prompt Generator */}
      {showSystemPromptGenerator && (
        <Card className="border-2 border-green-200 bg-green-50">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Wand2 className="w-5 h-5 text-green-600" />
              <span>Auto System Prompt Generator</span>
            </CardTitle>
            <CardDescription>
              Answer a few questions to generate a perfect system prompt for your {selectedIndustry.name} chatbot
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Tone Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                What tone should your chatbot use?
              </label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {TONE_OPTIONS.map((tone) => (
                  <Button
                    key={tone.value}
                    variant={systemPromptAnswers['tone-style'] === tone.value ? 'default' : 'outline'}
                    onClick={() => setSystemPromptAnswers(prev => ({
                      ...prev,
                      'tone-style': tone.value
                    }))}
                    className="h-20 flex flex-col items-center justify-center gap-1 text-center p-3"
                  >
                    <span className="font-medium text-sm">{tone.label}</span>
                    <span className="text-xs text-muted-foreground">{tone.description}</span>
                  </Button>
                ))}
              </div>
              {systemPromptAnswers['tone-style'] && (
                <p className="text-xs text-green-600 mt-2">
                  ✓ Selected: {TONE_OPTIONS.find(t => t.value === systemPromptAnswers['tone-style'])?.label}
                </p>
              )}
            </div>

            {/* Booking Preference Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                How should the chatbot handle appointment booking?
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {BOOKING_OPTIONS.map((booking) => (
                  <Button
                    key={booking.value}
                    variant={systemPromptAnswers['booking-preference'] === booking.value ? 'default' : 'outline'}
                    onClick={() => setSystemPromptAnswers(prev => ({
                      ...prev,
                      'booking-preference': booking.value
                    }))}
                    className="h-16 flex flex-col items-center justify-center gap-1 text-center p-3"
                  >
                    <span className="font-medium text-sm">{booking.label}</span>
                    <span className="text-xs text-muted-foreground">{booking.description}</span>
                  </Button>
                ))}
              </div>
              {systemPromptAnswers['booking-preference'] && (
                <p className="text-xs text-green-600 mt-2">
                  ✓ Selected: {BOOKING_OPTIONS.find(b => b.value === systemPromptAnswers['booking-preference'])?.label}
                </p>
              )}
            </div>

            {/* Text Input Questions */}
            {SYSTEM_PROMPT_QUESTIONS.map((question) => (
              <div key={question.id}>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {question.question}
                  {question.required && <span className="text-red-500 ml-1">*</span>}
                </label>
                <Textarea
                  placeholder={question.placeholder}
                  value={systemPromptAnswers[question.id] || ''}
                  onChange={(e) => setSystemPromptAnswers(prev => ({
                    ...prev,
                    [question.id]: e.target.value
                  }))}
                  className="w-full min-h-[80px]"
                  rows={3}
                />
              </div>
            ))}

            <div className="flex justify-center space-x-4">
              <Button onClick={generateSystemPrompt} className="px-6">
                <Bot className="w-4 h-4 mr-2" />
                Generate System Prompt
              </Button>
            </div>

            {generatedSystemPrompt && (
              <div className="mt-6 p-4 bg-white rounded-lg border border-gray-200">
                <h4 className="font-medium text-gray-900 mb-2">Generated System Prompt:</h4>
                <Textarea
                  value={generatedSystemPrompt}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setGeneratedSystemPrompt(e.target.value)}
                  className="w-full min-h-[200px] text-sm"
                />
                <p className="text-xs text-gray-500 mt-2">
                  You can edit this prompt if needed. This will be used to train your chatbot.
                </p>
              </div>
            )}

            {generatedSystemPrompt && (
              <div className="flex justify-center">
                <Button onClick={handleComplete} className="px-8 py-3 bg-green-600 hover:bg-green-700">
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Complete Personalization
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

export type { PersonalizationData, CompanyPersonalizationFlowProps }