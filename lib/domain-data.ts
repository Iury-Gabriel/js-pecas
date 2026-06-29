// Tipos base de usuário/notificação (genéricos)

export type UserRole = "admin" | "gestor" | "coordenador" | "auxiliar" | "assistente"

export interface User {
  id: string
  name: string
  email: string
  role: UserRole
  avatar?: string | null
  lojaId?: string | null
  createdAt?: string
  updatedAt?: string
}

export interface Notification {
  id: string
  userId: string
  type: string
  title: string
  description: string
  href?: string | null
  isRead: boolean
  readAt?: string | null
  createdAt: string
}
