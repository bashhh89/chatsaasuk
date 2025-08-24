/**
 * Embeddable Chat Widget Component
 * This is the actual chat interface that clients embed on their websites
 */

import React, { useState, useEffect, useRef } from 'react'
import { Send, X, Minimize2, MessageCircle, Phone, ExternalLink } from 'lucide-react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'

interface Message {
  id: string
  content: string
  role: 'user' | 'assistant'
  timestamp: Date
}

interface ChatWidgetProps {
  // Required props
  chatbotId: string
  teamId: string
  
  // Customization props
  welcomeMessage?: string
  placeholder?: string
  primaryColor?: string
  position?: 'bottom-right' | 'bottom-left'
  showBranding?: boolean
  enableBooking?: boolean
  bookingUrl?: string
  
  // Behavior props
  autoOpen?: boolean
  minimized?: boolean
  apiUrl?: string
  
  // Event handlers
  onMessage?: (message: Message) => void
  onBookingClick?: () => void
}

export default function ChatWidget({
  chatbotId,
  teamId,
  welcomeMessage = "Hi! How can I help you today?",
  placeholder = "Type your message...",
  primaryColor = "#3B82F6",
  position = "bottom-right",
  showBranding = true,
  enableBooking = false,
  bookingUrl,
  autoOpen = false,
  minimized = true,
  apiUrl = "http://localhost:3001",
  onMessage,
  onBookingClick
}: ChatWidgetProps) {
  const [isOpen, setIsOpen] = useState(!minimized || autoOpen)
  const [isMinimized, setIsMinimized] = useState(minimized && !autoOpen)
  const [messages, setMessages] = useState<Message[]>([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [hasError, setHasError] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Initialize with welcome message
  useEffect(() => {
    if (welcomeMessage) {
      const welcomeMsg: Message = {
        id: 'welcome',
        content: welcomeMessage,
        role: 'assistant',
        timestamp: new Date()
      }
      setMessages([welcomeMsg])
    }
  }, [welcomeMessage])

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const sendMessage = async () => {
    if (!inputValue.trim() || isLoading) return

    const userMessage: Message = {
      id: Date.now().toString(),
      content: inputValue.trim(),
      role: 'user',
      timestamp: new Date()
    }

    setMessages(prev => [...prev, userMessage])
    setInputValue('')
    setIsLoading(true)
    setHasError(false)

    // Call onMessage callback if provided
    if (onMessage) {
      onMessage(userMessage)
    }

    try {
      const response = await fetch(`${apiUrl}/api/teams/${teamId}/chatbots/${chatbotId}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messages: messages.concat(userMessage).map(msg => ({
            role: msg.role,
            content: msg.content
          }))
        })
      })

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`)
      }

      const data = await response.json()
      const assistantContent = data.choices?.[0]?.message?.content || "I'm sorry, I couldn't process your request."

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        content: assistantContent,
        role: 'assistant',
        timestamp: new Date()
      }

      setMessages(prev => [...prev, assistantMessage])

      // Call onMessage callback for assistant response
      if (onMessage) {
        onMessage(assistantMessage)
      }

    } catch (error) {
      console.error('Chat error:', error)
      setHasError(true)
      
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        content: "I'm sorry, I'm having trouble connecting right now. Please try again in a moment.",
        role: 'assistant',
        timestamp: new Date()
      }
      
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  const toggleChat = () => {
    setIsOpen(!isOpen)
    setIsMinimized(!isOpen)
  }

  const handleBooking = () => {
    if (onBookingClick) {
      onBookingClick()
    } else if (bookingUrl) {
      window.open(bookingUrl, '_blank')
    }
  }

  const positionClasses = {
    'bottom-right': 'bottom-4 right-4',
    'bottom-left': 'bottom-4 left-4'
  }

  return (
    <div 
      className={`fixed ${positionClasses[position]} z-50 transition-all duration-300`}
      style={{ ['--primary-color' as any]: primaryColor }}
    >
      {/* Chat Button (when minimized) */}
      {isMinimized && (
        <Button
          onClick={toggleChat}
          className="w-14 h-14 rounded-full shadow-lg hover:shadow-xl transition-all duration-300"
          style={{ backgroundColor: primaryColor }}
        >
          <MessageCircle className="h-6 w-6 text-white" />
        </Button>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div className="bg-white rounded-lg shadow-2xl border border-gray-200 w-80 h-96 flex flex-col overflow-hidden">
          {/* Header */}
          <div 
            className="p-4 text-white flex justify-between items-center"
            style={{ backgroundColor: primaryColor }}
          >
            <div>
              <h3 className="font-semibold text-sm">Chat Support</h3>
              <p className="text-xs opacity-90">We're here to help!</p>
            </div>
            <div className="flex space-x-2">
              {enableBooking && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleBooking}
                  className="text-white hover:bg-white/20 p-1 h-auto"
                  title="Schedule a call"
                >
                  <Phone className="h-4 w-4" />
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                onClick={toggleChat}
                className="text-white hover:bg-white/20 p-1 h-auto"
              >
                <Minimize2 className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setIsOpen(false)}
                className="text-white hover:bg-white/20 p-1 h-auto"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-xs p-3 rounded-lg text-sm ${
                    message.role === 'user'
                      ? 'text-white'
                      : 'bg-gray-100 text-gray-800'
                  }`}
                  style={message.role === 'user' ? { backgroundColor: primaryColor } : {}}
                >
                  {message.content}
                </div>
              </div>
            ))}
            
            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-gray-100 p-3 rounded-lg text-sm text-gray-800">
                  <div className="flex space-x-1">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  </div>
                </div>
              </div>
            )}
            
            {hasError && (
              <div className="text-center">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={sendMessage}
                  className="text-xs"
                >
                  Retry
                </Button>
              </div>
            )}
            
            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="p-4 border-t border-gray-200">
            <div className="flex space-x-2">
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder={placeholder}
                disabled={isLoading}
                className="flex-1 text-sm"
              />
              <Button
                onClick={sendMessage}
                disabled={!inputValue.trim() || isLoading}
                size="sm"
                style={{ backgroundColor: primaryColor }}
                className="text-white hover:opacity-90"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
            
            {/* Branding */}
            {showBranding && (
              <div className="mt-2 text-center">
                <p className="text-xs text-gray-500">
                  Powered by{' '}
                  <a 
                    href="https://chatbot-saas.com" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:underline"
                  >
                    ChatBot SaaS
                  </a>
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}