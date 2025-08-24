import { Routes, Route } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { ThemeToggle } from '@/components/ui/theme-toggle'
import Sidebar from './Sidebar'
import Overview from './dashboard/Overview'
import ChatbotsManager from './dashboard/ChatbotsManager'
import QivrTrainingInterface from './dashboard/QivrTrainingInterface'
import DocumentsManager from './dashboard/DocumentsManager'
import Analytics from './dashboard/Analytics'
import Settings from './dashboard/Settings'

export default function Dashboard() {
  const { user, profile } = useAuth()

  return (
    <div className="flex h-screen bg-gray-100 dark:bg-black">
      {/* Sidebar */}
      <Sidebar />
      
      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="bg-white dark:bg-black shadow-sm border-b border-gray-200 dark:border-gray-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between h-16">
              <div className="flex items-center">
                <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">
                  Multi-Niche Chatbot SaaS
                </h1>
              </div>
              <div className="flex items-center space-x-4">
                <ThemeToggle />
                <span className="text-sm text-gray-700 dark:text-gray-300">
                  Welcome, {profile?.full_name || user?.email}
                </span>
                <div className="h-8 w-8 bg-primary rounded-full flex items-center justify-center">
                  <span className="text-white text-sm font-medium">
                    {(profile?.full_name || user?.email || 'U')[0].toUpperCase()}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-x-hidden overflow-y-auto bg-gray-100 dark:bg-black">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <Routes>
              <Route path="/" element={<Overview />} />
              <Route path="/chatbots" element={<ChatbotsManager />} />
              <Route path="/qivr-training" element={<QivrTrainingInterface />} />
              <Route path="/documents" element={<DocumentsManager />} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/settings" element={<Settings />} />
            </Routes>
          </div>
        </main>
      </div>
    </div>
  )
}