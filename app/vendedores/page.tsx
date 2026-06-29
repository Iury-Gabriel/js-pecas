"use client"

import { useMemo, useState } from "react"
import { AppLayout } from "@/components/layout/app-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select"
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Kpi, GoalBar, AlertRow, ScoreBar } from "@/components/jspecas/ui-bits"
import { TrendLine, Bars } from "@/components/jspecas/charts"
import { Skeleton } from "@/components/ui/skeleton"
import { useApi } from "@/components/jspecas/use-api"
import { apiGet, apiSend } from "@/lib/jspecas-api"
import { toast } from "sonner"
import {
  brl,
  brlShort,
  fmtNum,
  fmtPct,
  relTime,
  type Seller,
  type Store,
} from "@/lib/mock/data"
import {
  Users,
  Percent,
  TrendingUp,
  TrendingDown,
  Flame,
  Clock,
  Star,
  Target,
  FileText,
  Trophy,
  ArrowUpDown,
  MessageSquareWarning,
} from "lucide-react"

type SortKey =
  | "salesRevenueMonth"
  | "conversionRate"
  | "ticketMedio"
  | "clientNps"
  | "avgResponseMin"
  | "attainmentPct"

export default function VendedoresPage() {
  const [storeFilter, setStoreFilter] = useState<string>("all")
  const [ufFilter, setUfFilter] = useState<string>("all")
  const [sortKey, setSortKey] = useState<SortKey>("salesRevenueMonth")
  const [selected, setSelected] = useState<Seller | null>(null)
  const [notifying, setNotifying] = useState(false)

  const sellersApi = useApi(() => apiGet<Seller[]>("/vendedores"), [])
  const storesApi = useApi(() => apiGet<Store[]>("/lojas"), [])

  const sellers = useMemo(() => sellersApi.data ?? [], [sellersApi.data])
  const stores = useMemo(() => storesApi.data ?? [], [storesApi.data])

  const loading =
    sellersApi.loading || !sellersApi.data || storesApi.loading || !storesApi.data

  const ufs = useMemo(
    () => Array.from(new Set(sellers.map((s) => s.uf))).sort(),
    [sellers],
  )

  // KPIs gerais (toda a equipe)
  const kpis = useMemo(() => {
    const total = sellers.length
    const avgConv =
      sellers.reduce((a, s) => a + s.conversionRate, 0) / Math.max(1, total)
    const above = sellers.filter((s) => s.attainmentPct >= 100).length
    const below = sellers.filter((s) => s.attainmentPct < 100).length
    return { total, avgConv, above, below }
  }, [sellers])

  // Lista filtrada + ordenada para o ranking
  const ranked = useMemo(() => {
    const filtered = sellers.filter(
      (s) =>
        (storeFilter === "all" || s.storeId === storeFilter) &&
        (ufFilter === "all" || s.uf === ufFilter),
    )
    const asc = sortKey === "avgResponseMin"
    return [...filtered].sort((a, b) =>
      asc ? a[sortKey] - b[sortKey] : b[sortKey] - a[sortKey],
    )
  }, [sellers, storeFilter, ufFilter, sortKey])

  // Cards: melhores por meta (top 12 do filtro corrente, ordenados por meta)
  const cards = useMemo(
    () => [...ranked].sort((a, b) => b.attainmentPct - a.attainmentPct).slice(0, 12),
    [ranked],
  )

  // Alertas
  const hotNoResponse = useMemo(
    () => sellers.filter((s) => s.hotLeadNoResponse),
    [sellers],
  )
  const belowHalf = useMemo(
    () => sellers.filter((s) => s.attainmentPct < 50),
    [sellers],
  )
  const slowResponse = useMemo(
    () =>
      [...sellers]
        .filter((s) => s.avgResponseMin >= 90)
        .sort((a, b) => b.avgResponseMin - a.avgResponseMin)
        .slice(0, 5),
    [sellers],
  )

  const sortLabel: Record<SortKey, string> = {
    salesRevenueMonth: "Vendas (R$)",
    conversionRate: "Conversão %",
    ticketMedio: "Ticket médio",
    clientNps: "NPS clientes",
    avgResponseMin: "Tempo resposta",
    attainmentPct: "Atingimento meta",
  }

  async function handleNotify(seller: Seller) {
    setNotifying(true)
    try {
      await apiSend(`/vendedores/${seller.id}/notificar`, "POST")
      toast.success(`${seller.name} foi notificado.`)
    } catch {
      toast.error("Não foi possível notificar o vendedor.")
    } finally {
      setNotifying(false)
    }
  }

  if (loading) {
    return (
      <AppLayout
        title="Painel de Vendedores"
        description="Performance da equipe comercial"
      >
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
          <Skeleton className="h-10 w-full" />
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-48 w-full" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <Skeleton className="h-[520px] w-full lg:col-span-2" />
            <Skeleton className="h-[520px] w-full" />
          </div>
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout
      title="Painel de Vendedores"
      description="Performance da equipe comercial"
    >
      <div className="space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Kpi
            label="Total de vendedores"
            value={fmtNum(kpis.total)}
            icon={Users}
            tone="brand"
          />
          <Kpi
            label="Média de conversão"
            value={fmtPct(kpis.avgConv)}
            icon={Percent}
            tone="info"
          />
          <Kpi
            label="Acima da meta"
            value={fmtNum(kpis.above)}
            hint="≥ 100% do objetivo"
            icon={TrendingUp}
            tone="success"
          />
          <Kpi
            label="Abaixo da meta"
            value={fmtNum(kpis.below)}
            hint="< 100% do objetivo"
            icon={TrendingDown}
            tone="danger"
          />
        </div>

        {/* Filtros */}
        <div className="flex flex-wrap items-center gap-3">
          <Select value={storeFilter} onValueChange={setStoreFilter}>
            <SelectTrigger className="w-[220px]">
              <SelectValue placeholder="Loja" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as lojas</SelectItem>
              {stores.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name} · {s.city}/{s.uf}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={ufFilter} onValueChange={setUfFilter}>
            <SelectTrigger className="w-[140px]">
              <SelectValue placeholder="UF" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as UFs</SelectItem>
              {ufs.map((uf) => (
                <SelectItem key={uf} value={uf}>
                  {uf}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <span className="ml-auto text-sm text-muted-foreground">
            {ranked.length} vendedor{ranked.length === 1 ? "" : "es"}
          </span>
        </div>

        {/* Cards por vendedor */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {cards.map((s) => (
            <Card
              key={s.id}
              className="cursor-pointer transition-colors hover:border-[#7f1d1d]/40"
              onClick={() => setSelected(s)}
            >
              <CardContent className="space-y-3 p-4">
                <div className="flex items-center gap-3">
                  <Avatar className="h-10 w-10">
                    <AvatarFallback className="bg-red-50 text-sm font-semibold text-[#7f1d1d]">
                      {s.initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{s.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {s.storeName} · {s.uf}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md bg-muted px-2 py-1 text-xs font-bold tabular-nums">
                    {s.avgScore}
                  </span>
                </div>

                <Separator />

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div>
                    <p className="text-base font-bold tabular-nums">
                      {fmtNum(s.activeLeads)}
                    </p>
                    <p className="text-[10px] text-muted-foreground">Leads</p>
                  </div>
                  <div>
                    <p className="text-base font-bold tabular-nums">
                      {fmtNum(s.openQuotes)}
                    </p>
                    <p className="text-[10px] text-muted-foreground">Orçam.</p>
                  </div>
                  <div>
                    <p className="text-base font-bold tabular-nums">
                      {fmtNum(s.salesClosedMonth)}
                    </p>
                    <p className="text-[10px] text-muted-foreground">Vendas</p>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Meta do mês</span>
                    <span className="tabular-nums">
                      {brlShort(s.salesRevenueMonth)} / {brlShort(s.goalMonth)}
                    </span>
                  </div>
                  <GoalBar pct={s.attainmentPct} />
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1 text-muted-foreground">
                    <Percent className="h-3 w-3" /> {fmtPct(s.conversionRate)}
                  </span>
                  <span className="flex items-center gap-1 text-muted-foreground">
                    <Clock className="h-3 w-3" /> {relTime(s.avgResponseMin)}
                  </span>
                  {s.hotLeadNoResponse ? (
                    <span className="flex items-center gap-1 font-medium text-[#7f1d1d]">
                      <Flame className="h-3 w-3" /> Lead quente
                    </span>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Ranking + Alertas */}
        <div className="grid gap-4 lg:grid-cols-3">
          {/* Ranking */}
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Trophy className="h-4 w-4 text-[#7f1d1d]" /> Ranking geral
                </CardTitle>
                <CardDescription>
                  Comparativo da equipe · ordenado por {sortLabel[sortKey]}
                </CardDescription>
              </div>
              <Select
                value={sortKey}
                onValueChange={(v) => setSortKey(v as SortKey)}
              >
                <SelectTrigger className="w-[180px]">
                  <ArrowUpDown className="mr-1 h-3.5 w-3.5" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(sortLabel).map(([k, v]) => (
                    <SelectItem key={k} value={k}>
                      {v}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardHeader>
            <CardContent>
              <div className="max-h-[520px] overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-8">#</TableHead>
                      <TableHead>Vendedor</TableHead>
                      <TableHead className="text-right">Vendas</TableHead>
                      <TableHead className="text-right">Conv.</TableHead>
                      <TableHead className="text-right">Ticket</TableHead>
                      <TableHead className="text-right">NPS</TableHead>
                      <TableHead className="text-right">Resp.</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ranked.map((s, i) => (
                      <TableRow
                        key={s.id}
                        className="cursor-pointer"
                        onClick={() => setSelected(s)}
                      >
                        <TableCell className="font-bold text-muted-foreground tabular-nums">
                          {i + 1}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Avatar className="h-7 w-7">
                              <AvatarFallback className="bg-red-50 text-[10px] font-semibold text-[#7f1d1d]">
                                {s.initials}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium">
                                {s.name}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                {s.storeName} · {s.uf}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {brl(s.salesRevenueMonth)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {fmtPct(s.conversionRate)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {brl(s.ticketMedio)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Star className="h-3 w-3 text-amber-500" />
                            {s.clientNps}
                          </span>
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">
                          {relTime(s.avgResponseMin)}
                        </TableCell>
                      </TableRow>
                    ))}
                    {ranked.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className="py-8 text-center text-sm text-muted-foreground"
                        >
                          Nenhum vendedor para o filtro selecionado.
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {/* Alertas */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <MessageSquareWarning className="h-4 w-4 text-[#7f1d1d]" />{" "}
                Alertas da equipe
              </CardTitle>
              <CardDescription>Pontos de atenção comercial</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Lead quente sem resposta +4h
                </p>
                {hotNoResponse.slice(0, 4).map((s) => (
                  <AlertRow
                    key={s.id}
                    icon={Flame}
                    title={`${s.name} · ${s.uf}`}
                    value="quente"
                    tone="danger"
                  />
                ))}
                {hotNoResponse.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Nenhum lead quente pendente.
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Abaixo de 50% da meta
                </p>
                {belowHalf.slice(0, 4).map((s) => (
                  <AlertRow
                    key={s.id}
                    icon={Target}
                    title={`${s.name} · ${s.storeName}`}
                    value={`${s.attainmentPct.toFixed(0)}%`}
                    tone="warning"
                  />
                ))}
                {belowHalf.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Toda a equipe acima de 50%.
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Resposta lenta (carteira)
                </p>
                {slowResponse.map((s) => (
                  <AlertRow
                    key={s.id}
                    icon={Clock}
                    title={`${s.name} · ${s.uf}`}
                    value={relTime(s.avgResponseMin)}
                    tone="info"
                  />
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Dialog de perfil */}
      <Dialog
        open={selected !== null}
        onOpenChange={(o) => !o && setSelected(null)}
      >
        <DialogContent className="max-h-[90vh] overflow-auto sm:max-w-2xl">
          {selected ? (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <Avatar className="h-12 w-12">
                    <AvatarFallback className="bg-red-50 text-base font-semibold text-[#7f1d1d]">
                      {selected.initials}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <DialogTitle>{selected.name}</DialogTitle>
                    <DialogDescription>
                      {selected.storeName} · {selected.uf}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-5">
                {/* Métricas resumo */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-xs text-muted-foreground">Vendas/mês</p>
                    <p className="mt-1 text-lg font-bold tabular-nums">
                      {brlShort(selected.salesRevenueMonth)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-xs text-muted-foreground">Conversão</p>
                    <p className="mt-1 text-lg font-bold tabular-nums">
                      {fmtPct(selected.conversionRate)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-xs text-muted-foreground">Ticket médio</p>
                    <p className="mt-1 text-lg font-bold tabular-nums">
                      {brlShort(selected.ticketMedio)}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border p-3">
                    <p className="text-xs text-muted-foreground">NPS clientes</p>
                    <p className="mt-1 text-lg font-bold tabular-nums">
                      {selected.clientNps}
                    </p>
                  </div>
                </div>

                {/* Score + meta */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      Score médio de carteira
                    </p>
                    <ScoreBar score={selected.avgScore} />
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      Atingimento da meta
                    </p>
                    <GoalBar pct={selected.attainmentPct} />
                  </div>
                </div>

                {/* Faturamento 12 meses */}
                <div>
                  <p className="mb-1 flex items-center gap-2 text-sm font-semibold">
                    <FileText className="h-4 w-4 text-[#7f1d1d]" /> Faturamento
                    (12 meses)
                  </p>
                  <TrendLine
                    data={selected.history12}
                    xKey="month"
                    currency
                    height={200}
                    series={[
                      { key: "revenue", label: "Faturamento", color: "#7f1d1d" },
                    ]}
                  />
                </div>

                {/* Leads recebidos vs atendidos */}
                <div>
                  <p className="mb-1 flex items-center gap-2 text-sm font-semibold">
                    <Users className="h-4 w-4 text-[#7f1d1d]" /> Leads recebidos
                    vs atendidos
                  </p>
                  <Bars
                    data={[
                      {
                        label: "Carteira",
                        recebidos: selected.leadsReceived,
                        atendidos: selected.leadsAttended,
                      },
                    ]}
                    xKey="label"
                    height={180}
                    series={[
                      { key: "recebidos", label: "Recebidos", color: "#cbd5e1" },
                      { key: "atendidos", label: "Atendidos", color: "#7f1d1d" },
                    ]}
                  />
                  <p className="mt-1 text-center text-xs text-muted-foreground">
                    {fmtNum(selected.leadsAttended)} de{" "}
                    {fmtNum(selected.leadsReceived)} atendidos ·{" "}
                    {fmtPct(
                      (selected.leadsAttended /
                        Math.max(1, selected.leadsReceived)) *
                        100,
                    )}
                  </p>
                </div>

                <Separator />

                <div className="flex flex-wrap justify-end gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={notifying}
                    onClick={() => handleNotify(selected)}
                  >
                    Notificar vendedor
                  </Button>
                </div>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </AppLayout>
  )
}
