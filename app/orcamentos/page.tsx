"use client"

import * as React from "react"
import { useEffect, useMemo, useState } from "react"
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
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Kpi, StatusBadge } from "@/components/jspecas/ui-bits"
import { Donut, Bars } from "@/components/jspecas/charts"
import { useApi } from "@/components/jspecas/use-api"
import { apiGet, apiSend } from "@/lib/jspecas-api"
import {
  quoteReasonLabels,
  quoteStatusLabels,
  brl,
  brlShort,
  fmtNum,
  fmtPct,
  fmtDate,
  relTime,
  BRAND,
  type Quote,
  type QuoteReason,
  type QuoteStatus,
} from "@/lib/mock/data"
import {
  FileWarning,
  DollarSign,
  CheckCircle2,
  Percent,
  TrendingUp,
  Send,
  UserPlus,
  XCircle,
  Clock,
  Phone,
  Lightbulb,
  Package,
} from "lucide-react"

const REASON_KEYS = Object.keys(quoteReasonLabels) as QuoteReason[]
const STATUS_KEYS = Object.keys(quoteStatusLabels) as QuoteStatus[]

const VALUE_OPTIONS = [
  { key: "0", label: "Qualquer valor", min: 0 },
  { key: "5000", label: "Acima de R$ 5 mil", min: 5000 },
  { key: "10000", label: "Acima de R$ 10 mil", min: 10000 },
  { key: "20000", label: "Acima de R$ 20 mil", min: 20000 },
]

const TIME_OPTIONS = [
  { key: "all", label: "Qualquer tempo", min: 0 },
  { key: "24", label: "+24h parado", min: 24 },
  { key: "48", label: "+48h parado", min: 48 },
  { key: "72", label: "+72h parado", min: 72 },
  { key: "120", label: "+5 dias parado", min: 120 },
]

const channelIcon: Record<string, React.ComponentType<{ className?: string }>> = {
  WhatsApp: Phone,
  "E-mail": Send,
  "Ligação": Phone,
}

export default function OrcamentosPage() {
  const [reason, setReason] = useState<string>("all")
  const [status, setStatus] = useState<string>("all")
  const [value, setValue] = useState<string>("0")
  const [time, setTime] = useState<string>("all")
  const [store, setStore] = useState<string>("all")
  const [query, setQuery] = useState("")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [acting, setActing] = useState(false)

  const { data, loading, refetch } = useApi(() => apiGet<Quote[]>("/orcamentos"), [])
  const quotes = useMemo(() => data ?? [], [data])

  const selected = useMemo(
    () => quotes.find((q) => q.id === selectedId) ?? null,
    [quotes, selectedId]
  )

  // se o orçamento selecionado some da lista (não deve), fecha o painel
  useEffect(() => {
    if (selectedId && data && !data.some((q) => q.id === selectedId)) {
      setSelectedId(null)
    }
  }, [data, selectedId])

  async function runAction(fn: () => Promise<unknown>, okMsg: string) {
    setActing(true)
    try {
      await fn()
      await refetch()
      toast.success(okMsg)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao executar ação")
    } finally {
      setActing(false)
    }
  }

  // lista única de lojas
  const storeList = useMemo(
    () => Array.from(new Set(quotes.map((q) => q.storeName))).sort(),
    [quotes]
  )

  // ---- KPIs (sobre o universo total de orçamentos) ----
  const kpis = useMemo(() => {
    const abandonados = quotes.filter((q) => q.status === "abandonado")
    const recuperados = quotes.filter((q) => q.status === "recuperado")
    const followUp = quotes.filter((q) => q.status === "follow_up")
    const perdidos = quotes.filter((q) => q.status === "perdido")
    const valorEmRisco = abandonados.reduce((s, q) => s + q.total, 0)
    const receitaRecuperada = recuperados.reduce((s, q) => s + q.total, 0)
    // taxa de recuperação = recuperados / (recuperados + perdidos + abandonados)
    const baseConv = recuperados.length + perdidos.length + abandonados.length
    const taxaRec = baseConv > 0 ? (recuperados.length / baseConv) * 100 : 0
    return {
      totalAbandonados: abandonados.length,
      valorEmRisco,
      recuperados: recuperados.length,
      taxaRec,
      receitaRecuperada,
      followUp: followUp.length,
    }
  }, [quotes])

  // ---- distribuição de motivos (entre os "em recuperação": abandonado+follow_up) ----
  const motivosDonut = useMemo(() => {
    const base = quotes.filter(
      (q) => q.status === "abandonado" || q.status === "follow_up"
    )
    return REASON_KEYS.map((r) => ({
      name: quoteReasonLabels[r],
      value: base.filter((q) => q.reason === r).length,
    })).filter((d) => d.value > 0)
  }, [quotes])

  // ---- taxa de recuperação por motivo (estimada) ----
  const recPorMotivo = useMemo(() => {
    return REASON_KEYS.map((r) => {
      const doMotivo = quotes.filter((q) => q.reason === r)
      const rec = doMotivo.filter((q) => q.status === "recuperado").length
      const lost = doMotivo.filter(
        (q) => q.status === "perdido" || q.status === "abandonado"
      ).length
      const base = rec + lost
      const taxa = base > 0 ? Math.round((rec / base) * 100) : 0
      return { motivo: quoteReasonLabels[r], taxa }
    })
  }, [quotes])

  // ---- tabela filtrada ----
  const filtered = useMemo(() => {
    const minValue = VALUE_OPTIONS.find((v) => v.key === value)?.min ?? 0
    const minTime = TIME_OPTIONS.find((t) => t.key === time)?.min ?? 0
    const q = query.trim().toLowerCase()
    return quotes
      .filter((row) => {
        if (reason !== "all" && row.reason !== reason) return false
        if (status !== "all" && row.status !== status) return false
        if (store !== "all" && row.storeName !== store) return false
        if (row.total < minValue) return false
        if (row.abandonedHours < minTime) return false
        if (
          q &&
          !row.clientName.toLowerCase().includes(q) &&
          !row.company.toLowerCase().includes(q)
        )
          return false
        return true
      })
      .sort((a, b) => b.abandonedHours - a.abandonedHours)
  }, [quotes, reason, status, store, value, time, query])

  const filteredTotal = useMemo(
    () => filtered.reduce((s, q) => s + q.total, 0),
    [filtered]
  )

  return (
    <AppLayout
      title="Recuperação de Orçamentos Abandonados"
      description="Orçamentos parados e régua de recuperação"
    >
      {loading || !data ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      ) : (
      <div className="space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-5">
          <Kpi
            label="Orçamentos abandonados"
            value={fmtNum(kpis.totalAbandonados)}
            hint={`${fmtNum(kpis.followUp)} em follow-up`}
            icon={FileWarning}
            tone="danger"
          />
          <Kpi
            label="Valor total em risco"
            value={brlShort(kpis.valorEmRisco)}
            hint="Soma dos abandonados"
            icon={DollarSign}
            tone="warning"
          />
          <Kpi
            label="Recuperados no mês"
            value={fmtNum(kpis.recuperados)}
            icon={CheckCircle2}
            tone="success"
            delta={{ value: "3 vs mês ant.", positive: true }}
          />
          <Kpi
            label="Taxa de recuperação"
            value={fmtPct(kpis.taxaRec)}
            icon={Percent}
            tone="brand"
          />
          <Kpi
            label="Receita recuperada"
            value={brlShort(kpis.receitaRecuperada)}
            icon={TrendingUp}
            tone="success"
          />
        </div>

        {/* Gráficos */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Distribuição por motivo</CardTitle>
              <CardDescription>Orçamentos abandonados e em follow-up</CardDescription>
            </CardHeader>
            <CardContent>
              <Donut data={motivosDonut} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Taxa de recuperação por motivo</CardTitle>
              <CardDescription>Estimativa de conversão da régua (%)</CardDescription>
            </CardHeader>
            <CardContent>
              <Bars
                data={recPorMotivo}
                xKey="motivo"
                series={[{ key: "taxa", label: "Recuperação %", color: BRAND }]}
              />
            </CardContent>
          </Card>
        </div>

        {/* Filtros */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Filtros</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <Input
                placeholder="Buscar cliente/empresa..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="lg:col-span-1"
              />
              <Select value={reason} onValueChange={setReason}>
                <SelectTrigger>
                  <SelectValue placeholder="Motivo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os motivos</SelectItem>
                  {REASON_KEYS.map((r) => (
                    <SelectItem key={r} value={r}>
                      {quoteReasonLabels[r]}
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
                  {STATUS_KEYS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {quoteStatusLabels[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={value} onValueChange={setValue}>
                <SelectTrigger>
                  <SelectValue placeholder="Valor" />
                </SelectTrigger>
                <SelectContent>
                  {VALUE_OPTIONS.map((v) => (
                    <SelectItem key={v.key} value={v.key}>
                      {v.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={time} onValueChange={setTime}>
                <SelectTrigger>
                  <SelectValue placeholder="Tempo de abandono" />
                </SelectTrigger>
                <SelectContent>
                  {TIME_OPTIONS.map((t) => (
                    <SelectItem key={t.key} value={t.key}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={store} onValueChange={setStore}>
                <SelectTrigger>
                  <SelectValue placeholder="Loja" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as lojas</SelectItem>
                  {storeList.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Tabela */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Orçamentos</CardTitle>
              <CardDescription>
                {fmtNum(filtered.length)} resultado(s) · {brl(filteredTotal)} em jogo
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Peças</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Criado</TableHead>
                    <TableHead>Abandonado há</TableHead>
                    <TableHead>Motivo</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Vendedor</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((q) => (
                    <TableRow
                      key={q.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => setSelectedId(q.id)}
                    >
                      <TableCell>
                        <div className="font-medium">{q.clientName}</div>
                        <div className="text-xs text-muted-foreground">{q.company}</div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">{q.items[0]?.name}</div>
                        {q.items.length > 1 ? (
                          <div className="text-xs text-muted-foreground">
                            +{q.items.length - 1} item(ns)
                          </div>
                        ) : (
                          <div className="text-xs text-muted-foreground">
                            {q.items.length} item
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {brl(q.total)}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {fmtDate(q.createdAt)}
                      </TableCell>
                      <TableCell className="text-sm tabular-nums">
                        {relTime(q.abandonedHours * 60)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={q.reason} label={quoteReasonLabels[q.reason]} />
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={q.status} label={quoteStatusLabels[q.status]} />
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {q.sellerName}
                      </TableCell>
                    </TableRow>
                  ))}
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                        Nenhum orçamento encontrado com os filtros atuais.
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>
      )}

      {/* Painel de detalhes */}
      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelectedId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {selected ? (
            <>
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  {selected.clientName}
                  <StatusBadge
                    status={selected.status}
                    label={quoteStatusLabels[selected.status]}
                  />
                </SheetTitle>
                <SheetDescription>
                  {selected.company} · {selected.id}
                </SheetDescription>
              </SheetHeader>

              <div className="space-y-6 px-4 pb-6">
                {/* resumo */}
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Total do orçamento</p>
                    <p className="text-lg font-bold text-[#7f1d1d]">{brl(selected.total)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Abandonado há</p>
                    <p className="text-lg font-bold tabular-nums">
                      {relTime(selected.abandonedHours * 60)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Criado em</p>
                    <p className="font-medium">{fmtDate(selected.createdAt)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Vendedor</p>
                    <p className="font-medium">{selected.sellerName}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Loja</p>
                    <p className="font-medium">{selected.storeName}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Motivo classificado</p>
                    <StatusBadge
                      status={selected.reason}
                      label={quoteReasonLabels[selected.reason]}
                    />
                  </div>
                </div>

                <Separator />

                {/* peças */}
                <div className="space-y-2">
                  <h4 className="flex items-center gap-2 text-sm font-semibold">
                    <Package className="h-4 w-4 text-[#7f1d1d]" /> Peças do orçamento
                  </h4>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Item</TableHead>
                        <TableHead className="text-center">Qtd</TableHead>
                        <TableHead className="text-right">Preço</TableHead>
                        <TableHead className="text-right">Subtotal</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selected.items.map((it, i) => (
                        <TableRow key={i}>
                          <TableCell className="text-sm">{it.name}</TableCell>
                          <TableCell className="text-center tabular-nums">{it.qty}</TableCell>
                          <TableCell className="text-right tabular-nums">{brl(it.price)}</TableCell>
                          <TableCell className="text-right font-medium tabular-nums">
                            {brl(it.price * it.qty)}
                          </TableCell>
                        </TableRow>
                      ))}
                      <TableRow>
                        <TableCell colSpan={3} className="text-right font-semibold">
                          Total
                        </TableCell>
                        <TableCell className="text-right font-bold tabular-nums text-[#7f1d1d]">
                          {brl(selected.total)}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>

                <Separator />

                {/* tentativas de contato */}
                <div className="space-y-2">
                  <h4 className="flex items-center gap-2 text-sm font-semibold">
                    <Clock className="h-4 w-4 text-[#7f1d1d]" /> Histórico de tentativas
                  </h4>
                  {selected.contactAttempts.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
                      Nenhuma tentativa de contato registrada ainda.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {selected.contactAttempts.map((a, i) => {
                        const Icon = channelIcon[a.channel] || Send
                        return (
                          <div
                            key={i}
                            className="flex items-start gap-3 rounded-lg border border-border p-3"
                          >
                            <span className="mt-0.5 rounded-md bg-red-50 p-1.5 text-[#7f1d1d]">
                              <Icon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-medium">{a.channel}</span>
                                <span className="text-xs text-muted-foreground">
                                  {fmtDate(a.date)}
                                </span>
                              </div>
                              <p className="text-sm text-muted-foreground">{a.note}</p>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

                {/* ação recomendada */}
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <h4 className="flex items-center gap-2 text-sm font-semibold text-amber-800">
                    <Lightbulb className="h-4 w-4" /> Ação recomendada
                  </h4>
                  <p className="mt-1 text-sm text-amber-900">{selected.recommendedAction}</p>
                </div>

                {/* botões de ação */}
                <div className="grid gap-2">
                  <Button
                    className="w-full bg-[#7f1d1d] hover:bg-[#7f1d1d]/90"
                    disabled={acting}
                    onClick={() =>
                      runAction(
                        () => apiSend<Quote>(`/orcamentos/${selected.id}/desconto`, "POST", { pct: 10 }),
                        "Desconto de 10% enviado"
                      )
                    }
                  >
                    <Send className="mr-2 h-4 w-4" /> Enviar desconto
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full"
                    disabled={acting}
                    onClick={() =>
                      runAction(
                        () =>
                          apiSend<Quote>(`/orcamentos/${selected.id}/contato`, "POST", {
                            channel: "Interno",
                            note: "Encaminhado ao vendedor",
                          }),
                        "Encaminhado para o vendedor"
                      )
                    }
                  >
                    <UserPlus className="mr-2 h-4 w-4" /> Encaminhar para vendedor
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full text-red-600 hover:text-red-700"
                    disabled={acting}
                    onClick={() =>
                      runAction(
                        () => apiSend<Quote>(`/orcamentos/${selected.id}`, "PATCH", { status: "perdido" }),
                        "Orçamento marcado como perdido"
                      )
                    }
                  >
                    <XCircle className="mr-2 h-4 w-4" /> Marcar como perdido
                  </Button>
                </div>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </AppLayout>
  )
}
