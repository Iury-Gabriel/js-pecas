"use client"

import { useMemo, useState } from "react"
import { AppLayout } from "@/components/layout/app-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select"
import { Kpi, ScoreBar, StatusBadge, scoreColor, FleetBadge } from "@/components/jspecas/ui-bits"
import { useApi } from "@/components/jspecas/use-api"
import { apiGet, apiSend } from "@/lib/jspecas-api"
import { toast } from "sonner"
import type { Conversation, Client, ConvStatus } from "@/lib/mock/data"
import {
  convStatusLabels,
  convChannelLabels,
  brl,
  brlShort,
  fmtNum,
  fmtDateShort,
  relTime,
} from "@/lib/mock/data"

type ConversationDetail = Conversation & { client: Client | null }
import {
  MessageSquare,
  Mail,
  MessagesSquare,
  Headset,
  Clock,
  CheckCircle2,
  Timer,
  UserPlus,
  Forward,
  FileText,
  ShoppingCart,
  Truck,
  Wrench,
  Package,
  Bot,
  User,
  Search,
} from "lucide-react"

const channelIcon: Record<string, React.ComponentType<{ className?: string }>> = {
  whatsapp: MessageSquare,
  email: Mail,
  chat: MessagesSquare,
}

export default function AtendimentoPage() {
  // ---- filtros da lista
  const [fStatus, setFStatus] = useState<string>("todos")
  const [fSeller, setFSeller] = useState<string>("todos")
  const [fUrgency, setFUrgency] = useState<string>("todos")

  const [selectedId, setSelectedId] = useState<string>("")
  const [acting, setActing] = useState(false)

  // ---- dados da API
  const {
    data: conversations,
    loading,
    refetch,
  } = useApi(() => apiGet<Conversation[]>("/atendimento/conversations"), [])

  const list = conversations ?? []

  // ---- métricas topo (calculadas a partir da lista)
  const metrics = useMemo(() => {
    const ativas = list.filter((c) => c.status !== "resolvido").length
    const aguardandoHumano = list.filter((c) => c.status === "aguardando_humano").length
    const resolvidasHoje = list.filter((c) => c.status === "resolvido").length
    const pendentes = list.filter((c) => c.status !== "resolvido")
    const tempoMedio =
      pendentes.length > 0
        ? pendentes.reduce((s, c) => s + c.waitingMinutes, 0) / pendentes.length
        : 0
    return { ativas, aguardandoHumano, resolvidasHoje, tempoMedio }
  }, [list])

  // ---- vendedores presentes nas conversas
  const sellerOptions = useMemo(() => {
    return Array.from(new Set(list.map((c) => c.sellerName))).sort()
  }, [list])

  // ---- lista filtrada + ordenada por urgência (mais tempo esperando primeiro)
  const filtered = useMemo(() => {
    return list
      .filter((c) => {
        if (fStatus !== "todos" && c.status !== fStatus) return false
        if (fSeller !== "todos" && c.sellerName !== fSeller) return false
        if (fUrgency === "criticas" && c.waitingMinutes < 120) return false
        if (fUrgency === "atencao" && (c.waitingMinutes < 30 || c.waitingMinutes >= 120)) return false
        if (fUrgency === "ok" && c.waitingMinutes >= 30) return false
        return true
      })
      .sort((a, b) => b.waitingMinutes - a.waitingMinutes)
  }, [list, fStatus, fSeller, fUrgency])

  // ---- conversa selecionada (id efetivo)
  const effectiveId = useMemo(() => {
    if (selectedId && list.some((c) => c.id === selectedId)) return selectedId
    return filtered[0]?.id ?? list[0]?.id ?? ""
  }, [selectedId, list, filtered])

  // ---- detalhe da conversa (com cliente)
  const { data: detail, refetch: refetchDetail } = useApi(
    () =>
      effectiveId
        ? apiGet<ConversationDetail>(`/atendimento/conversations/${effectiveId}`)
        : Promise.resolve(null),
    [effectiveId],
  )

  const selected = detail
  const client = detail?.client ?? null

  async function refreshAll() {
    await Promise.all([refetch(), refetchDetail()])
  }

  async function setStatus(status: ConvStatus, okMsg: string) {
    if (!effectiveId) return
    setActing(true)
    try {
      await apiSend<ConversationDetail>(`/atendimento/conversations/${effectiveId}`, "PATCH", { status })
      await refreshAll()
      toast.success(okMsg)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao atualizar conversa")
    } finally {
      setActing(false)
    }
  }

  async function sendMessage(text: string, okMsg: string) {
    if (!effectiveId) return
    setActing(true)
    try {
      await apiSend<ConversationDetail>(`/atendimento/conversations/${effectiveId}/messages`, "POST", {
        from: "vendedor",
        text,
      })
      await refreshAll()
      toast.success(okMsg)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao enviar mensagem")
    } finally {
      setActing(false)
    }
  }

  if (loading || !conversations) {
    return (
      <AppLayout
        title="Central de Atendimento (simulada)"
        description="Simula a central quando o WhatsApp estiver integrado"
      >
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-12">
            <Skeleton className="h-[640px] lg:col-span-4" />
            <Skeleton className="h-[640px] lg:col-span-5" />
            <Skeleton className="h-[640px] lg:col-span-3" />
          </div>
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout
      title="Central de Atendimento (simulada)"
      description="Simula a central quando o WhatsApp estiver integrado"
    >
      <div className="space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Kpi label="Conversas ativas" value={fmtNum(metrics.ativas)} icon={Headset} tone="brand" />
          <Kpi
            label="Aguardando humano"
            value={fmtNum(metrics.aguardandoHumano)}
            icon={Clock}
            tone="warning"
          />
          <Kpi
            label="Resolvidas hoje"
            value={fmtNum(metrics.resolvidasHoje)}
            icon={CheckCircle2}
            tone="success"
          />
          <Kpi
            label="Tempo médio de resposta"
            value={relTime(metrics.tempoMedio)}
            icon={Timer}
            tone="info"
            hint="média das conversas pendentes"
          />
        </div>

        {/* Layout 3 colunas */}
        <div className="grid gap-4 lg:grid-cols-12">
          {/* ESQUERDA — lista de conversas */}
          <Card className="lg:col-span-4">
            <CardHeader className="space-y-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <MessagesSquare className="h-4 w-4 text-[#7f1d1d]" /> Conversas
                <span className="ml-auto rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                  {filtered.length}
                </span>
              </CardTitle>
              <div className="grid grid-cols-2 gap-2">
                <Select value={fStatus} onValueChange={setFStatus}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos os status</SelectItem>
                    <SelectItem value="aguardando_ia">Aguardando IA</SelectItem>
                    <SelectItem value="aguardando_humano">Aguardando humano</SelectItem>
                    <SelectItem value="resolvido">Resolvido</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={fUrgency} onValueChange={setFUrgency}>
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Urgência" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Toda urgência</SelectItem>
                    <SelectItem value="criticas">Crítica (+2h)</SelectItem>
                    <SelectItem value="atencao">Atenção (30min–2h)</SelectItem>
                    <SelectItem value="ok">Recente (&lt;30min)</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={fSeller} onValueChange={setFSeller}>
                  <SelectTrigger className="col-span-2 h-8 text-xs">
                    <SelectValue placeholder="Vendedor" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos vendedores</SelectItem>
                    {sellerOptions.map((name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-[560px]">
                <div className="divide-y">
                  {filtered.length === 0 ? (
                    <div className="flex flex-col items-center gap-2 p-8 text-center text-sm text-muted-foreground">
                      <Search className="h-6 w-6" />
                      Nenhuma conversa para os filtros selecionados.
                    </div>
                  ) : (
                    filtered.map((c) => {
                      const Ch = channelIcon[c.channel] ?? MessageSquare
                      const active = c.id === selected?.id
                      const urgent = c.status !== "resolvido" && c.waitingMinutes >= 120
                      return (
                        <button
                          key={c.id}
                          onClick={() => setSelectedId(c.id)}
                          className={`flex w-full items-start gap-3 p-3 text-left transition-colors hover:bg-muted/60 ${
                            active ? "bg-red-50/70" : ""
                          }`}
                        >
                          <Avatar className="h-9 w-9 shrink-0">
                            <AvatarFallback className="bg-red-50 text-xs font-semibold text-[#7f1d1d]">
                              {c.initials}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-sm font-medium">{c.clientName}</p>
                              <span
                                className={`ml-auto shrink-0 text-xs font-medium tabular-nums ${
                                  urgent ? "text-red-600" : "text-muted-foreground"
                                }`}
                              >
                                {c.status === "resolvido" ? "—" : relTime(c.waitingMinutes)}
                              </span>
                            </div>
                            <p className="truncate text-xs text-muted-foreground">{c.company}</p>
                            <p className="truncate text-xs text-foreground/80">{c.lastMessage}</p>
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              <span className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                                <Ch className="h-3 w-3" />
                                {convChannelLabels[c.channel]}
                              </span>
                              <StatusBadge
                                status={c.status}
                                label={convStatusLabels[c.status]}
                                className="text-[10px]"
                              />
                            </div>
                            <div className="flex items-center gap-2 pt-1">
                              <ScoreBar score={c.score} />
                            </div>
                            <p className="truncate text-[11px] text-muted-foreground">
                              Vendedor: {c.sellerName}
                            </p>
                          </div>
                        </button>
                      )
                    })
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          {/* CENTRO — chat */}
          <Card className="lg:col-span-5">
            {selected ? (
              <>
                <CardHeader className="space-y-2">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="bg-red-50 text-sm font-semibold text-[#7f1d1d]">
                        {selected.initials}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <CardTitle className="truncate text-base">{selected.clientName}</CardTitle>
                      <p className="truncate text-xs text-muted-foreground">{selected.company}</p>
                    </div>
                    <div className="ml-auto flex items-center gap-2">
                      <StatusBadge
                        status={selected.status}
                        label={convStatusLabels[selected.status]}
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      {(() => {
                        const Ch = channelIcon[selected.channel] ?? MessageSquare
                        return <Ch className="h-3.5 w-3.5" />
                      })()}
                      {convChannelLabels[selected.channel]}
                    </span>
                    <span>Vendedor: {selected.sellerName}</span>
                    {selected.status !== "resolvido" && (
                      <span className="inline-flex items-center gap-1 text-amber-600">
                        <Clock className="h-3.5 w-3.5" />
                        {relTime(selected.waitingMinutes)} sem resposta
                      </span>
                    )}
                  </div>
                </CardHeader>
                <Separator />
                <CardContent className="p-0">
                  <ScrollArea className="h-[400px]">
                    <div className="space-y-4 p-4">
                      {selected.messages.map((m, idx) => {
                        const isClient = m.from === "cliente"
                        const isIa = m.from === "ia"
                        return (
                          <div
                            key={idx}
                            className={`flex items-end gap-2 ${
                              isClient ? "justify-start" : "justify-end"
                            }`}
                          >
                            {isClient && (
                              <Avatar className="h-7 w-7 shrink-0">
                                <AvatarFallback className="bg-muted text-[10px] font-semibold text-muted-foreground">
                                  {selected.initials}
                                </AvatarFallback>
                              </Avatar>
                            )}
                            <div
                              className={`max-w-[78%] rounded-2xl px-3 py-2 text-sm shadow-sm ${
                                isClient
                                  ? "rounded-bl-sm bg-muted text-foreground"
                                  : isIa
                                    ? "rounded-br-sm bg-blue-600 text-white"
                                    : "rounded-br-sm bg-[#7f1d1d] text-white"
                              }`}
                            >
                              <p
                                className={`mb-0.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide ${
                                  isClient ? "text-muted-foreground" : "text-white/80"
                                }`}
                              >
                                {isClient ? (
                                  <>
                                    <User className="h-3 w-3" /> Cliente
                                  </>
                                ) : isIa ? (
                                  <>
                                    <Bot className="h-3 w-3" /> Assistente IA
                                  </>
                                ) : (
                                  <>
                                    <Headset className="h-3 w-3" /> {selected.sellerName}
                                  </>
                                )}
                              </p>
                              <p className="leading-snug">{m.text}</p>
                              <p
                                className={`mt-1 text-right text-[10px] ${
                                  isClient ? "text-muted-foreground" : "text-white/70"
                                }`}
                              >
                                {m.time}
                              </p>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </ScrollArea>
                  <Separator />
                  {/* Ações — cada uma grava no banco */}
                  <div className="flex flex-wrap gap-2 p-4">
                    <Button
                      size="sm"
                      className="bg-[#7f1d1d] hover:bg-[#7f1d1d]/90"
                      disabled={acting || selected.status === "aguardando_humano"}
                      onClick={() => setStatus("aguardando_humano", "Conversa assumida.")}
                    >
                      <UserPlus className="mr-1.5 h-4 w-4" /> Assumir conversa
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={acting}
                      onClick={() =>
                        sendMessage(
                          `Olá! Vou te atender por aqui. — ${selected.sellerName}`,
                          "Cliente notificado do encaminhamento.",
                        )
                      }
                    >
                      <Forward className="mr-1.5 h-4 w-4" /> Encaminhar
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={acting}
                      onClick={() =>
                        sendMessage(
                          "Segue a cotação solicitada com os itens e valores. Qualquer dúvida, estou à disposição.",
                          "Cotação enviada ao cliente.",
                        )
                      }
                    >
                      <FileText className="mr-1.5 h-4 w-4" /> Enviar cotação
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={acting || selected.status === "resolvido"}
                      onClick={() => setStatus("resolvido", "Conversa marcada como resolvida.")}
                    >
                      <CheckCircle2 className="mr-1.5 h-4 w-4" /> Marcar resolvido
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={acting}
                      onClick={() =>
                        sendMessage(
                          "Pedido confirmado e venda registrada. Obrigado pela preferência!",
                          "Venda registrada.",
                        )
                      }
                    >
                      <ShoppingCart className="mr-1.5 h-4 w-4" /> Registrar venda
                    </Button>
                  </div>
                </CardContent>
              </>
            ) : (
              <CardContent className="flex h-[560px] items-center justify-center text-sm text-muted-foreground">
                Selecione uma conversa.
              </CardContent>
            )}
          </Card>

          {/* DIREITA — painel do cliente */}
          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <User className="h-4 w-4 text-[#7f1d1d]" /> Dados do cliente
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {client ? (
                <>
                  <div className="space-y-2">
                    <p className="text-sm font-semibold">{client.name}</p>
                    <p className="text-xs text-muted-foreground">{client.company}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <FleetBadge type={client.fleetType} label={client.fleetLabel} />
                      <StatusBadge status={client.tier} label={scoreColor(client.score).label} />
                    </div>
                    <div className="pt-1">
                      <p className="mb-1 text-[11px] font-medium text-muted-foreground">
                        Score do cliente
                      </p>
                      <ScoreBar score={client.score} />
                    </div>
                  </div>

                  <Separator />

                  {/* Resumo numérico */}
                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="rounded-lg border border-border p-2">
                      <p className="text-[11px] text-muted-foreground">Total comprado</p>
                      <p className="text-sm font-bold text-[#7f1d1d]">
                        {brlShort(client.totalPurchased)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border p-2">
                      <p className="text-[11px] text-muted-foreground">Orçamentos abertos</p>
                      <p className="text-sm font-bold">{fmtNum(client.openQuotesCount)}</p>
                    </div>
                  </div>

                  <Separator />

                  {/* Histórico de compras */}
                  <div className="space-y-2">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                      <ShoppingCart className="h-3.5 w-3.5" /> Últimas compras
                    </p>
                    <div className="space-y-2">
                      {client.purchases.slice(0, 3).map((p) => (
                        <div key={p.id} className="rounded-lg border border-border p-2 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-medium">{fmtDateShort(p.date)}</span>
                            <span className="font-semibold tabular-nums">{brl(p.value)}</span>
                          </div>
                          <p className="mt-0.5 truncate text-muted-foreground">
                            {p.items.join(", ")}
                          </p>
                        </div>
                      ))}
                      {client.purchases.length === 0 && (
                        <p className="text-xs text-muted-foreground">Sem compras registradas.</p>
                      )}
                    </div>
                  </div>

                  <Separator />

                  {/* Peças consultadas */}
                  <div className="space-y-2">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                      <Package className="h-3.5 w-3.5" /> Peças consultadas
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from(new Set(client.purchases.flatMap((p) => p.items)))
                        .slice(0, 6)
                        .map((item) => (
                          <span
                            key={item}
                            className="rounded-md bg-muted px-2 py-0.5 text-[11px] text-foreground/80"
                          >
                            {item}
                          </span>
                        ))}
                    </div>
                  </div>

                  <Separator />

                  {/* Frota */}
                  <div className="space-y-2">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                      <Truck className="h-3.5 w-3.5" /> Frota ({client.vehicles.length})
                    </p>
                    <div className="space-y-2">
                      {client.vehicles.slice(0, 3).map((v) => (
                        <div
                          key={v.plate}
                          className="flex items-center justify-between rounded-lg border border-border p-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium">{v.model}</p>
                            <p className="text-muted-foreground">
                              {v.plate} · {v.year} · {fmtNum(v.km)} km
                            </p>
                          </div>
                          <span className="flex shrink-0 items-center gap-1 text-[10px] text-amber-600">
                            <Wrench className="h-3 w-3" />
                            {fmtDateShort(v.nextMaintenance)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Selecione uma conversa para ver os dados do cliente.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  )
}
