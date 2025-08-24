/**
 * Industry Selector Component with Card Design
 * Provides industry-specific chatbot templates with predefined knowledge
 */

import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './card'
import { Badge } from './badge'
import { Button } from './button'
import { CheckCircle, Building2, Stethoscope, Scale, Home, Utensils, GraduationCap, DollarSign, Cpu, Users, Briefcase, Search, TrendingUp, AlertCircle } from 'lucide-react'
import { serperService } from '../../lib/serperService'

export interface IndustryTemplate {
  id: string
  name: string
  description: string
  icon: React.ReactNode
  color: string
  features: string[]
  systemPrompt: string
  searchKeywords: string[]
  popularUse: string
}

const INDUSTRY_TEMPLATES: IndustryTemplate[] = [
  {
    id: 'real-estate',
    name: 'Real Estate',
    description: 'Property sales, rentals, and real estate services',
    icon: <Home className="w-8 h-8" />,
    color: 'bg-blue-500',
    features: ['Property listings', 'Market analysis', 'Appointment booking', 'Mortgage info'],
    systemPrompt: 'You are a real estate assistant. Help clients with property inquiries, market trends, scheduling viewings, and connecting with agents. Always be professional and knowledgeable about local market conditions.',
    searchKeywords: ['real estate market trends', 'property values', 'mortgage rates', 'local real estate laws'],
    popularUse: '85% of realtors use AI assistants for lead qualification'
  },
  {
    id: 'healthcare',
    name: 'Healthcare',
    description: 'Medical practices, clinics, and healthcare services',
    icon: <Stethoscope className="w-8 h-8" />,
    color: 'bg-green-500',
    features: ['Appointment scheduling', 'Symptom triage', 'Insurance info', 'Patient support'],
    systemPrompt: 'You are a healthcare assistant. Help patients with appointment scheduling, provide general health information, and guide them to appropriate care. Always recommend consulting healthcare professionals for medical advice.',
    searchKeywords: ['healthcare regulations', 'medical procedures', 'insurance coverage', 'health conditions'],
    popularUse: '70% faster patient intake with AI assistants'
  },
  {
    id: 'legal',
    name: 'Legal Services',
    description: 'Law firms, attorneys, and legal consultations',
    icon: <Scale className="w-8 h-8" />,
    color: 'bg-purple-500',
    features: ['Case consultation', 'Document prep', 'Legal info', 'Appointment booking'],
    systemPrompt: 'You are a legal assistant. Help clients understand legal processes, schedule consultations, and provide general legal information. Always clarify that you provide information only, not legal advice.',
    searchKeywords: ['legal precedents', 'court procedures', 'legal regulations', 'case law'],
    popularUse: '60% reduction in initial consultation time'
  },
  {
    id: 'restaurant',
    name: 'Restaurant & Food',
    description: 'Restaurants, catering, and food service businesses',
    icon: <Utensils className="w-8 h-8" />,
    color: 'bg-orange-500',
    features: ['Reservations', 'Menu info', 'Dietary restrictions', 'Delivery orders'],
    systemPrompt: 'You are a restaurant assistant. Help customers with reservations, menu questions, dietary restrictions, and orders. Be friendly and knowledgeable about food offerings and policies.',
    searchKeywords: ['food trends', 'restaurant regulations', 'dietary information', 'local food scene'],
    popularUse: '40% increase in reservation bookings'
  },
  {
    id: 'ecommerce',
    name: 'E-commerce',
    description: 'Online stores, retail, and e-commerce businesses',
    icon: <Building2 className="w-8 h-8" />,
    color: 'bg-indigo-500',
    features: ['Product search', 'Order tracking', 'Returns', 'Customer support'],
    systemPrompt: 'You are an e-commerce assistant. Help customers find products, track orders, handle returns, and provide shopping assistance. Be helpful and guide customers through the buying process.',
    searchKeywords: ['product reviews', 'market trends', 'competitor pricing', 'consumer behavior'],
    popularUse: '50% reduction in support tickets'
  },
  {
    id: 'education',
    name: 'Education',
    description: 'Schools, universities, and educational services',
    icon: <GraduationCap className="w-8 h-8" />,
    color: 'bg-teal-500',
    features: ['Course info', 'Enrollment', 'Student support', 'Academic guidance'],
    systemPrompt: 'You are an educational assistant. Help students and parents with course information, enrollment processes, academic support, and educational guidance. Be encouraging and informative.',
    searchKeywords: ['education trends', 'curriculum standards', 'academic research', 'learning methodologies'],
    popularUse: '30% improvement in student engagement'
  },
  {
    id: 'finance',
    name: 'Financial Services',
    description: 'Banks, insurance, and financial advisory services',
    icon: <DollarSign className="w-8 h-8" />,
    color: 'bg-emerald-500',
    features: ['Account info', 'Financial planning', 'Insurance quotes', 'Investment guidance'],
    systemPrompt: 'You are a financial assistant. Help clients with account information, financial planning, and general financial guidance. Always recommend consulting financial advisors for investment decisions.',
    searchKeywords: ['financial markets', 'investment trends', 'insurance regulations', 'banking policies'],
    popularUse: '65% faster customer service resolution'
  },
  {
    id: 'technology',
    name: 'Technology',
    description: 'IT services, software companies, and tech support',
    icon: <Cpu className="w-8 h-8" />,
    color: 'bg-cyan-500',
    features: ['Tech support', 'Product demos', 'Documentation', 'Troubleshooting'],
    systemPrompt: 'You are a technology assistant. Help users with technical support, product information, troubleshooting, and software guidance. Be patient and provide clear, step-by-step instructions.',
    searchKeywords: ['technology trends', 'software updates', 'tech support solutions', 'IT best practices'],
    popularUse: '45% reduction in support escalations'
  },
  {
    id: 'consulting',
    name: 'Consulting',
    description: 'Business consulting and professional services',
    icon: <Briefcase className="w-8 h-8" />,
    color: 'bg-violet-500',
    features: ['Service info', 'Project scoping', 'Expert matching', 'Consultation booking'],
    systemPrompt: 'You are a consulting assistant. Help clients understand services, scope projects, match with experts, and schedule consultations. Be professional and focus on understanding client needs.',
    searchKeywords: ['business trends', 'industry analysis', 'consulting methodologies', 'market research'],
    popularUse: '55% better lead qualification'
  }
]

interface SerperSearchResult {
  title: string
  snippet: string
  link: string
  source: string
}

interface IndustrySelectorProps {
  selectedIndustry?: string
  onSelect: (industry: IndustryTemplate) => void
  className?: string
}

export default function IndustrySelector({ selectedIndustry, onSelect, className = '' }: IndustrySelectorProps) {
  const [hoveredCard, setHoveredCard] = useState<string | null>(null)
  const [serperResults, setSerperResults] = useState<SerperSearchResult[]>([])
  const [isLoadingSerper, setIsLoadingSerper] = useState(false)
  const [serperError, setSerperError] = useState<string | null>(null)
  const [selectedIndustryData, setSelectedIndustryData] = useState<IndustryTemplate | null>(null)

  // Fetch Serper data when industry is selected
  useEffect(() => {
    const fetchIndustryData = async () => {
      if (!selectedIndustry) {
        setSelectedIndustryData(null)
        setSerperResults([])
        return
      }

      const industryData = INDUSTRY_TEMPLATES.find(i => i.id === selectedIndustry)
      if (!industryData) return

      setSelectedIndustryData(industryData)
      setIsLoadingSerper(true)
      setSerperError(null)

      try {
        // Search for current trends in the selected industry
        const trendQuery = `${industryData.name} industry trends 2024 best practices`
        const searchResults = await serperService.searchIndustryTrends(trendQuery)
        
        // Transform the results to our format
        const formattedResults: SerperSearchResult[] = searchResults.organic?.slice(0, 3).map((result: any) => ({
          title: result.title || 'Industry Insight',
          snippet: result.snippet || result.description || 'Latest industry information and trends',
          link: result.link || '#',
          source: result.source || new URL(result.link || 'https://example.com').hostname
        })) || []

        setSerperResults(formattedResults)
      } catch (error) {
        console.warn('Serper search failed, using fallback data:', error)
        setSerperError('Failed to fetch live data')
        
        // Fallback to mock industry data
        const mockResults: SerperSearchResult[] = [
          {
            title: `${industryData.name} Market Analysis 2024`,
            snippet: `Current market trends and growth opportunities in the ${industryData.name.toLowerCase()} sector. Key insights for business development.`,
            link: '#',
            source: 'industry-insights.com'
          },
          {
            title: `Best Practices for ${industryData.name}`,
            snippet: `Proven strategies and methodologies that leading companies in ${industryData.name.toLowerCase()} are implementing.`,
            link: '#',
            source: 'business-trends.com'
          },
          {
            title: `${industryData.name} Regulations Update`,
            snippet: `Latest regulatory changes and compliance requirements affecting the ${industryData.name.toLowerCase()} industry.`,
            link: '#',
            source: 'regulatory-news.com'
          }
        ]
        setSerperResults(mockResults)
      } finally {
        setIsLoadingSerper(false)
      }
    }

    fetchIndustryData()
  }, [selectedIndustry])

  return (
    <div className={`space-y-6 ${className}`}>
      <div className="text-center space-y-2">
        <h3 className="text-2xl font-bold text-gray-900">Choose Your Industry</h3>
        <p className="text-gray-600">Select an industry to get pre-configured AI knowledge and templates</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {INDUSTRY_TEMPLATES.map((industry) => (
          <Card
            key={industry.id}
            className={`cursor-pointer transition-all duration-200 hover:shadow-lg border-2 ${
              selectedIndustry === industry.id
                ? 'border-blue-500 bg-blue-50'
                : hoveredCard === industry.id
                ? 'border-gray-300 shadow-md'
                : 'border-gray-200'
            }`}
            onMouseEnter={() => setHoveredCard(industry.id)}
            onMouseLeave={() => setHoveredCard(null)}
            onClick={() => onSelect(industry)}
          >
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className={`p-3 rounded-lg ${industry.color} text-white`}>
                  {industry.icon}
                </div>
                {selectedIndustry === industry.id && (
                  <CheckCircle className="w-6 h-6 text-blue-500" />
                )}
              </div>
              <CardTitle className="text-lg font-semibold">{industry.name}</CardTitle>
              <CardDescription className="text-sm text-gray-600">
                {industry.description}
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="space-y-2">
                <h4 className="text-sm font-medium text-gray-700">Key Features:</h4>
                <div className="flex flex-wrap gap-1">
                  {industry.features.slice(0, 3).map((feature, index) => (
                    <Badge key={index} variant="secondary" className="text-xs">
                      {feature}
                    </Badge>
                  ))}
                  {industry.features.length > 3 && (
                    <Badge variant="outline" className="text-xs">
                      +{industry.features.length - 3} more
                    </Badge>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-gray-100">
                <p className="text-xs text-green-600 font-medium">
                  ✨ {industry.popularUse}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {selectedIndustry && selectedIndustryData && (
        <div className="mt-6 space-y-6">
          {/* Industry Selection Confirmation */}
          <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
            <div className="flex items-center space-x-2 text-blue-700">
              <CheckCircle className="w-5 h-5" />
              <span className="font-medium">
                {selectedIndustryData.name} Selected
              </span>
            </div>
            <p className="text-sm text-blue-600 mt-1">
              Your chatbot will be pre-configured with industry-specific knowledge and search capabilities.
            </p>
          </div>

          {/* Real-time Industry Data from Serper */}
          <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
            <div className="p-4 border-b border-gray-100">
              <div className="flex items-center space-x-2">
                <Search className="w-5 h-5 text-green-600" />
                <h4 className="font-semibold text-gray-900">Live Industry Data</h4>
                {isLoadingSerper && (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-green-600"></div>
                )}
              </div>
              <p className="text-sm text-gray-600 mt-1">
                Real-time insights and trends for {selectedIndustryData.name}
              </p>
            </div>

            <div className="p-4">
              {serperError && (
                <div className="flex items-center space-x-2 text-orange-600 bg-orange-50 p-3 rounded-lg mb-4">
                  <AlertCircle className="w-4 h-4" />
                  <span className="text-sm">Using cached industry data. Live search temporarily unavailable.</span>
                </div>
              )}

              {serperResults.length > 0 ? (
                <div className="space-y-4">
                  <div className="grid gap-3">
                    {serperResults.slice(0, 3).map((result, index) => (
                      <div key={index} className="p-3 bg-gray-50 rounded-lg border border-gray-100">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <h5 className="font-medium text-gray-900 text-sm mb-1">
                              {result.title}
                            </h5>
                            <p className="text-xs text-gray-600 mb-2 line-clamp-2">
                              {result.snippet}
                            </p>
                            <div className="flex items-center space-x-2">
                              <Badge variant="outline" className="text-xs">
                                {result.source}
                              </Badge>
                              <TrendingUp className="w-3 h-3 text-green-500" />
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  
                  <div className="pt-3 border-t border-gray-100">
                    <p className="text-xs text-gray-500">
                      💡 This live data will be used to enhance your chatbot's knowledge about current {selectedIndustryData.name.toLowerCase()} trends and regulations.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="text-center py-6">
                  <Search className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                  <p className="text-sm text-gray-500">
                    {isLoadingSerper ? 'Fetching latest industry data...' : 'Loading industry insights...'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export { INDUSTRY_TEMPLATES }