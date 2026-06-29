"use client"

import { useEffect, useMemo, useState, type ClipboardEvent, type DragEvent } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { createTask, deleteTask, getDemands, getTasks, getUsers, updateTask } from "@/lib/api"
import {
  taskTypes,
  taskStatusLabels,
  type Demand,
  type Task,
  type TaskStatus,
  type User,
} from "@/lib/domain-data"
import { roleLabels, useAuth, usePermission } from "@/lib/auth-context"
import {
  fileToDataUrl,
  formatMaskedTaskInputValue,
  getTaskInputFields,
  getTaskInputValues,
  normalizeTaskInputType,
} from "@/lib/task-inputs"
import {
  Search,
  Clock,
  CheckCircle,
  PlayCircle,
  FileCheck,
  XCircle,
  Timer,
  Play,
  ExternalLink,
  ImageIcon,
  ArrowRight,
  Plus,
  Edit,
  Trash2,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

const taskColumns: { id: TaskStatus; label: string; icon: React.ReactNode; color: string }[] = [
  {
    id: "pendente",
    label: "Pendentes",
    icon: <Clock className="h-4 w-4" />,
    color: "text-muted-foreground",
  },
  {
    id: "em_execucao",
    label: "Em execução",
    icon: <PlayCircle className="h-4 w-4" />,
    color: "text-primary",
  },
  {
    id: "aguardando_validacao",
    label: "Aguardando validação",
    icon: <FileCheck className="h-4 w-4" />,
    color: "text-purple-500",
  },
  {
    id: "validada",
    label: "Validadas",
    icon: <CheckCircle className="h-4 w-4" />,
    color: "text-green-500",
  },
]

const MAX_TASK_INPUT_IMAGE_SIZE_BYTES = 6 * 1024 * 1024

function getImageFileFromClipboard(event: ClipboardEvent<HTMLElement>) {
  const items = Array.from(event.clipboardData?.items || [])

  for (const item of items) {
    if (item.kind === "file" && item.type.startsWith("image/")) {
      return item.getAsFile()
    }
  }

  return null
}

interface TaskCardProps {
  task: Task
  demand?: Demand
  executorAvatar?: string | null
  onAction: (
    taskId: string,
    action: "start" | "complete" | "validate" | "reject",
    options?: { inputValue?: string; inputValues?: Record<string, string> }
  ) => void
  canExecute: boolean
  canValidate: boolean
  canManageTask?: boolean
  canEditTaskInputs?: boolean
  onEditTask?: (task: Task) => void
  onEditTaskInputs?: (task: Task) => void
  onDeleteTask?: (task: Task) => void
  draggable?: boolean
  onDragStart?: (event: DragEvent<HTMLDivElement>) => void
  onDragEnd?: () => void
}

interface ImagePreviewButtonProps {
  imageUrl: string
  alt: string
}

function ImagePreviewButton({ imageUrl, alt }: ImagePreviewButtonProps) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="h-8 rounded-full border-primary/20 bg-primary/5 px-3 text-xs font-medium text-primary shadow-sm transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
        onClick={() => setOpen(true)}
      >
        <ImageIcon className="mr-1.5 h-3.5 w-3.5" />
        Ver imagem
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[95vh] overflow-hidden p-3 sm:max-w-5xl">
          <DialogHeader className="pr-10">
            <DialogTitle>{alt}</DialogTitle>
            <DialogDescription>Visualize a imagem em tamanho ampliado.</DialogDescription>
          </DialogHeader>
          <div className="flex max-h-[82vh] items-center justify-center overflow-auto rounded-xl bg-black p-2 sm:p-4">
            <img
              src={imageUrl}
              alt={alt}
              className="max-h-[78vh] w-auto max-w-full rounded-lg object-contain"
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

function TaskCard({
  task,
  demand,
  executorAvatar = null,
  onAction,
  canExecute,
  canValidate,
  canManageTask = false,
  canEditTaskInputs = false,
  onEditTask,
  onEditTaskInputs,
  onDeleteTask,
  draggable = false,
  onDragStart,
  onDragEnd,
}: TaskCardProps) {
  const [showDetails, setShowDetails] = useState(false)
  const taskInputFields = getTaskInputFields(task)
  const taskInputValues = getTaskInputValues(task, taskInputFields)

  return (
    <>
      <div
        className="cursor-pointer rounded-lg border border-border bg-card p-3 transition-all hover:border-primary/50 hover:shadow-sm"
        onClick={() => setShowDetails(true)}
        draggable={draggable}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">{task.title}</p>
            <p className="mt-1 truncate text-xs text-muted-foreground">
              {demand?.clientName || "Cliente não informado"}
            </p>
          </div>
          <Badge variant="secondary" className="shrink-0 text-xs">
            {task.weight} pts
          </Badge>
        </div>

        <div className="mt-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Avatar className="h-6 w-6 border border-border">
              <AvatarImage src={executorAvatar || undefined} alt={task.executorName} />
              <AvatarFallback className="bg-primary text-xs font-medium text-primary-foreground">
                {task.executorName
                  .split(" ")
                  .map((n) => n[0])
                  .join("")
                  .slice(0, 2)}
              </AvatarFallback>
            </Avatar>
            <span className="text-xs text-muted-foreground">{task.executorName.split(" ")[0]}</span>
          </div>
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <Timer className="h-3 w-3" />
            <span>{task.actualTime ? `${task.actualTime}min` : `~${task.estimatedTime}min`}</span>
          </div>
        </div>

        {taskInputFields.length > 0 ? (
          <div className="mt-2 text-xs text-amber-600">
            {taskInputFields.length === 1
              ? `Input obrigatorio: ${taskInputFields[0].label}`
              : `${taskInputFields.length} inputs obrigatorios`}
          </div>
        ) : null}

        {task.hasEvidence ? (
          <div className="mt-2 flex items-center gap-1 text-xs text-green-500">
            <CheckCircle className="h-3 w-3" />
            <span>Evidência anexada</span>
          </div>
        ) : null}

        <div className="mt-3 flex gap-2" onClick={(e) => e.stopPropagation()}>
          {taskInputFields.length > 0 && canEditTaskInputs ? (
            <Button
              size="sm"
              variant="outline"
              className="h-7 flex-1 text-xs"
              onClick={() => onEditTaskInputs?.(task)}
            >
              <Edit className="mr-1 h-3 w-3" />
              Editar envio
            </Button>
          ) : null}
          {task.status === "pendente" && canExecute ? (
            <Button size="sm" variant="outline" className="h-7 flex-1 text-xs" onClick={() => onAction(task.id, "start")}>
              <Play className="mr-1 h-3 w-3" />
              Iniciar
            </Button>
          ) : null}
          {task.status === "em_execucao" && canExecute ? (
            <Button
              size="sm"
              variant="outline"
              className="h-7 flex-1 text-xs"
              onClick={() => onAction(task.id, "complete")}
            >
              <CheckCircle className="mr-1 h-3 w-3" />
              Concluir
            </Button>
          ) : null}
          {task.status === "aguardando_validacao" && canValidate ? (
            <>
              <Button
                size="sm"
                variant="outline"
                className="h-7 flex-1 border-green-500/30 text-xs text-green-500 hover:bg-green-500/10"
                onClick={() => onAction(task.id, "validate")}
              >
                <CheckCircle className="mr-1 h-3 w-3" />
                Validar
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 flex-1 border-red-500/30 text-xs text-red-500 hover:bg-red-500/10"
                onClick={() => onAction(task.id, "reject")}
              >
                <XCircle className="mr-1 h-3 w-3" />
                Rejeitar
              </Button>
            </>
          ) : null}
          {canManageTask ? (
            <>
              {onEditTask ? (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs"
                  onClick={() => onEditTask(task)}
                >
                  <Edit className="h-3 w-3" />
                </Button>
              ) : null}
              {onDeleteTask ? (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                  onClick={() => onDeleteTask(task)}
                >
                  <Trash2 className="h-3 w-3" />
                </Button>
              ) : null}
            </>
          ) : null}
        </div>
      </div>

      <Dialog open={showDetails} onOpenChange={setShowDetails}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle>{task.title}</DialogTitle>
            <DialogDescription>
              {demand?.clientName || "Cliente não informado"} - {demand?.title || "Demanda"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Tipo</p>
                <p className="text-sm font-medium">{task.type}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Peso</p>
                <Badge variant="secondary">{task.weight} pontos</Badge>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Executor</p>
                <p className="text-sm font-medium">{task.executorName}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Tempo</p>
                <p className="text-sm font-medium">
                  {task.actualTime ? `${task.actualTime}min (real)` : `~${task.estimatedTime}min (est.)`}
                </p>
              </div>
            </div>

            {taskInputFields.length > 0 ? (
              <div className="space-y-1 rounded-md border border-amber-500/20 bg-amber-500/5 p-3">
                <p className="text-xs font-medium text-amber-700">Inputs obrigatorios</p>
                <div className="space-y-2">
                  {taskInputFields.map((field) => (
                    <div key={field.key} className="rounded border border-amber-500/20 bg-background p-2">
                      <p className="text-xs text-muted-foreground">{field.label}</p>
                      {taskInputValues[field.key] ? (
                        normalizeTaskInputType(field.type) === "image" ? (
                          <div className="mt-1 space-y-1">
                            <img
                              src={taskInputValues[field.key]}
                              alt={field.label}
                              className="max-h-44 rounded border border-border object-contain"
                            />
                            <ImagePreviewButton
                              imageUrl={taskInputValues[field.key]}
                              alt={field.label}
                            />
                          </div>
                        ) : (
                          <p className="break-all text-sm font-medium text-foreground">
                            {taskInputValues[field.key]}
                          </p>
                        )
                      ) : (
                        <p className="text-xs text-muted-foreground">Ainda nao informado.</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {task.hasEvidence && task.evidenceUrl ? (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">Evidência</p>
                <a
                  href={task.evidenceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm text-primary hover:underline"
                >
                  <ExternalLink className="h-4 w-4" />
                  Ver evidência
                </a>
              </div>
            ) : null}

            <div className="flex items-center justify-between border-t border-border pt-4">
              <Badge
                variant="outline"
                className={cn(
                  "text-xs",
                  task.status === "validada" && "border-green-500/30 text-green-500",
                  task.status === "em_execucao" && "border-blue-500/30 text-blue-500",
                  task.status === "aguardando_validacao" && "border-purple-500/30 text-purple-500"
                )}
              >
                {taskStatusLabels[task.status]}
              </Badge>
              {task.status !== "validada" &&
              ((task.status === "pendente" && canExecute) ||
                (task.status === "em_execucao" && canExecute) ||
                (task.status === "aguardando_validacao" && canValidate)) ? (
                <Button
                  size="sm"
                  onClick={() => {
                    if (task.status === "pendente") onAction(task.id, "start")
                    else if (task.status === "em_execucao") onAction(task.id, "complete")
                    else if (task.status === "aguardando_validacao" && canValidate)
                      onAction(task.id, "validate")
                    setShowDetails(false)
                  }}
                >
                  <ArrowRight className="mr-1 h-4 w-4" />
                  Avançar
                </Button>
              ) : null}
              {taskInputFields.length > 0 && canEditTaskInputs ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setShowDetails(false)
                    onEditTaskInputs?.(task)
                  }}
                >
                  <Edit className="mr-1 h-4 w-4" />
                  Editar envio
                </Button>
              ) : null}
            </div>
            {canManageTask ? (
              <div className="flex gap-2">
                {onEditTask ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setShowDetails(false)
                      onEditTask(task)
                    }}
                  >
                    <Edit className="mr-1 h-4 w-4" />
                    Editar
                  </Button>
                ) : null}
                {onDeleteTask ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => {
                      setShowDetails(false)
                      onDeleteTask(task)
                    }}
                  >
                    <Trash2 className="mr-1 h-4 w-4" />
                    Remover
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

type TasksViewMode = "kanban" | "list"

interface TasksBoardProps {
  viewMode?: TasksViewMode
  onDataChange?: (tasks: Task[]) => void
}

export function TasksBoard({ viewMode = "kanban", onDataChange }: TasksBoardProps) {
  const { user } = useAuth()
  const [tasks, setTasks] = useState<Task[]>([])
  const [demands, setDemands] = useState<Demand[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const [searchTerm, setSearchTerm] = useState("")
  const [executorFilter, setExecutorFilter] = useState<string>("all")
  const [expandedColumns, setExpandedColumns] = useState<Partial<Record<TaskStatus, boolean>>>({})
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null)
  const [dropTargetStatus, setDropTargetStatus] = useState<TaskStatus | null>(null)
  const [isUpdating, setIsUpdating] = useState(false)
  const [isCreatingTask, setIsCreatingTask] = useState(false)
  const [createTaskOpen, setCreateTaskOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null)
  const [deleteTaskDialogOpen, setDeleteTaskDialogOpen] = useState(false)
  const [taskRequiringInput, setTaskRequiringInput] = useState<Task | null>(null)
  const [requiredInputValues, setRequiredInputValues] = useState<Record<string, string>>({})
  const [taskInputDialogMode, setTaskInputDialogMode] = useState<"complete" | "edit">("complete")
  const [newTask, setNewTask] = useState({
    demandId: "",
    executorId: "",
    title: "",
    type: taskTypes[0]?.type || "anuncio_simples",
    weight: taskTypes[0]?.weight || 1,
    estimatedTime: 15,
  })

  const canValidate = usePermission("canValidateTasks")
  const canCreateTasks = usePermission("canCreateTasks")
  const canEditTasks = usePermission("canEditTasks")
  const canDeleteTasks = usePermission("canDeleteTasks")
  const canManageTaskFlow = usePermission("canAssignDemands")
  const isExecutorProfile = user?.role === "auxiliar" || user?.role === "assistente"
  const canExecute = isExecutorProfile || canManageTaskFlow
  const canDragTasks = canEditTasks

  const canActOnTask = (task: Task, demand?: Demand | null) => {
    if (!canExecute) return false
    if (canManageTaskFlow) return true
    if (!user?.id) return false

    return task.executorId === user.id || demand?.executorId === user.id
  }

  async function refreshData() {
    if (!user?.id) return
    setIsLoading(true)
    try {
      const [tasksPayload, demandsPayload, usersPayload] = await Promise.all([
        getTasks(user.id),
        getDemands(user.id),
        getUsers(user.id),
      ])
      setTasks(tasksPayload)
      onDataChange?.(tasksPayload)
      setDemands(demandsPayload)
      setUsers(usersPayload)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao carregar tarefas")
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void refreshData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, onDataChange])

  const executors = useMemo(
    () =>
      users.filter(
        (member) =>
          (member.role === "auxiliar" || member.role === "assistente") &&
          tasks.some((task) => task.executorId === member.id)
      ),
    [users, tasks]
  )

  const usersById = useMemo(
    () => new Map(users.map((member) => [member.id, member])),
    [users]
  )

  const assignableExecutors = useMemo(
    () => users.filter((member) => member.role === "auxiliar" || member.role === "assistente"),
    [users]
  )

  const activeDemands = useMemo(
    () => demands.filter((demand) => demand.status !== "concluida" && demand.status !== "cancelada"),
    [demands]
  )

  const demandOptionsForForm = useMemo(() => {
    if (!editingTask) return activeDemands
    const currentDemand = demands.find((demand) => demand.id === editingTask.demandId)
    if (!currentDemand) return activeDemands
    if (activeDemands.some((demand) => demand.id === currentDemand.id)) return activeDemands
    return [currentDemand, ...activeDemands]
  }, [activeDemands, demands, editingTask])

  const filteredTasks = useMemo(
    () =>
      tasks.filter((task) => {
        const matchesSearch =
          task.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
          task.executorName.toLowerCase().includes(searchTerm.toLowerCase())

        const matchesExecutor =
          isExecutorProfile || executorFilter === "all" || task.executorId === executorFilter

        return matchesSearch && matchesExecutor
      }),
    [tasks, searchTerm, isExecutorProfile, executorFilter]
  )

  const getTasksByStatus = (status: TaskStatus) => {
    return filteredTasks.filter((task) => task.status === status)
  }

  const resetNewTaskForm = () => {
    setNewTask({
      demandId: activeDemands[0]?.id || "",
      executorId: assignableExecutors[0]?.id || "",
      title: "",
      type: taskTypes[0]?.type || "anuncio_simples",
      weight: taskTypes[0]?.weight || 1,
      estimatedTime: 15,
    })
  }

  const openCreateTaskDialog = () => {
    if (!canCreateTasks) return
    if (activeDemands.length === 0) {
      toast.error("Não há demandas ativas para vincular a tarefa.")
      return
    }
    if (assignableExecutors.length === 0) {
      toast.error("Não há auxiliares/assistentes disponíveis para atribuir.")
      return
    }
    setEditingTask(null)
    resetNewTaskForm()
    setCreateTaskOpen(true)
  }

  const openEditTaskDialog = (task: Task) => {
    if (!canEditTasks) return
    setEditingTask(task)
    setNewTask({
      demandId: task.demandId,
      executorId: task.executorId,
      title: task.title,
      type: task.type,
      weight: task.weight,
      estimatedTime: task.estimatedTime,
    })
    setCreateTaskOpen(true)
  }

  const openDeleteTaskDialog = (task: Task) => {
    if (!canDeleteTasks) return
    setTaskToDelete(task)
    setDeleteTaskDialogOpen(true)
  }

  const replaceTaskInState = (updatedTask: Task) => {
    setTasks((prev) => {
      const next = prev.map((item) => (item.id === updatedTask.id ? updatedTask : item))
      onDataChange?.(next)
      return next
    })
  }

  const handleRequiredImageFile = async (fieldKey: string, file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Cole ou selecione um arquivo de imagem valido.")
      return
    }

    if (file.size > MAX_TASK_INPUT_IMAGE_SIZE_BYTES) {
      toast.error("Imagem muito grande. Use um arquivo de ate 6MB.")
      return
    }

    try {
      const base64Image = await fileToDataUrl(file)
      setRequiredInputValues((prev) => ({
        ...prev,
        [fieldKey]: base64Image,
      }))
      toast.success("Imagem carregada com sucesso.")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao carregar imagem.")
    }
  }

  const openTaskInputDialog = (task: Task, mode: "complete" | "edit") => {
    const taskInputFields = getTaskInputFields(task)
    const currentInputValues = getTaskInputValues(task, taskInputFields)
    setTaskRequiringInput(task)
    setRequiredInputValues(currentInputValues)
    setTaskInputDialogMode(mode)
  }

  const handleSaveTask = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!user?.id) return
    if (!editingTask && !canCreateTasks) {
      toast.error("Seu perfil não pode criar tarefas.")
      return
    }
    if (editingTask && !canEditTasks) {
      toast.error("Seu perfil não pode editar tarefas.")
      return
    }
    if (!newTask.demandId || !newTask.executorId) {
      toast.error("Selecione a demanda e o executor.")
      return
    }

    setIsCreatingTask(true)
    try {
      if (editingTask) {
        const updatedTask = await updateTask(user.id, editingTask.id, {
          demandId: newTask.demandId,
          executorId: newTask.executorId,
          title: newTask.title,
          type: newTask.type,
          weight: Number(newTask.weight),
          estimatedTime: Number(newTask.estimatedTime),
        })
        replaceTaskInState(updatedTask)
        toast.success("Tarefa atualizada com sucesso.")
      } else {
        const createdTask = await createTask(user.id, {
          demandId: newTask.demandId,
          executorId: newTask.executorId,
          title: newTask.title,
          type: newTask.type,
          status: "pendente",
          weight: Number(newTask.weight),
          estimatedTime: Number(newTask.estimatedTime),
        })

        setTasks((prev) => {
          const next = [createdTask, ...prev]
          onDataChange?.(next)
          return next
        })
        toast.success("Tarefa criada com sucesso.")
      }

      setCreateTaskOpen(false)
      setEditingTask(null)
      resetNewTaskForm()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao salvar tarefa")
    } finally {
      setIsCreatingTask(false)
    }
  }

  const handleDeleteTaskConfirm = async () => {
    if (!user?.id || !taskToDelete) return
    if (!canDeleteTasks) return
    try {
      await deleteTask(user.id, taskToDelete.id)
      setTasks((prev) => {
        const next = prev.filter((task) => task.id !== taskToDelete.id)
        onDataChange?.(next)
        return next
      })
      toast.success("Tarefa removida com sucesso.")
      setDeleteTaskDialogOpen(false)
      setTaskToDelete(null)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao remover tarefa")
    }
  }

  const handleTaskAction = async (
    taskId: string,
    action: "start" | "complete" | "validate" | "reject",
    options?: { inputValue?: string; inputValues?: Record<string, string> }
  ) => {
    if (!user?.id) return
    const task = tasks.find((item) => item.id === taskId)
    if (!task) return

    const isExecutionAction = action === "start" || action === "complete"
    const isValidationAction = action === "validate" || action === "reject"

    if (isExecutionAction && !canExecute) {
      toast.error("Seu perfil nao pode executar esta acao.")
      return
    }

    if (isValidationAction && !canValidate) {
      toast.error("Seu perfil nao pode validar tarefas.")
      return
    }

    const taskDemand = demands.find((demand) => demand.id === task.demandId)

    if (isExecutionAction && !canActOnTask(task, taskDemand)) {
      toast.error("Voce so pode atuar em tarefas atribuidas a voce ou a demanda.")
      return
    }

    const taskInputFields = getTaskInputFields(task)
    const baseInputValues = getTaskInputValues(task, taskInputFields)
    const resolvedInputValues: Record<string, string> = {
      ...baseInputValues,
      ...(options?.inputValues || {}),
    }
    if (!options?.inputValues && options?.inputValue && taskInputFields.length === 1) {
      resolvedInputValues[taskInputFields[0].key] = options.inputValue.trim()
    }
    const missingRequiredInputs = taskInputFields.filter(
      (field) => field.required !== false && !String(resolvedInputValues[field.key] || "").trim()
    )

    if (action === "complete" && taskInputFields.length > 0 && missingRequiredInputs.length > 0) {
      setTaskRequiringInput(task)
      setRequiredInputValues(resolvedInputValues)
      setTaskInputDialogMode("complete")
      return
    }

    let newStatus: TaskStatus
    let message: string

    switch (action) {
      case "start":
        newStatus = "em_execucao"
        message = `Tarefa "${task.title}" iniciada.`
        break
      case "complete":
        newStatus = "aguardando_validacao"
        message = `Tarefa "${task.title}" enviada para validacao.`
        break
      case "validate":
        newStatus = "validada"
        message = `Tarefa "${task.title}" validada. +${task.weight} pontos`
        break
      case "reject":
        newStatus = "pendente"
        message = `Tarefa "${task.title}" rejeitada e reaberta.`
        break
    }

    const firstTaskInput = taskInputFields[0]
    const firstTaskInputValue = firstTaskInput
      ? String(resolvedInputValues[firstTaskInput.key] || "").trim()
      : ""

    setIsUpdating(true)
    try {
      const updatedTask = await updateTask(user.id, task.id, {
        status: newStatus,
        actualTime:
          action === "complete"
            ? Math.max(1, Math.round(task.estimatedTime * (0.8 + Math.random() * 0.4)))
            : task.actualTime,
        hasEvidence:
          action === "complete"
            ? Boolean(
                task.hasEvidence ||
                  Object.values(resolvedInputValues).some((value) => String(value || "").trim())
              )
            : task.hasEvidence,
        inputValue:
          action === "complete" ? firstTaskInputValue || null : task.inputValue,
        inputValues: action === "complete" ? resolvedInputValues : task.inputValues,
      })
      replaceTaskInState(updatedTask)
      if (action === "reject") toast.warning(message)
      else toast.success(message)
      setTaskRequiringInput(null)
      setRequiredInputValues({})
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao atualizar tarefa")
    } finally {
      setIsUpdating(false)
    }
  }

  const handleSaveTaskInputs = async () => {
    if (!user?.id || !taskRequiringInput) return

    const taskInputFields = getTaskInputFields(taskRequiringInput)
    const firstTaskInput = taskInputFields[0]
    const firstTaskInputValue = firstTaskInput
      ? String(requiredInputValues[firstTaskInput.key] || "").trim()
      : ""

    setIsUpdating(true)
    try {
      const updatedTask = await updateTask(user.id, taskRequiringInput.id, {
        hasEvidence: Boolean(
          taskRequiringInput.hasEvidence ||
            Object.values(requiredInputValues).some((value) => String(value || "").trim())
        ),
        inputValue: firstTaskInputValue || null,
        inputValues: requiredInputValues,
      })
      replaceTaskInState(updatedTask)
      toast.success(`Inputs da tarefa "${taskRequiringInput.title}" atualizados.`)
      setTaskRequiringInput(null)
      setRequiredInputValues({})
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao atualizar inputs da tarefa")
    } finally {
      setIsUpdating(false)
    }
  }

  const handleTaskDragStart = (taskId: string) => (event: DragEvent<HTMLDivElement>) => {
    if (!canDragTasks) return
    event.dataTransfer.effectAllowed = "move"
    event.dataTransfer.setData("text/plain", taskId)
    setDraggedTaskId(taskId)
  }

  const handleTaskDrop = (targetStatus: TaskStatus) => async (event: DragEvent<HTMLDivElement>) => {
    if (!canDragTasks || !user?.id) return
    event.preventDefault()
    const taskId = draggedTaskId ?? event.dataTransfer.getData("text/plain")
    if (!taskId) return

    const task = tasks.find((item) => item.id === taskId)
    if (!task || task.status === targetStatus) {
      setDraggedTaskId(null)
      setDropTargetStatus(null)
      return
    }

    setIsUpdating(true)
    try {
      const updatedTask = await updateTask(user.id, taskId, { status: targetStatus })
      replaceTaskInState(updatedTask)
      toast.success(`Tarefa "${task.title}" movida para ${taskStatusLabels[targetStatus]}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao mover tarefa")
    } finally {
      setIsUpdating(false)
      setDraggedTaskId(null)
      setDropTargetStatus(null)
    }
  }

  const stats = {
    pendentes: getTasksByStatus("pendente").length,
    emExecucao: getTasksByStatus("em_execucao").length,
    aguardandoValidacao: getTasksByStatus("aguardando_validacao").length,
    validadas: getTasksByStatus("validada").length,
    pontosHoje: tasks.filter((task) => task.status === "validada").reduce((acc, task) => acc + task.weight, 0),
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="border-border">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Pendentes</p>
            <p className="text-2xl font-bold text-foreground">{stats.pendentes}</p>
          </CardContent>
        </Card>
        <Card className="border-border">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Em execução</p>
            <p className="text-2xl font-bold text-blue-500">{stats.emExecucao}</p>
          </CardContent>
        </Card>
        <Card className="border-border">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Aguardando</p>
            <p className="text-2xl font-bold text-purple-500">{stats.aguardandoValidacao}</p>
          </CardContent>
        </Card>
        <Card className="border-border">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Validadas</p>
            <p className="text-2xl font-bold text-green-500">{stats.validadas}</p>
          </CardContent>
        </Card>
        <Card className="border-border bg-primary/5">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Pontos</p>
            <p className="text-2xl font-bold text-primary">{stats.pontosHoje}</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar tarefas..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>
        {!isExecutorProfile ? (
          <div className="flex flex-wrap items-center gap-2">
            <Select value={executorFilter} onValueChange={setExecutorFilter}>
              <SelectTrigger className="w-[220px]">
                <SelectValue placeholder="Executor" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos executores</SelectItem>
                {executors.map((executor) => (
                  <SelectItem key={executor.id} value={executor.id}>
                    {executor.name} ({roleLabels[executor.role]})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {canCreateTasks ? (
              <Button onClick={openCreateTaskDialog}>
                <Plus className="mr-2 h-4 w-4" />
                Criar tarefa
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {viewMode === "kanban" ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {taskColumns.map((column) => {
            const columnTasks = getTasksByStatus(column.id)
            const isExpanded = Boolean(expandedColumns[column.id])
            const visibleTasks = isExpanded ? columnTasks : columnTasks.slice(0, 8)
            return (
              <div key={column.id} className="min-w-[300px] flex-shrink-0">
                <Card
                  className={cn(
                    "flex min-h-[220px] flex-col border-border bg-muted/30 transition-colors",
                    dropTargetStatus === column.id && "border-primary/60 bg-primary/5"
                  )}
                  onDragOver={(event) => {
                    if (!canDragTasks) return
                    event.preventDefault()
                    setDropTargetStatus(column.id)
                  }}
                  onDrop={(event) => void handleTaskDrop(column.id)(event)}
                  onDragLeave={() => {
                    if (!canDragTasks) return
                    setDropTargetStatus(null)
                  }}
                >
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center justify-between text-sm font-medium">
                      <div className={cn("flex items-center gap-2", column.color)}>
                        {column.icon}
                        {column.label}
                      </div>
                      <Badge variant="secondary" className="text-xs">
                        {columnTasks.length}
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 pr-1">
                    {isLoading ? (
                      <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-border">
                        <p className="text-xs text-muted-foreground">Carregando...</p>
                      </div>
                    ) : columnTasks.length > 0 ? (
                      visibleTasks.map((task) => (
                        (() => {
                          const taskDemand = demands.find((demand) => demand.id === task.demandId)
                          const canEditInputs =
                            getTaskInputFields(task).length > 0 &&
                            task.status !== "validada" &&
                            canActOnTask(task, taskDemand)

                          return (
                        <TaskCard
                          key={task.id}
                          task={task}
                          demand={taskDemand}
                          executorAvatar={usersById.get(task.executorId)?.avatar || null}
                          onAction={(taskId, action) => void handleTaskAction(taskId, action)}
                          canExecute={canActOnTask(task, taskDemand)}
                          canValidate={canValidate}
                          canManageTask={canEditTasks || canDeleteTasks}
                          canEditTaskInputs={canEditInputs}
                          onEditTask={canEditTasks ? openEditTaskDialog : undefined}
                          onEditTaskInputs={(taskToEdit) => openTaskInputDialog(taskToEdit, "edit")}
                          onDeleteTask={canDeleteTasks ? openDeleteTaskDialog : undefined}
                          draggable={canDragTasks && !isUpdating}
                          onDragStart={handleTaskDragStart(task.id)}
                          onDragEnd={() => {
                            setDraggedTaskId(null)
                            setDropTargetStatus(null)
                          }}
                        />
                          )
                        })()
                      ))
                    ) : (
                      <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-border">
                        <p className="text-xs text-muted-foreground">Nenhuma tarefa</p>
                      </div>
                    )}
                    {columnTasks.length > 8 ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full text-xs"
                        onClick={() =>
                          setExpandedColumns((prev) => ({
                            ...prev,
                            [column.id]: !isExpanded,
                          }))
                        }
                      >
                        {isExpanded ? "Mostrar menos" : `+${columnTasks.length - 8} tarefas adicionais`}
                      </Button>
                    ) : null}
                  </CardContent>
                </Card>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="rounded-lg border border-border">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="text-muted-foreground">Tarefa</TableHead>
                  <TableHead className="text-muted-foreground">Executor</TableHead>
                  <TableHead className="text-muted-foreground">Status</TableHead>
                  <TableHead className="text-muted-foreground">Peso</TableHead>
                  <TableHead className="text-muted-foreground">Tempo</TableHead>
                  <TableHead className="text-right text-muted-foreground">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow className="border-border">
                    <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                      Carregando tarefas...
                    </TableCell>
                  </TableRow>
                ) : filteredTasks.length > 0 ? (
                  filteredTasks.map((task) => {
                    const demand = demands.find((item) => item.id === task.demandId)

                    return (
                      <TableRow key={task.id} className="border-border">
                        <TableCell>
                          <div>
                            <p className="font-medium text-foreground">{task.title}</p>
                            <p className="text-xs text-muted-foreground">
                              {demand?.clientName ?? "Cliente não informado"}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Avatar className="h-6 w-6 border border-border">
                              <AvatarImage
                                src={usersById.get(task.executorId)?.avatar || undefined}
                                alt={task.executorName}
                              />
                              <AvatarFallback className="bg-primary text-xs font-medium text-primary-foreground">
                                {task.executorName
                                  .split(" ")
                                  .map((namePart) => namePart[0])
                                  .join("")
                                  .slice(0, 2)}
                              </AvatarFallback>
                            </Avatar>
                            <span className="text-sm">{task.executorName}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-xs",
                              task.status === "validada" && "border-green-500/30 text-green-500",
                              task.status === "em_execucao" && "border-blue-500/30 text-blue-500",
                              task.status === "aguardando_validacao" && "border-purple-500/30 text-purple-500"
                            )}
                          >
                            {taskStatusLabels[task.status]}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm">{task.weight} pts</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {task.actualTime ? `${task.actualTime}min (real)` : `~${task.estimatedTime}min`}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-2">
                            {task.status === "pendente" && canActOnTask(task, demand) ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void handleTaskAction(task.id, "start")}
                              >
                                <Play className="mr-1 h-3 w-3" />
                                Iniciar
                              </Button>
                            ) : null}
                            {task.status === "em_execucao" && canActOnTask(task, demand) ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void handleTaskAction(task.id, "complete")}
                              >
                                <CheckCircle className="mr-1 h-3 w-3" />
                                Concluir
                              </Button>
                            ) : null}
                            {task.status === "aguardando_validacao" && canValidate ? (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="border-green-500/30 text-green-500 hover:bg-green-500/10"
                                  onClick={() => void handleTaskAction(task.id, "validate")}
                                >
                                  <CheckCircle className="mr-1 h-3 w-3" />
                                  Validar
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="border-red-500/30 text-red-500 hover:bg-red-500/10"
                                  onClick={() => void handleTaskAction(task.id, "reject")}
                                >
                                  <XCircle className="mr-1 h-3 w-3" />
                                  Rejeitar
                                </Button>
                              </>
                            ) : null}
                            {getTaskInputFields(task).length > 0 &&
                            task.status !== "validada" &&
                            canActOnTask(task, demand) ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => openTaskInputDialog(task, "edit")}
                              >
                                <Edit className="mr-1 h-3 w-3" />
                                Editar envio
                              </Button>
                            ) : null}
                            {canEditTasks || canDeleteTasks ? (
                              <>
                                {canEditTasks ? (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => openEditTaskDialog(task)}
                                  >
                                    <Edit className="mr-1 h-3 w-3" />
                                    Editar
                                  </Button>
                                ) : null}
                                {canDeleteTasks ? (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="text-destructive hover:text-destructive"
                                    onClick={() => openDeleteTaskDialog(task)}
                                  >
                                    <Trash2 className="mr-1 h-3 w-3" />
                                    Remover
                                  </Button>
                                ) : null}
                              </>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })
                ) : (
                  <TableRow className="border-border">
                    <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                      Nenhuma tarefa encontrada.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      <Dialog
        open={Boolean(taskRequiringInput)}
        onOpenChange={(open) => {
          if (!open) {
            setTaskRequiringInput(null)
            setRequiredInputValues({})
          }
        }}
      >
        <DialogContent className="sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle>
              {taskInputDialogMode === "complete"
                ? "Inputs obrigatorios para concluir"
                : "Editar envio da tarefa"}
            </DialogTitle>
            <DialogDescription>
              {taskRequiringInput?.title}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            {(taskRequiringInput ? getTaskInputFields(taskRequiringInput) : []).map((field) => (
              <div key={field.key} className="space-y-2">
                <Label htmlFor={`required-input-${field.key}`}>{field.label}</Label>
                {normalizeTaskInputType(field.type) === "image" ? (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onPaste={(event) => {
                        const file = getImageFileFromClipboard(event)
                        if (!file) {
                          toast.error("Nenhuma imagem encontrada na area de transferencia.")
                          return
                        }

                        event.preventDefault()
                        void handleRequiredImageFile(field.key, file)
                      }}
                      className="flex min-h-24 items-center justify-center rounded-md border border-dashed border-border bg-muted/40 px-3 py-4 text-center text-sm text-muted-foreground outline-none transition-colors focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
                    >
                      Clique aqui e pressione Ctrl+V para colar uma imagem
                    </button>
                    <Input
                      id={`required-input-${field.key}`}
                      type="file"
                      accept="image/*"
                      onChange={(event) => {
                        const file = event.target.files?.[0]
                        if (!file) return
                        void handleRequiredImageFile(field.key, file)
                        event.target.value = ""
                      }}
                    />
                    <p className="text-xs text-muted-foreground">
                      Tambem funciona escolhendo o arquivo normalmente.
                    </p>
                    {requiredInputValues[field.key] ? (
                      <img
                        src={requiredInputValues[field.key]}
                        alt={field.label}
                        className="max-h-40 rounded-md border border-border object-contain"
                      />
                    ) : null}
                  </div>
                ) : (
                  <Input
                    id={`required-input-${field.key}`}
                    value={requiredInputValues[field.key] || ""}
                    onChange={(event) =>
                      setRequiredInputValues((prev) => ({
                        ...prev,
                        [field.key]: formatMaskedTaskInputValue(
                          normalizeTaskInputType(field.type),
                          event.target.value
                        ),
                      }))
                    }
                    placeholder={field.placeholder || "Digite aqui"}
                  />
                )}
              </div>
            ))}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setTaskRequiringInput(null)
                setRequiredInputValues({})
              }}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={() => {
                if (!taskRequiringInput) return
                if (taskInputDialogMode === "complete") {
                  void handleTaskAction(taskRequiringInput.id, "complete", {
                    inputValues: requiredInputValues,
                  })
                  return
                }

                void handleSaveTaskInputs()
              }}
            >
              {taskInputDialogMode === "complete" ? "Confirmar conclusão" : "Salvar alterações"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={createTaskOpen}
        onOpenChange={(open) => {
          setCreateTaskOpen(open)
          if (open) return
          setEditingTask(null)
          resetNewTaskForm()
        }}
      >
        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle>{editingTask ? "Editar tarefa" : "Nova tarefa"}</DialogTitle>
            <DialogDescription>
              {editingTask
                ? "Atualize os dados da tarefa selecionada."
                : "Vincule a tarefa a uma demanda e atribua para auxiliar/assistente."}
            </DialogDescription>
          </DialogHeader>

          <form className="space-y-4" onSubmit={handleSaveTask}>
            <div className="space-y-2">
              <Label htmlFor="task-demand">Demanda</Label>
              <Select
                value={newTask.demandId}
                onValueChange={(value) => setNewTask((prev) => ({ ...prev, demandId: value }))}
              >
                <SelectTrigger id="task-demand">
                  <SelectValue placeholder="Selecione a demanda" />
                </SelectTrigger>
                <SelectContent>
                  {demandOptionsForForm.map((demand) => (
                    <SelectItem key={demand.id} value={demand.id}>
                      {demand.title} - {demand.clientName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="task-executor">Executor</Label>
              <Select
                value={newTask.executorId}
                onValueChange={(value) => setNewTask((prev) => ({ ...prev, executorId: value }))}
              >
                <SelectTrigger id="task-executor">
                  <SelectValue placeholder="Selecione o executor" />
                </SelectTrigger>
                <SelectContent>
                  {assignableExecutors.map((executor) => (
                    <SelectItem key={executor.id} value={executor.id}>
                      {executor.name} ({roleLabels[executor.role]})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="task-title">Título</Label>
              <Input
                id="task-title"
                value={newTask.title}
                onChange={(event) => setNewTask((prev) => ({ ...prev, title: event.target.value }))}
                placeholder="Ex: Publicar variações do anúncio"
                minLength={3}
                required
              />
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="task-type">Tipo</Label>
                <Select
                  value={newTask.type}
                  onValueChange={(value) => {
                    const selectedType = taskTypes.find((typeItem) => typeItem.type === value)
                    setNewTask((prev) => ({
                      ...prev,
                      type: value,
                      weight: selectedType ? selectedType.weight : prev.weight,
                    }))
                  }}
                >
                  <SelectTrigger id="task-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {taskTypes.map((typeItem) => (
                      <SelectItem key={typeItem.type} value={typeItem.type}>
                        {typeItem.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="task-weight">Pontos</Label>
                <Input
                  id="task-weight"
                  type="number"
                  min={0}
                  step={0.1}
                  value={newTask.weight}
                  onChange={(event) =>
                    setNewTask((prev) => ({
                      ...prev,
                      weight: Number(event.target.value || 0),
                    }))
                  }
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="task-estimated-time">Tempo estimado (min)</Label>
              <Input
                id="task-estimated-time"
                type="number"
                min={1}
                value={newTask.estimatedTime}
                onChange={(event) =>
                  setNewTask((prev) => ({
                    ...prev,
                    estimatedTime: Number(event.target.value || 1),
                  }))
                }
                required
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateTaskOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isCreatingTask}>
                {isCreatingTask
                  ? "Salvando..."
                  : editingTask
                  ? "Salvar alteracoes"
                  : "Criar tarefa"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteTaskDialogOpen} onOpenChange={setDeleteTaskDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover tarefa?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja remover a tarefa "{taskToDelete?.title}"?
              Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteTaskConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}



