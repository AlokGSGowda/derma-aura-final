/**
 * Auth context.
 *
 * Provides the signed-in user from Supabase Auth and auth actions
 * to the whole app. Consume with `useAuth()`.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import {
  getCurrentUser,
  onAuthStateChange,
  signIn,
  signUp,
  signOut,
  requestPasswordReset,
  updatePassword,
  type AuthUser,
} from '@/services/auth'

const AuthContext = createContext<{
  user: AuthUser | null
  loading: boolean
  passwordRecovery: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string) => Promise<boolean>
  signOut: () => Promise<void>
  requestPasswordReset: (email: string) => Promise<void>
  updatePassword: (password: string) => Promise<void>
} | null>(null)

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [passwordRecovery, setPasswordRecovery] = useState(false)

  useEffect(() => {
    ;(async () => {
      const current = await getCurrentUser()
      setUser(current)
      setLoading(false)
    })()

    const sub = onAuthStateChange((u, event) => {
      setUser(u)
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true)
      setLoading(false)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const handleSignIn = async (email: string, password: string) => {
    await signIn({ email, password })
  }

  const handleSignUp = async (email: string, password: string) => {
    const data = await signUp({ email, password })
    return data.session !== null
  }

  const handleSignOut = async () => {
    await signOut()
  }

  const handleRequestPasswordReset = async (email: string) => {
    await requestPasswordReset(email)
  }

  const handleUpdatePassword = async (password: string) => {
    await updatePassword(password)
    setPasswordRecovery(false)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        passwordRecovery,
        signIn: handleSignIn,
        signUp: handleSignUp,
        signOut: handleSignOut,
        requestPasswordReset: handleRequestPasswordReset,
        updatePassword: handleUpdatePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
