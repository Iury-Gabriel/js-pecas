"use client"

// Cliente HTTP para os endpoints do backend JS Peças.
// Reaproveita o token de auth salvo no localStorage (mesma chave do login).
import { getStoredAuthToken } from "./api"

function resolveBaseUrl() {
  if (process.env.NEXT_PUBLIC_BACKEND_URL) return process.env.NEXT_PUBLIC_BACKEND_URL
  if (typeof window !== "undefined") return `${window.location.protocol}//${window.location.hostname}:4000`
  return "http://localhost:4000"
}
const BASE_URL = resolveBaseUrl()

type Method = "GET" | "POST" | "PATCH" | "DELETE"

async function request<T>(path: string, method: Method, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" }
  const token = getStoredAuthToken()
  if (token) headers.Authorization = `Bearer ${token}`

  // path já vem com prefixo /api/...
  const res = await fetch(`${BASE_URL}${path.startsWith("/api") ? path : `/api${path}`}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (!res.ok) {
    if (res.status === 401 && typeof window !== "undefined") {
      localStorage.removeItem("jspecas_access_token")
      if (window.location.pathname !== "/login") window.location.replace("/login")
    }
    let message = `Erro ${res.status}`
    try {
      const payload = (await res.json()) as { message?: string }
      if (payload?.message) message = payload.message
    } catch {
      /* no-op */
    }
    throw new Error(message)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

/** GET tipado. Ex: apiGet<DashboardData>("/dashboard/stats") */
export function apiGet<T>(path: string): Promise<T> {
  return request<T>(path, "GET")
}

/** Mutação tipada. Ex: apiSend<Quote>("/orcamentos/orc-1001", "PATCH", { status: "recuperado" }) */
export function apiSend<T>(path: string, method: "POST" | "PATCH" | "DELETE", body?: unknown): Promise<T> {
  return request<T>(path, method, body)
}
