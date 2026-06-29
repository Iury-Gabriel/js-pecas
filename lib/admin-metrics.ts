import type { Squad, User, UserRole } from "@/lib/domain-data"

type SquadWithCoordinator = Squad & {
  coordinator?: Pick<User, "id" | "name"> | null
}

export function getUserTotalPoints(user: Pick<User, "pendingPoints" | "completedToday">) {
  return Number((user.pendingPoints + user.completedToday).toFixed(1))
}

export function getRoleOrder(role: UserRole) {
  const roleOrder: Record<UserRole, number> = {
    admin: 0,
    gestor: 1,
    coordenador: 2,
    auxiliar: 3,
    assistente: 4,
  }

  return roleOrder[role]
}

export function compareUsersByRoleAndName(firstUser: User, secondUser: User) {
  const roleDistance = getRoleOrder(firstUser.role) - getRoleOrder(secondUser.role)
  if (roleDistance !== 0) return roleDistance
  return firstUser.name.localeCompare(secondUser.name, "pt-BR")
}

export function getCoordinatorForMember(
  member: User,
  usersById: ReadonlyMap<string, User>,
  squadsById: ReadonlyMap<string, SquadWithCoordinator>
) {
  if (member.role === "coordenador") return member
  if (!member.squadId) return null
  const memberSquad = squadsById.get(member.squadId)
  if (!memberSquad) return null

  const coordinatorFromUsers = usersById.get(memberSquad.coordinatorId)
  if (coordinatorFromUsers) return coordinatorFromUsers

  if (memberSquad.coordinator?.name) {
    return {
      id: memberSquad.coordinator.id || memberSquad.coordinatorId,
      name: memberSquad.coordinator.name,
    }
  }

  return null
}
