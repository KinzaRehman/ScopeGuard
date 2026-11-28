import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from './api.js'

const AuthContext = createContext(null)

export const MONEY_ROLES = ['org-admin', 'finance-lead']
export const COMMENT_ROLES = ['org-admin', 'finance-lead', 'pm', 'legal', 'external']
export const NOTE_ROLES = ['org-admin', 'finance-lead', 'pm', 'legal']

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    api.me()
      .then((u) => { if (!cancelled) setUser(u || null) })
      .catch(() => { if (!cancelled) setUser(null) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const login = useCallback(async (email, password) => {
    const data = await api.login(email, password)
    setUser(data.user)
    return data.user
  }, [])

  const logout = useCallback(async () => {
    try { await api.logout() } catch { /* already signed out */ }
    setUser(null)
  }, [])

  const value = useMemo(() => ({
    user,
    loading,
    login,
    logout,
    isSignedIn: !!user,
    isAdmin: user?.role === 'org-admin',
    canDoMoneyAction: !!user && MONEY_ROLES.includes(user.role),
    canComment: !!user && COMMENT_ROLES.includes(user.role),
    canCreateNote: !!user && NOTE_ROLES.includes(user.role),
    amountsRedacted: !!user && (user.role === 'viewer' || user.role === 'external'),
  }), [user, loading, login, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

export default AuthContext
