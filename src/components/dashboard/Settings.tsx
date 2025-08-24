import React, { useState, useEffect } from 'react'
import { User, Key, Bell, CreditCard, Users, Settings as SettingsIcon, Save, AlertTriangle } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/contexts/AuthContext'

interface TeamMember {
  id: string
  email: string
  full_name: string
  role: 'owner' | 'admin' | 'member'
  status: 'active' | 'pending' | 'suspended'
  last_login: string
}

interface APIKey {
  id: string
  name: string
  key_preview: string
  created_at: string
  last_used: string
  status: 'active' | 'revoked'
}

export default function Settings() {
  const { user, profile, updateProfile } = useAuth()
  const [loading, setLoading] = useState(false)
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([])
  const [apiKeys, setApiKeys] = useState<APIKey[]>([])
  const [profileData, setProfileData] = useState({
    full_name: profile?.full_name || '',
    email: user?.email || ''
  })

  // Mock data for demo
  useEffect(() => {
    const mockTeamMembers: TeamMember[] = [
      {
        id: '1',
        email: user?.email || 'you@example.com',
        full_name: profile?.full_name || 'You',
        role: 'owner',
        status: 'active',
        last_login: '2024-02-05T10:30:00Z'
      },
      {
        id: '2',
        email: 'john@company.com',
        full_name: 'John Smith',
        role: 'admin',
        status: 'active',
        last_login: '2024-02-04T15:20:00Z'
      },
      {
        id: '3',
        email: 'sarah@company.com',
        full_name: 'Sarah Johnson',
        role: 'member',
        status: 'pending',
        last_login: ''
      }
    ]

    const mockApiKeys: APIKey[] = [
      {
        id: '1',
        name: 'Production API Key',
        key_preview: 'pk_live_••••••••••••1234',
        created_at: '2024-01-15T10:00:00Z',
        last_used: '2024-02-05T09:45:00Z',
        status: 'active'
      },
      {
        id: '2',
        name: 'Development API Key',
        key_preview: 'pk_test_••••••••••••5678',
        created_at: '2024-01-20T14:30:00Z',
        last_used: '2024-02-03T16:20:00Z',
        status: 'active'
      }
    ]

    setTeamMembers(mockTeamMembers)
    setApiKeys(mockApiKeys)
  }, [user, profile])

  const handleProfileUpdate = async () => {
    setLoading(true)
    try {
      await updateProfile(profileData)
      // Show success notification
      alert('Profile updated successfully!')
    } catch (error) {
      alert('Failed to update profile')
    } finally {
      setLoading(false)
    }
  }

  const inviteTeamMember = () => {
    const email = prompt('Enter email address to invite:')
    if (email) {
      const newMember: TeamMember = {
        id: Date.now().toString(),
        email,
        full_name: email.split('@')[0],
        role: 'member',
        status: 'pending',
        last_login: ''
      }
      setTeamMembers(prev => [...prev, newMember])
    }
  }

  const createApiKey = () => {
    const name = prompt('Enter API key name:')
    if (name) {
      const newKey: APIKey = {
        id: Date.now().toString(),
        name,
        key_preview: `pk_••••••••••••${Math.random().toString(36).substr(2, 4)}`,
        created_at: new Date().toISOString(),
        last_used: '',
        status: 'active'
      }
      setApiKeys(prev => [...prev, newKey])
    }
  }

  const revokeApiKey = (id: string) => {
    if (confirm('Are you sure you want to revoke this API key?')) {
      setApiKeys(prev => prev.map(key => 
        key.id === id ? { ...key, status: 'revoked' as const } : key
      ))
    }
  }

  const formatDate = (dateString: string) => {
    if (!dateString) return 'Never'
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'owner': return 'default'
      case 'admin': return 'secondary'
      case 'member': return 'outline'
      default: return 'outline'
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'default'
      case 'pending': return 'secondary'
      case 'suspended': return 'destructive'
      case 'revoked': return 'destructive'
      default: return 'outline'
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-3xl font-bold text-gray-900">Settings</h2>
        <p className="text-gray-600 mt-2">Manage your account, team, and system preferences</p>
      </div>

      <Tabs defaultValue="profile" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="team">Team</TabsTrigger>
          <TabsTrigger value="api">API Keys</TabsTrigger>
          <TabsTrigger value="billing">Billing</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
        </TabsList>

        {/* Profile Settings */}
        <TabsContent value="profile" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Profile Information
              </CardTitle>
              <CardDescription>
                Update your personal information and account details
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={profileData.full_name}
                    onChange={(e) => setProfileData(prev => ({ ...prev, full_name: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={profileData.email}
                    disabled
                    className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50 text-gray-500"
                  />
                </div>
              </div>
              
              <Button onClick={handleProfileUpdate} disabled={loading} className="flex items-center gap-2">
                <Save className="h-4 w-4" />
                {loading ? 'Saving...' : 'Save Changes'}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Team Management */}
        <TabsContent value="team" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Team Members
                  </CardTitle>
                  <CardDescription>
                    Manage team access and permissions
                  </CardDescription>
                </div>
                <Button onClick={inviteTeamMember}>
                  Invite Member
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {teamMembers.map((member) => (
                  <div key={member.id} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                    <div className="flex items-center space-x-4">
                      <div className="h-10 w-10 bg-blue-100 rounded-full flex items-center justify-center">
                        <span className="text-blue-600 font-medium">
                          {member.full_name[0].toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{member.full_name}</p>
                        <p className="text-sm text-gray-600">{member.email}</p>
                        <p className="text-xs text-gray-500">
                          Last login: {formatDate(member.last_login)}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-3">
                      <Badge variant={getRoleColor(member.role)}>
                        {member.role}
                      </Badge>
                      <Badge variant={getStatusColor(member.status)}>
                        {member.status}
                      </Badge>
                      {member.role !== 'owner' && (
                        <Button size="sm" variant="outline">
                          Manage
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* API Keys */}
        <TabsContent value="api" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Key className="h-5 w-5" />
                    API Keys
                  </CardTitle>
                  <CardDescription>
                    Manage API keys for integrating with external systems
                  </CardDescription>
                </div>
                <Button onClick={createApiKey}>
                  Create API Key
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {apiKeys.map((apiKey) => (
                  <div key={apiKey.id} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                    <div className="flex items-center space-x-4">
                      <div className="h-10 w-10 bg-green-100 rounded-lg flex items-center justify-center">
                        <Key className="h-6 w-6 text-green-600" />
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{apiKey.name}</p>
                        <p className="text-sm font-mono text-gray-600">{apiKey.key_preview}</p>
                        <p className="text-xs text-gray-500">
                          Created: {formatDate(apiKey.created_at)} • 
                          Last used: {formatDate(apiKey.last_used)}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-3">
                      <Badge variant={getStatusColor(apiKey.status)}>
                        {apiKey.status}
                      </Badge>
                      {apiKey.status === 'active' && (
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => revokeApiKey(apiKey.id)}
                          className="text-red-600 hover:text-red-700"
                        >
                          Revoke
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Billing */}
        <TabsContent value="billing" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-5 w-5" />
                Billing & Subscription
              </CardTitle>
              <CardDescription>
                Manage your subscription and billing information
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {/* Current Plan */}
                <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-semibold text-blue-900">Professional Plan</h3>
                      <p className="text-blue-700">$99/month • Up to 10,000 messages</p>
                      <p className="text-sm text-blue-600 mt-1">
                        Next billing: March 5, 2024
                      </p>
                    </div>
                    <Badge>Active</Badge>
                  </div>
                </div>

                {/* Usage */}
                <div>
                  <h4 className="font-medium text-gray-900 mb-3">Current Usage</h4>
                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-sm">
                        <span>Messages this month</span>
                        <span>6,814 / 10,000</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                        <div className="bg-blue-600 h-2 rounded-full" style={{ width: '68%' }}></div>
                      </div>
                    </div>
                    
                    <div>
                      <div className="flex justify-between text-sm">
                        <span>API costs this month</span>
                        <span>$45.67</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex space-x-3">
                  <Button variant="outline">Change Plan</Button>
                  <Button variant="outline">Update Payment Method</Button>
                  <Button variant="outline">Download Invoice</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notifications */}
        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5" />
                Notification Preferences
              </CardTitle>
              <CardDescription>
                Configure how and when you want to receive notifications
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {/* Email Notifications */}
                <div>
                  <h4 className="font-medium text-gray-900 mb-3">Email Notifications</h4>
                  <div className="space-y-3">
                    {[
                      { id: 'usage_alerts', label: 'Usage limit alerts', description: 'When you approach your monthly limits' },
                      { id: 'billing_updates', label: 'Billing updates', description: 'Payment confirmations and invoices' },
                      { id: 'system_updates', label: 'System updates', description: 'New features and maintenance notifications' },
                      { id: 'security_alerts', label: 'Security alerts', description: 'Login attempts and API key changes' }
                    ].map((notification) => (
                      <div key={notification.id} className="flex items-center justify-between">
                        <div>
                          <p className="font-medium text-gray-900">{notification.label}</p>
                          <p className="text-sm text-gray-600">{notification.description}</p>
                        </div>
                        <input
                          type="checkbox"
                          defaultChecked
                          className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Alert Thresholds */}
                <div>
                  <h4 className="font-medium text-gray-900 mb-3">Alert Thresholds</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Usage Warning (%)
                      </label>
                      <input
                        type="number"
                        defaultValue={80}
                        min={1}
                        max={100}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Monthly Cost Alert ($)
                      </label>
                      <input
                        type="number"
                        defaultValue={100}
                        min={1}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                </div>

                <Button>Save Notification Settings</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}