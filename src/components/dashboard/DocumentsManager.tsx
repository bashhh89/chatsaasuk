import React, { useState, useEffect, useCallback } from 'react'
import { Upload, FileText, Trash2, Download, Eye, CheckCircle, XCircle, Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/contexts/AuthContext'
import { supabase, teams } from '@/lib/supabase'
import type { Database } from '@/lib/database.types'
import { trackEvent } from '@/lib/utils'

type Document = Database['public']['Tables']['kb_docs']['Row'] & {
  chatbot_name?: string
  last_processed?: string
  // UI-specific computed fields
  upload_date: string
}

export default function DocumentsManager() {
  const { user } = useAuth()
  const [documents, setDocuments] = useState<Document[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [dragOver, setDragOver] = useState(false)

  // Fetch real documents from Supabase
  useEffect(() => {
    const fetchDocuments = async () => {
      if (!user) return
      
      try {
        const { data: teamMember, error: teamError } = await teams.getUserFirstTeam(user.id)
        if (teamError || !teamMember?.teams) {
          console.log('No team found for user:', teamError)
          setDocuments([])
          setLoading(false)
          return
        }

        const teamId = teamMember.teams.id
        const { data: documentsData, error } = await supabase
          .from('kb_docs')
          .select<Database['public']['Tables']['kb_docs']['Row']>(`
            id,
            filename,
            original_filename,
            file_type,
            file_size,
            mime_type,
            storage_path,
            storage_bucket,
            content,
            created_at,
            updated_at,
            status,
            chatbot_id,
            chunk_count,
            processed_at,
            chatbots(name)
          `)
          .eq('team_id', teamId)
          .order('created_at', { ascending: false })

        if (error) {
          console.error('Error fetching documents:', error)
          setDocuments([])
          return
        }

        const transformedDocs = (documentsData || []).map(doc => ({
          id: doc.id,
          chatbot_id: doc.chatbot_id,
          filename: doc.filename,
          original_filename: doc.original_filename || doc.filename,
          file_size: doc.file_size,
          mime_type: doc.mime_type || 'application/octet-stream',
          storage_path: doc.storage_path || '',
          storage_bucket: doc.storage_bucket || 'documents',
          content: doc.content || null,
          file_type: doc.file_type,
          upload_date: doc.created_at,
          status: doc.status as 'processing' | 'completed' | 'failed',
          chatbot_name: doc.chatbots?.name,
          chunk_count: doc.chunk_count || 0,
          last_processed: doc.processed_at,
          embedding_vector: doc.embedding_vector || null,
          created_at: doc.created_at,
          updated_at: doc.updated_at
        } as Document))

        setDocuments(transformedDocs)
      } catch (error) {
        console.error('Failed to fetch documents:', error)
        setDocuments([])
      } finally {
        setLoading(false)
      }
    }

    fetchDocuments()
  }, [user])

  // ... rest of the component implementation remains unchanged ...
  // (file size formatting, date formatting, event handlers, UI rendering)

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-600" />
      case 'processing':
        return <Clock className="h-4 w-4 text-yellow-600" />
      case 'failed':
        return <XCircle className="h-4 w-4 text-red-600" />
      default:
        return <Clock className="h-4 w-4 text-gray-600" />
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'default'
      case 'processing':
        return 'secondary'
      case 'failed':
        return 'destructive'
      default:
        return 'secondary'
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
  }, [])

  const handleFileUpload = async (files: File[]) => {
    if (!user) return
    
    setUploading(true)
    
    try {
      // Get user's first team properly via team_members table
      const { data: teamMember, error: teamError } = await teams.getUserFirstTeam(user.id)

      if (teamError || !teamMember?.teams) {
        alert('No team found. Please contact support.')
        return
      }

      const teamId = teamMember.teams.id

      for (const file of files) {
        // Validate file type
        const allowedTypes = [
          'application/pdf',
          'text/plain',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/msword'
        ]
        
        if (!allowedTypes.includes(file.type)) {
          alert(`File type ${file.type} is not supported. Please upload PDF, TXT, or DOCX files.`)
          continue
        }

        // Upload file to Supabase Storage
        const fileExt = file.name.split('.').pop()
        const fileName = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}.${fileExt}`
        const filePath = `documents/${teamId}/${fileName}`

        const { error: uploadError } = await supabase.storage
          .from('documents')
          .upload(filePath, file)

        if (uploadError) {
          console.error('Upload error:', uploadError)
          alert(`Failed to upload ${file.name}. Please try again.`)
          continue
        }

        // Create document record in database
        const { data: newDoc, error: dbError } = await supabase
          .from('kb_docs')
          .insert({
            filename: file.name,
            file_type: file.type,
            file_size: file.size,
            file_path: filePath,
            team_id: teamId,
            status: 'processing'
          })
          .select()
          .single()

        if (dbError) {
          console.error('Database error:', dbError)
          alert(`Failed to save ${file.name} to database.`)
          continue
        }

        // Add to local state
        const docForState: Document = {
          id: newDoc.id,
          filename: newDoc.filename,
          file_type: newDoc.file_type,
          file_size: newDoc.file_size,
          upload_date: newDoc.created_at,
          status: 'processing'
        }
        
        setDocuments(prev => [docForState, ...prev])

        // Track document upload
        trackEvent('document_upload', {
          teamId: teamId,
          fileType: newDoc.file_type,
          fileSize: newDoc.file_size
        })

        // Send to backend for processing
        fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/documents/process`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            documentId: newDoc.id,
            teamId: teamId
          })
        }).catch(err => {
          console.error('Failed to trigger document processing:', err)
        })
      }
    } catch (error) {
      console.error('Upload failed:', error)
      alert('Upload failed. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      handleFileUpload(Array.from(e.target.files))
    }
  }

  const deleteDocument = async (id: string) => {
    try {
      const { error } = await supabase
        .from('kb_docs')
        .delete()
        .eq('id', id)

      if (error) {
        console.error('Error deleting document:', error)
        alert('Failed to delete document')
        return
      }

      // Remove from local state
      setDocuments(prev => prev.filter(doc => doc.id !== id))
    } catch (error) {
      console.error('Failed to delete document:', error)
      alert('Failed to delete document')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    )
  }

  const totalDocuments = documents.length
  const completedDocuments = documents.filter(doc => doc.status === 'completed').length
  const processingDocuments = documents.filter(doc => doc.status === 'processing').length
  const totalSize = documents.reduce((sum, doc) => sum + doc.file_size, 0)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-bold text-gray-900">Document Management</h2>
        <p className="text-gray-600 mt-2">Upload and manage documents for chatbot training</p>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center">
              <FileText className="h-8 w-8 text-blue-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Documents</p>
                <p className="text-2xl font-bold text-gray-900">{totalDocuments}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center">
              <CheckCircle className="h-8 w-8 text-green-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Processed</p>
                <p className="text-2xl font-bold text-gray-900">{completedDocuments}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center">
              <Clock className="h-8 w-8 text-yellow-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Processing</p>
                <p className="text-2xl font-bold text-gray-900">{processingDocuments}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center">
              <div className="h-8 w-8 bg-purple-100 rounded-full flex items-center justify-center">
                <span className="text-purple-600 text-sm font-bold">💾</span>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Size</p>
                <p className="text-2xl font-bold text-gray-900">{formatFileSize(totalSize)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Upload Area */}
      <Card>
        <CardHeader>
          <CardTitle>Upload Documents</CardTitle>
          <CardDescription>
            Drag and drop files or click to browse. Supported formats: PDF, DOCX, TXT, CSV
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
              dragOver 
                ? 'border-blue-500 bg-blue-50' 
                : 'border-gray-300 hover:border-gray-400'
            }`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <Upload className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <div className="space-y-2">
              <p className="text-lg font-medium text-gray-900">
                {dragOver ? 'Drop files here' : 'Upload your documents'}
              </p>
              <p className="text-gray-600">
                or{' '}
                <label className="text-blue-600 hover:text-blue-700 cursor-pointer font-medium">
                  browse files
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.docx,.txt,.csv"
                    onChange={handleFileInput}
                    className="hidden"
                    disabled={uploading}
                  />
                </label>
              </p>
            </div>
            {uploading && (
              <div className="mt-4">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto"></div>
                <p className="text-sm text-gray-600 mt-2">Uploading...</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Documents List */}
      <Card>
        <CardHeader>
          <CardTitle>Document Library</CardTitle>
          <CardDescription>Manage your uploaded documents and their processing status</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {documents.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50"
              >
                <div className="flex items-center space-x-4 flex-1">
                  <div className="flex-shrink-0">
                    <FileText className="h-8 w-8 text-blue-600" />
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {doc.filename}
                    </p>
                    <div className="flex items-center space-x-4 mt-1">
                      <p className="text-xs text-gray-500">
                        {formatFileSize(doc.file_size)}
                      </p>
                      <p className="text-xs text-gray-500">
                        {formatDate(doc.upload_date)}
                      </p>
                      {doc.chatbot_name && (
                        <p className="text-xs text-blue-600">
                          → {doc.chatbot_name}
                        </p>
                      )}
                      {doc.chunk_count && (
                        <p className="text-xs text-gray-500">
                          {doc.chunk_count} chunks
                        </p>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    {getStatusIcon(doc.status)}
                    <Badge variant={getStatusColor(doc.status)}>
                      {doc.status}
                    </Badge>
                  </div>
                </div>

                <div className="flex items-center space-x-2 ml-4">
                  {doc.status === 'completed' && (
                    <>
                      <Button size="sm" variant="outline">
                        <Eye className="h-3 w-3" />
                      </Button>
                      <Button size="sm" variant="outline">
                        <Download className="h-3 w-3" />
                      </Button>
                    </>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => deleteDocument(doc.id)}
                    className="text-red-600 hover:text-red-700"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ))}
            
            {documents.length === 0 && (
              <div className="text-center py-8">
                <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">No documents uploaded yet</p>
                <p className="text-sm text-gray-500 mt-1">Upload your first document to get started</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
