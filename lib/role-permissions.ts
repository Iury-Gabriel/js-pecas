import type { UserRole } from "@/lib/domain-data"

export type RolePermissionSet = {
  canViewDashboard: boolean
  canViewClients: boolean
  canViewSettings: boolean
}

export type PermissionKey = keyof RolePermissionSet
export type RolePermissionsMap = Record<UserRole, RolePermissionSet>

const FULL: RolePermissionSet = { canViewDashboard: true, canViewClients: true, canViewSettings: true }
const VENDEDOR: RolePermissionSet = { canViewDashboard: true, canViewClients: true, canViewSettings: false }

export const DEFAULT_ROLE_PERMISSIONS: RolePermissionsMap = {
  admin: FULL,
  gestor: FULL,
  coordenador: { canViewDashboard: true, canViewClients: true, canViewSettings: false },
  auxiliar: VENDEDOR,
  assistente: VENDEDOR,
}
