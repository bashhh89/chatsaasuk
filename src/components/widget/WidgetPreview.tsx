/**
 * Widget Preview Component
 * Shows how the chat widget will look on client websites
 */

import React, { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card'
import { Button } from '../ui/button'
import { Badge } from '../ui/badge'
import { Copy, ExternalLink, Eye, Code } from 'lucide-react'
import ChatWidget from './ChatWidget'

interface WidgetPreviewProps {
  chatbotId: string
  teamId: string
  chatbotName?: string
  welcomeMessage?: string
  primaryColor?: string
  enableBooking?: boolean
  bookingUrl?: string
}

export default function WidgetPreview({
  chatbotId,
  teamId,
  chatbotName = 'AI Assistant',
  welcomeMessage = 'Hi! How can I help you today?',
  primaryColor = '#3B82F6',
  enableBooking = false,
  bookingUrl = ''
}: WidgetPreviewProps) {
  const [showPreview, setShowPreview] = useState(false)
  const [showCode, setShowCode] = useState(false)

  // Generate the embed code
  const embedCode = `<script 
  src="${window.location.origin}/widget.js"
  data-chatbot-id="${chatbotId}"
  data-team-id="${teamId}"
  data-api-url="${window.location.origin}"
  data-primary-color="${primaryColor}"
  data-welcome-message="${welcomeMessage}"
  data-placeholder="Type your message..."
  data-enable-booking="${enableBooking}"
  data-booking-url="${bookingUrl}"
  data-position="bottom-right"
  data-show-branding="true"
  data-auto-open="false">
</script>`

  const copyEmbedCode = () => {
    navigator.clipboard.writeText(embedCode)
    // In a real app, show a toast notification
    alert('Embed code copied to clipboard!')
  }

  const openDemo = () => {
    const demoUrl = `${window.location.origin}/demo?chatbot=${chatbotId}&team=${teamId}`
    window.open(demoUrl, '_blank')
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-semibold">Widget Preview</h3>
          <p className="text-sm text-gray-600">See how your chatbot will appear on client websites</p>
        </div>
        <div className="flex space-x-2">
          <Button
            onClick={() => setShowPreview(!showPreview)}
            variant="outline"
            size="sm"
            className="flex items-center gap-2"
          >
            <Eye className="h-4 w-4" />
            {showPreview ? 'Hide Preview' : 'Show Preview'}
          </Button>
          <Button
            onClick={() => setShowCode(!showCode)}
            variant="outline"
            size="sm"
            className="flex items-center gap-2"
          >
            <Code className="h-4 w-4" />
            {showCode ? 'Hide Code' : 'Show Code'}
          </Button>
          <Button
            onClick={openDemo}
            size="sm"
            className="flex items-center gap-2"
          >
            <ExternalLink className="h-4 w-4" />
            Open Demo
          </Button>
        </div>
      </div>

      {/* Widget Configuration Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Widget Configuration</CardTitle>
          <CardDescription>Current settings for your embeddable chatbot</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-gray-600">Chatbot</p>
              <p className="font-medium">{chatbotName}</p>
            </div>
            <div>
              <p className="text-gray-600">Primary Color</p>
              <div className="flex items-center gap-2">
                <div 
                  className="w-4 h-4 rounded border"
                  style={{ backgroundColor: primaryColor }}
                />
                <span className="font-medium">{primaryColor}</span>
              </div>
            </div>
            <div>
              <p className="text-gray-600">Booking</p>
              <Badge variant={enableBooking ? 'default' : 'outline'}>
                {enableBooking ? 'Enabled' : 'Disabled'}
              </Badge>
            </div>
            <div>
              <p className="text-gray-600">Position</p>
              <p className="font-medium">Bottom Right</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Live Preview */}
      {showPreview && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Live Preview</CardTitle>
            <CardDescription>
              Interactive preview of your chatbot widget
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="relative bg-gray-100 rounded-lg p-8 min-h-[400px]">
              {/* Simulated website content */}
              <div className="bg-white rounded shadow p-6 mb-4">
                <h4 className="font-semibold text-lg mb-2">Your Website Content</h4>
                <p className="text-gray-600 mb-4">
                  This simulates how the chatbot widget appears on your actual website. 
                  The widget floats in the bottom-right corner and doesn't interfere with your content.
                </p>
                <div className="bg-gray-50 p-4 rounded">
                  <p className="text-sm text-gray-500">
                    Your existing website layout remains unchanged. The chatbot widget 
                    appears as a floating button that visitors can click to start a conversation.
                  </p>
                </div>
              </div>

              {/* Widget Preview */}
              <div className="relative">
                <ChatWidget
                  chatbotId={chatbotId}
                  teamId={teamId}
                  welcomeMessage={welcomeMessage}
                  primaryColor={primaryColor}
                  enableBooking={enableBooking}
                  bookingUrl={bookingUrl}
                  minimized={true}
                  apiUrl={window.location.origin}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Embed Code */}
      {showCode && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Embed Code</CardTitle>
            <CardDescription>
              Copy this code and paste it before the closing &lt;/body&gt; tag on your website
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="bg-gray-900 text-gray-100 p-4 rounded-lg text-sm font-mono overflow-x-auto">
                <pre>{embedCode}</pre>
              </div>
              
              <div className="flex justify-between items-center">
                <p className="text-sm text-gray-600">
                  Simply paste this code into your website's HTML
                </p>
                <Button
                  onClick={copyEmbedCode}
                  size="sm"
                  className="flex items-center gap-2"
                >
                  <Copy className="h-4 w-4" />
                  Copy Code
                </Button>
              </div>

              {/* Installation Instructions */}
              <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg">
                <h5 className="font-medium text-blue-900 mb-2">Installation Instructions:</h5>
                <ol className="text-sm text-blue-800 space-y-1">
                  <li>1. Copy the embed code above</li>
                  <li>2. Open your website's HTML file or template</li>
                  <li>3. Paste the code just before the closing &lt;/body&gt; tag</li>
                  <li>4. Save and publish your website</li>
                  <li>5. The chatbot will appear automatically!</li>
                </ol>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Demo Link */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Test Your Widget</CardTitle>
          <CardDescription>
            Open the demo page to see exactly how your widget will work on a real website
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 mb-2">
                Demo URL: <code className="bg-gray-100 px-2 py-1 rounded text-xs">
                  {window.location.origin}/demo
                </code>
              </p>
              <p className="text-sm text-gray-500">
                This demo shows your chatbot on a sample plumbing company website
              </p>
            </div>
            <Button
              onClick={openDemo}
              className="flex items-center gap-2"
            >
              <ExternalLink className="h-4 w-4" />
              Open Demo
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}