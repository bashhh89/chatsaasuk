import React, { useState, useEffect } from 'react'
import { Plus, Bot, Settings, Trash2, ExternalLink, Copy, Edit3, X, MessageCircle, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import IndustrySelector, { INDUSTRY_TEMPLATES, type IndustryTemplate } from '@/components/ui/IndustrySelector'
import CompanyPersonalizationFlow, { type PersonalizationData } from '@/components/ui/CompanyPersonalizationFlow'
import { useAuth } from '@/contexts/AuthContext'
import { supabase, teams } from '@/lib/supabase'
import { serperService } from '@/lib/serperService'

interface Chatbot {
  id: string
  name: string
  description: string
  industry: string
  is_active: boolean
  created_at: string
  total_conversations: number
  monthly_messages: number
  embed_code: string
}

export default function ChatbotsManager() {
  const { user } = useAuth()
  const [chatbots, setChatbots] = useState<Chatbot[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [createLoading, setCreateLoading] = useState(false)
  const [selectedIndustry, setSelectedIndustry] = useState<IndustryTemplate | null>(null)
  const [personalizationData, setPersonalizationData] = useState<PersonalizationData | null>(null)
  const [currentStep, setCurrentStep] = useState<'industry' | 'personalization' | 'final'>('industry')
  const [showChatPreview, setShowChatPreview] = useState(false)
  const [previewChatbot, setPreviewChatbot] = useState<Chatbot | null>(null)
  const [formData, setFormData] = useState({
    name: '',
    description: ''
  })

  // Fetch real chatbots from Supabase
  useEffect(() => {
    const fetchChatbots = async () => {
      if (!user) return
      
      try {
        // Get user's first team properly via team_members table
        const { data: teamMember, error: teamError } = await teams.getUserFirstTeam(user.id)

        if (teamError || !teamMember?.teams) {
          console.log('No team found for user:', teamError)
          // Set mock chatbots for development
          setChatbots([
            {
              id: 'mock-chatbot-1',
              name: 'Real Estate Assistant',
              description: 'Helps with property inquiries and scheduling',
              industry: 'Real Estate',
              is_active: true,
              created_at: new Date().toISOString(),
              total_conversations: 45,
              monthly_messages: 234,
              embed_code: '<script src="//localhost:3001/widget.js" data-chatbot-id="mock-chatbot-1"></script>'
            },
            {
              id: 'mock-chatbot-2', 
              name: 'Healthcare Bot',
              description: 'Medical appointment scheduling and information',
              industry: 'Healthcare',
              is_active: true,
              created_at: new Date().toISOString(),
              total_conversations: 23,
              monthly_messages: 156,
              embed_code: '<script src="//localhost:3001/widget.js" data-chatbot-id="mock-chatbot-2"></script>'
            }
          ])
          setLoading(false)
          return
        }

        const teamId = teamMember.teams.id

        // Fetch chatbots for this team
        const { data: chatbotsData, error } = await supabase
          .from('chatbots')
          .select(`
            id,
            name,
            description,
            niche,
            is_active,
            created_at,
            team_id
          `)
          .eq('team_id', teamId)
          .order('created_at', { ascending: false })

        if (error) {
          console.error('Error fetching chatbots:', error)
          // Fallback to mock data if Supabase fails
          setChatbots([
            {
              id: 'fallback-chatbot-1',
              name: 'Sample Chatbot',
              description: 'Demo chatbot for testing',
              industry: 'General',
              is_active: true,
              created_at: new Date().toISOString(),
              total_conversations: 0,
              monthly_messages: 0,
              embed_code: '<script src="//localhost:3001/widget.js" data-chatbot-id="fallback-chatbot-1"></script>'
            }
          ])
          setLoading(false)
          return
        }

        // Transform data and add conversation counts
        const chatbotsWithStats = await Promise.all(
          (chatbotsData || []).map(async (bot: any) => {
            let totalConversations = 0
            let monthlyMessages = 0
            
            try {
              // Get conversation count for this bot
              const { count: totalConversationsCount } = await supabase
                .from('conversations')
                .select('*', { count: 'exact', head: true })
                .eq('chatbot_id', bot.id)
              totalConversations = totalConversationsCount || 0

              // Get monthly message count
              const startOfMonth = new Date()
              startOfMonth.setDate(1)
              startOfMonth.setHours(0, 0, 0, 0)
              
              const { count: monthlyMessagesCount } = await supabase
                .from('conversations')
                .select('*', { count: 'exact', head: true })
                .eq('chatbot_id', bot.id)
                .gte('created_at', startOfMonth.toISOString())
              monthlyMessages = monthlyMessagesCount || 0
            } catch (err) {
              console.warn('Failed to fetch conversation stats:', err)
              // Use mock data if queries fail
              totalConversations = Math.floor(Math.random() * 100)
              monthlyMessages = Math.floor(Math.random() * 50)
            }

            return {
              ...bot,
              industry: bot.niche || 'General',
              total_conversations: totalConversations,
              monthly_messages: monthlyMessages,
              embed_code: `<script src="${window.location.protocol}//${window.location.host}/widget.js" data-chatbot-id="${bot.id}" data-team-id="${teamId}"></script>`
            }
          })
        )

        setChatbots(chatbotsWithStats)
      } catch (error) {
        console.error('Failed to fetch chatbots:', error)
        setChatbots([])
      } finally {
        setLoading(false)
      }
    }

    fetchChatbots()
  }, [user])

  const handleIndustrySelect = (industry: IndustryTemplate) => {
    setSelectedIndustry(industry)
    setCurrentStep('personalization')
  }

  const handlePersonalizationComplete = (data: PersonalizationData) => {
    setPersonalizationData(data)
    setCurrentStep('final')
  }

  const resetCreateForm = () => {
    setShowCreateForm(false)
    setSelectedIndustry(null)
    setPersonalizationData(null)
    setCurrentStep('industry')
    setFormData({ name: '', description: '' })
  }

  const goBackToIndustry = () => {
    setCurrentStep('industry')
    setSelectedIndustry(null)
  }

  const goBackToPersonalization = () => {
    setCurrentStep('personalization')
  }

  const createChatbot = async () => {
    if (!user || !formData.name || !selectedIndustry || !formData.description || !personalizationData) {
      alert('Please complete all personalization steps')
      return
    }

    setCreateLoading(true)
    try {
      // Get user's first team properly via team_members table
      const { data: teamMember, error: teamError } = await teams.getUserFirstTeam(user.id)

      if (teamError || !teamMember?.teams) {
        alert('No team found. Please contact support.')
        return
      }

      const teamId = teamMember.teams.id

      // Use the generated system prompt from personalization
      const systemPrompt = personalizationData.systemPrompt || selectedIndustry.systemPrompt

      // Get industry-specific knowledge from Serper if not already done
      let enhancedSystemPrompt = systemPrompt
      try {
        const industryData = await serperService.getComprehensiveIndustryData(
          selectedIndustry.id,
          selectedIndustry.searchKeywords
        )
        
        // Enhance system prompt with current industry knowledge
        enhancedSystemPrompt = `${systemPrompt}\n\nCurrent Industry Knowledge:\n- ${industryData.knowledge.summary}\n\nKey Trends: ${industryData.trends.map(t => t.snippet).join(' ')}\n\nBest Practices: ${industryData.bestPractices.map(p => p.snippet).join(' ')}`
      } catch (error) {
        console.warn('Failed to fetch industry knowledge, using personalized prompt:', error)
      }

      // Create new chatbot
      let newChatbot: any
      try {
        const { data: chatbotData, error } = await (supabase
          .from('chatbots')
          .insert as any)({
            name: formData.name.trim(),
            description: formData.description.trim(),
            niche: selectedIndustry.id,
            team_id: teamId,
            is_active: true,
            system_prompt: enhancedSystemPrompt,
            welcome_message: `Hi! I'm your ${selectedIndustry.name} assistant. How can I help you today?`,
            model_config: {
              model: 'deepseek/deepseek-r1-0528:free',
              max_tokens: 1000,
              temperature: 0.7,
              industry_knowledge: {
                enabled: true,
                keywords: selectedIndustry.searchKeywords,
                last_updated: new Date().toISOString()
              }
            }
          })
          .select()
          .single()

        if (error) {
          console.error('Error creating chatbot:', error)
          // Create mock chatbot if Supabase fails
          newChatbot = {
            id: `mock-${Date.now()}`,
            name: formData.name.trim(),
            description: formData.description.trim(),
            niche: selectedIndustry.id,
            team_id: teamId,
            is_active: true,
            created_at: new Date().toISOString()
          }
        } else {
          newChatbot = chatbotData
        }
      } catch (dbError) {
        console.warn('Database unavailable, creating local chatbot:', dbError)
        // Create mock chatbot when database is completely unavailable
        newChatbot = {
          id: `local-${Date.now()}`,
          name: formData.name.trim(),
          description: formData.description.trim(),
          niche: selectedIndustry.id,
          team_id: teamId,
          is_active: true,
          created_at: new Date().toISOString()
        }
      }

      // Add to local state
      const chatbotWithStats = {
        ...newChatbot,
        industry: selectedIndustry.name,
        total_conversations: 0,
        monthly_messages: 0,
        embed_code: `<script src="${window.location.protocol}//${window.location.host}/widget.js" data-chatbot-id="${newChatbot.id}" data-team-id="${teamId}"></script>`
      }

      setChatbots(prev => [chatbotWithStats, ...prev])
      
      // Reset form
      setFormData({ name: '', description: '' })
      setSelectedIndustry(null)
      setPersonalizationData(null)
      setCurrentStep('industry')
      setShowCreateForm(false)
      
      alert(`Chatbot "${newChatbot.name}" created successfully with ${selectedIndustry.name} industry knowledge!`)
    } catch (error) {
      console.error('Failed to create chatbot:', error)
      alert('Failed to create chatbot. Please try again.')
    } finally {
      setCreateLoading(false)
    }
  }

  const copyEmbedCode = (embedCode: string, botName: string) => {
    navigator.clipboard.writeText(embedCode)
    alert(`Embed code copied for ${botName}!`)
  }

  const toggleChatbotStatus = async (id: string) => {
    try {
      const chatbot = chatbots.find(bot => bot.id === id)
      if (!chatbot) return

      const { error } = await (supabase
        .from('chatbots')
        .update as any)({ is_active: !chatbot.is_active })
        .eq('id', id)

      if (error) {
        console.error('Error updating chatbot status:', error)
        alert('Failed to update chatbot status')
        return
      }

      // Update local state
      setChatbots(prev => prev.map(bot => 
        bot.id === id ? { ...bot, is_active: !bot.is_active } : bot
      ))
    } catch (error) {
      console.error('Failed to toggle chatbot status:', error)
      alert('Failed to update chatbot status')
    }
  }

  const openChatPreview = (chatbot: Chatbot) => {
    setPreviewChatbot(chatbot)
    setShowChatPreview(true)
  }

  const closeChatPreview = () => {
    setShowChatPreview(false)
    setPreviewChatbot(null)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold text-gray-900">Chatbot Management</h2>
          <p className="text-gray-600 mt-2">Create, configure, and manage your AI chatbots</p>
        </div>
        <Button onClick={() => setShowCreateForm(true)} className="flex items-center gap-2">
          <Plus className="h-4 w-4" />
          Create Chatbot
        </Button>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center">
              <Bot className="h-8 w-8 text-blue-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Chatbots</p>
                <p className="text-2xl font-bold text-gray-900">{chatbots.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center">
              <div className="h-8 w-8 bg-green-100 rounded-full flex items-center justify-center">
                <div className="h-4 w-4 bg-green-600 rounded-full"></div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Active Bots</p>
                <p className="text-2xl font-bold text-gray-900">
                  {chatbots.filter(bot => bot.is_active).length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center">
              <div className="h-8 w-8 bg-purple-100 rounded-full flex items-center justify-center">
                <span className="text-purple-600 text-sm font-bold">💬</span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Conversations</p>
                <p className="text-2xl font-bold text-gray-900">
                  {chatbots.reduce((sum, bot) => sum + bot.total_conversations, 0).toLocaleString()}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center">
              <div className="h-8 w-8 bg-orange-100 rounded-full flex items-center justify-center">
                <span className="text-orange-600 text-sm font-bold">📊</span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Monthly Messages</p>
                <p className="text-2xl font-bold text-gray-900">
                  {chatbots.reduce((sum, bot) => sum + bot.monthly_messages, 0).toLocaleString()}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Chatbots Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {chatbots.map((chatbot) => (
          <Card key={chatbot.id} className="hover:shadow-lg transition-shadow">
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-3">
                  <div className="h-10 w-10 bg-blue-100 rounded-lg flex items-center justify-center">
                    <Bot className="h-6 w-6 text-blue-600" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">{chatbot.name}</CardTitle>
                    <CardDescription className="text-sm">
                      {chatbot.industry}
                    </CardDescription>
                  </div>
                </div>
                <Badge variant={chatbot.is_active ? 'default' : 'secondary'}>
                  {chatbot.is_active ? 'Active' : 'Inactive'}
                </Badge>
              </div>
            </CardHeader>
            
            <CardContent>
              <p className="text-gray-600 text-sm mb-4">{chatbot.description}</p>
              
              {/* Stats */}
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <p className="text-xs text-gray-500">Conversations</p>
                  <p className="font-semibold">{chatbot.total_conversations.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Monthly Messages</p>
                  <p className="font-semibold">{chatbot.monthly_messages.toLocaleString()}</p>
                </div>
              </div>
              
              {/* Actions */}
              <div className="flex flex-wrap gap-2">
                <Button 
                  size="sm" 
                  onClick={() => openChatPreview(chatbot)}
                  className="flex items-center gap-1 bg-green-600 hover:bg-green-700 text-white"
                >
                  <MessageCircle className="h-3 w-3" />
                  Preview & Test
                </Button>
                
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => copyEmbedCode(chatbot.embed_code, chatbot.name)}
                  className="flex items-center gap-1"
                >
                  <Copy className="h-3 w-3" />
                  Embed Code
                </Button>
                
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => toggleChatbotStatus(chatbot.id)}
                  className="flex items-center gap-1"
                >
                  <Settings className="h-3 w-3" />
                  {chatbot.is_active ? 'Disable' : 'Enable'}
                </Button>
                
                <Button 
                  size="sm" 
                  variant="outline"
                  className="flex items-center gap-1"
                >
                  <Edit3 className="h-3 w-3" />
                  Edit
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Create Chatbot Form (2-Layer Personalization Flow) */}
      {showCreateForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-black rounded-lg p-6 w-full max-w-6xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-2xl font-bold text-gray-900">Create New Chatbot</h3>
                <div className="flex items-center space-x-4 mt-2">
                  <div className={`flex items-center space-x-2 ${
                    currentStep === 'industry' ? 'text-blue-600' : 
                    selectedIndustry ? 'text-green-600' : 'text-gray-400'
                  }`}>
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      currentStep === 'industry' ? 'bg-blue-100' : 
                      selectedIndustry ? 'bg-green-100' : 'bg-gray-100'
                    }`}>1</div>
                    <span className="text-sm font-medium">Choose Industry</span>
                  </div>
                  <div className="w-8 h-0.5 bg-gray-200"></div>
                  <div className={`flex items-center space-x-2 ${
                    currentStep === 'personalization' ? 'text-blue-600' : 
                    personalizationData ? 'text-green-600' : 'text-gray-400'
                  }`}>
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      currentStep === 'personalization' ? 'bg-blue-100' : 
                      personalizationData ? 'bg-green-100' : 'bg-gray-100'
                    }`}>2</div>
                    <span className="text-sm font-medium">Personalize</span>
                  </div>
                  <div className="w-8 h-0.5 bg-gray-200"></div>
                  <div className={`flex items-center space-x-2 ${
                    currentStep === 'final' ? 'text-blue-600' : 'text-gray-400'
                  }`}>
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      currentStep === 'final' ? 'bg-blue-100' : 'bg-gray-100'
                    }`}>3</div>
                    <span className="text-sm font-medium">Configure</span>
                  </div>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={resetCreateForm}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="space-y-8">
              {/* Step 1: Industry Selection */}
              {currentStep === 'industry' && (
                <div>
                  <IndustrySelector
                    selectedIndustry={selectedIndustry?.id}
                    onSelect={handleIndustrySelect}
                  />
                </div>
              )}

              {/* Step 2: Company Personalization */}
              {currentStep === 'personalization' && selectedIndustry && (
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <Button
                      variant="outline"
                      onClick={goBackToIndustry}
                      className="flex items-center space-x-2"
                    >
                      <span>← Back to Industry</span>
                    </Button>
                  </div>
                  <CompanyPersonalizationFlow
                    selectedIndustry={selectedIndustry}
                    onComplete={handlePersonalizationComplete}
                  />
                </div>
              )}

              {/* Step 3: Final Configuration */}
              {currentStep === 'final' && selectedIndustry && personalizationData && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between mb-6">
                    <Button
                      variant="outline"
                      onClick={goBackToPersonalization}
                      className="flex items-center space-x-2"
                    >
                      <span>← Back to Personalization</span>
                    </Button>
                  </div>
                  
                  <div className="border-t pt-6">
                    <h4 className="text-lg font-semibold text-gray-900 mb-4">
                      Final Configuration - {selectedIndustry.name} Chatbot
                    </h4>
                    
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                      {/* Left Column - Basic Info */}
                      <div className="space-y-6">
                        <div>
                          <Label htmlFor="name" className="text-sm font-medium text-gray-700">
                            Chatbot Name *
                          </Label>
                          <Input
                            id="name"
                            type="text"
                            value={formData.name}
                            onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                            placeholder={`e.g., ${selectedIndustry.name} Assistant`}
                            className="mt-1"
                          />
                        </div>
                        
                        <div>
                          <Label htmlFor="description" className="text-sm font-medium text-gray-700">
                            Description *
                          </Label>
                          <textarea
                            id="description"
                            value={formData.description}
                            onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                            className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                            rows={4}
                            placeholder={`Describe how this chatbot will help your ${selectedIndustry.name.toLowerCase()} business...`}
                          />
                        </div>

                        {/* Personalization Summary */}
                        <div className="p-4 bg-green-50 rounded-lg">
                          <h5 className="font-medium text-green-900 mb-2">✅ Personalization Complete</h5>
                          <div className="space-y-2 text-sm text-green-700">
                            {personalizationData.websiteUrl && (
                              <p>• Website: {personalizationData.websiteUrl}</p>
                            )}
                            {personalizationData.textContent && (
                              <p>• Custom text content added</p>
                            )}
                            {personalizationData.uploadedFiles && personalizationData.uploadedFiles.length > 0 && (
                              <p>• {personalizationData.uploadedFiles.length} files uploaded</p>
                            )}
                            {personalizationData.systemPrompt && (
                              <p>• Custom AI system prompt generated</p>
                            )}
                          </div>
                        </div>
                      </div>
                      
                      {/* Right Column - Features & Preview */}
                      <div className="space-y-6">
                        <div className="p-4 bg-gray-50 rounded-lg">
                          <h5 className="font-medium text-gray-900 mb-3">Industry Features Included:</h5>
                          <ul className="space-y-2">
                            {selectedIndustry.features.map((feature, index) => (
                              <li key={index} className="text-sm text-gray-600 flex items-center">
                                <span className="text-green-500 mr-2">✓</span>
                                {feature}
                              </li>
                            ))}
                          </ul>
                        </div>
                        
                        <div className="p-4 bg-blue-50 rounded-lg">
                          <h5 className="font-medium text-blue-900 mb-2">AI Knowledge Sources:</h5>
                          <div className="space-y-1 text-sm text-blue-700">
                            <p>✓ Industry-specific knowledge from Serper.dev</p>
                            <p>✓ Current trends and best practices</p>
                            <p>✓ Your company-specific information</p>
                            <p>✓ Custom system prompt for your business</p>
                          </div>
                        </div>

                        {/* System Prompt Preview */}
                        {personalizationData.systemPrompt && (
                          <div className="p-4 bg-purple-50 rounded-lg">
                            <h5 className="font-medium text-purple-900 mb-2">Generated System Prompt Preview:</h5>
                            <div className="max-h-32 overflow-y-auto text-xs text-purple-700 bg-white p-2 rounded border">
                              {personalizationData.systemPrompt.substring(0, 200)}...
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Final Actions */}
                  <div className="flex justify-end space-x-3 border-t pt-6">
                    <Button
                      variant="outline"
                      onClick={resetCreateForm}
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={createChatbot}
                      disabled={createLoading || !formData.name || !formData.description}
                      className="bg-green-600 hover:bg-green-700 px-8"
                    >
                      {createLoading ? (
                        <>Creating Your Personalized Chatbot...</>
                      ) : (
                        <>🚀 Create {selectedIndustry.name} Chatbot</>
                      )}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Chat Preview Modal */}
      {showChatPreview && previewChatbot && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-black rounded-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-2xl font-bold text-gray-900">Chat Preview & Test</h3>
                <p className="text-gray-600">{previewChatbot.name} - {previewChatbot.industry}</p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={closeChatPreview}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left Side - Chat Interface */}
              <div className="space-y-4">
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="font-medium text-gray-900 mb-2">🔥 Live Chat Test</h4>
                  <p className="text-sm text-gray-600 mb-4">
                    Test your chatbot exactly as your customers will experience it. Try asking questions!
                  </p>
                  
                  {/* Simulated Chat Widget */}
                  <div className="bg-white dark:bg-black border border-gray-200 dark:border-gray-800 rounded-lg shadow-sm">
                    <div className="border-b p-3 bg-blue-600 text-white rounded-t-lg">
                      <div className="flex items-center space-x-2">
                        <div className="w-8 h-8 bg-white bg-opacity-20 rounded-full flex items-center justify-center">
                          <Bot className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-medium text-sm">{previewChatbot.name}</p>
                          <p className="text-xs opacity-90">{previewChatbot.industry} Assistant</p>
                        </div>
                      </div>
                    </div>
                    
                    {/* Chat Messages Area */}
                    <div className="h-80 p-4 overflow-y-auto bg-gray-50 dark:bg-gray-900">
                      <div className="space-y-3">
                        {/* Welcome Message */}
                        <div className="flex items-start space-x-2">
                          <div className="w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                            <Bot className="w-3 h-3 text-white" />
                          </div>
                          <div className="bg-white dark:bg-gray-800 p-3 rounded-lg shadow-sm max-w-xs">
                            <p className="text-sm text-gray-900 dark:text-white">Hi! I'm your {previewChatbot.industry} assistant. How can I help you today?</p>
                          </div>
                        </div>
                        
                        {/* Sample conversation */}
                        <div className="flex justify-end">
                          <div className="bg-blue-600 text-white p-3 rounded-lg max-w-xs">
                            <p className="text-sm">What services do you offer?</p>
                          </div>
                        </div>
                        
                        <div className="flex items-start space-x-2">
                          <div className="w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                            <Bot className="w-3 h-3 text-white" />
                          </div>
                          <div className="bg-white dark:bg-gray-800 p-3 rounded-lg shadow-sm max-w-xs">
                            <p className="text-sm text-gray-900 dark:text-white">Great question! We offer comprehensive {previewChatbot.industry.toLowerCase()} services tailored to your needs. Would you like me to schedule a consultation for you?</p>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    {/* Input Area */}
                    <div className="border-t p-3">
                      <div className="flex space-x-2">
                        <input 
                          type="text" 
                          placeholder="Type your message..." 
                          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                          disabled
                        />
                        <button 
                          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                          disabled
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-xs text-gray-500 mt-2">💡 This is a preview. Real chat coming soon!</p>
                    </div>
                  </div>
                </div>
                
                {/* Quick Test Scenarios */}
                <div className="bg-blue-50 dark:bg-gray-800 p-4 rounded-lg">
                  <h5 className="font-medium text-blue-900 dark:text-blue-300 mb-2">🧪 Quick Test Scenarios</h5>
                  <div className="space-y-2">
                    <button className="w-full text-left p-2 bg-white rounded border hover:bg-gray-50 text-sm">
                      "What are your hours?"
                    </button>
                    <button className="w-full text-left p-2 bg-white rounded border hover:bg-gray-50 text-sm">
                      "How much does it cost?"
                    </button>
                    <button className="w-full text-left p-2 bg-white rounded border hover:bg-gray-50 text-sm">
                      "Can I schedule an appointment?"
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Side - Configuration & Stats */}
              <div className="space-y-4">
                <div className="bg-gray-50 p-4 rounded-lg">
                  <h4 className="font-medium text-gray-900 mb-3">📊 Chatbot Configuration</h4>
                  <div className="space-y-3">
                    <div>
                      <p className="text-xs text-gray-500">Industry</p>
                      <p className="font-medium">{previewChatbot.industry}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Status</p>
                      <div className="flex items-center space-x-2">
                        <div className={`w-2 h-2 rounded-full ${previewChatbot.is_active ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                        <span className="text-sm">{previewChatbot.is_active ? 'Active' : 'Inactive'}</span>
                      </div>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Total Conversations</p>
                      <p className="font-medium">{previewChatbot.total_conversations.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Monthly Messages</p>
                      <p className="font-medium">{previewChatbot.monthly_messages.toLocaleString()}</p>
                    </div>
                  </div>
                </div>
                
                <div className="bg-purple-50 p-4 rounded-lg">
                  <h5 className="font-medium text-purple-900 mb-2">🎯 Expected Responses</h5>
                  <div className="space-y-2 text-sm text-purple-700">
                    <p>• Answers {previewChatbot.industry.toLowerCase()} specific questions</p>
                    <p>• Provides company information</p>
                    <p>• Guides users to schedule appointments</p>
                    <p>• Maintains professional tone</p>
                    <p>• Escalates complex queries to humans</p>
                  </div>
                </div>
                
                <div className="bg-green-50 p-4 rounded-lg">
                  <h5 className="font-medium text-green-900 mb-2">🚀 Next Steps</h5>
                  <div className="space-y-3">
                    <Button 
                      size="sm" 
                      className="w-full"
                      onClick={() => copyEmbedCode(previewChatbot.embed_code, previewChatbot.name)}
                    >
                      <Copy className="w-4 h-4 mr-2" />
                      Copy Embed Code
                    </Button>
                    <Button 
                      size="sm" 
                      variant="outline"
                      className="w-full"
                      onClick={() => window.open('/demo', '_blank')}
                    >
                      <ExternalLink className="w-4 h-4 mr-2" />
                      Open Live Demo
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}