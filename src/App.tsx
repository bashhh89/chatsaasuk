import { Routes, Route } from 'react-router-dom'
import { AuthProvider } from '@/contexts/AuthContext'
import { ThemeProvider } from '@/contexts/ThemeContext'
import Plausible from 'plausible-tracker'

const { trackPageview } = Plausible({
  domain: import.meta.env.VITE_PLAUSIBLE_DOMAIN,
  apiHost: import.meta.env.VITE_PLAUSIBLE_API_HOST
})

// Track initial pageview
trackPageview()
import Dashboard from '@/components/Dashboard'
import Login from '@/components/auth/Login'
import EmailVerification from '@/components/auth/EmailVerification'
import PasswordReset from '@/components/auth/PasswordReset'
import ProfileCompletion from '@/components/auth/ProfileCompletion'
import ProtectedRoute from '@/components/auth/ProtectedRoute'

function App() {
  return (
    <ThemeProvider defaultTheme="dark">
      <AuthProvider>
        <div className="min-h-screen bg-background">
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/verify-email" element={<EmailVerification />} />
            <Route path="/reset-password" element={<PasswordReset />} />
            <Route path="/complete-profile" element={
              <ProtectedRoute>
                <ProfileCompletion />
              </ProtectedRoute>
            } />
            <Route
              path="/*"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
          </Routes>
        </div>
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
