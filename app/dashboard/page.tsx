"use client"

import { AppLayout } from "@/components/layout/app-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Skeleton } from "@/components/ui/skeleton"
import { Kpi, GoalBar, AlertRow } from "@/components/jspecas/ui-bits"
import { TrendLine, Bars, Donut } from "@/components/jspecas/charts"
import { BrazilMap as Map } from "@/components/jspecas/brazil-map"
import { useApi } from "@/components/jspecas/use-api"
import { apiGet } from "@/lib/jspecas-api"
import { brlShort, fmtNum, fmtPct, type DashboardData } from "@/lib/mock/data"
import {
  DollarSign,
  FileText,
  Flame,
  RotateCcw,
  Percent,
  Star,
  AlertTriangle,
  Clock,
  UserX,
  TrendingDown,
  Trophy,
} from "lucide-react"

export default function DashboardPage() {
  const { data: d, loading } = useApi(() => apiGet<DashboardData>("/dashboard/stats"), [])

  return (
    <AppLayout title="Dashboard Executivo" description="Visão geral comercial · JS Peças">
      {loading || !d ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
          </div>
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPIs */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
            <Kpi label="Faturamento do mês" value={brlShort(d.faturamentoMes)} icon={DollarSign} tone="brand" delta={{ value: "8,4% vs mês ant.", positive: true }} />
            <Kpi label="Orçamentos abertos" value={fmtNum(d.orcamentosAbertos)} icon={FileText} tone="info" />
            <Kpi label="Leads quentes" value={fmtNum(d.leadsQuentes)} icon={Flame} tone="danger" />
            <Kpi label="Em reengajamento" value={fmtNum(d.clientesReengajando)} icon={RotateCcw} tone="warning" />
            <Kpi label="Conversão do mês" value={fmtPct(d.taxaConversao)} icon={Percent} tone="success" />
            <Kpi label="NPS geral" value={d.npsGeral} icon={Star} tone="brand" />
          </div>

          {/* Gráficos principais */}
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">Faturamento diário — mês atual vs anterior</CardTitle>
              </CardHeader>
              <CardContent>
                <TrendLine
                  data={d.faturamentoDiario}
                  xKey="dia"
                  currency
                  series={[
                    { key: "atual", label: "Mês atual", color: "#7f1d1d" },
                    { key: "anterior", label: "Mês anterior", color: "#cbd5e1" },
                  ]}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Vendas por canal</CardTitle>
              </CardHeader>
              <CardContent>
                <Donut data={d.vendasPorCanal.map((c) => ({ name: c.canal, value: c.valor }))} />
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">Novos clientes vs reativados</CardTitle>
              </CardHeader>
              <CardContent>
                <Bars
                  data={d.novosVsReativados}
                  xKey="month"
                  series={[
                    { key: "novos", label: "Novos", color: "#7f1d1d" },
                    { key: "reativados", label: "Reativados", color: "#ea580c" },
                  ]}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Distribuição nacional</CardTitle>
              </CardHeader>
              <CardContent>
                <Map stores={d.stores} className="h-[260px]" />
              </CardContent>
            </Card>
          </div>

          {/* Alertas + rankings */}
          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Alertas do dia</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <AlertRow icon={AlertTriangle} title="Orçamentos abandonados +24h" value={d.alertas.orcamentosAbandonados} tone="danger" />
                <AlertRow icon={Clock} title="Leads quentes sem contato +4h" value={d.alertas.leadsQuentesSemContato} tone="warning" />
                <AlertRow icon={UserX} title="Inativos alto valor +45d" value={d.alertas.inativosAltoValor} tone="warning" />
                <AlertRow icon={TrendingDown} title="Lojas abaixo da meta" value={d.alertas.lojasAbaixoMeta} tone="danger" />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Trophy className="h-4 w-4 text-[#7f1d1d]" /> Top 5 vendedores
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {d.topVendedores.map((v, i) => (
                  <div key={v.id} className="flex items-center gap-3">
                    <span className="w-4 text-sm font-bold text-muted-foreground">{i + 1}</span>
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className="bg-red-50 text-xs font-semibold text-[#7f1d1d]">{v.initials}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{v.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{v.storeName}</p>
                    </div>
                    <span className="text-sm font-semibold tabular-nums">{brlShort(v.salesRevenueMonth)}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Trophy className="h-4 w-4 text-[#7f1d1d]" /> Top 5 lojas por conversão
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {d.topLojas.map((s, i) => (
                  <div key={s.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium">
                        {i + 1}. {s.city}/{s.uf}
                      </span>
                      <span className="text-xs text-muted-foreground">{brlShort(s.revenueMonth)}</span>
                    </div>
                    <GoalBar pct={s.attainmentPct} />
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </AppLayout>
  )
}
