"use client"

import { useMemo, useState } from "react"
import { AppLayout } from "@/components/layout/app-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { Kpi, StatusBadge, GoalBar } from "@/components/jspecas/ui-bits"
import { AreaTrend, Bars } from "@/components/jspecas/charts"
import { useApi } from "@/components/jspecas/use-api"
import { apiGet, apiSend } from "@/lib/jspecas-api"
import { toast } from "sonner"
import {
  reengStatusLabels,
  brl,
  fmtNum,
  fmtPct,
  fmtDateShort,
  type ReengGroup,
  type ReengStatus,
  type ReengagementData,
} from "@/lib/mock/data"
import {
  UserX,
  Clock,
  CalendarClock,
  CalendarX,
  Zap,
  RotateCcw,
  MessageSquare,
  Send,
  Filter,
} from "lucide-react"

const GROUP_KEYS = ["A", "B", "C"] as const
type GroupKey = (typeof GROUP_KEYS)[number]

export default function ReengajamentoPage() {
  const { data, loading, refetch } = useApi(
    () => apiGet<ReengagementData>("/reengajamento"),
    []
  )

  const [active, setActive] = useState<GroupKey>("A")
  const [statusFilter, setStatusFilter] = useState<ReengStatus | "todos">("todos")
  const [running, setRunning] = useState(false)

  const totals = data?.totals
  const funnel = data?.funnel ?? []
  const groups = data?.groups

  const group: ReengGroup | undefined = groups?.[active]

  const filteredClients = useMemo(() => {
    if (!group) return []
    if (statusFilter === "todos") return group.clients
    return group.clients.filter((c) => c.status === statusFilter)
  }, [group, statusFilter])

  const funnelData = useMemo(
    () => funnel.map((f) => ({ etapa: f.etapa, valor: f.valor })),
    [funnel]
  )

  const statusOptions: Array<ReengStatus | "todos"> = [
    "todos",
    "respondeu",
    "nao_respondeu",
    "reativou",
    "perdido",
  ]

  async function runRegua() {
    setRunning(true)
    try {
      await apiSend("/reengajamento/run", "POST")
      await refetch()
      toast.success("Régua de reengajamento executada")
    } catch {
      toast.error("Falha ao rodar a régua")
    } finally {
      setRunning(false)
    }
  }

  if (loading || !data || !totals || !groups) {
    return (
      <AppLayout
        title="Programa de Reengajamento"
        description="Reativação de clientes inativos"
      >
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-28 w-full" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <Skeleton className="h-80 w-full lg:col-span-2" />
            <Skeleton className="h-80 w-full" />
          </div>
          <Skeleton className="h-96 w-full" />
        </div>
      </AppLayout>
    )
  }

  const reactivationRate = (totals.reactivatedMonth / totals.totalInactive) * 100

  return (
    <AppLayout
      title="Programa de Reengajamento"
      description="Reativação de clientes inativos"
    >
      <div className="space-y-6">
        {/* Ações */}
        <div className="flex justify-end">
          <Button
            className="bg-[#7f1d1d] hover:bg-[#7f1d1d]/90"
            onClick={runRegua}
            disabled={running}
          >
            <Zap className="mr-2 h-4 w-4" />
            {running ? "Rodando..." : "Rodar régua agora"}
          </Button>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
          <Kpi
            label="Clientes inativos"
            value={fmtNum(totals.totalInactive)}
            hint="Base total elegível"
            icon={UserX}
            tone="brand"
          />
          <Kpi
            label="Inativos 3–6 meses"
            value={fmtNum(totals.byTime.a)}
            hint="Grupo A"
            icon={Clock}
            tone="warning"
          />
          <Kpi
            label="Inativos 6–12 meses"
            value={fmtNum(totals.byTime.b)}
            hint="Grupo B"
            icon={CalendarClock}
            tone="warning"
          />
          <Kpi
            label="Inativos +12 meses"
            value={fmtNum(totals.byTime.c)}
            hint="Grupo C"
            icon={CalendarX}
            tone="danger"
          />
          <Kpi
            label="Em sequência ativa"
            value={fmtNum(totals.activeNow)}
            hint="Recebendo mensagens"
            icon={Zap}
            tone="info"
          />
          <Kpi
            label="Reativados no mês"
            value={fmtNum(totals.reactivatedMonth)}
            icon={RotateCcw}
            tone="success"
            delta={{ value: `${fmtPct(reactivationRate, 1)} da base`, positive: true }}
          />
        </div>

        {/* Funil + distribuição */}
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">Funil de reengajamento</CardTitle>
              <CardDescription>
                Inativos → contactados → responderam → reativaram → recorrentes
              </CardDescription>
            </CardHeader>
            <CardContent>
              <AreaTrend
                data={funnelData}
                xKey="etapa"
                series={[{ key: "valor", label: "Clientes", color: "#7f1d1d" }]}
                height={260}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Conversão do funil</CardTitle>
              <CardDescription>Retenção por etapa</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {funnel.map((f, i) => {
                const pct = (f.valor / funnel[0].valor) * 100
                return (
                  <div key={f.etapa} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium">
                        {i + 1}. {f.etapa}
                      </span>
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {fmtNum(f.valor)} · {fmtPct(pct, 0)}
                      </span>
                    </div>
                    <GoalBar pct={pct} />
                  </div>
                )
              })}
            </CardContent>
          </Card>
        </div>

        {/* Grupos */}
        <Tabs value={active} onValueChange={(v) => setActive(v as GroupKey)}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList>
              {GROUP_KEYS.map((k) => (
                <TabsTrigger key={k} value={k}>
                  {groups[k].label}
                  <span className="ml-1.5 hidden text-xs text-muted-foreground sm:inline">
                    {groups[k].range}
                  </span>
                </TabsTrigger>
              ))}
            </TabsList>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              {statusOptions.map((s) => (
                <Button
                  key={s}
                  size="sm"
                  variant={statusFilter === s ? "default" : "outline"}
                  className={
                    statusFilter === s ? "bg-[#7f1d1d] hover:bg-[#7f1d1d]/90" : ""
                  }
                  onClick={() => setStatusFilter(s)}
                >
                  {s === "todos" ? "Todos" : reengStatusLabels[s]}
                </Button>
              ))}
            </div>
          </div>

          {GROUP_KEYS.map((k) => (
            <TabsContent key={k} value={k} className="mt-4 space-y-4">
              <div className="grid gap-4 lg:grid-cols-3">
                {/* Campanha ativa */}
                <Card className="border-[#7f1d1d]/30 bg-red-50/40 lg:col-span-1">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <MessageSquare className="h-4 w-4 text-[#7f1d1d]" />
                      Campanha ativa — {groups[k].label}
                    </CardTitle>
                    <CardDescription>
                      Inativos há {groups[k].range}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Oferta da sequência
                      </p>
                      <p className="mt-1 text-sm font-medium text-[#7f1d1d]">
                        {groups[k].activeMessage}
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#7f1d1d]/20 bg-white p-3">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Prévia da mensagem
                      </p>
                      <p className="mt-1.5 text-sm leading-relaxed">
                        {groups[k].messagePreview}
                      </p>
                    </div>
                    <Button className="w-full bg-[#7f1d1d] hover:bg-[#7f1d1d]/90">
                      <Send className="mr-2 h-4 w-4" />
                      Disparar sequência
                    </Button>
                  </CardContent>
                </Card>

                {/* Taxa de resposta por mensagem */}
                <Card className="lg:col-span-2">
                  <CardHeader>
                    <CardTitle className="text-base">
                      Taxa de resposta por mensagem
                    </CardTitle>
                    <CardDescription>
                      Sequência de 4 toques — {groups[k].label}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <Bars
                      data={groups[k].responseRateByStage.map((rate, i) => ({
                        msg: `Msg ${i + 1}`,
                        taxa: rate,
                      }))}
                      xKey="msg"
                      series={[{ key: "taxa", label: "Taxa de resposta %", color: "#7f1d1d" }]}
                      height={180}
                    />
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {groups[k].responseRateByStage.map((rate, i) => (
                        <div
                          key={i}
                          className="rounded-lg border bg-muted/30 p-3 text-center"
                        >
                          <p className="text-xs text-muted-foreground">
                            Msg {i + 1}/4
                          </p>
                          <p className="text-lg font-bold tabular-nums text-[#7f1d1d]">
                            {fmtPct(rate, 1)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Tabela de clientes do grupo */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Clientes em reengajamento — {groups[k].label}
                  </CardTitle>
                  <CardDescription>
                    {fmtNum(filteredClients.length)} cliente(s)
                    {statusFilter !== "todos"
                      ? ` · filtro: ${reengStatusLabels[statusFilter]}`
                      : ""}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Cliente</TableHead>
                          <TableHead>Empresa</TableHead>
                          <TableHead>Última compra</TableHead>
                          <TableHead className="text-right">Total comprado</TableHead>
                          <TableHead className="text-center">Sequência</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredClients.map((c) => (
                          <TableRow key={c.id} className="hover:bg-muted/50">
                            <TableCell className="font-medium">{c.name}</TableCell>
                            <TableCell className="text-muted-foreground">
                              {c.company}
                            </TableCell>
                            <TableCell className="text-muted-foreground tabular-nums">
                              {fmtDateShort(c.lastPurchase)}
                            </TableCell>
                            <TableCell className="text-right font-semibold tabular-nums">
                              {brl(c.totalPurchased)}
                            </TableCell>
                            <TableCell className="text-center">
                              <span className="inline-flex items-center rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-[#7f1d1d]">
                                Msg {c.stage}/4
                              </span>
                            </TableCell>
                            <TableCell>
                              <StatusBadge
                                status={c.status}
                                label={reengStatusLabels[c.status]}
                              />
                            </TableCell>
                          </TableRow>
                        ))}
                        {filteredClients.length === 0 && (
                          <TableRow>
                            <TableCell
                              colSpan={6}
                              className="py-8 text-center text-sm text-muted-foreground"
                            >
                              Nenhum cliente com esse status neste grupo.
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </AppLayout>
  )
}
