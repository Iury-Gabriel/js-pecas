import type { Client, Demand, Task, User } from "./domain-data"

function isManagementRole(user?: Pick<User, "role"> | null) {
  return user?.role === "admin" || user?.role === "gestor"
}

function isCoordinatorRole(user?: Pick<User, "role"> | null) {
  return user?.role === "coordenador"
}

function isExecutorRole(user?: Pick<User, "role"> | null) {
  return user?.role === "auxiliar" || user?.role === "assistente"
}

export function getScopedDemands(demands: Demand[], user?: User | null): Demand[] {
  if (!user) return []
  if (isManagementRole(user)) return demands

  if (isCoordinatorRole(user)) {
    if (!user.subRoleId) return []
    return demands.filter((demand) => demand.subRoleId === user.subRoleId)
  }

  if (isExecutorRole(user)) {
    return demands.filter((demand) => demand.executorId === user.id)
  }

  return []
}

export function getScopedTasks(
  tasks: Task[],
  demands: Demand[],
  user?: User | null
): Task[] {
  if (!user) return []
  if (isManagementRole(user)) return tasks

  if (isCoordinatorRole(user)) {
    if (!user.subRoleId) return []
    const coordinatorDemandIds = new Set(
      demands
        .filter((demand) => demand.subRoleId === user.subRoleId)
        .map((demand) => demand.id)
    )

    return tasks.filter((task) => coordinatorDemandIds.has(task.demandId))
  }

  if (isExecutorRole(user)) {
    return tasks.filter((task) => task.executorId === user.id)
  }

  return []
}

export function getScopedClients(
  clients: Client[],
  demands: Demand[],
  user?: User | null
): Client[] {
  if (!user) return []
  if (isManagementRole(user)) return clients

  if (isCoordinatorRole(user)) {
    if (!user.subRoleId) return []
    const demandClientIds = new Set(
      demands
        .filter((demand) => demand.subRoleId === user.subRoleId)
        .map((demand) => demand.clientId)
    )
    return clients.filter((client) => demandClientIds.has(client.id))
  }

  if (isExecutorRole(user)) {
    const demandClientIds = new Set(
      demands
        .filter((demand) => demand.executorId === user.id)
        .map((demand) => demand.clientId)
    )
    return clients.filter((client) => demandClientIds.has(client.id))
  }

  return []
}

export function getScopedUsers(users: User[], user?: User | null): User[] {
  if (!user) return []
  if (isManagementRole(user)) return users

  if (isCoordinatorRole(user)) {
    const usersFromSameSquad = user.squadId
      ? users.filter((member) => member.id === user.id || member.squadId === user.squadId)
      : []
    if (usersFromSameSquad.length > 1) return usersFromSameSquad
    return users
  }

  if (isExecutorRole(user)) {
    return users.filter((member) => member.id === user.id)
  }

  return []
}


