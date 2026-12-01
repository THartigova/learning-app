import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from './api'

export type User = { id: number; email: string; name: string }

type AuthState = { 
    user: User | null
    loading: boolean
    login: (email: string, password: string) => Promise<void>
    register: (name: string, email: string, password: string) => Promise<void>
    logout: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
    const[user, setUser] = useState<User | null>(null)
    const[loading, setLoading] = useState(true)

    useEffect(() => {
        api<User>('/auth/me')
            .then(setUser)
            .catch(() => setUser(null))
            .finally(() => setLoading(false))
    }, [])

    const login = async (email: string, password: string) =>
        setUser(await api<User>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password })}))

    const register = async (name: string, email: string, password: string) =>
        setUser(await api<User>('/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password })}))

    const logout = async () => {
        await api('/auth/logout', { method: 'POST' })
        setUser(null)
    }

    return <AuthContext.Provider value={{ user, loading, login, register, logout }}>{children}</AuthContext.Provider>
}

export function useAuth() {
    const ctx = useContext(AuthContext)
    if (!ctx) throw new Error('useAuth musí být uvnitř AuthProvider')
    return ctx
}