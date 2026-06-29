"use client"

import { useMemo, useState } from "react"
import { AppLayout } from "@/components/layout/app-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table"
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Kpi, StatusBadge, AlertRow } from "@/components/jspecas/ui-bits"
import { TrendLine, Bars, Donut } from "@/components/jspecas/charts"
import { useApi } from "@/components/jspecas/use-api"
import { apiGet, apiSend } from "@/lib/jspecas-api"
import { toast } from "sonner"
import {
  fmtNum,
  fmtDateShort,
  BRAND,
  type NpsData,
} from "@/lib/mock/data"
import {
  Smile,
  Frown,
  Meh,
  Users,
  AlertTriangle,
  TrendingDown,
  Gift,
  MessageSquareQuote,
} from "lucide-react"

const actionStatusLabels: Record<string, string> = {
  pendente: "Pendente",
  tomou_acao: "Ação tomada",
}

// Cor da nota individual (0-10)
function scoreTone(score: number) {
  if (score >= 9) return "bg-emerald-100 text-emerald-700 border-emerald-200"
  if (score >= 7) return "bg-amber-100 text-amber-700 border-amber-200"
  return "bg-red-100 text-red-700 border-red-200"
}

function ScorePill({ score }: { score: number }) {
  return (
    <span
      className={`inline-flex h-7 w-7 items-center justify-center rounded-full border text-xs font-bold tabular-nums ${scoreTone(
        score,
      )}`}
    >
      {score}
    </span>
  )
}

export default function NpsPage() {
  const { data: n, loading, refetch } = useApi(() => apiGet<NpsData>("/nps"), [])

  const [notaFilter, setNotaFilter] = useState<string>("todas")
  const [lojaFilter, setLojaFilter] = useState<string>("todas")
  const [acting, setActing] = useState<string | null>(null)

  // Lojas únicas para o filtro
  const lojas = useMemo(() => {
    if (!n) return []
    const set = new Set(n.responses.map((r) => r.storeName))
    return Array.from(set).sort()
  }, [n])

  // Respostas filtradas
  const filtered = useMemo(() => {
    if (!n) return []
    return n.responses.filter((r) => {
      if (lojaFilter !== "todas" && r.storeName !== lojaFilter) return false
      if (notaFilter === "promotores" && r.score < 9) return false
      if (notaFilter === "neutros" && (r.score < 7 || r.score > 8)) return false
      if (notaFilter === "detratores" && r.score > 6) return false
      return true
    })
  }, [n, lojaFilter, notaFilter])

  // Detratores sem ação tomada
  const detratoresSemAcao = useMemo(
    () => (n ? n.responses.filter((r) => r.score <= 6 && r.actionStatus === "pendente") : []),
    [n],
  )

  // Lojas com NPS baixo (queda)
  const lojasComQueda = useMemo(() => (n ? n.byStore.filter((s) => s.nps < 50) : []), [n])

  // Promotores (aba)
  const promotores = useMemo(() => (n ? n.responses.filter((r) => r.score >= 9) : []), [n])

  async function tratarDetrator(id: string) {
    setActing(id)
    try {
      await apiSend(`/nps/${id}`, "PATCH", { actionStatus: "tomou_acao" })
      toast.success("Ação registrada para o detrator.")
      await refetch()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao registrar ação.")
    } finally {
      setActing(null)
    }
  }

  if (loading || !n) {
    return (
      <AppLayout title="NPS e Satisfação" description="Índice de satisfação e detratores">
        <div className="space-y-6">
          <div className="grid gap-4 lg:grid-cols-4">
            <Skeleton className="h-40" />
            <Skeleton className="h-40 lg:col-span-3" />
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <Skeleton className="h-72 lg:col-span-2" />
            <Skeleton className="h-72" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-80" />
            <Skeleton className="h-80" />
          </div>
          <Skeleton className="h-96" />
        </div>
      </AppLayout>
    )
  }

  // Donut promotores/neutros/detratores
  const donutData = [
    { name: "Promotores", value: n.promoters },
    { name: "Neutros", value: n.neutrals },
    { name: "Detratores", value: n.detractors },
  ]
  const donutColors = ["#16a34a", "#d97706", "#b91c1c"]

  return (
    <AppLayout title="NPS e Satisfação" description="Índice de satisfação e detratores">
      <div className="space-y-6">
        {/* Destaque NPS geral + KPIs */}
        <div className="grid gap-4 lg:grid-cols-4">
          {/* NPS geral grande */}
          <Card className="border-[#7f1d1d]/20 bg-red-50/40">
            <CardContent className="flex flex-col items-center justify-center gap-1 p-6 text-center">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">NPS Geral</p>
              <p className="text-6xl font-bold leading-none text-[#7f1d1d]">{n.overall}</p>
              <p
                className={`mt-1 text-sm font-semibold ${
                  n.variationVsPrev >= 0 ? "text-emerald-600" : "text-red-600"
                }`}
              >
                {n.variationVsPrev >= 0 ? "▲" : "▼"} {Math.abs(n.variationVsPrev)} pts vs mês anterior
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {fmtNum(n.totalResponses)} respostas no período
              </p>
            </CardContent>
          </Card>

          {/* KPIs de distribuição */}
          <div className="grid grid-cols-2 gap-4 lg:col-span-3 lg:grid-cols-3">
            <Kpi
              label="Promotores"
              value={`${n.promotersPct}%`}
              hint={`${fmtNum(n.promoters)} clientes`}
              icon={Smile}
              tone="success"
            />
            <Kpi
              label="Neutros"
              value={`${n.neutralsPct}%`}
              hint={`${fmtNum(n.neutrals)} clientes`}
              icon={Meh}
              tone="warning"
            />
            <Kpi
              label="Detratores"
              value={`${n.detractorsPct}%`}
              hint={`${fmtNum(n.detractors)} clientes`}
              icon={Frown}
              tone="danger"
            />
            <Kpi label="Total de respostas" value={fmtNum(n.totalResponses)} icon={Users} tone="info" />
            <Kpi
              label="Variação vs anterior"
              value={`${n.variationVsPrev >= 0 ? "+" : ""}${n.variationVsPrev} pts`}
              icon={TrendingDown}
              tone="brand"
              delta={{ value: "tendência mensal", positive: n.variationVsPrev >= 0 }}
            />
            <Kpi
              label="Detratores sem ação"
              value={fmtNum(detratoresSemAcao.length)}
              hint="exigem follow-up"
              icon={AlertTriangle}
              tone="danger"
            />
          </div>
        </div>

        {/* Evolução + Donut */}
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">Evolução do NPS — mês a mês</CardTitle>
              <CardDescription>Últimos 12 meses</CardDescription>
            </CardHeader>
            <CardContent>
              <TrendLine
                data={n.monthlyEvolution}
                xKey="month"
                series={[{ key: "nps", label: "NPS", color: BRAND }]}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Composição da base</CardTitle>
              <CardDescription>Promotores · Neutros · Detratores</CardDescription>
            </CardHeader>
            <CardContent>
              <Donut data={donutData} colors={donutColors} />
            </CardContent>
          </Card>
        </div>

        {/* NPS por loja + por categoria */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">NPS por loja</CardTitle>
              <CardDescription>Ranking das unidades</CardDescription>
            </CardHeader>
            <CardContent>
              <Bars
                data={n.byStore}
                xKey="storeName"
                horizontal
                height={320}
                series={[{ key: "nps", label: "NPS", color: BRAND }]}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">NPS por categoria de produto</CardTitle>
              <CardDescription>Onde a satisfação é maior</CardDescription>
            </CardHeader>
            <CardContent>
              <Bars
                data={n.byCategory}
                xKey="category"
                horizontal
                height={320}
                series={[{ key: "nps", label: "NPS", color: "#ea580c" }]}
              />
            </CardContent>
          </Card>
        </div>

        {/* Alertas */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertTriangle className="h-4 w-4 text-red-600" /> Detratores sem ação
              </CardTitle>
              <CardDescription>Notas ≤ 6 ainda pendentes de follow-up</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {detratoresSemAcao.slice(0, 5).map((r) => (
                <AlertRow
                  key={r.id}
                  icon={Frown}
                  title={`${r.clientName} · ${r.storeName}`}
                  value={
                    <div className="flex items-center gap-2">
                      <ScorePill score={r.score} />
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={acting === r.id}
                        onClick={() => tratarDetrator(r.id)}
                      >
                        {acting === r.id ? "..." : "Tratar detrator"}
                      </Button>
                    </div>
                  }
                  tone="danger"
                />
              ))}
              {detratoresSemAcao.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  Nenhum detrator pendente. Tudo em dia!
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingDown className="h-4 w-4 text-amber-600" /> Lojas com NPS em queda
              </CardTitle>
              <CardDescription>Unidades abaixo de 50 pontos</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {lojasComQueda.slice(0, 5).map((s) => (
                <AlertRow
                  key={`${s.storeName}-${s.uf}`}
                  icon={TrendingDown}
                  title={`${s.storeName} / ${s.uf}`}
                  value={<span className="font-bold tabular-nums text-amber-600">{s.nps}</span>}
                  tone="warning"
                />
              ))}
              {lojasComQueda.length === 0 ? (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  Todas as lojas acima de 50 pontos.
                </p>
              ) : null}
            </CardContent>
          </Card>
        </div>

        {/* Respostas: abas Todas / Promotores */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Respostas dos clientes</CardTitle>
            <CardDescription>Comentários e ações tomadas</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="todas" className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <TabsList>
                  <TabsTrigger value="todas">Todas</TabsTrigger>
                  <TabsTrigger value="promotores">
                    <Gift className="mr-1 h-3.5 w-3.5" /> Promotores
                  </TabsTrigger>
                </TabsList>

                <div className="flex flex-wrap gap-2">
                  <Select value={notaFilter} onValueChange={setNotaFilter}>
                    <SelectTrigger className="w-[150px]">
                      <SelectValue placeholder="Nota" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todas">Todas as notas</SelectItem>
                      <SelectItem value="promotores">Promotores (9-10)</SelectItem>
                      <SelectItem value="neutros">Neutros (7-8)</SelectItem>
                      <SelectItem value="detratores">Detratores (0-6)</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={lojaFilter} onValueChange={setLojaFilter}>
                    <SelectTrigger className="w-[170px]">
                      <SelectValue placeholder="Loja" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todas">Todas as lojas</SelectItem>
                      {lojas.map((l) => (
                        <SelectItem key={l} value={l}>
                          {l}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Aba Todas */}
              <TabsContent value="todas" className="m-0">
                <div className="overflow-x-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-16">Nota</TableHead>
                        <TableHead>Cliente</TableHead>
                        <TableHead>Loja / Vendedor</TableHead>
                        <TableHead>Comentário</TableHead>
                        <TableHead className="w-28">Data</TableHead>
                        <TableHead className="w-44">Ação</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filtered.map((r) => (
                        <TableRow key={r.id} className="hover:bg-muted/50">
                          <TableCell>
                            <ScorePill score={r.score} />
                          </TableCell>
                          <TableCell className="font-medium">{r.clientName}</TableCell>
                          <TableCell>
                            <div className="text-sm">{r.storeName}</div>
                            <div className="text-xs text-muted-foreground">{r.sellerName}</div>
                          </TableCell>
                          <TableCell className="max-w-xs text-sm text-muted-foreground">
                            {r.comment}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {fmtDateShort(r.date)}
                          </TableCell>
                          <TableCell>
                            {r.actionStatus === "pendente" ? (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={acting === r.id}
                                onClick={() => tratarDetrator(r.id)}
                              >
                                {acting === r.id ? "..." : "Registrar ação"}
                              </Button>
                            ) : (
                              <StatusBadge
                                status={r.actionStatus}
                                label={actionStatusLabels[r.actionStatus]}
                              />
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                      {filtered.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                            Nenhuma resposta para os filtros selecionados.
                          </TableCell>
                        </TableRow>
                      ) : null}
                    </TableBody>
                  </Table>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {fmtNum(filtered.length)} respostas exibidas
                </p>
              </TabsContent>

              {/* Aba Promotores */}
              <TabsContent value="promotores" className="m-0 space-y-4">
                <div className="flex items-center justify-between rounded-md border border-emerald-200 bg-emerald-50/50 p-3">
                  <div className="flex items-center gap-2 text-sm text-emerald-700">
                    <Gift className="h-4 w-4" />
                    {fmtNum(promotores.length)} promotores identificados — candidatos a programa de indicação.
                  </div>
                  <Button size="sm" className="bg-[#7f1d1d] hover:bg-[#7f1d1d]/90">
                    Solicitar indicações
                  </Button>
                </div>
                <div className="overflow-x-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-16">Nota</TableHead>
                        <TableHead>Cliente</TableHead>
                        <TableHead>Loja / Vendedor</TableHead>
                        <TableHead>Comentário</TableHead>
                        <TableHead className="w-28">Data</TableHead>
                        <TableHead className="w-44">Pedido de indicação</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {promotores.map((r, i) => {
                        // status visual mockado do pedido de indicação
                        const ref =
                          i % 3 === 0
                            ? { status: "convertida", label: "Indicou cliente" }
                            : i % 3 === 1
                              ? { status: "abordagem", label: "Convite enviado" }
                              : { status: "pendente", label: "Não abordado" }
                        return (
                          <TableRow key={r.id} className="hover:bg-muted/50">
                            <TableCell>
                              <ScorePill score={r.score} />
                            </TableCell>
                            <TableCell className="font-medium">{r.clientName}</TableCell>
                            <TableCell>
                              <div className="text-sm">{r.storeName}</div>
                              <div className="text-xs text-muted-foreground">{r.sellerName}</div>
                            </TableCell>
                            <TableCell className="max-w-xs text-sm text-muted-foreground">
                              <div className="flex items-center gap-1.5">
                                <MessageSquareQuote className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                {r.comment}
                              </div>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {fmtDateShort(r.date)}
                            </TableCell>
                            <TableCell>
                              <StatusBadge status={ref.status} label={ref.label} />
                            </TableCell>
                          </TableRow>
                        )
                      })}
                      {promotores.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                            Nenhum promotor no período.
                          </TableCell>
                        </TableRow>
                      ) : null}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  )
}
