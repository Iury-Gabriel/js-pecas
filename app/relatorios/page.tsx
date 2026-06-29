"use client"

import * as React from "react"
import { useState } from "react"
import { AppLayout } from "@/components/layout/app-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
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
import { Kpi, StatusBadge, GoalBar, ScoreBar } from "@/components/jspecas/ui-bits"
import { TrendLine, Bars, Donut } from "@/components/jspecas/charts"
import { useApi } from "@/components/jspecas/use-api"
import { apiGet } from "@/lib/jspecas-api"
import {
  type Store,
  type Seller,
  type ClientStatus,
  type LeadTier,
  type QuoteReason,
  type QuoteStatus,
  type CrossSellStatus,
  type CampaignStatus,
  type PartStatus,
  type ReferralStatus,
  type Performance,
  campaignStatusLabels,
  partStatusLabels,
  referralStatusLabels,
  quoteStatusLabels,
  crossSellStatusLabels,
  statusLabels,
  tierLabels,
  brl,
  brlShort,
  fmtNum,
  fmtPct,
  fmtDateShort,
} from "@/lib/mock/data"
import {
  BarChart3,
  Building2,
  Users,
  UserSquare2,
  FileText,
  Repeat2,
  Megaphone,
  Star,
  Boxes,
  Share2,
  Download,
  DollarSign,
  Percent,
  Flame,
  Trophy,
  TrendingUp,
} from "lucide-react"

// ----------------------------------------------------------------------------
// Lista de relatórios disponíveis (menu lateral)
// ----------------------------------------------------------------------------
type ReportKey =
  | "comercial"
  | "lojas"
  | "vendedores"
  | "clientes"
  | "orcamentos"
  | "crosssell"
  | "campanhas"
  | "nps"
  | "estoque"
  | "indicacoes"

const REPORTS: { key: ReportKey; label: string; icon: React.ComponentType<{ className?: string }>; desc: string }[] = [
  { key: "comercial", label: "Performance comercial geral", icon: BarChart3, desc: "Faturamento, conversão e tendências consolidadas" },
  { key: "lojas", label: "Performance por loja", icon: Building2, desc: "Ranking de filiais por meta e faturamento" },
  { key: "vendedores", label: "Performance por vendedor", icon: UserSquare2, desc: "Produtividade e conversão da equipe" },
  { key: "clientes", label: "Base de clientes", icon: Users, desc: "Distribuição por status, tier e valor" },
  { key: "orcamentos", label: "Orçamentos", icon: FileText, desc: "Funil de orçamentos e motivos de perda" },
  { key: "crosssell", label: "Cross-sell", icon: Repeat2, desc: "Oportunidades de venda complementar" },
  { key: "campanhas", label: "Campanhas", icon: Megaphone, desc: "Resultados de disparos e ROI" },
  { key: "nps", label: "NPS", icon: Star, desc: "Evolução de satisfação e detratores" },
  { key: "estoque", label: "Estoque", icon: Boxes, desc: "Cobertura, rupturas e itens encalhados" },
  { key: "indicacoes", label: "Indicações", icon: Share2, desc: "Programa indique e ganhe" },
]

// ----------------------------------------------------------------------------
// Shapes retornados por GET /api/relatorios/:type
// ----------------------------------------------------------------------------
type StoreLite = Store
type SellerLite = Seller

interface ComercialReport {
  title: string
  faturamentoMes: number
  taxaConversao: number
  leadsQuentes: number
  npsGeral: number
  faturamentoDiario: { dia: string; atual: number; anterior: number }[]
  novosVsReativados: { month: string; novos: number; reativados: number }[]
  vendasPorCanal: { canal: string; valor: number }[]
  stores: StoreLite[]
}
interface LojasReport {
  title: string
  totalRevenue: number
  acimaMeta: number
  npsMedio: number
  count: number
  stores: StoreLite[]
}
interface VendedoresReport {
  title: string
  count: number
  totalSales: number
  avgConversion: number
  avgScore: number
  sellers: SellerLite[]
}
interface ClienteTop {
  id: string
  name: string
  company: string
  status: ClientStatus
  tier: LeadTier
  totalPurchased: number
  score: number
}
interface ClientesReport {
  title: string
  total: number
  byStatus: Record<string, number>
  byTier: Record<string, number>
  novosVsReativados: { month: string; novos: number; reativados: number }[]
  topClients: ClienteTop[]
}
interface QuoteRow {
  id: string
  clientName: string
  sellerName: string
  total: number
  reason: QuoteReason
  reasonLabel: string
  status: QuoteStatus
  createdAt: string
}
interface OrcamentosReport {
  title: string
  count: number
  total: number
  recuperados: number
  abandonados: number
  byStatus: Record<string, number>
  byReason: { reason: string; label: string; count: number; total: number }[]
  quotes: QuoteRow[]
}
interface CrossSellRow {
  id: string
  clientName: string
  recommendedProduct: string
  category: string
  estimatedValue: number
  status: CrossSellStatus
}
interface CrossSellReport {
  title: string
  count: number
  convertidas: number
  potencial: number
  conversao: number
  byCategory: { category: string; total: number }[]
  ops: CrossSellRow[]
}
interface CampaignRow {
  id: string
  name: string
  status: CampaignStatus
  metrics: { sent: number; opened: number; responded: number; converted: number; revenue: number }
}
interface CampanhasReport {
  title: string
  count: number
  sent: number
  converted: number
  revenue: number
  campaigns: CampaignRow[]
}
interface NpsReport {
  title: string
  overall: number
  promoters: number
  neutrals: number
  detractors: number
  promotersPct: number
  detractorsPct: number
  totalResponses: number
  variationVsPrev: number
  monthlyEvolution: { month: string; nps: number }[]
  byStore: { storeName: string; uf: string; nps: number }[]
}
interface PartRow {
  code: string
  description: string
  category: string
  totalStock: number
  min: number
  status: PartStatus
}
interface EstoqueReport {
  title: string
  total: number
  byStatus: Record<string, number>
  ruptura: number
  baixo: number
  encalhado: number
  parts: PartRow[]
}
interface ReferralRow {
  id: string
  referrer: string
  referred: string
  storeName: string
  saleValue: number
  status: ReferralStatus
  date: string
}
interface IndicacoesReport {
  title: string
  total: number
  conversionRate: number
  revenue: number
  byStatus: Record<string, number>
  referrals: ReferralRow[]
}

// ----------------------------------------------------------------------------
// Util de exportação CSV (download real no browser via Blob)
// ----------------------------------------------------------------------------
function downloadCsv(filename: string, header: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => {
    const s = String(v ?? "")
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [header.map(esc).join(";"), ...rows.map((r) => r.map(esc).join(";"))]
  const csv = "﻿" + lines.join("\r\n") // BOM para Excel reconhecer acentos
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export default function RelatoriosPage() {
  const [active, setActive] = useState<ReportKey>("comercial")
  const [periodo, setPeriodo] = useState("12m")

  const current = REPORTS.find((r) => r.key === active)!

  const { data, loading } = useApi<Record<string, unknown>>(
    () => apiGet<Record<string, unknown>>(`/relatorios/${active}`),
    [active],
  )

  // --- Exportar CSV a partir dos dados carregados ----------------------------
  function handleExport() {
    if (!data) return
    const fname = `relatorio-${active}.csv`
    switch (active) {
      case "comercial": {
        const d = data as unknown as ComercialReport
        downloadCsv(
          fname,
          ["Loja", "UF", "Gerente", "Faturamento", "Meta", "Atingimento(%)", "NPS"],
          d.stores.map((s) => [`${s.city}`, s.uf, s.manager, s.revenueMonth, s.goalMonth, s.attainmentPct, s.nps]),
        )
        break
      }
      case "lojas": {
        const d = data as unknown as LojasReport
        downloadCsv(
          fname,
          ["Loja", "UF", "Regiao", "Vendedores", "Faturamento", "Meta", "Atingimento(%)", "NPS", "Performance"],
          d.stores.map((s) => [s.city, s.uf, s.region, s.sellersCount, s.revenueMonth, s.goalMonth, s.attainmentPct, s.nps, s.performance]),
        )
        break
      }
      case "vendedores": {
        const d = data as unknown as VendedoresReport
        downloadCsv(
          fname,
          ["Vendedor", "Loja", "Vendas", "Receita", "Conversao(%)", "Score"],
          d.sellers.map((s) => [s.name, s.storeName, s.salesClosedMonth, s.salesRevenueMonth, s.conversionRate, s.avgScore]),
        )
        break
      }
      case "clientes": {
        const d = data as unknown as ClientesReport
        downloadCsv(
          fname,
          ["Cliente", "Empresa", "Status", "Tier", "Total comprado", "Score"],
          d.topClients.map((c) => [c.name, c.company, c.status, c.tier, c.totalPurchased, c.score]),
        )
        break
      }
      case "orcamentos": {
        const d = data as unknown as OrcamentosReport
        downloadCsv(
          fname,
          ["Cliente", "Vendedor", "Valor", "Motivo", "Status", "Criado"],
          d.quotes.map((q) => [q.clientName, q.sellerName, q.total, q.reasonLabel, q.status, q.createdAt]),
        )
        break
      }
      case "crosssell": {
        const d = data as unknown as CrossSellReport
        downloadCsv(
          fname,
          ["Cliente", "Produto recomendado", "Categoria", "Valor estimado", "Status"],
          d.ops.map((o) => [o.clientName, o.recommendedProduct, o.category, o.estimatedValue, o.status]),
        )
        break
      }
      case "campanhas": {
        const d = data as unknown as CampanhasReport
        downloadCsv(
          fname,
          ["Campanha", "Enviados", "Aberturas", "Conversoes", "Receita", "Status"],
          d.campaigns.map((c) => [c.name, c.metrics.sent, c.metrics.opened, c.metrics.converted, c.metrics.revenue, c.status]),
        )
        break
      }
      case "nps": {
        const d = data as unknown as NpsReport
        downloadCsv(
          fname,
          ["Loja", "UF", "NPS"],
          d.byStore.map((s) => [s.storeName, s.uf, s.nps]),
        )
        break
      }
      case "estoque": {
        const d = data as unknown as EstoqueReport
        downloadCsv(
          fname,
          ["Codigo", "Descricao", "Categoria", "Estoque", "Minimo", "Status"],
          d.parts.map((p) => [p.code, p.description, p.category, p.totalStock, p.min, p.status]),
        )
        break
      }
      case "indicacoes": {
        const d = data as unknown as IndicacoesReport
        downloadCsv(
          fname,
          ["Indicou", "Indicado", "Loja", "Valor", "Status", "Data"],
          d.referrals.map((r) => [r.referrer, r.referred, r.storeName, r.saleValue, r.status, r.date]),
        )
        break
      }
    }
  }

  // KPIs do topo, variam por relatório -----------------------------------------
  function renderKpis() {
    if (!data) return null
    switch (active) {
      case "comercial": {
        const d = data as unknown as ComercialReport
        return (
          <>
            <Kpi label="Faturamento do mês" value={brlShort(d.faturamentoMes)} icon={DollarSign} tone="brand" delta={{ value: "8,4% vs mês ant.", positive: true }} />
            <Kpi label="Conversão" value={fmtPct(d.taxaConversao)} icon={Percent} tone="success" />
            <Kpi label="Leads quentes" value={fmtNum(d.leadsQuentes)} icon={Flame} tone="danger" />
            <Kpi label="NPS geral" value={d.npsGeral} icon={Star} tone="brand" />
          </>
        )
      }
      case "lojas": {
        const d = data as unknown as LojasReport
        return (
          <>
            <Kpi label="Lojas ativas" value={fmtNum(d.count)} icon={Building2} tone="brand" />
            <Kpi label="Faturamento total" value={brlShort(d.totalRevenue)} icon={DollarSign} tone="success" />
            <Kpi label="Acima da meta" value={fmtNum(d.acimaMeta)} icon={TrendingUp} tone="success" />
            <Kpi label="NPS médio" value={d.npsMedio} icon={Star} tone="brand" />
          </>
        )
      }
      case "vendedores": {
        const d = data as unknown as VendedoresReport
        return (
          <>
            <Kpi label="Vendedores" value={fmtNum(d.count)} icon={Users} tone="brand" />
            <Kpi label="Vendas fechadas" value={fmtNum(d.totalSales)} icon={Trophy} tone="success" />
            <Kpi label="Conversão média" value={fmtPct(d.avgConversion)} icon={Percent} tone="info" />
            <Kpi label="Score médio" value={d.avgScore} icon={Star} tone="brand" />
          </>
        )
      }
      case "clientes": {
        const d = data as unknown as ClientesReport
        return (
          <>
            <Kpi label="Total de clientes" value={fmtNum(d.total)} icon={Users} tone="brand" />
            <Kpi label="Ativos" value={fmtNum(d.byStatus["ativo"] || 0)} icon={TrendingUp} tone="success" />
            <Kpi label="Reengajando" value={fmtNum(d.byStatus["reengajando"] || 0)} icon={Repeat2} tone="warning" />
            <Kpi label="Tier quente" value={fmtNum(d.byTier["quente"] || 0)} icon={Flame} tone="danger" />
          </>
        )
      }
      case "orcamentos": {
        const d = data as unknown as OrcamentosReport
        return (
          <>
            <Kpi label="Orçamentos" value={fmtNum(d.count)} icon={FileText} tone="brand" />
            <Kpi label="Valor total" value={brlShort(d.total)} icon={DollarSign} tone="info" />
            <Kpi label="Recuperados" value={fmtNum(d.recuperados)} icon={TrendingUp} tone="success" />
            <Kpi label="Abandonados" value={fmtNum(d.abandonados)} icon={FileText} tone="danger" />
          </>
        )
      }
      case "crosssell": {
        const d = data as unknown as CrossSellReport
        return (
          <>
            <Kpi label="Oportunidades" value={fmtNum(d.count)} icon={Repeat2} tone="brand" />
            <Kpi label="Convertidas" value={fmtNum(d.convertidas)} icon={Trophy} tone="success" />
            <Kpi label="Potencial estimado" value={brlShort(d.potencial)} icon={DollarSign} tone="info" />
            <Kpi label="Conversão" value={fmtPct(d.conversao)} icon={Percent} tone="success" />
          </>
        )
      }
      case "campanhas": {
        const d = data as unknown as CampanhasReport
        return (
          <>
            <Kpi label="Campanhas" value={fmtNum(d.count)} icon={Megaphone} tone="brand" />
            <Kpi label="Disparos" value={fmtNum(d.sent)} icon={Users} tone="info" />
            <Kpi label="Conversões" value={fmtNum(d.converted)} icon={Trophy} tone="success" />
            <Kpi label="Receita gerada" value={brlShort(d.revenue)} icon={DollarSign} tone="brand" />
          </>
        )
      }
      case "nps": {
        const d = data as unknown as NpsReport
        return (
          <>
            <Kpi label="NPS geral" value={d.overall} icon={Star} tone="brand" delta={{ value: `${d.variationVsPrev} vs mês ant.`, positive: d.variationVsPrev >= 0 }} />
            <Kpi label="Promotores" value={fmtPct(d.promotersPct)} icon={TrendingUp} tone="success" />
            <Kpi label="Detratores" value={fmtPct(d.detractorsPct)} icon={FileText} tone="danger" />
            <Kpi label="Respostas" value={fmtNum(d.totalResponses)} icon={Users} tone="info" />
          </>
        )
      }
      case "estoque": {
        const d = data as unknown as EstoqueReport
        return (
          <>
            <Kpi label="SKUs ativos" value={fmtNum(d.total)} icon={Boxes} tone="brand" />
            <Kpi label="Em ruptura" value={fmtNum(d.ruptura)} icon={FileText} tone="danger" />
            <Kpi label="Estoque baixo" value={fmtNum(d.baixo)} icon={FileText} tone="warning" />
            <Kpi label="Encalhados" value={fmtNum(d.encalhado)} icon={Boxes} tone="info" />
          </>
        )
      }
      case "indicacoes": {
        const d = data as unknown as IndicacoesReport
        return (
          <>
            <Kpi label="Indicações" value={fmtNum(d.total)} icon={Share2} tone="brand" />
            <Kpi label="Conversão" value={fmtPct(d.conversionRate)} icon={Percent} tone="success" />
            <Kpi label="Receita gerada" value={brlShort(d.revenue)} icon={DollarSign} tone="info" />
            <Kpi label="Fechadas" value={fmtNum(d.byStatus["fechou"] || 0)} icon={Users} tone="warning" />
          </>
        )
      }
    }
  }

  const comercial = active === "comercial" && data ? (data as unknown as ComercialReport) : null
  const lojas = active === "lojas" && data ? (data as unknown as LojasReport) : null
  const vendedores = active === "vendedores" && data ? (data as unknown as VendedoresReport) : null
  const clientes = active === "clientes" && data ? (data as unknown as ClientesReport) : null
  const orcamentos = active === "orcamentos" && data ? (data as unknown as OrcamentosReport) : null
  const crosssell = active === "crosssell" && data ? (data as unknown as CrossSellReport) : null
  const campanhas = active === "campanhas" && data ? (data as unknown as CampanhasReport) : null
  const nps = active === "nps" && data ? (data as unknown as NpsReport) : null
  const estoque = active === "estoque" && data ? (data as unknown as EstoqueReport) : null
  const indicacoes = active === "indicacoes" && data ? (data as unknown as IndicacoesReport) : null

  const perfLabel = (p: Performance) => (p === "acima" ? "Acima" : p === "meta" ? "Na meta" : "Abaixo")

  return (
    <AppLayout title="Relatorios e Inteligencia" description="Relatorios consolidados">
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        {/* -------------------- Menu lateral -------------------- */}
        <Card className="h-fit lg:sticky lg:top-4">
          <CardHeader>
            <CardTitle className="text-base">Relatórios disponíveis</CardTitle>
            <CardDescription>Selecione para visualizar</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1">
            {REPORTS.map((r) => {
              const Icon = r.icon
              const isActive = r.key === active
              return (
                <Button
                  key={r.key}
                  variant={isActive ? "default" : "ghost"}
                  onClick={() => setActive(r.key)}
                  className={
                    isActive
                      ? "w-full justify-start gap-2 bg-[#7f1d1d] text-white hover:bg-[#7f1d1d]/90"
                      : "w-full justify-start gap-2 text-muted-foreground"
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate text-left text-sm">{r.label}</span>
                </Button>
              )
            })}
          </CardContent>
        </Card>

        {/* -------------------- Área principal -------------------- */}
        <div className="space-y-6">
          {/* Cabeçalho do relatório + filtros */}
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <current.icon className="h-5 w-5 text-[#7f1d1d]" />
                {current.label}
              </h2>
              <p className="text-sm text-muted-foreground">{current.desc}</p>
            </div>
            <Button
              onClick={handleExport}
              disabled={loading || !data}
              className="gap-2 bg-[#7f1d1d] text-white hover:bg-[#7f1d1d]/90"
            >
              <Download className="h-4 w-4" /> Exportar
            </Button>
          </div>

          <Card>
            <CardContent className="flex flex-wrap items-center gap-3 p-4">
              <span className="text-xs font-medium text-muted-foreground">Filtros:</span>
              <Select value={periodo} onValueChange={setPeriodo}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Período" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="30d">Últimos 30 dias</SelectItem>
                  <SelectItem value="90d">Últimos 90 dias</SelectItem>
                  <SelectItem value="6m">Últimos 6 meses</SelectItem>
                  <SelectItem value="12m">Últimos 12 meses</SelectItem>
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          {/* KPIs */}
          {loading || !data ? (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-24 w-full" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{renderKpis()}</div>
          )}

          {/* Conteúdo específico do relatório */}
          {loading || !data ? (
            <div className="space-y-4">
              <Skeleton className="h-72 w-full" />
              <Skeleton className="h-80 w-full" />
            </div>
          ) : (
            <>
              {comercial && (
                <>
                  <div className="grid gap-4 lg:grid-cols-3">
                    <Card className="lg:col-span-2">
                      <CardHeader>
                        <CardTitle className="text-base">Faturamento diário — atual vs anterior</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <TrendLine
                          data={comercial.faturamentoDiario}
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
                        <Donut data={comercial.vendasPorCanal.map((c) => ({ name: c.canal, value: c.valor }))} />
                      </CardContent>
                    </Card>
                  </div>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Resumo por loja</CardTitle>
                      <CardDescription>Top filiais por faturamento no período</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Loja</TableHead>
                            <TableHead>Gerente</TableHead>
                            <TableHead className="text-right">Faturamento</TableHead>
                            <TableHead className="text-right">Meta</TableHead>
                            <TableHead className="w-[160px]">Atingimento</TableHead>
                            <TableHead className="text-right">NPS</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {comercial.stores.slice(0, 8).map((s) => (
                            <TableRow key={s.id} className="hover:bg-muted/50">
                              <TableCell className="font-medium">{s.city}/{s.uf}</TableCell>
                              <TableCell className="text-muted-foreground">{s.manager}</TableCell>
                              <TableCell className="text-right tabular-nums">{brl(s.revenueMonth)}</TableCell>
                              <TableCell className="text-right tabular-nums text-muted-foreground">{brlShort(s.goalMonth)}</TableCell>
                              <TableCell><GoalBar pct={s.attainmentPct} /></TableCell>
                              <TableCell className="text-right tabular-nums font-semibold">{s.nps}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </>
              )}

              {lojas && (
                <>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Faturamento por loja</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Bars
                        data={lojas.stores.slice(0, 10).map((s) => ({ loja: `${s.city}/${s.uf}`, faturamento: s.revenueMonth }))}
                        xKey="loja"
                        horizontal
                        series={[{ key: "faturamento", label: "Faturamento", color: "#7f1d1d" }]}
                        height={320}
                      />
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Detalhamento por filial</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Loja</TableHead>
                            <TableHead>Região</TableHead>
                            <TableHead className="text-right">Vendedores</TableHead>
                            <TableHead className="text-right">Faturamento</TableHead>
                            <TableHead className="w-[160px]">Meta</TableHead>
                            <TableHead>Status</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {lojas.stores.map((s) => (
                            <TableRow key={s.id} className="hover:bg-muted/50">
                              <TableCell className="font-medium">{s.city}/{s.uf}</TableCell>
                              <TableCell className="text-muted-foreground">{s.region}</TableCell>
                              <TableCell className="text-right tabular-nums">{s.sellersCount}</TableCell>
                              <TableCell className="text-right tabular-nums">{brl(s.revenueMonth)}</TableCell>
                              <TableCell><GoalBar pct={s.attainmentPct} /></TableCell>
                              <TableCell>
                                <StatusBadge status={s.performance} label={perfLabel(s.performance)} />
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </>
              )}

              {vendedores && (
                <>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Top vendedores por faturamento</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Bars
                        data={vendedores.sellers.slice(0, 10).map((s) => ({ nome: s.name, receita: s.salesRevenueMonth }))}
                        xKey="nome"
                        horizontal
                        series={[{ key: "receita", label: "Receita", color: "#7f1d1d" }]}
                        height={320}
                      />
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Produtividade da equipe</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Vendedor</TableHead>
                            <TableHead>Loja</TableHead>
                            <TableHead className="text-right">Vendas</TableHead>
                            <TableHead className="text-right">Receita</TableHead>
                            <TableHead className="text-right">Conversão</TableHead>
                            <TableHead className="w-[140px]">Score</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {vendedores.sellers.slice(0, 15).map((s) => (
                            <TableRow key={s.id} className="hover:bg-muted/50">
                              <TableCell className="font-medium">{s.name}</TableCell>
                              <TableCell className="text-muted-foreground">{s.storeName}</TableCell>
                              <TableCell className="text-right tabular-nums">{s.salesClosedMonth}</TableCell>
                              <TableCell className="text-right tabular-nums">{brl(s.salesRevenueMonth)}</TableCell>
                              <TableCell className="text-right tabular-nums">{fmtPct(s.conversionRate)}</TableCell>
                              <TableCell><ScoreBar score={s.avgScore} /></TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </>
              )}

              {clientes && (
                <>
                  <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base">Clientes por status</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <Donut
                          data={Object.entries(clientes.byStatus).map(([k, v]) => ({
                            name: statusLabels[k as keyof typeof statusLabels] ?? k,
                            value: v,
                          }))}
                        />
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base">Novos vs reativados (12m)</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <Bars
                          data={clientes.novosVsReativados}
                          xKey="month"
                          series={[
                            { key: "novos", label: "Novos", color: "#7f1d1d" },
                            { key: "reativados", label: "Reativados", color: "#ea580c" },
                          ]}
                        />
                      </CardContent>
                    </Card>
                  </div>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Clientes de maior valor</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Cliente</TableHead>
                            <TableHead>Empresa</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Tier</TableHead>
                            <TableHead className="text-right">Total comprado</TableHead>
                            <TableHead className="w-[140px]">Score</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {clientes.topClients.map((c) => (
                            <TableRow key={c.id} className="hover:bg-muted/50">
                              <TableCell className="font-medium">{c.name}</TableCell>
                              <TableCell className="text-muted-foreground">{c.company}</TableCell>
                              <TableCell><StatusBadge status={c.status} label={statusLabels[c.status]} /></TableCell>
                              <TableCell><StatusBadge status={c.tier} label={tierLabels[c.tier]} /></TableCell>
                              <TableCell className="text-right tabular-nums">{brl(c.totalPurchased)}</TableCell>
                              <TableCell><ScoreBar score={c.score} /></TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </>
              )}

              {orcamentos && (
                <>
                  <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base">Motivos de não fechamento</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <Bars
                          data={orcamentos.byReason.map((r) => ({ motivo: r.label, qtd: r.count }))}
                          xKey="motivo"
                          horizontal
                          series={[{ key: "qtd", label: "Orçamentos", color: "#b91c1c" }]}
                        />
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base">Distribuição por status</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <Donut
                          data={Object.entries(orcamentos.byStatus).map(([k, v]) => ({
                            name: quoteStatusLabels[k as keyof typeof quoteStatusLabels] ?? k,
                            value: v,
                          }))}
                        />
                      </CardContent>
                    </Card>
                  </div>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Orçamentos recentes</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Cliente</TableHead>
                            <TableHead>Vendedor</TableHead>
                            <TableHead className="text-right">Valor</TableHead>
                            <TableHead>Motivo</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Criado</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {orcamentos.quotes.map((q) => (
                            <TableRow key={q.id} className="hover:bg-muted/50">
                              <TableCell className="font-medium">{q.clientName}</TableCell>
                              <TableCell className="text-muted-foreground">{q.sellerName}</TableCell>
                              <TableCell className="text-right tabular-nums">{brl(q.total)}</TableCell>
                              <TableCell className="text-muted-foreground">{q.reasonLabel}</TableCell>
                              <TableCell><StatusBadge status={q.status} label={quoteStatusLabels[q.status]} /></TableCell>
                              <TableCell className="text-right text-muted-foreground">{fmtDateShort(q.createdAt)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </>
              )}

              {crosssell && (
                <>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Oportunidades por categoria</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Bars
                        data={crosssell.byCategory.slice(0, 8).map((c) => ({ categoria: c.category, potencial: c.total }))}
                        xKey="categoria"
                        horizontal
                        series={[{ key: "potencial", label: "Potencial", color: "#7f1d1d" }]}
                      />
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Oportunidades identificadas</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Cliente</TableHead>
                            <TableHead>Produto recomendado</TableHead>
                            <TableHead>Categoria</TableHead>
                            <TableHead className="text-right">Valor estimado</TableHead>
                            <TableHead>Status</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {crosssell.ops.map((o) => (
                            <TableRow key={o.id} className="hover:bg-muted/50">
                              <TableCell className="font-medium">{o.clientName}</TableCell>
                              <TableCell>{o.recommendedProduct}</TableCell>
                              <TableCell className="text-muted-foreground">{o.category}</TableCell>
                              <TableCell className="text-right tabular-nums">{brl(o.estimatedValue)}</TableCell>
                              <TableCell><StatusBadge status={o.status} label={crossSellStatusLabels[o.status]} /></TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </>
              )}

              {campanhas && (
                <>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Receita por campanha</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Bars
                        data={campanhas.campaigns.slice(0, 10).map((c) => ({ nome: c.name, receita: c.metrics.revenue }))}
                        xKey="nome"
                        horizontal
                        series={[{ key: "receita", label: "Receita", color: "#7f1d1d" }]}
                        height={340}
                      />
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Resultados das campanhas</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Campanha</TableHead>
                            <TableHead className="text-right">Enviados</TableHead>
                            <TableHead className="text-right">Aberturas</TableHead>
                            <TableHead className="text-right">Conversões</TableHead>
                            <TableHead className="text-right">Receita</TableHead>
                            <TableHead>Status</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {campanhas.campaigns.map((c) => (
                            <TableRow key={c.id} className="hover:bg-muted/50">
                              <TableCell className="font-medium">{c.name}</TableCell>
                              <TableCell className="text-right tabular-nums">{fmtNum(c.metrics.sent)}</TableCell>
                              <TableCell className="text-right tabular-nums">{fmtNum(c.metrics.opened)}</TableCell>
                              <TableCell className="text-right tabular-nums">{fmtNum(c.metrics.converted)}</TableCell>
                              <TableCell className="text-right tabular-nums">{brl(c.metrics.revenue)}</TableCell>
                              <TableCell><StatusBadge status={c.status} label={campaignStatusLabels[c.status]} /></TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </>
              )}

              {nps && (
                <>
                  <div className="grid gap-4 lg:grid-cols-3">
                    <Card className="lg:col-span-2">
                      <CardHeader>
                        <CardTitle className="text-base">Evolução do NPS (12m)</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <TrendLine
                          data={nps.monthlyEvolution}
                          xKey="month"
                          series={[{ key: "nps", label: "NPS", color: "#7f1d1d" }]}
                        />
                      </CardContent>
                    </Card>
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base">Composição</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <Donut
                          data={[
                            { name: "Promotores", value: nps.promoters },
                            { name: "Neutros", value: nps.neutrals },
                            { name: "Detratores", value: nps.detractors },
                          ]}
                          colors={["#65a30d", "#d97706", "#b91c1c"]}
                        />
                      </CardContent>
                    </Card>
                  </div>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">NPS por loja</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Loja</TableHead>
                            <TableHead>UF</TableHead>
                            <TableHead className="text-right">NPS</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {nps.byStore.slice(0, 12).map((s, i) => (
                            <TableRow key={`${s.storeName}-${i}`} className="hover:bg-muted/50">
                              <TableCell className="font-medium">{s.storeName}</TableCell>
                              <TableCell className="text-muted-foreground">{s.uf}</TableCell>
                              <TableCell className="text-right tabular-nums font-semibold">{s.nps}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </>
              )}

              {estoque && (
                <>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Estoque por status</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Donut
                        data={Object.entries(estoque.byStatus).map(([k, v]) => ({
                          name: partStatusLabels[k as keyof typeof partStatusLabels] ?? k,
                          value: v,
                        }))}
                        colors={["#65a30d", "#d97706", "#b91c1c", "#7c3aed"]}
                      />
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Itens em atenção</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Código</TableHead>
                            <TableHead>Descrição</TableHead>
                            <TableHead>Categoria</TableHead>
                            <TableHead className="text-right">Estoque</TableHead>
                            <TableHead className="text-right">Mín.</TableHead>
                            <TableHead>Status</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {estoque.parts.map((p) => (
                            <TableRow key={p.code} className="hover:bg-muted/50">
                              <TableCell className="font-mono text-xs">{p.code}</TableCell>
                              <TableCell className="font-medium">{p.description}</TableCell>
                              <TableCell className="text-muted-foreground">{p.category}</TableCell>
                              <TableCell className="text-right tabular-nums">{p.totalStock}</TableCell>
                              <TableCell className="text-right tabular-nums text-muted-foreground">{p.min}</TableCell>
                              <TableCell><StatusBadge status={p.status} label={partStatusLabels[p.status]} /></TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </>
              )}

              {indicacoes && (
                <>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Indicações por status</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Donut
                        data={Object.entries(indicacoes.byStatus).map(([k, v]) => ({
                          name: referralStatusLabels[k as keyof typeof referralStatusLabels] ?? k,
                          value: v,
                        }))}
                        colors={["#d97706", "#65a30d", "#b91c1c"]}
                      />
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Indicações recentes</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Indicou</TableHead>
                            <TableHead>Indicado</TableHead>
                            <TableHead>Loja</TableHead>
                            <TableHead className="text-right">Valor</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Data</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {indicacoes.referrals.map((r) => (
                            <TableRow key={r.id} className="hover:bg-muted/50">
                              <TableCell className="font-medium">{r.referrer}</TableCell>
                              <TableCell>{r.referred}</TableCell>
                              <TableCell className="text-muted-foreground">{r.storeName}</TableCell>
                              <TableCell className="text-right tabular-nums">{r.saleValue > 0 ? brl(r.saleValue) : "—"}</TableCell>
                              <TableCell><StatusBadge status={r.status} label={referralStatusLabels[r.status]} /></TableCell>
                              <TableCell className="text-right text-muted-foreground">{fmtDateShort(r.date)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </AppLayout>
  )
}
