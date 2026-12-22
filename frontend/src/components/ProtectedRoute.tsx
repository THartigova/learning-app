import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../services/AuthContext'

export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div
        className="flex min-h-screen items-center justify-center p-6"
        style={{ background: 'var(--color-paper)', color: 'var(--color-muted)' }}
      >
        Načítání...
      </div>
    )
  }

  if (!user) {
    const target = `${location.pathname}${location.search}${location.hash}`
    return <Navigate to="/login" state={{ from: target }} replace />
  }

  return <>{children}</>
}