import React, { useState, useEffect } from 'react'
import { TrendingUp, DollarSign, MessageSquare, Users, Calendar, BarChart3 } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/contexts/AuthContext'
import { supabase, teams } from '@/lib/supabase'

interface UsageData {
  date: string
  messages: number
  api_cost: number
  revenue: number
  customers: number
}

interface ChatbotAnalytics {
  id: string
  name: string
  messages: number
  cost: number
  revenue: number
  profit_margin: number
}

export default function Analytics() {
  const { user } = useAuth()
  const [timeRange, setTimeRange] = useState('30d')
  const [loading, setLoading] = useState(true)
  const [usageData, setUsageData] = useState<UsageData[]>([])
  const [chatbotAnalytics, setChatbotAnalytics] = useState<ChatbotAnalytics[]>([])

  // Fetch real analytics data from Supabase
  useEffect(() => {
    const fetchAnalytics = async () => {
      if (!user) return
      
      try {
        // Get user's first team properly via team_members table
        const { data: teamMember, error: teamError } = await teams.getUserFirstTeam(user.id)

        if (teamError || !teamMember?.teams) {
          console.log('No team found for user:', teamError)
          setUsageData([])
          setChatbotAnalytics([])
          setLoading(false)
          return
        }

        const teamId = teamMember.teams.id

        // Calculate date range
        const days = parseInt(timeRange.replace('d', ''))
        const startDate = new Date()
        startDate.setDate(startDate.getDate() - days)

        // Fetch API usage data
        const { data: apiUsage, error: apiError } = await supabase
          .from('api_usage_tracking')
          .select('*')
          .eq('team_id', teamId)
          .gte('timestamp', startDate.toISOString())
          .order('timestamp', { ascending: true })

        if (apiError) {
          console.error('Error fetching API usage:', apiError)
        }

        // Fetch conversations data
        const { data: conversations, error: convError } = await supabase
          .from('conversations')
          .select(`
            created_at,
            chatbot_id,
            chatbots(name, team_id)
          `)
          .gte('created_at', startDate.toISOString())
          .eq('chatbots.team_id', teamId)

        if (convError) {
          console.error('Error fetching conversations:', convError)
        }

        // Process data by day
        const dailyData: { [key: string]: UsageData } = {}
        
        // Initialize all days in range
        for (let i = 0; i < days; i++) {
          const date = new Date()
          date.setDate(date.getDate() - (days - 1 - i))
          const dateStr = date.toISOString().split('T')[0]
          
          dailyData[dateStr] = {
            date: dateStr,
            messages: 0,
            api_cost: 0,
            revenue: 0, // This would come from subscription billing
            customers: 0
          }
        }

        // Aggregate API costs by day
        (apiUsage || []).forEach(usage => {
          const date = usage.timestamp.split('T')[0]
          if (dailyData[date]) {
            dailyData[date].api_cost += usage.cost_usd || 0
          }
        })

        // Aggregate messages by day
        (conversations || []).forEach(conv => {
          const date = conv.created_at.split('T')[0]
          if (dailyData[date]) {
            dailyData[date].messages += 1
          }
        })

        // Convert to array
        const usageArray = Object.values(dailyData)
        setUsageData(usageArray)

        // Fetch chatbot analytics
        const { data: chatbots, error: chatbotError } = await supabase
          .from('chatbots')
          .select(`
            id,
            name,
            conversations(count)
          `)
          .eq('team_id', teamId)

        if (chatbotError) {
          console.error('Error fetching chatbots:', chatbotError)
        }

        // Calculate chatbot analytics
        const chatbotAnalyticsData = await Promise.all(
          (chatbots || []).map(async (chatbot) => {
            // Get message count for this period
            const { count: messageCount } = await supabase
              .from('conversations')
              .select('*', { count: 'exact', head: true })
              .eq('chatbot_id', chatbot.id)
              .gte('created_at', startDate.toISOString())

            // Get API costs for this chatbot (would need chatbot_id in api_usage_tracking)
            const cost = 0 // For now, using free models
            const revenue = messageCount * 0.05 // Example: $0.05 per message
            const profitMargin = revenue > 0 ? ((revenue - cost) / revenue) * 100 : 0

            return {
              id: chatbot.id,
              name: chatbot.name,
              messages: messageCount || 0,
              cost,
              revenue,
              profit_margin: profitMargin
            }
          })
        )

        setChatbotAnalytics(chatbotAnalyticsData)
      } catch (error) {
        console.error('Failed to fetch analytics:', error)
        setUsageData([])
        setChatbotAnalytics([])
      } finally {
        setLoading(false)
      }
    }

    fetchAnalytics()
  }, [user, timeRange])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    )
  }

  // Calculate totals
  const totalMessages = usageData.reduce((sum, day) => sum + day.messages, 0)
  const totalApiCost = usageData.reduce((sum, day) => sum + day.api_cost, 0)
  const totalRevenue = usageData.reduce((sum, day) => sum + day.revenue, 0)
  const totalProfit = totalRevenue - totalApiCost
  const profitMargin = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0

  const averageMessages = Math.floor(totalMessages / usageData.length)
  const averageCostPerMessage = totalMessages > 0 ? totalApiCost / totalMessages : 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-bold text-gray-900">Analytics & Cost Tracking</h2>
          <p className="text-gray-600 mt-2">Monitor usage, costs, and profitability metrics</p>
        </div>
        <div className="flex space-x-2">
          {['7d', '30d', '90d'].map((range) => (
            <Button
              key={range}
              variant={timeRange === range ? 'default' : 'outline'}
              size="sm"
              onClick={() => setTimeRange(range)}
            >
              {range}
            </Button>
          ))}
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center">
              <MessageSquare className="h-8 w-8 text-blue-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Messages</p>
                <p className="text-2xl font-bold text-gray-900">{totalMessages.toLocaleString()}</p>
                <p className="text-xs text-gray-500 mt-1">
                  Avg: {averageMessages.toLocaleString()}/day
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center">
              <DollarSign className="h-8 w-8 text-red-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">API Costs</p>
                <p className="text-2xl font-bold text-gray-900">${totalApiCost.toFixed(2)}</p>
                <p className="text-xs text-gray-500 mt-1">
                  ${averageCostPerMessage.toFixed(4)}/msg
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center">
              <TrendingUp className="h-8 w-8 text-green-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Revenue</p>
                <p className="text-2xl font-bold text-gray-900">${totalRevenue.toFixed(2)}</p>
                <p className="text-xs text-gray-500 mt-1">
                  ${(totalRevenue / usageData.length).toFixed(2)}/day avg
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center">
              <BarChart3 className="h-8 w-8 text-purple-600" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Profit Margin</p>
                <p className="text-2xl font-bold text-gray-900">{profitMargin.toFixed(1)}%</p>
                <p className="text-xs text-green-600 mt-1">
                  +${totalProfit.toFixed(2)} profit
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Revenue vs Costs Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Revenue vs API Costs</CardTitle>
          <CardDescription>Daily breakdown showing profitability trends</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Simple bar chart representation */}
            <div className="grid grid-cols-7 gap-2 text-center">
              {usageData.slice(-7).map((day, index) => {
                const maxValue = Math.max(...usageData.map(d => Math.max(d.revenue, d.api_cost)))
                const revenueHeight = (day.revenue / maxValue) * 100
                const costHeight = (day.api_cost / maxValue) * 100
                
                return (
                  <div key={index} className="space-y-2">
                    <div className="h-32 flex flex-col justify-end space-y-1">
                      <div 
                        className="bg-green-500 rounded-t"
                        style={{ height: `${revenueHeight}%` }}
                        title={`Revenue: $${day.revenue.toFixed(2)}`}
                      ></div>
                      <div 
                        className="bg-red-500 rounded-t"
                        style={{ height: `${costHeight}%` }}
                        title={`Cost: $${day.api_cost.toFixed(2)}`}
                      ></div>
                    </div>
                    <div className="text-xs text-gray-600">
                      {new Date(day.date).toLocaleDateString('en-US', { weekday: 'short' })}
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="flex justify-center space-x-6 text-sm">
              <div className="flex items-center">
                <div className="w-3 h-3 bg-green-500 rounded mr-2"></div>
                Revenue
              </div>
              <div className="flex items-center">
                <div className="w-3 h-3 bg-red-500 rounded mr-2"></div>
                API Costs
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Chatbot Performance */}
      <Card>
        <CardHeader>
          <CardTitle>Chatbot Performance</CardTitle>
          <CardDescription>Individual chatbot usage and profitability analysis</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {chatbotAnalytics.map((bot) => (
              <div key={bot.id} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                <div className="flex items-center space-x-4">
                  <div className="h-10 w-10 bg-blue-100 rounded-lg flex items-center justify-center">
                    <MessageSquare className="h-6 w-6 text-blue-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900">{bot.name}</p>
                    <p className="text-sm text-gray-600">{bot.messages.toLocaleString()} messages</p>
                  </div>
                </div>
                
                <div className="flex items-center space-x-6">
                  <div className="text-right">
                    <p className="text-sm font-medium text-gray-900">
                      ${bot.cost.toFixed(2)}
                    </p>
                    <p className="text-xs text-gray-500">API Cost</p>
                  </div>
                  
                  <div className="text-right">
                    <p className="text-sm font-medium text-gray-900">
                      ${bot.revenue.toFixed(2)}
                    </p>
                    <p className="text-xs text-gray-500">Revenue</p>
                  </div>
                  
                  <div className="text-right">
                    <Badge 
                      variant={bot.profit_margin > 70 ? 'default' : bot.profit_margin > 50 ? 'secondary' : 'destructive'}
                    >
                      {bot.profit_margin.toFixed(1)}% margin
                    </Badge>
                    <p className="text-xs text-gray-500 mt-1">
                      ${(bot.revenue - bot.cost).toFixed(2)} profit
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Usage Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Cost Optimization</CardTitle>
            <CardDescription>Recommendations to improve profitability</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-start space-x-3">
                <div className="w-2 h-2 bg-green-500 rounded-full mt-2"></div>
                <div>
                  <p className="font-medium text-gray-900">Model Optimization</p>
                  <p className="text-sm text-gray-600">
                    Consider using more cost-effective models for simple queries
                  </p>
                </div>
              </div>
              
              <div className="flex items-start space-x-3">
                <div className="w-2 h-2 bg-blue-500 rounded-full mt-2"></div>
                <div>
                  <p className="font-medium text-gray-900">Response Caching</p>
                  <p className="text-sm text-gray-600">
                    Implement caching for frequently asked questions
                  </p>
                </div>
              </div>
              
              <div className="flex items-start space-x-3">
                <div className="w-2 h-2 bg-purple-500 rounded-full mt-2"></div>
                <div>
                  <p className="font-medium text-gray-900">Usage Monitoring</p>
                  <p className="text-sm text-gray-600">
                    Set up alerts for unusual usage spikes
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Key Performance Indicators</CardTitle>
            <CardDescription>Important metrics to monitor</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-gray-700">Avg Cost per Message</span>
                <span className="text-sm font-bold">${averageCostPerMessage.toFixed(4)}</span>
              </div>
              
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-gray-700">Revenue per Message</span>
                <span className="text-sm font-bold">${(totalRevenue / totalMessages).toFixed(4)}</span>
              </div>
              
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-gray-700">Monthly Recurring Revenue</span>
                <span className="text-sm font-bold">${(totalRevenue * 30 / usageData.length).toFixed(2)}</span>
              </div>
              
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-gray-700">Cost Efficiency Ratio</span>
                <span className="text-sm font-bold">{(totalRevenue / totalApiCost).toFixed(2)}x</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}