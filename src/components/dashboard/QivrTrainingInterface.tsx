/**
 * Qivr Visual Training Interface Component
 * Provides Qivr SDK-based training interface for chatbot management
 * Following job description requirements for "visual interface for training the chatbot (Qivr provides this)"
 */

import React, { useState, useEffect, useCallback } from 'react'
import { Upload, FileText, Trash2, Brain, Bot, CheckCircle, XCircle, Clock, Eye, Zap, Settings, Play, Pause, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/contexts/AuthContext'
import { supabase, teams } from '@/lib/supabase'
import type { Database } from '@/lib/database.types'

interface QivrBrain {
  brain_id: string
  name: string
  document_count: number
  total_chunks: number
  created_at: string
  last_trained?: string
  status: 'active' | 'training' | 'error'
}

interface TrainingSession {
  id: string
  brain_id: string
  status: 'pending' | 'training' | 'completed' | 'failed'
  progress: number
  documents_processed: number
  total_documents: number
  started_at: string
  completed_at?: string
  error_message?: string
}

interface QivrDocument {
  id: string
  filename: string
  status: 'pending' | 'processing' | 'completed' | 'failed'
  chunks_created: number
  processing_time?: number
  error_message?: string
}

export default function QivrTrainingInterface() {
  const { user } = useAuth()
  const [selectedChatbotId, setSelectedChatbotId] = useState<string>('')
  const [chatbots, setChatbots] = useState<Array<{id: string, name: string, is_trained: boolean, training_status: string, last_trained_at: string | null}>>([])
  const [brainInfo, setBrainInfo] = useState<QivrBrain | null>(null)
  const [trainingSession, setTrainingSession] = useState<TrainingSession | null>(null)
  const [documents, setDocuments] = useState<QivrDocument[]>([])
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [testQuestion, setTestQuestion] = useState('')
  const [testResponse, setTestResponse] = useState('')
  const [testing, setTesting] = useState(false)

  // Fetch chatbots for brain selection
  useEffect(() => {
    const fetchChatbots = async () => {
      if (!user) return

      try {
        const { data: teamMember, error: teamError } = await teams.getUserFirstTeam(user.id)
        if (teamError || !teamMember?.teams) return

        const { data: chatbotsData, error } = await supabase
          .from('chatbots')
          .select('id, name, is_trained, training_status, last_trained_at')
          .eq('team_id', teamMember.teams.id)
          .eq('is_active', true)

        if (!error && chatbotsData) {
          setChatbots(chatbotsData)
          if (chatbotsData.length > 0 && !selectedChatbotId) {
            setSelectedChatbotId((chatbotsData as any)[0].id)
          }
        }
      } catch (error) {
        console.error('Failed to fetch chatbots:', error)
      }
    }

    fetchChatbots()
  }, [user])

  // Fetch brain information when chatbot is selected
  useEffect(() => {
    if (selectedChatbotId) {
      fetchBrainInfo()
      fetchDocuments()
    }
  }, [selectedChatbotId])

  const fetchBrainInfo = async () => {
    if (!selectedChatbotId) return

    setLoading(true)
    try {
      // Call backend to get brain info from Qivr engine
      const response = await fetch(`/api/qivr/brain/${selectedChatbotId}/info`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`
        }
      })

      if (response.ok) {
        const brainData = await response.json()
        setBrainInfo(brainData)
      }
    } catch (error) {
      console.error('Failed to fetch brain info:', error)
    } finally {
      setLoading(false)
    }
  }

  const fetchDocuments = async () => {
    if (!selectedChatbotId) return

    try {
      const { data: docsData, error } = await supabase
        .from('kb_docs')
        .select('id, filename, processing_status, chunk_count, created_at')
        .eq('chatbot_id', selectedChatbotId)
        .order('created_at', { ascending: false })

      if (!error && docsData) {
        const qivrDocs: QivrDocument[] = docsData.map((doc: any) => ({
          id: doc.id,
          filename: doc.filename,
          status: doc.processing_status as any,
          chunks_created: doc.chunk_count || 0
        }))
        setDocuments(qivrDocs)
      }
    } catch (error) {
      console.error('Failed to fetch documents:', error)
    }
  }

  const syncExistingDocuments = async () => {
    if (!selectedChatbotId) return

    setSyncing(true)
    try {
      const response = await fetch(`/api/qivr/brain/${selectedChatbotId}/sync-documents`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`
        }
      })

      if (response.ok) {
        const result = await response.json()
        console.log(`✅ Synced ${result.synced_count} documents to brain`)
        
        // Refresh brain info and documents
        await fetchBrainInfo()
        await fetchDocuments()
      } else {
        console.error('Failed to sync documents')
      }
    } catch (error) {
      console.error('Sync error:', error)
    } finally {
      setSyncing(false)
    }
  }

  const handleFileUpload = async (files: File[]) => {
    if (!selectedChatbotId || !user) return

    setUploading(true)
    try {
      const { data: teamMember, error: teamError } = await teams.getUserFirstTeam(user.id)
      if (teamError || !teamMember?.teams) return

      for (const file of files) {
        const formData = new FormData()
        formData.append('file', file)

        // Upload via Qivr-compatible endpoint
        const response = await fetch(`/api/teams/${teamMember.teams.id}/chatbots/${selectedChatbotId}/documents`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`
          },
          body: formData
        })

        if (response.ok) {
          console.log(`✅ Document ${file.name} uploaded successfully`)
        } else {
          console.error(`❌ Failed to upload ${file.name}`)
        }
      }

      // Refresh documents list
      await fetchDocuments()
      await fetchBrainInfo()
    } catch (error) {
      console.error('Upload error:', error)
    } finally {
      setUploading(false)
    }
  }

  const startTraining = async () => {
    if (!selectedChatbotId) return

    setLoading(true)
    try {
      // Start training session
      const response = await fetch(`/api/qivr/brain/${selectedChatbotId}/train`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`
        }
      })

      if (response.ok) {
        const session = await response.json()
        setTrainingSession(session)
        
        // Poll training progress
        pollTrainingProgress(session.id)
      }
    } catch (error) {
      console.error('Failed to start training:', error)
    } finally {
      setLoading(false)
    }
  }

  const pollTrainingProgress = (sessionId: string) => {
    const interval = setInterval(async () => {
      try {
        const response = await fetch(`/api/qivr/training/${sessionId}/status`, {
          headers: {
            'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`
          }
        })

        if (response.ok) {
          const session = await response.json()
          setTrainingSession(session)

          if (session.status === 'completed' || session.status === 'failed') {
            clearInterval(interval)
            await fetchBrainInfo()
          }
        }
      } catch (error) {
        console.error('Failed to poll training progress:', error)
        clearInterval(interval)
      }
    }, 2000)
  }

  const testBrain = async () => {
    if (!selectedChatbotId || !testQuestion.trim()) return

    setTesting(true)
    try {
      const response = await fetch(`/api/qivr/brain/${selectedChatbotId}/ask`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`
        },
        body: JSON.stringify({
          question: testQuestion,
          maxChunks: 3
        })
      })

      if (response.ok) {
        const result = await response.json()
        setTestResponse(result.answer)
      }
    } catch (error) {
      console.error('Failed to test brain:', error)
      setTestResponse('Error: Failed to get response from brain')
    } finally {
      setTesting(false)
    }
  }

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const files = Array.from(e.dataTransfer.files)
    handleFileUpload(files)
  }, [selectedChatbotId])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
          <Brain className="h-8 w-8 text-purple-600" />
          Qivr Training Interface
        </h2>
        <p className="text-gray-600 mt-2">Train your chatbots using Qivr's visual training interface</p>
      </div>

      {/* Chatbot Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bot className="h-5 w-5" />
            Select Chatbot Brain
          </CardTitle>
        </CardHeader>
        <CardContent>
          <select
            value={selectedChatbotId}
            onChange={(e) => setSelectedChatbotId(e.target.value)}
            className="w-full p-2 border border-gray-300 rounded-md"
          >
            <option value="">Select a chatbot to train...</option>
            {chatbots.map(bot => (
              <option key={bot.id} value={bot.id}>
                {bot.name} - {bot.is_trained ? '✅ Trained' : '⏳ Not Trained'}
              </option>
            ))}
          </select>
        </CardContent>
      </Card>

      {selectedChatbotId && (
        <>
          {/* Brain Status Dashboard */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center">
                  <FileText className="h-8 w-8 text-blue-600" />
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Documents</p>
                    <p className="text-2xl font-bold text-gray-900">{brainInfo?.document_count || 0}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center">
                  <Zap className="h-8 w-8 text-orange-600" />
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Knowledge Chunks</p>
                    <p className="text-2xl font-bold text-gray-900">{brainInfo?.total_chunks || 0}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center">
                  <CheckCircle className="h-8 w-8 text-green-600" />
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-600">Status</p>
                    <p className="text-lg font-bold text-gray-900 capitalize">{brainInfo?.status || 'Unknown'}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Document Upload Section */}
          <Card>
            <CardHeader>
              <CardTitle>Upload Training Documents</CardTitle>
              <CardDescription>Upload documents to train your Qivr brain with knowledge</CardDescription>
            </CardHeader>
            <CardContent>
              <div
                className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
                  dragOver ? 'border-purple-400 bg-purple-50' : 'border-gray-300'
                }`}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
              >
                <Upload className="mx-auto h-12 w-12 text-gray-400" />
                <p className="mt-2 text-sm text-gray-600">
                  Drag and drop files here or{' '}
                  <label className="cursor-pointer text-purple-600 hover:text-purple-500">
                    browse
                    <input
                      type="file"
                      multiple
                      className="hidden"
                      accept=".pdf,.txt,.docx,.doc"
                      onChange={(e) => e.target.files && handleFileUpload(Array.from(e.target.files))}
                    />
                  </label>
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Supports PDF, TXT, DOCX files
                </p>
              </div>

              {uploading && (
                <div className="mt-4">
                  <div className="flex items-center space-x-2">
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span className="text-sm">Uploading documents...</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Training Progress */}
          {trainingSession && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Training Progress</span>
                  <Badge variant={trainingSession.status === 'completed' ? 'default' : 'secondary'}>
                    {trainingSession.status}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="w-full bg-gray-200 rounded-full h-2 mb-4">
                  <div 
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${trainingSession.progress}%` }}
                  ></div>
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-gray-600">Documents Processed</p>
                    <p className="font-medium">{trainingSession.documents_processed} / {trainingSession.total_documents}</p>
                  </div>
                  <div>
                    <p className="text-gray-600">Started</p>
                    <p className="font-medium">{new Date(trainingSession.started_at).toLocaleString()}</p>
                  </div>
                </div>
                {trainingSession.error_message && (
                  <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md">
                    <p className="text-red-800 text-sm">{trainingSession.error_message}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Training Control */}
          <Card>
            <CardHeader>
              <CardTitle>Brain Training Control</CardTitle>
              <CardDescription>Start training your brain with uploaded documents or sync existing ones</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button 
                onClick={startTraining} 
                disabled={loading || documents.length === 0}
                className="w-full"
              >
                {loading ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Training in Progress...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 mr-2" />
                    Start Training Session
                  </>
                )}
              </Button>
              
              <Button 
                onClick={syncExistingDocuments} 
                disabled={syncing || !selectedChatbotId}
                variant="outline"
                className="w-full"
              >
                {syncing ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Syncing Documents...
                  </>
                ) : (
                  <>
                    <Brain className="h-4 w-4 mr-2" />
                    Sync Existing Documents to Brain
                  </>
                )}
              </Button>
              
              <p className="text-xs text-gray-500 mt-2">
                Use "Sync Existing Documents" to connect previously uploaded documents to this brain.
              </p>
            </CardContent>
          </Card>

          {/* Test Brain */}
          <Card>
            <CardHeader>
              <CardTitle>Test Your Brain</CardTitle>
              <CardDescription>Ask questions to test your trained brain</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Textarea
                  placeholder="Ask a question to test your brain..."
                  value={testQuestion}
                  onChange={(e) => setTestQuestion(e.target.value)}
                  rows={3}
                />
              </div>
              <Button onClick={testBrain} disabled={testing || !testQuestion.trim()}>
                {testing ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Testing...
                  </>
                ) : (
                  <>
                    <Eye className="h-4 w-4 mr-2" />
                    Test Brain
                  </>
                )}
              </Button>
              {testResponse && (
                <div className="mt-4 p-4 bg-gray-50 border rounded-md">
                  <h4 className="font-medium text-gray-900 mb-2">Brain Response:</h4>
                  <p className="text-gray-700">{testResponse}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Documents List */}
          <Card>
            <CardHeader>
              <CardTitle>Training Documents</CardTitle>
              <CardDescription>Documents currently in your brain</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {documents.map(doc => (
                  <div key={doc.id} className="flex items-center justify-between p-3 border rounded-md">
                    <div className="flex items-center space-x-3">
                      <FileText className="h-4 w-4 text-gray-500" />
                      <span className="font-medium">{doc.filename}</span>
                      <Badge variant={doc.status === 'completed' ? 'default' : 'secondary'}>
                        {doc.status}
                      </Badge>
                    </div>
                    <div className="text-sm text-gray-500">
                      {doc.chunks_created} chunks
                    </div>
                  </div>
                ))}
                {documents.length === 0 && (
                  <p className="text-gray-500 text-center py-8">No documents uploaded yet</p>
                )}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}