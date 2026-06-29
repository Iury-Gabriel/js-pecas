import type { Demand, OperationalSubRole } from "./domain-data"

export type ClientDemandTag = {
  id: string
  label: string
  demandCount: number
  className: string
}

const TAG_COLOR_PALETTE = [
  "border-sky-200 bg-sky-50 text-sky-700",
  "border-emerald-200 bg-emerald-50 text-emerald-700",
  "border-amber-200 bg-amber-50 text-amber-700",
  "border-rose-200 bg-rose-50 text-rose-700",
  "border-violet-200 bg-violet-50 text-violet-700",
  "border-cyan-200 bg-cyan-50 text-cyan-700",
]

export function formatSubRoleLabel(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return "Sem tipo"
  return trimmed.replace(/^coordenador\s+/i, "").trim() || "Sem tipo"
}

function getTagClassName(value: string) {
  const key = value.toLowerCase()
  let hash = 0
  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) >>> 0
  }
  return TAG_COLOR_PALETTE[hash % TAG_COLOR_PALETTE.length]
}

export function getActiveDemands(demands: Demand[]) {
  return demands.filter((demand) => demand.status !== "concluida" && demand.status !== "cancelada")
}

export function getClientDemandTags(
  clientId: string,
  demands: Demand[],
  subRoles: OperationalSubRole[] = []
): ClientDemandTag[] {
  const subRoleNameById = new Map(subRoles.map((subRole) => [subRole.id, subRole.name]))
  const tags = new Map<string, ClientDemandTag>()

  for (const demand of getActiveDemands(demands)) {
    if (demand.clientId !== clientId) continue

    const key = String(demand.subRoleId || demand.subRoleName || "sem-tipo")
    const label = formatSubRoleLabel(
      String(demand.subRoleName || subRoleNameById.get(String(demand.subRoleId || "")) || "Sem tipo")
    )
    const current = tags.get(key)

    if (current) {
      current.demandCount += 1
      continue
    }

    tags.set(key, {
      id: key,
      label,
      demandCount: 1,
      className: getTagClassName(key),
    })
  }

  return [...tags.values()].sort((a, b) => a.label.localeCompare(b.label, "pt-BR"))
}
