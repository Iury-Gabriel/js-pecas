"use client"

import { useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useAuth } from "@/lib/auth-context"
import { getScopedUsers } from "@/lib/data-scope"
import { type Squad, type User } from "@/lib/domain-data"
import {
  CheckCircle,
  Clock,
  TrendingUp,
  ChevronDown,
  ChevronRight,
} from "lucide-react"
import { cn } from "@/lib/utils"

interface TeamGridProps {
  users?: User[]
  squads?: Squad[]
}

function getWorkloadStatus(taskCount: number) {
  if (taskCount > 15) {
    return {
      label: "Sobrecarregado",
      color: "text-destructive",
      bgColor: "bg-destructive/10",
      progressColor: "[&>div]:bg-destructive",
    }
  }

  if (taskCount > 10) {
    return {
      label: "Alto",
      color: "text-warning",
      bgColor: "bg-warning/10",
      progressColor: "[&>div]:bg-warning",
    }
  }

  if (taskCount > 5) {
    return {
      label: "Normal",
      color: "text-foreground",
      bgColor: "bg-muted",
      progressColor: "",
    }
  }

  return {
    label: "Disponível",
    color: "text-success",
    bgColor: "bg-success/10",
    progressColor: "[&>div]:bg-success",
  }
}

function getRoleLabel(role: User["role"]) {
  switch (role) {
    case "admin":
    case "gestor":
      return "Gestor"
    case "coordenador":
      return "Coordenador"
    case "auxiliar":
      return "Auxiliar"
    case "assistente":
      return "Assistente"
    default:
      return role
  }
}

function getRoleBadgeColor(role: User["role"]) {
  switch (role) {
    case "admin":
    case "gestor":
      return "bg-primary text-primary-foreground"
    case "coordenador":
      return "bg-info/10 text-info"
    case "auxiliar":
      return "bg-success/10 text-success"
    case "assistente":
      return "bg-warning/10 text-warning"
    default:
      return "bg-muted text-muted-foreground"
  }
}

export function TeamGrid({ users = [], squads = [] }: TeamGridProps) {
  const { user } = useAuth()
  const [isCoordinatorsOpen, setIsCoordinatorsOpen] = useState(false)
  const [isExecutorsOpen, setIsExecutorsOpen] = useState(false)
  const scopedUsers = getScopedUsers(users, user)
  const visibleSquads =
    user?.role === "admin" || user?.role === "gestor"
      ? squads
      : squads.filter((squad) => squad.coordinatorId === user?.id)

  const getSquad = (squadId?: string | null) => {
    if (!squadId) return null
    return visibleSquads.find((squad) => squad.id === squadId)
  }

  const coordinators = scopedUsers.filter((member) => member.role === "coordenador")
  const executors = scopedUsers.filter(
    (member) => member.role === "auxiliar" || member.role === "assistente"
  )

  return (
    <div className="space-y-6">
      <Collapsible
        open={isCoordinatorsOpen}
        onOpenChange={setIsCoordinatorsOpen}
        className="space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-semibold text-foreground">Coordenadores</h3>
          <CollapsibleTrigger asChild>
            <Button variant="outline" size="sm">
              {isCoordinatorsOpen ? (
                <ChevronDown className="mr-2 h-4 w-4" />
              ) : (
                <ChevronRight className="mr-2 h-4 w-4" />
              )}
              {isCoordinatorsOpen ? "Ocultar" : "Mostrar"}
            </Button>
          </CollapsibleTrigger>
        </div>
        <CollapsibleContent>
          <div className="grid gap-4 md:grid-cols-2">
            {coordinators.map((coordinator) => {
              const squad = getSquad(coordinator.squadId)
              const squadMembers = squad
                ? scopedUsers.filter((member) => squad.memberIds.includes(member.id))
                : []
              const squadPoints = squadMembers.reduce((sum, member) => sum + member.completedToday, 0)

              return (
                <Card key={coordinator.id} className="border-border bg-card">
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-4">
                        <div className="relative">
                          <Avatar className="h-14 w-14 border border-border">
                            <AvatarImage src={coordinator.avatar || undefined} alt={coordinator.name} />
                            <AvatarFallback className="bg-primary text-lg font-semibold text-primary-foreground">
                              {coordinator.name
                                .split(" ")
                                .map((part) => part[0])
                                .join("")
                                .slice(0, 2)}
                            </AvatarFallback>
                          </Avatar>
                          {coordinator.isOnline ? (
                            <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-card bg-success" />
                          ) : null}
                        </div>
                        <div>
                          <h4 className="font-semibold text-foreground">{coordinator.name}</h4>
                          <Badge className={cn("mt-1 text-xs", getRoleBadgeColor(coordinator.role))}>
                            {getRoleLabel(coordinator.role)}
                          </Badge>
                          {squad ? (
                            <p className="mt-1 text-xs text-muted-foreground">{squad.name}</p>
                          ) : (
                            <p className="mt-1 text-xs text-muted-foreground">Sem equipe vinculada</p>
                          )}
                          {coordinator.subRoleName ? (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {coordinator.subRoleName}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-4 rounded-lg bg-muted/30 p-3">
                      <div className="text-center">
                        <p className="text-lg font-bold text-foreground">{squadMembers.length}</p>
                        <p className="text-xs text-muted-foreground">Membros</p>
                      </div>
                      <div className="text-center">
                        <p className="text-lg font-bold text-foreground">{coordinator.taskCount}</p>
                        <p className="text-xs text-muted-foreground">Tarefas</p>
                      </div>
                      <div className="text-center">
                        <p className="text-lg font-bold text-primary">{squadPoints}</p>
                        <p className="text-xs text-muted-foreground">Pontos Concluídos</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </CollapsibleContent>
      </Collapsible>

      <Collapsible open={isExecutorsOpen} onOpenChange={setIsExecutorsOpen} className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-semibold text-foreground">Auxiliares e Assistentes</h3>
          <CollapsibleTrigger asChild>
            <Button variant="outline" size="sm">
              {isExecutorsOpen ? (
                <ChevronDown className="mr-2 h-4 w-4" />
              ) : (
                <ChevronRight className="mr-2 h-4 w-4" />
              )}
              {isExecutorsOpen ? "Ocultar" : "Mostrar"}
            </Button>
          </CollapsibleTrigger>
        </div>
        <CollapsibleContent>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {executors.map((member) => {
              const squad = getSquad(member.squadId)
              const workload = getWorkloadStatus(member.taskCount)
              const progress = (member.taskCount / 20) * 100

              return (
                <Card key={member.id} className="border-border bg-card">
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="relative">
                          <Avatar className="h-12 w-12 border border-border">
                            <AvatarImage src={member.avatar || undefined} alt={member.name} />
                            <AvatarFallback className="bg-primary text-sm font-semibold text-primary-foreground">
                              {member.name
                                .split(" ")
                                .map((part) => part[0])
                                .join("")
                                .slice(0, 2)}
                            </AvatarFallback>
                          </Avatar>
                          {member.isOnline ? (
                            <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-card bg-success" />
                          ) : null}
                        </div>
                        <div>
                          <h4 className="font-medium text-foreground">{member.name}</h4>
                          <div className="flex items-center gap-2">
                            <Badge className={cn("text-xs", getRoleBadgeColor(member.role))}>
                              {getRoleLabel(member.role)}
                            </Badge>
                            {squad ? (
                              <span className="text-xs text-muted-foreground">{squad.name}</span>
                            ) : (
                              <span className="text-xs text-muted-foreground">Sem equipe</span>
                            )}
                          </div>
                        </div>
                      </div>
                      <Badge className={cn("text-xs", workload.bgColor, workload.color)}>
                        {workload.label}
                      </Badge>
                    </div>

                    <div className="mt-4 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Carga de trabalho</span>
                        <span className="font-medium text-foreground">{member.taskCount}/20 tarefas</span>
                      </div>
                      <Progress value={progress} className={cn("h-2", workload.progressColor)} />
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2">
                      <div className="rounded-lg bg-muted/50 p-2 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <Clock className="h-3 w-3 text-muted-foreground" />
                          <span className="text-sm font-bold text-foreground">{member.taskCount}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">Pendentes</p>
                      </div>
                      <div className="rounded-lg bg-muted/50 p-2 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <TrendingUp className="h-3 w-3 text-muted-foreground" />
                          <span className="text-sm font-bold text-success">{member.completedToday}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">Concluídos</p>
                      </div>
                      <div className="rounded-lg bg-muted/50 p-2 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <CheckCircle className="h-3 w-3 text-muted-foreground" />
                          <span className="text-sm font-bold text-foreground">{member.pendingPoints}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">Pts pendentes</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  )
}

