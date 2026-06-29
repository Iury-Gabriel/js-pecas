"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"
import { AppLayout } from "@/components/layout/app-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import { Kpi, StatusBadge } from "@/components/jspecas/ui-bits"
import { Bars, Donut } from "@/components/jspecas/charts"
import { useApi } from "@/components/jspecas/use-api"
import { apiGet, apiSend } from "@/lib/jspecas-api"
import {
  referralStatusLabels,
  type Referral,
  type ReferralStatus,
  type ReferralsData,
  brl,
  brlShort,
  fmtNum,
  fmtPct,
  fmtDate,
} from "@/lib/mock/data"
import {
  Gift,
  Percent,
  DollarSign,
  UserPlus,
  Trophy,
  Megaphone,
  Handshake,
} from "lucide-react"

const STATUS_FILTERS: { value: ReferralStatus | "todos"; label: string }[] = [
  { value: "todos", label: "Todos os status" },
  { value: "negociacao", label: referralStatusLabels.negociacao },
  { value: "fechou", label: referralStatusLabels.fechou },
  { value: "perdido", label: referralStatusLabels.perdido },
]

const STATUS_DONUT_COLORS: Record<ReferralStatus, string> = {
  fechou: "#16a34a",
  negociacao: "#7f1d1d",
  perdido: "#94a3b8",
}

export default function IndicacoesPage() {
  const [statusFilter, setStatusFilter] = useState<ReferralStatus | "todos">("todos")
  const [pendingId, setPendingId] = useState<string | null>(null)

  const { data, loading, refetch } = useApi(
    () => apiGet<ReferralsData>("/indicacoes"),
    [],
  )

  const referrals: Referral[] = data?.referrals ?? []
  const topReferrers = data?.topReferrers ?? []
  const referralMetrics = data?.metrics ?? {
    total: 0,
    conversionRate: 0,
    revenue: 0,
    promotersNotApproached: 0,
  }

  const filtered = useMemo(() => {
    const base =
      statusFilter === "todos"
        ? referrals
        : referrals.filter((r) => r.status === statusFilter)
    return [...base].sort((a, b) => (a.date < b.date ? 1 : -1))
  }, [statusFilter, referrals])

  const statusBreakdown = useMemo(() => {
    const counts: Record<ReferralStatus, number> = {
      negociacao: 0,
      fechou: 0,
      perdido: 0,
    }
    referrals.forEach((r) => {
      counts[r.status] += 1
    })
    return counts
  }, [referrals])

  const donutData = (Object.keys(statusBreakdown) as ReferralStatus[]).map((s) => ({
    name: referralStatusLabels[s],
    value: statusBreakdown[s],
  }))
  const donutColors = (Object.keys(statusBreakdown) as ReferralStatus[]).map(
    (s) => STATUS_DONUT_COLORS[s],
  )

  const rankingData = useMemo(
    () => topReferrers.map((r) => ({ name: r.name.split(" ")[0], count: r.count })),
    [topReferrers],
  )

  async function updateStatus(id: string, status: ReferralStatus) {
    setPendingId(id)
    try {
      await apiSend<ReferralsData>(`/indicacoes/${id}`, "PATCH", { status })
      await refetch()
      toast.success(`Indicação marcada como "${referralStatusLabels[status]}".`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao atualizar indicação.")
    } finally {
      setPendingId(null)
    }
  }

  if (loading || !data) {
    return (
      <AppLayout
        title="Programa de Indicações"
        description="Indique e ganhe / embaixadores · JS Peças"
      >
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28 w-full" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <Skeleton className="h-80 w-full lg:col-span-2" />
            <Skeleton className="h-80 w-full" />
          </div>
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout
      title="Programa de Indicações"
      description="Indique e ganhe / embaixadores · JS Peças"
    >
      <div className="space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Kpi
            label="Indicações totais"
            value={fmtNum(referralMetrics.total)}
            icon={Handshake}
            tone="brand"
            hint="No programa ativo"
          />
          <Kpi
            label="Taxa de conversão"
            value={fmtPct(referralMetrics.conversionRate)}
            icon={Percent}
            tone="success"
            hint="Indicações que fecharam"
          />
          <Kpi
            label="Receita gerada"
            value={brlShort(referralMetrics.revenue)}
            icon={DollarSign}
            tone="info"
            hint="Vendas de indicados"
          />
          <Kpi
            label="Promotores não abordados"
            value={fmtNum(referralMetrics.promotersNotApproached)}
            icon={UserPlus}
            tone="warning"
            hint="Oportunidade de captação"
          />
        </div>

        {/* Ranking + Donut */}
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Trophy className="h-4 w-4 text-[#7f1d1d]" /> Maiores indicadores
                </CardTitle>
                <CardDescription>Embaixadores por volume de indicações</CardDescription>
              </div>
              <Button size="sm" variant="outline">
                <Megaphone className="mr-2 h-4 w-4" /> Convidar embaixadores
              </Button>
            </CardHeader>
            <CardContent>
              <Bars
                data={rankingData}
                xKey="name"
                horizontal
                height={260}
                series={[{ key: "count", label: "Indicações", color: "#7f1d1d" }]}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Indicações por status</CardTitle>
              <CardDescription>Distribuição do funil</CardDescription>
            </CardHeader>
            <CardContent>
              <Donut data={donutData} colors={donutColors} height={240} />
              <div className="mt-3 space-y-2">
                {(Object.keys(statusBreakdown) as ReferralStatus[]).map((s) => (
                  <div key={s} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ background: STATUS_DONUT_COLORS[s] }}
                      />
                      {referralStatusLabels[s]}
                    </span>
                    <span className="font-semibold tabular-nums">{statusBreakdown[s]}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Top embaixadores detalhado */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Embaixadores em destaque</CardTitle>
            <CardDescription>Top indicadores e sua taxa de conversão</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {topReferrers.slice(0, 4).map((r, i) => (
                <div
                  key={r.name}
                  className="flex items-center gap-3 rounded-lg border p-3"
                >
                  <span className="w-4 text-sm font-bold text-muted-foreground">
                    {i + 1}
                  </span>
                  <Avatar className="h-9 w-9">
                    <AvatarFallback className="bg-red-50 text-xs font-semibold text-[#7f1d1d]">
                      {r.name
                        .split(" ")
                        .map((p) => p[0])
                        .slice(0, 2)
                        .join("")}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{r.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {fmtNum(r.count)} indicações · {fmtPct(r.conversionRate)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Tabela de indicações */}
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Gift className="h-4 w-4 text-[#7f1d1d]" /> Indicações registradas
              </CardTitle>
              <CardDescription>
                {fmtNum(filtered.length)} indicação(ões) listada(s)
              </CardDescription>
            </div>
            <div className="w-full sm:w-56">
              <Select
                value={statusFilter}
                onValueChange={(v) => setStatusFilter(v as ReferralStatus | "todos")}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Filtrar por status" />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_FILTERS.map((f) => (
                    <SelectItem key={f.value} value={f.value}>
                      {f.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Indicador</TableHead>
                  <TableHead>Indicado</TableHead>
                  <TableHead>Loja</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Valor da venda</TableHead>
                  <TableHead>Benefício</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((r) => (
                  <TableRow key={r.id} className="hover:bg-muted/50">
                    <TableCell className="font-medium">{r.referrer}</TableCell>
                    <TableCell>{r.referred}</TableCell>
                    <TableCell className="text-muted-foreground">{r.storeName}</TableCell>
                    <TableCell>
                      <StatusBadge status={r.status} label={referralStatusLabels[r.status]} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {r.status === "fechou" ? (
                        <span className="font-semibold">{brl(r.saleValue)}</span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{r.benefit}</TableCell>
                    <TableCell className="text-muted-foreground">{fmtDate(r.date)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        {r.status !== "fechou" && (
                          <Button
                            size="sm"
                            disabled={pendingId === r.id}
                            onClick={() => updateStatus(r.id, "fechou")}
                          >
                            Marcar fechado
                          </Button>
                        )}
                        {r.status !== "negociacao" && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={pendingId === r.id}
                            onClick={() => updateStatus(r.id, "negociacao")}
                          >
                            Negociação
                          </Button>
                        )}
                        {r.status !== "perdido" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={pendingId === r.id}
                            onClick={() => updateStatus(r.id, "perdido")}
                          >
                            Perdido
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                      Nenhuma indicação para este filtro.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  )
}
