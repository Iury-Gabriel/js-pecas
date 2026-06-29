"use client"

import type { User, Notification } from "@/lib/domain-data"

function resolveBaseUrl() {
  if (process.env.NEXT_PUBLIC_BACKEND_URL) return process.env.NEXT_PUBLIC_BACKEND_URL
  if (typeof window !== "undefined") return `${window.location.protocol}//${window.location.hostname}:4000`
  return "http://localhost:4000"
}

const BASE_URL = resolveBaseUrl()
const AUTH_TOKEN_STORAGE_KEY = "jspecas_access_token"

export function normalizeAvatarUrl(avatar: string | null | undefined): string | null {
  if (!avatar) return null
  if (avatar.startsWith("data:image/")) return avatar
  if (avatar.startsWith(BASE_URL)) return avatar
  if (avatar.startsWith("/uploads/")) return `${BASE_URL}${avatar}`
  return avatar
}

export function getStoredAuthToken() {
  if (typeof window === "undefined") return null
  return localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)
}

export function clearApiCache() {
  /* no-op: cache removido na versão enxuta */
}

type RequestOptions = { method?: "GET" | "POST" | "PATCH" | "DELETE"; body?: unknown }

async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" }
  const token = getStoredAuthToken()
  if (token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(`${BASE_URL}${path}`, {
    method: options.method || "GET",
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  })

  if (!response.ok) {
    if (response.status === 401 && path !== "/api/auth/login" && typeof window !== "undefined") {
      localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY)
      if (window.location.pathname !== "/login") window.location.replace("/login")
    }
    let message = `Erro ${response.status}`
    try {
      const payload = (await response.json()) as { message?: string }
      if (payload?.message) message = payload.message
    } catch {
      /* no-op */
    }
    throw new Error(message)
  }
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

export type AuthUser = User

export async function authLogin(email: string, password: string) {
  return apiRequest<{
    user: AuthUser
    accessToken: string
    tokenType: "Bearer"
    expiresAt: string
    generatedAt: string
    expiresInDays: number
  }>("/api/auth/login", { method: "POST", body: { email, password } })
}

export async function updatePresence(_requesterId: string, status: "online" | "offline" = "online") {
  return apiRequest<User>("/api/auth/presence", { method: "PATCH", body: { status } })
}

export function sendPresenceKeepalive(status: "online" | "offline" = "online") {
  if (typeof window === "undefined") return
  const token = getStoredAuthToken()
  if (!token) return
  void fetch(`${BASE_URL}/api/auth/presence`, {
    method: "PATCH",
    keepalive: true,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ status }),
  }).catch(() => {})
}

export async function getUsers(_requesterId?: string) {
  return apiRequest<User[]>("/api/users")
}

export async function getNotifications(
  _requesterId: string,
  options?: { onlyUnread?: boolean; limit?: number }
) {
  const query = new URLSearchParams()
  if (options?.onlyUnread) query.set("onlyUnread", "true")
  if (typeof options?.limit === "number") query.set("limit", String(options.limit))
  const suffix = query.toString() ? `?${query.toString()}` : ""
  return apiRequest<Notification[]>(`/api/notifications${suffix}`)
}

export async function getUnreadNotificationsCount(_requesterId: string) {
  return apiRequest<{ unread: number }>("/api/notifications/unread-count")
}

export async function markNotificationAsRead(_requesterId: string, notificationId: string) {
  return apiRequest<Notification>(`/api/notifications/${notificationId}/read`, { method: "PATCH" })
}

export async function markAllNotificationsAsRead(_requesterId: string) {
  return apiRequest<{ updatedCount: number }>("/api/notifications/read-all", { method: "PATCH" })
}
