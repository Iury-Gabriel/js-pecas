"use client"

import { createContext, useContext, useState, useEffect, ReactNode } from "react"
import { useRouter, usePathname } from "next/navigation"
import { User, UserRole } from "./domain-data"
import { authLogin, normalizeAvatarUrl, sendPresenceKeepalive, updatePresence } from "./api"
import { DEFAULT_ROLE_PERMISSIONS, type RolePermissionSet } from "./role-permissions"

const AUTH_USER_KEY = "jspecas_user"
const AUTH_TOKEN_KEY = "jspecas_access_token"

interface AuthContextType {
  user: User | null
  accessToken: string | null
  isLoading: boolean
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>
  logout: () => void
  permissions: RolePermissionSet | null
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

function clearStored() {
  if (typeof window === "undefined") return
  localStorage.removeItem(AUTH_USER_KEY)
  localStorage.removeItem(AUTH_TOKEN_KEY)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    const savedUser = localStorage.getItem(AUTH_USER_KEY)
    const token = localStorage.getItem(AUTH_TOKEN_KEY)
    if (savedUser && token) {
      try {
        setUser({ ...(JSON.parse(savedUser) as User) })
        setAccessToken(token)
      } catch {
        clearStored()
      }
    }
    setIsLoading(false)
  }, [])

  useEffect(() => {
    const publicRoutes = ["/login"]
    if (!isLoading && (!user || !accessToken) && !publicRoutes.includes(pathname)) {
      clearStored()
      router.replace("/login")
    }
  }, [user, accessToken, isLoading, pathname, router])

  useEffect(() => {
    if (!user?.id || !accessToken || typeof window === "undefined") return
    void updatePresence(user.id, "online").catch(() => {})
    const onHide = () => sendPresenceKeepalive("offline")
    window.addEventListener("pagehide", onHide)
    return () => window.removeEventListener("pagehide", onHide)
  }, [accessToken, user?.id])

  const login = async (email: string, password: string) => {
    try {
      const result = await authLogin(email, password)
      const loggedUser = { ...(result.user as User), avatar: normalizeAvatarUrl(result.user.avatar) }
      setUser(loggedUser)
      setAccessToken(result.accessToken)
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(loggedUser))
      localStorage.setItem(AUTH_TOKEN_KEY, result.accessToken)
      return { success: true }
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : "Falha ao autenticar" }
    }
  }

  const logout = () => {
    if (user?.id) sendPresenceKeepalive("offline")
    setUser(null)
    setAccessToken(null)
    clearStored()
    router.replace("/login")
  }

  const permissions = user ? DEFAULT_ROLE_PERMISSIONS[user.role] || null : null

  return (
    <AuthContext.Provider value={{ user, accessToken, isLoading, login, logout, permissions }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) throw new Error("useAuth must be used within an AuthProvider")
  return context
}

export const roleLabels: Record<UserRole, string> = {
  admin: "Administrador",
  gestor: "Gestor Comercial",
  coordenador: "Supervisor",
  auxiliar: "Vendedor",
  assistente: "Vendedor",
}

export const roleColors: Record<UserRole, string> = {
  admin: "bg-red-700 text-white",
  gestor: "bg-red-700 text-white",
  coordenador: "bg-blue-500 text-white",
  auxiliar: "bg-emerald-500 text-white",
  assistente: "bg-slate-500 text-white",
}
