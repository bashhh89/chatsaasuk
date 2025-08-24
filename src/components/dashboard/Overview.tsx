import { useEffect, useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Bot, FileText, MessageSquare, DollarSign } from 'lucide-react'
import { supabase, teams } from '@/lib/supabase'

interface DashboardStats {
  totalChatbots: number
  totalDocuments: number
  totalConversations: number
  monthlyCost: number
}

export default function Overview() {
  const { user } = useAuth()
  const [stats, setStats] = useState<DashboardStats>({
    totalChatbots: 0,
    totalDocuments: 0,
    totalConversations: 0,
    monthlyCost: 0
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchStats = async () => {
      if (!user) return
      
      try {
        // Get user's first team properly via team_members table
        const { data: teamMember, error: teamError } = await teams.getUserFirstTeam(user.id)

        if (teamError || !teamMember?.teams) {
          console.log('No team found for user:', teamError)
          setStats({
            totalChatbots: 0,
            totalDocuments: 0,
            totalConversations: 0,
            monthlyCost: 0
          })
          return
        }

        const teamId = teamMember.teams.id

        // Fetch chatbots count
        const { count: chatbotsCount } = await supabase
          .from('chatbots')
          .select('*', { count: 'exact', head: true })
          .eq('team_id', teamId)

        // Fetch documents count
        const { count: documentsCount } = await supabase
          .from('kb_docs')
          .select('*', { count: 'exact', head: true })
          .eq('team_id', teamId)

        // Fetch conversations count for this month
        const startOfMonth = new Date()
        startOfMonth.setDate(1)
        startOfMonth.setHours(0, 0, 0, 0)
        
        const { count: conversationsCount } = await supabase
          .from('conversations')
          .select('*', { count: 'exact', head: true })
          .gte('created_at', startOfMonth.toISOString())
          .in('chatbot_id', 
            await supabase
              .from('chatbots')
              .select('id')
              .eq('team_id', teamId)
              .then(({ data }) => data?.map(c => c.id) || [])
          )

        // Calculate monthly API costs (sum of this month's usage)
        const { data: apiUsage } = await supabase
          .from('api_usage_tracking')
          .select('cost_usd')
          .gte('timestamp', startOfMonth.toISOString())
          .eq('team_id', teamId)

        const monthlyCost = apiUsage?.reduce((sum, usage) => sum + (usage.cost_usd || 0), 0) || 0

        setStats({
          totalChatbots: chatbotsCount || 0,
          totalDocuments: documentsCount || 0,
          totalConversations: conversationsCount || 0,
          monthlyCost: monthlyCost
        })
      } catch (error) {
        console.error('Failed to fetch stats:', error)
        // Fallback to zeros if there's an error
        setStats({
          totalChatbots: 0,
          totalDocuments: 0,
          totalConversations: 0,
          monthlyCost: 0
        })
      } finally {
        setLoading(false)
      }
    }

    fetchStats()
  }, [user])

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight">Dashboard Overview</h2>
        <p className="text-muted-foreground">
          Manage your multi-niche chatbot SaaS platform
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Chatbots</CardTitle>
            <Bot className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalChatbots}</div>
            <p className="text-xs text-muted-foreground">
              Active across all niches
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Documents Trained</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalDocuments}</div>
            <p className="text-xs text-muted-foreground">
              Knowledge base size
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Conversations</CardTitle>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalConversations}</div>
            <p className="text-xs text-muted-foreground">
              This month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Monthly Cost</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${stats.monthlyCost.toFixed(2)}</div>
            <p className="text-xs text-green-600">
              ✅ Using free models!
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <button className="w-full text-left p-3 rounded-md border border-gray-200 hover:bg-gray-50 transition-colors">
              <div className="font-medium">Create New Chatbot</div>
              <div className="text-sm text-gray-600">Set up a chatbot for a new niche</div>
            </button>
            <button className="w-full text-left p-3 rounded-md border border-gray-200 hover:bg-gray-50 transition-colors">
              <div className="font-medium">Upload Documents</div>
              <div className="text-sm text-gray-600">Train your chatbots with new content</div>
            </button>
            <button className="w-full text-left p-3 rounded-md border border-gray-200 hover:bg-gray-50 transition-colors">
              <div className="font-medium">Generate Embed Code</div>
              <div className="text-sm text-gray-600">Get code to add to client websites</div>
            </button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-center space-x-3">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <div className="text-sm">
                  <span className="font-medium">Real Estate Bot</span> answered 23 questions
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                <div className="text-sm">
                  <span className="font-medium">Legal Assistant</span> processed 5 documents
                </div>
              </div>
              <div className="flex items-center space-x-3">
                <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                <div className="text-sm">
                  <span className="font-medium">Healthcare Bot</span> scheduled 3 appointments
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}