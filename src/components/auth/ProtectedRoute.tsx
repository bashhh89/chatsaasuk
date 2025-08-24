import { useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth, useProfileCompletion } from '@/contexts/AuthContext'

interface ProtectedRouteProps {
  children: React.ReactNode
  requireCompleteProfile?: boolean
}

export default function ProtectedRoute({ 
  children, 
  requireCompleteProfile = true 
}: ProtectedRouteProps) {
  const { user, loading } = useAuth()
  const { isComplete } = useProfileCompletion()
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    if (!loading && !user) {
      navigate('/login')
      return
    }

    // Check if user email is verified
    if (user && !user.email_confirmed_at && location.pathname !== '/verify-email') {
      navigate('/verify-email')
      return
    }

    // Check if profile completion is required
    if (user && user.email_confirmed_at && requireCompleteProfile && !isComplete && location.pathname !== '/complete-profile') {
      navigate('/complete-profile')
      return
    }
  }, [user, loading, navigate, isComplete, requireCompleteProfile, location.pathname])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return null
  }

  // Allow access to verification and profile completion pages even with incomplete profile
  if (!requireCompleteProfile || isComplete || location.pathname === '/verify-email' || location.pathname === '/complete-profile') {
    return <>{children}</>
  }

  return null
}