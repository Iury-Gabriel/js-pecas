"use client"

import { useMemo, useState } from "react"
import { AppLayout } from "@/components/layout/app-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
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
  DialogFooter,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { Kpi, StatusBadge } from "@/components/jspecas/ui-bits"
import { Bars } from "@/components/jspecas/charts"
import { useApi } from "@/components/jspecas/use-api"
import { apiGet, apiSend } from "@/lib/jspecas-api"
import { toast } from "sonner"
import {
  crossSellStatusLabels,
  brl,
  brlShort,
  fmtNum,
  fmtPct,
  type CrossSellOp,
  type CrossSellStatus,
} from "@/lib/mock/data"
import {
  Target,
  DollarSign,
  Percent,
  TrendingUp,
  Send,
  Truck,
  Package,
  MessageSquare,
} from "lucide-react"

const VALUE_RANGES = [
  { key: "all", label: "Qualquer valor", min: 0, max: Infinity },
  { key: "lt1000", label: "Até R$ 1.000", min: 0, max: 1000 },
  { key: "1000-3000", label: "R$ 1.000 – 3.000", min: 1000, max: 3000 },
  { key: "gt3000", label: "Acima de R$ 3.000", min: 3000, max: Infinity },
] as const

export default function CrossSellPage() {
  const { data, loading, refetch } = useApi(
    () => apiGet<CrossSellOp[]>("/crosssell"),
    [],
  )
  const crossSellOps = useMemo(() => data ?? [], [data])

  const [category, setCategory] = useState<string>("all")
  const [status, setStatus] = useState<string>("all")
  const [seller, setSeller] = useState<string>("all")
  const [store, setStore] = useState<string>("all")
  const [valueRange, setValueRange] = useState<string>("all")
  const [selected, setSelected] = useState<CrossSellOp | null>(null)
  const [saving, setSaving] = useState(false)

  async function setOpStatus(op: CrossSellOp, newStatus: CrossSellStatus) {
    setSaving(true)
    try {
      await apiSend<CrossSellOp>(`/crosssell/${op.id}`, "PATCH", {
        status: newStatus,
      })
      toast.success(
        `${op.clientName}: ${crossSellStatusLabels[newStatus].toLowerCase()}`,
      )
      setSelected(null)
      await refetch()
    } catch {
      toast.error("Não foi possível atualizar a oportunidade")
    } finally {
      setSaving(false)
    }
  }

  const categories = useMemo(
    () => Array.from(new Set(crossSellOps.map((o) => o.category))).sort(),
    [crossSellOps],
  )
  const sellers = useMemo(
    () => Array.from(new Set(crossSellOps.map((o) => o.sellerName))).sort(),
    [crossSellOps],
  )
  const storesList = useMemo(
    () => Array.from(new Set(crossSellOps.map((o) => o.storeName))).sort(),
    [crossSellOps],
  )

  const filtered = useMemo(() => {
    const range = VALUE_RANGES.find((r) => r.key === valueRange) ?? VALUE_RANGES[0]
    return crossSellOps.filter((o) => {
      if (category !== "all" && o.category !== category) return false
      if (status !== "all" && o.status !== status) return false
      if (seller !== "all" && o.sellerName !== seller) return false
      if (store !== "all" && o.storeName !== store) return false
      if (o.estimatedValue < range.min || o.estimatedValue >= range.max) return false
      return true
    })
  }, [crossSellOps, category, status, seller, store, valueRange])

  // KPIs (sobre o universo completo de oportunidades do mês)
  const kpis = useMemo(() => {
    const total = crossSellOps.length
    const potential = crossSellOps.reduce((s, o) => s + o.estimatedValue, 0)
    const converted = crossSellOps.filter((o) => o.status === "convertida")
    const revenue = converted.reduce((s, o) => s + o.estimatedValue, 0)
    const conversion = total ? (converted.length / total) * 100 : 0
    return { total, potential, revenue, conversion, convertedCount: converted.length }
  }, [crossSellOps])

  // Gráfico: categorias mais convertidas (agrupa por category)
  const byCategory = useMemo(() => {
    const map = new Map<string, { category: string; convertidas: number; identificadas: number; valor: number }>()
    for (const o of crossSellOps) {
      const row =
        map.get(o.category) ??
        { category: o.category, convertidas: 0, identificadas: 0, valor: 0 }
      if (o.status === "convertida") {
        row.convertidas += 1
        row.valor += o.estimatedValue
      } else {
        row.identificadas += 1
      }
      map.set(o.category, row)
    }
    return Array.from(map.values())
      .sort((a, b) => b.convertidas - a.convertidas || b.valor - a.valor)
      .slice(0, 8)
  }, [crossSellOps])

  // Potencial filtrado (rodapé contextual)
  const filteredPotential = useMemo(
    () => filtered.reduce((s, o) => s + o.estimatedValue, 0),
    [filtered],
  )

  if (loading || !data) {
    return (
      <AppLayout
        title="Motor de Cross-sell"
        description="Oportunidades por frota e histórico"
      >
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28 w-full" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <Skeleton className="h-[360px] w-full lg:col-span-2" />
            <Skeleton className="h-[360px] w-full" />
          </div>
          <Skeleton className="h-96 w-full" />
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout
      title="Motor de Cross-sell"
      description="Oportunidades por frota e histórico"
    >
      <div className="space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Kpi
            label="Oportunidades este mês"
            value={fmtNum(kpis.total)}
            hint="Identificadas pelo motor"
            icon={Target}
            tone="brand"
          />
          <Kpi
            label="Valor potencial total"
            value={brlShort(kpis.potential)}
            hint="Soma das estimativas"
            icon={DollarSign}
            tone="info"
          />
          <Kpi
            label="Taxa de conversão"
            value={fmtPct(kpis.conversion)}
            hint={`${fmtNum(kpis.convertedCount)} convertidas`}
            icon={Percent}
            tone="success"
            delta={{ value: "+3,1 p.p. vs mês ant.", positive: true }}
          />
          <Kpi
            label="Receita gerada"
            value={brlShort(kpis.revenue)}
            hint="Oportunidades convertidas"
            icon={TrendingUp}
            tone="brand"
          />
        </div>

        {/* Gráfico + resumo */}
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">
                Top categorias de cross-sell mais convertidas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Bars
                data={byCategory}
                xKey="category"
                horizontal
                height={300}
                series={[
                  { key: "convertidas", label: "Convertidas", color: "#7f1d1d" },
                  { key: "identificadas", label: "Em aberto", color: "#cbd5e1" },
                ]}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Package className="h-4 w-4 text-[#7f1d1d]" /> Receita por categoria
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {byCategory
                .filter((c) => c.valor > 0)
                .sort((a, b) => b.valor - a.valor)
                .slice(0, 6)
                .map((c) => (
                  <div key={c.category} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate font-medium">{c.category}</span>
                      <span className="font-semibold tabular-nums text-[#7f1d1d]">
                        {brlShort(c.valor)}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-[#7f1d1d]"
                        style={{
                          width: `${Math.min(
                            100,
                            (c.valor / (byCategory[0]?.valor || 1)) * 100,
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              {byCategory.every((c) => c.valor === 0) && (
                <p className="text-sm text-muted-foreground">
                  Nenhuma conversão registrada ainda.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Filtros */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Oportunidades identificadas</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger>
                  <SelectValue placeholder="Categoria" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as categorias</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={valueRange} onValueChange={setValueRange}>
                <SelectTrigger>
                  <SelectValue placeholder="Valor" />
                </SelectTrigger>
                <SelectContent>
                  {VALUE_RANGES.map((r) => (
                    <SelectItem key={r.key} value={r.key}>
                      {r.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger>
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os status</SelectItem>
                  {(Object.keys(crossSellStatusLabels) as CrossSellStatus[]).map(
                    (s) => (
                      <SelectItem key={s} value={s}>
                        {crossSellStatusLabels[s]}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>

              <Select value={store} onValueChange={setStore}>
                <SelectTrigger>
                  <SelectValue placeholder="Loja" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as lojas</SelectItem>
                  {storesList.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={seller} onValueChange={setSeller}>
                <SelectTrigger>
                  <SelectValue placeholder="Vendedor" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os vendedores</SelectItem>
                  {sellers.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
              <span>
                {fmtNum(filtered.length)} de {fmtNum(crossSellOps.length)}{" "}
                oportunidades
              </span>
              <span>
                Potencial filtrado:{" "}
                <span className="font-semibold text-foreground tabular-nums">
                  {brl(filteredPotential)}
                </span>
              </span>
            </div>

            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Veículo</TableHead>
                    <TableHead>Última compra rel.</TableHead>
                    <TableHead>Produto recomendado</TableHead>
                    <TableHead>Motivo</TableHead>
                    <TableHead className="text-right">Valor est.</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Vendedor</TableHead>
                    <TableHead className="text-right">Ação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((o) => (
                    <TableRow key={o.id} className="hover:bg-muted/50">
                      <TableCell>
                        <div className="font-medium">{o.clientName}</div>
                        <div className="text-xs text-muted-foreground">
                          {o.company}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 text-sm">
                          <Truck className="h-3.5 w-3.5 text-muted-foreground" />
                          {o.vehicle}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {o.lastRelatedPurchase}
                      </TableCell>
                      <TableCell>
                        <div className="text-sm font-medium">
                          {o.recommendedProduct}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {o.category}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-[260px]">
                        <span className="text-xs text-muted-foreground">
                          {o.reason}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {brl(o.estimatedValue)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={o.status}
                          label={crossSellStatusLabels[o.status]}
                        />
                      </TableCell>
                      <TableCell className="text-sm">{o.sellerName}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelected(o)}
                          disabled={
                            o.status === "convertida" || o.status === "descartada"
                          }
                        >
                          <Send className="mr-1.5 h-3.5 w-3.5" />
                          Iniciar abordagem
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filtered.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={9}
                        className="py-10 text-center text-sm text-muted-foreground"
                      >
                        Nenhuma oportunidade encontrada com os filtros atuais.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Dialog de abordagem (visual) */}
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-[#7f1d1d]" />
              Iniciar abordagem
            </DialogTitle>
            <DialogDescription>
              {selected
                ? `${selected.clientName} · ${selected.company}`
                : ""}
            </DialogDescription>
          </DialogHeader>

          {selected && (
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-muted-foreground">Veículo</p>
                  <p className="font-medium">{selected.vehicle}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Vendedor</p>
                  <p className="font-medium">{selected.sellerName}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Produto recomendado</p>
                  <p className="font-medium">{selected.recommendedProduct}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Valor estimado</p>
                  <p className="font-semibold text-[#7f1d1d]">
                    {brl(selected.estimatedValue)}
                  </p>
                </div>
              </div>

              <div className="rounded-md border bg-muted/40 p-3">
                <p className="mb-1 text-xs font-medium text-muted-foreground">
                  Motivo da recomendação
                </p>
                <p>{selected.reason}</p>
              </div>

              <div className="rounded-md border border-red-100 bg-red-50/60 p-3">
                <p className="mb-1 text-xs font-medium text-[#7f1d1d]">
                  Mensagem sugerida
                </p>
                <p className="text-foreground">
                  Olá {selected.clientName}, notamos que o {selected.vehicle} pode
                  precisar de {selected.recommendedProduct.toLowerCase()} em breve.
                  Temos pronta entrega — posso reservar para você?
                </p>
              </div>
            </div>
          )}

          <DialogFooter className="flex-col gap-2 sm:flex-row">
            <Button
              variant="outline"
              disabled={saving}
              onClick={() => selected && setOpStatus(selected, "descartada")}
            >
              Descartar
            </Button>
            <Button
              variant="outline"
              disabled={saving}
              onClick={() => selected && setOpStatus(selected, "convertida")}
            >
              Marcar convertida
            </Button>
            <Button
              className="bg-[#7f1d1d] hover:bg-[#7f1d1d]/90"
              disabled={saving}
              onClick={() => selected && setOpStatus(selected, "abordagem")}
            >
              <Send className="mr-1.5 h-4 w-4" />
              Enviar abordagem
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  )
}
