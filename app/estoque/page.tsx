"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"
import { AppLayout } from "@/components/layout/app-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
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
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Kpi, StatusBadge, AlertRow } from "@/components/jspecas/ui-bits"
import { TrendLine, Bars } from "@/components/jspecas/charts"
import { useApi } from "@/components/jspecas/use-api"
import { apiGet, apiSend } from "@/lib/jspecas-api"
import {
  partStatusLabels,
  fmtNum,
  type Part,
  type PartStatus,
  type InventoryData,
} from "@/lib/mock/data"
import {
  Boxes,
  PackageX,
  PackageMinus,
  Archive,
  Search,
  ArrowRightLeft,
  TrendingUp,
  Warehouse,
} from "lucide-react"

const STATUS_OPTIONS: PartStatus[] = ["ok", "baixo", "zerado", "encalhado"]

export default function EstoquePage() {
  const { data, loading, refetch } = useApi(() => apiGet<InventoryData>("/estoque"), [])
  const [category, setCategory] = useState<string>("all")
  const [status, setStatus] = useState<string>("all")
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState<Part | null>(null)
  const [transferring, setTransferring] = useState(false)

  const inventory = useMemo(() => data?.parts ?? [], [data])
  const inventoryAlerts = useMemo(
    () => data?.alerts ?? { ruptura: [], baixo: [], encalhado: [] },
    [data],
  )

  const categories = useMemo(
    () => Array.from(new Set(inventory.map((p) => p.category))).sort(),
    [inventory],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return inventory.filter((p) => {
      if (category !== "all" && p.category !== category) return false
      if (status !== "all" && p.status !== status) return false
      if (q && !p.description.toLowerCase().includes(q) && !p.code.toLowerCase().includes(q))
        return false
      return true
    })
  }, [inventory, category, status, query])

  const totalUnits = useMemo(
    () => inventory.reduce((acc, p) => acc + p.totalStock, 0),
    [inventory],
  )

  // Sugestão de transferência: loja com mais estoque -> loja com menos (>0 fica de fora se for a unica)
  const transfer = useMemo(() => {
    if (!selected || selected.perStore.length < 2) return null
    const sorted = [...selected.perStore].sort((a, b) => b.qty - a.qty)
    const from = sorted[0]
    const to = sorted[sorted.length - 1]
    if (from.qty <= to.qty) return null
    const amount = Math.max(1, Math.floor((from.qty - to.qty) / 2))
    return { from, to, amount }
  }, [selected])

  async function handleTransfer() {
    if (!selected || !transfer) return
    setTransferring(true)
    try {
      const updated = await apiSend<Part>(`/estoque/${selected.code}/transferencia`, "POST", {
        fromStore: transfer.from.storeName,
        toStore: transfer.to.storeName,
        qty: transfer.amount,
      })
      setSelected(updated)
      await refetch()
      toast.success(
        `Transferência de ${fmtNum(transfer.amount)} un registrada: ${transfer.from.storeName} → ${transfer.to.storeName}.`,
      )
    } catch {
      toast.error("Falha ao registrar transferência.")
    } finally {
      setTransferring(false)
    }
  }

  if (loading || !data) {
    return (
      <AppLayout title="Painel de Estoque (simplificado)" description="Disponibilidade e giro de peças">
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-48 w-full" />
            ))}
          </div>
          <Skeleton className="h-96 w-full" />
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout title="Painel de Estoque (simplificado)" description="Disponibilidade e giro de peças">
      <div className="space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Kpi label="Peças cadastradas" value={fmtNum(inventory.length)} icon={Boxes} tone="brand" hint={`${fmtNum(totalUnits)} unidades em estoque`} />
          <Kpi label="Ruptura (zeradas)" value={fmtNum(inventoryAlerts.ruptura.length)} icon={PackageX} tone="danger" />
          <Kpi label="Baixo estoque" value={fmtNum(inventoryAlerts.baixo.length)} icon={PackageMinus} tone="warning" />
          <Kpi label="Encalhadas" value={fmtNum(inventoryAlerts.encalhado.length)} icon={Archive} tone="info" />
        </div>

        {/* Alertas */}
        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <PackageX className="h-4 w-4 text-red-600" /> Ruptura de estoque
              </CardTitle>
              <CardDescription>Peças zeradas — repor com urgência</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {inventoryAlerts.ruptura.slice(0, 4).map((p) => (
                <AlertRow key={p.code} icon={PackageX} title={`${p.code} · ${p.description}`} value={`${fmtNum(p.lastSales30d)}/30d`} tone="danger" />
              ))}
              {inventoryAlerts.ruptura.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma peça zerada.</p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <PackageMinus className="h-4 w-4 text-amber-600" /> Baixo estoque
              </CardTitle>
              <CardDescription>Abaixo do mínimo configurado</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {inventoryAlerts.baixo.slice(0, 4).map((p) => (
                <AlertRow key={p.code} icon={PackageMinus} title={`${p.code} · ${p.description}`} value={`${fmtNum(p.totalStock)}/${fmtNum(p.min)}`} tone="warning" />
              ))}
              {inventoryAlerts.baixo.length === 0 ? (
                <p className="text-sm text-muted-foreground">Tudo acima do mínimo.</p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Archive className="h-4 w-4 text-violet-600" /> Encalhadas
              </CardTitle>
              <CardDescription>Giro baixo — avaliar promoção</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {inventoryAlerts.encalhado.slice(0, 4).map((p) => (
                <AlertRow key={p.code} icon={Archive} title={`${p.code} · ${p.description}`} value={`${fmtNum(p.lastSales30d)}/30d`} tone="info" />
              ))}
              {inventoryAlerts.encalhado.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma peça encalhada.</p>
              ) : null}
            </CardContent>
          </Card>
        </div>

        {/* Tabela de peças */}
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <CardTitle className="text-base">Catálogo de peças</CardTitle>
                <CardDescription>
                  {fmtNum(filtered.length)} de {fmtNum(inventory.length)} peças · clique para detalhes
                </CardDescription>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Buscar código ou descrição"
                    className="pl-8 sm:w-56"
                  />
                </div>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger className="sm:w-44">
                    <SelectValue placeholder="Categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas categorias</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger className="sm:w-40">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos status</SelectItem>
                    {STATUS_OPTIONS.map((s) => (
                      <SelectItem key={s} value={s}>
                        {partStatusLabels[s]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Código</TableHead>
                    <TableHead>Descrição</TableHead>
                    <TableHead>Categoria</TableHead>
                    <TableHead className="text-right">Estoque</TableHead>
                    <TableHead className="text-right">Vendas 30d</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((p) => {
                    const danger = p.status === "zerado"
                    const warn = p.status === "baixo"
                    return (
                      <TableRow
                        key={p.code}
                        onClick={() => setSelected(p)}
                        className="cursor-pointer hover:bg-muted/50"
                      >
                        <TableCell className="font-mono text-xs">{p.code}</TableCell>
                        <TableCell className="font-medium">{p.description}</TableCell>
                        <TableCell className="text-muted-foreground">{p.category}</TableCell>
                        <TableCell
                          className={
                            "text-right font-semibold tabular-nums " +
                            (danger ? "text-red-600" : warn ? "text-amber-600" : "")
                          }
                        >
                          {fmtNum(p.totalStock)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">
                          {fmtNum(p.lastSales30d)}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={p.status} label={partStatusLabels[p.status]} />
                        </TableCell>
                      </TableRow>
                    )
                  })}
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                        Nenhuma peça encontrada com os filtros atuais.
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Detalhe da peça */}
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <span className="font-mono text-sm text-muted-foreground">{selected.code}</span>
                  {selected.description}
                </DialogTitle>
                <DialogDescription>
                  {selected.category} · estoque total {fmtNum(selected.totalStock)} un · mínimo{" "}
                  {fmtNum(selected.min)} un
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-wrap items-center gap-3 text-sm">
                <StatusBadge status={selected.status} label={partStatusLabels[selected.status]} />
                <span className="text-muted-foreground">
                  Vendas últimos 30 dias: <span className="font-semibold text-foreground">{fmtNum(selected.lastSales30d)}</span>
                </span>
              </div>

              <Separator />

              {/* Estoque por loja */}
              <div className="space-y-2">
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <Warehouse className="h-4 w-4 text-[#7f1d1d]" /> Estoque por loja
                </h3>
                <Bars
                  data={selected.perStore.map((s) => ({ loja: `${s.storeName}/${s.uf}`, qty: s.qty }))}
                  xKey="loja"
                  horizontal
                  height={Math.max(140, selected.perStore.length * 38)}
                  series={[{ key: "qty", label: "Unidades", color: "#7f1d1d" }]}
                />
              </div>

              {/* Sugestão de transferência */}
              {transfer ? (
                <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
                  <ArrowRightLeft className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <p className="font-medium text-amber-800">Sugestão de transferência</p>
                    <p className="text-amber-700">
                      Transferir <span className="font-semibold">{fmtNum(transfer.amount)} un</span> de{" "}
                      <span className="font-semibold">{transfer.from.storeName}/{transfer.from.uf}</span> (
                      {fmtNum(transfer.from.qty)} un) para{" "}
                      <span className="font-semibold">{transfer.to.storeName}/{transfer.to.uf}</span> (
                      {fmtNum(transfer.to.qty)} un) para equilibrar a disponibilidade.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
                  Estoque equilibrado entre as lojas — sem transferência sugerida.
                </div>
              )}

              <Separator />

              {/* Histórico de vendas / sazonalidade */}
              <div className="space-y-2">
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <TrendingUp className="h-4 w-4 text-[#7f1d1d]" /> Histórico de vendas e sazonalidade
                </h3>
                <TrendLine
                  data={selected.salesHistory}
                  xKey="month"
                  height={220}
                  series={[{ key: "qty", label: "Unidades vendidas", color: "#7f1d1d" }]}
                />
                <p className="text-xs text-muted-foreground">
                  Use os picos sazonais para antecipar reposição e evitar ruptura nos meses de maior giro.
                </p>
              </div>

              <DialogFooter>
                <Button variant="outline">Gerar pedido de compra</Button>
                <Button
                  className="bg-[#7f1d1d] hover:bg-[#7f1d1d]/90"
                  onClick={handleTransfer}
                  disabled={!transfer || transferring}
                >
                  {transferring ? "Transferindo..." : "Solicitar transferência"}
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </AppLayout>
  )
}
