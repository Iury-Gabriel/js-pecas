"use client"

import { useEffect, useMemo, useState } from "react"
import { AppLayout } from "@/components/layout/app-layout"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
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
import { Skeleton } from "@/components/ui/skeleton"
import { Kpi, GoalBar, StatusBadge } from "@/components/jspecas/ui-bits"
import { TrendLine } from "@/components/jspecas/charts"
import { BrazilMap } from "@/components/jspecas/brazil-map"
import { useApi } from "@/components/jspecas/use-api"
import { apiGet } from "@/lib/jspecas-api"
import {
  brl,
  brlShort,
  fmtNum,
  fmtPct,
  type Store,
  type Seller,
} from "@/lib/mock/data"
import {
  Store as StoreIcon,
  DollarSign,
  TrendingUp,
  Target,
  TrendingDown,
  Star,
  Users,
  MapPin,
  UserRound,
  Search,
} from "lucide-react"

const PERF_LABEL: Record<Store["performance"], string> = {
  acima: "Acima da meta",
  meta: "Na meta",
  abaixo: "Abaixo da meta",
}

type StoreDetail = Store & { sellers: Seller[] }

export default function LojasPage() {
  const { data: stores, loading } = useApi(() => apiGet<Store[]>("/lojas"), [])
  const [selectedId, setSelectedId] = useState<string>("")
  const [query, setQuery] = useState("")
  const [regionFilter, setRegionFilter] = useState<string>("todas")
  const [perfFilter, setPerfFilter] = useState<string>("todas")

  // Seleciona a primeira loja assim que a lista chega.
  useEffect(() => {
    if (stores && stores.length && !selectedId) setSelectedId(stores[0].id)
  }, [stores, selectedId])

  // Detalhe da loja selecionada (com vendedores) vindo de /lojas/:id.
  const { data: detail } = useApi(
    () =>
      selectedId
        ? apiGet<StoreDetail>(`/lojas/${selectedId}`)
        : Promise.resolve(null),
    [selectedId]
  )

  const regions = useMemo(
    () => Array.from(new Set((stores ?? []).map((s) => s.region))).sort(),
    [stores]
  )

  // KPIs
  const kpis = useMemo(() => {
    const list = stores ?? []
    const totalRevenue = list.reduce((acc, s) => acc + s.revenueMonth, 0)
    const acima = list.filter((s) => s.performance === "acima").length
    const meta = list.filter((s) => s.performance === "meta").length
    const abaixo = list.filter((s) => s.performance === "abaixo").length
    const avgNps = Math.round(
      list.reduce((acc, s) => acc + s.nps, 0) / (list.length || 1)
    )
    return { totalRevenue, acima, meta, abaixo, avgNps }
  }, [stores])

  // Tabela filtrada
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (stores ?? [])
      .filter((s) => (regionFilter === "todas" ? true : s.region === regionFilter))
      .filter((s) => (perfFilter === "todas" ? true : s.performance === perfFilter))
      .filter((s) =>
        q
          ? [s.name, s.city, s.uf, s.manager].some((v) =>
              v.toLowerCase().includes(q)
            )
          : true
      )
      .sort((a, b) => b.revenueMonth - a.revenueMonth)
  }, [stores, query, regionFilter, perfFilter])

  const selected = detail

  const selectedSellers = useMemo(
    () =>
      detail
        ? [...detail.sellers].sort(
            (a, b) => b.salesRevenueMonth - a.salesRevenueMonth
          )
        : [],
    [detail]
  )

  if (loading || !stores) {
    return (
      <AppLayout
        title="Gestão de Lojas"
        description="Rede de lojas e performance regional"
      >
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <Skeleton className="h-[440px] lg:col-span-2" />
            <Skeleton className="h-[440px]" />
          </div>
          <Skeleton className="h-72" />
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout
      title="Gestão de Lojas"
      description="Rede de lojas e performance regional"
    >
      <div className="space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-5">
          <Kpi
            label="Total de lojas"
            value={fmtNum(stores.length)}
            icon={StoreIcon}
            tone="brand"
            hint={`${regions.length} regiões`}
          />
          <Kpi
            label="Faturamento total"
            value={brlShort(kpis.totalRevenue)}
            icon={DollarSign}
            tone="brand"
            delta={{ value: "6,2% vs mês ant.", positive: true }}
          />
          <Kpi
            label="Acima da meta"
            value={fmtNum(kpis.acima)}
            icon={TrendingUp}
            tone="success"
          />
          <Kpi
            label="Na / abaixo da meta"
            value={`${kpis.meta} / ${kpis.abaixo}`}
            icon={kpis.abaixo > 0 ? TrendingDown : Target}
            tone="warning"
          />
          <Kpi
            label="NPS médio da rede"
            value={kpis.avgNps}
            icon={Star}
            tone="info"
          />
        </div>

        {/* Mapa + painel da loja selecionada */}
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <MapPin className="h-4 w-4 text-[#7f1d1d]" /> Distribuição nacional
              </CardTitle>
              <CardDescription>
                Clique em uma loja no mapa para ver os detalhes
              </CardDescription>
            </CardHeader>
            <CardContent>
              <BrazilMap
                stores={stores}
                onSelect={(s) => setSelectedId(s.id)}
                selectedId={selectedId}
                className="h-[360px]"
              />
            </CardContent>
          </Card>

          {/* Painel lateral de detalhes */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {selected ? selected.name : "Detalhes da loja"}
              </CardTitle>
              <CardDescription>
                {selected
                  ? `${selected.city}/${selected.uf} · ${selected.region}`
                  : "Selecione uma loja"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {selected ? (
                <>
                  <div className="flex items-center justify-between">
                    <StatusBadge
                      status={selected.performance}
                      label={PERF_LABEL[selected.performance]}
                    />
                    <span className="text-xs text-muted-foreground">
                      Gerente:{" "}
                      <span className="font-medium text-foreground">
                        {selected.manager}
                      </span>
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-lg border border-border p-3">
                      <p className="text-xs text-muted-foreground">Faturamento</p>
                      <p className="mt-0.5 font-semibold">
                        {brl(selected.revenueMonth)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border p-3">
                      <p className="text-xs text-muted-foreground">Meta</p>
                      <p className="mt-0.5 font-semibold">
                        {brl(selected.goalMonth)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border p-3">
                      <p className="text-xs text-muted-foreground">NPS</p>
                      <p className="mt-0.5 font-semibold">{selected.nps}</p>
                    </div>
                    <div className="rounded-lg border border-border p-3">
                      <p className="text-xs text-muted-foreground">Vendedores</p>
                      <p className="mt-0.5 font-semibold">
                        {selected.sellersCount}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Atingimento da meta</span>
                      <span>{fmtPct(selected.attainmentPct)}</span>
                    </div>
                    <GoalBar pct={selected.attainmentPct} />
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-border p-3 text-sm">
                    <span className="text-muted-foreground">Leads</span>
                    <span className="font-medium">
                      {fmtNum(selected.leadsAttended)} atendidos /{" "}
                      {fmtNum(selected.leadsReceived)} recebidos
                    </span>
                  </div>

                  <Button variant="outline" className="w-full">
                    Ver relatório completo
                  </Button>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Nenhuma loja selecionada.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Histórico + vendedores da loja selecionada */}
        {selected ? (
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <TrendingUp className="h-4 w-4 text-[#7f1d1d]" /> Evolução de
                  faturamento — {selected.name}
                </CardTitle>
                <CardDescription>Últimos 12 meses</CardDescription>
              </CardHeader>
              <CardContent>
                <TrendLine
                  data={selected.history12}
                  xKey="month"
                  currency
                  series={[
                    { key: "revenue", label: "Faturamento", color: "#7f1d1d" },
                  ]}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="h-4 w-4 text-[#7f1d1d]" /> Vendedores da loja
                </CardTitle>
                <CardDescription>
                  {selectedSellers.length} vendedor
                  {selectedSellers.length === 1 ? "" : "es"} nesta unidade
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {selectedSellers.length ? (
                  selectedSellers.map((sl) => {
                    const perf: Store["performance"] =
                      sl.attainmentPct >= 100
                        ? "acima"
                        : sl.attainmentPct >= 85
                          ? "meta"
                          : "abaixo"
                    return (
                      <div key={sl.id} className="space-y-1.5">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8">
                            <AvatarFallback className="bg-red-50 text-xs font-semibold text-[#7f1d1d]">
                              {sl.initials}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">
                              {sl.name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {fmtNum(sl.salesClosedMonth)} vendas ·{" "}
                              {brlShort(sl.salesRevenueMonth)}
                            </p>
                          </div>
                          <StatusBadge
                            status={perf}
                            label={PERF_LABEL[perf]}
                          />
                        </div>
                        <GoalBar pct={sl.attainmentPct} />
                      </div>
                    )
                  })
                ) : (
                  <div className="flex flex-col items-center gap-2 py-8 text-center text-muted-foreground">
                    <UserRound className="h-6 w-6" />
                    <p className="text-sm">Sem vendedores cadastrados.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        ) : null}

        {/* Tabela filtrável */}
        <Card>
          <CardHeader className="gap-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">Todas as lojas</CardTitle>
                <CardDescription>
                  {filtered.length} de {stores.length} lojas
                </CardDescription>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Buscar loja, cidade, gerente..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="pl-8 sm:w-56"
                  />
                </div>
                <Select value={regionFilter} onValueChange={setRegionFilter}>
                  <SelectTrigger className="sm:w-40">
                    <SelectValue placeholder="Região" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todas">Todas as regiões</SelectItem>
                    {regions.map((r) => (
                      <SelectItem key={r} value={r}>
                        {r}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={perfFilter} onValueChange={setPerfFilter}>
                  <SelectTrigger className="sm:w-40">
                    <SelectValue placeholder="Performance" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todas">Toda performance</SelectItem>
                    <SelectItem value="acima">Acima da meta</SelectItem>
                    <SelectItem value="meta">Na meta</SelectItem>
                    <SelectItem value="abaixo">Abaixo da meta</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
          <Separator />
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Loja</TableHead>
                    <TableHead>Gerente</TableHead>
                    <TableHead className="text-right">Vend.</TableHead>
                    <TableHead className="text-right">Faturamento</TableHead>
                    <TableHead className="text-right">Meta</TableHead>
                    <TableHead className="w-40">Atingimento</TableHead>
                    <TableHead className="text-right">NPS</TableHead>
                    <TableHead className="text-right">Leads (at./rec.)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((s) => (
                    <TableRow
                      key={s.id}
                      onClick={() => setSelectedId(s.id)}
                      data-state={s.id === selectedId ? "selected" : undefined}
                      className="cursor-pointer hover:bg-muted/50"
                    >
                      <TableCell>
                        <div className="font-medium">{s.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {s.city}/{s.uf} · {s.region}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">{s.manager}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {s.sellersCount}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {brl(s.revenueMonth)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">
                        {brl(s.goalMonth)}
                      </TableCell>
                      <TableCell>
                        <GoalBar pct={s.attainmentPct} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {s.nps}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <span className="font-medium">
                          {fmtNum(s.leadsAttended)}
                        </span>
                        <span className="text-muted-foreground">
                          {" "}
                          / {fmtNum(s.leadsReceived)}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={8}
                        className="py-10 text-center text-sm text-muted-foreground"
                      >
                        Nenhuma loja encontrada com os filtros atuais.
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  )
}
