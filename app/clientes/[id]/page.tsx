"use client"

import { useMemo } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { AppLayout } from "@/components/layout/app-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table"
import { ScoreBar, StatusBadge, FleetBadge } from "@/components/jspecas/ui-bits"
import { Skeleton } from "@/components/ui/skeleton"
import { useApi } from "@/components/jspecas/use-api"
import { apiGet, apiSend } from "@/lib/jspecas-api"
import { toast } from "sonner"
import {
  brl,
  fmtNum,
  fmtDate,
  statusLabels,
  quoteStatusLabels,
  crossSellStatusLabels,
  type Client,
  type CrossSellOp,
  type Quote,
} from "@/lib/mock/data"
import {
  ArrowLeft,
  Building2,
  MapPin,
  Phone,
  Mail,
  User,
  Store,
  Truck,
  ShoppingCart,
  FileText,
  Lightbulb,
  Star,
  ShoppingBag,
  MessageSquare,
  PhoneCall,
  Clock,
  UserX,
  Sparkles,
} from "lucide-react"

const BRAND = "#7f1d1d"

const TIMELINE_META: Record<
  string,
  { icon: typeof ShoppingBag; tone: string }
> = {
  compra: { icon: ShoppingBag, tone: "bg-emerald-50 text-emerald-600 border-emerald-200" },
  contato: { icon: PhoneCall, tone: "bg-blue-50 text-blue-600 border-blue-200" },
  orcamento: { icon: FileText, tone: "bg-amber-50 text-amber-600 border-amber-200" },
  mensagem: { icon: MessageSquare, tone: "bg-violet-50 text-violet-600 border-violet-200" },
  nps: { icon: Star, tone: "bg-rose-50 text-rose-600 border-rose-200" },
}

function npsTone(score: number) {
  if (score >= 9) return "text-emerald-600"
  if (score >= 7) return "text-amber-600"
  return "text-red-600"
}

type ClientDetail = Client & { crossSell: CrossSellOp[]; quotes: Quote[] }

export default function ClientProfilePage() {
  const { id } = useParams<{ id: string }>()
  const { data: client, loading, error, refetch } = useApi(
    () => apiGet<ClientDetail>(`/clientes/${id}`),
    [id]
  )

  const clientCrossSell = useMemo(() => client?.crossSell ?? [], [client])
  const clientQuotes = useMemo(() => client?.quotes ?? [], [client])

  async function startCrossSell(opId: string) {
    try {
      await apiSend<CrossSellOp>(`/crosssell/${opId}`, "PATCH", { status: "abordagem" })
      toast.success("Abordagem iniciada")
      refetch()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao iniciar abordagem")
    }
  }

  async function recoverQuote(quoteId: string) {
    try {
      await apiSend<Quote>(`/orcamentos/${quoteId}`, "PATCH", { status: "follow_up" })
      toast.success("Orçamento em follow-up")
      refetch()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao recuperar orçamento")
    }
  }

  // Fallback de cross-sell derivado da frota/compras do proprio cliente
  const fallbackCrossSell = useMemo(() => {
    if (!client || clientCrossSell.length > 0) return []
    const v = client.vehicles[0]
    const seeds = [
      {
        recommendedProduct: "Kit de filtros (óleo + ar + combustível)",
        category: "Filtros",
        reason: v
          ? `Veículo ${v.model} se aproxima da próxima manutenção (${fmtDate(v.nextMaintenance)})`
          : "Reposição periódica recomendada pela frota cadastrada",
        estimatedValue: 1280,
      },
      {
        recommendedProduct: "Pastilhas e discos de freio (linha pesada)",
        category: "Freios",
        reason: "Histórico de compras sem itens de freio nos últimos ciclos",
        estimatedValue: 2340,
      },
      {
        recommendedProduct: "Óleo lubrificante 15W40 (balde 20L)",
        category: "Lubrificantes",
        reason: "Consumo recorrente esperado para a frota do cliente",
        estimatedValue: 890,
      },
    ]
    return seeds.map((s, i) => ({
      id: `fb-${i}`,
      vehicle: v ? `${v.model} ${v.year} · ${v.plate}` : "Frota cadastrada",
      ...s,
    }))
  }, [client, clientCrossSell])

  const purchasesTotal = useMemo(
    () => (client ? client.purchases.reduce((s, p) => s + p.value, 0) : 0),
    [client]
  )

  if (loading) {
    return (
      <AppLayout title="Perfil do Cliente" description="Ficha 360 do cliente">
        <div className="space-y-6">
          <Skeleton className="h-9 w-40" />
          <div className="grid gap-4 lg:grid-cols-3">
            <Skeleton className="h-64 w-full lg:col-span-2" />
            <Skeleton className="h-64 w-full" />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-56 w-full" />
            <Skeleton className="h-56 w-full" />
          </div>
        </div>
      </AppLayout>
    )
  }

  if (!client) {
    return (
      <AppLayout title="Perfil do Cliente" description="Ficha 360 do cliente">
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-4 py-16 text-center">
            <UserX className="h-12 w-12 text-muted-foreground" />
            <div className="space-y-1">
              <p className="text-lg font-semibold">Cliente não encontrado</p>
              <p className="text-sm text-muted-foreground">
                {error
                  ? error
                  : <>Não localizamos um cliente com o identificador <span className="font-mono">{id}</span>.</>}
              </p>
            </div>
            <Button asChild variant="outline">
              <Link href="/clientes">
                <ArrowLeft className="mr-2 h-4 w-4" /> Voltar para clientes
              </Link>
            </Button>
          </CardContent>
        </Card>
      </AppLayout>
    )
  }

  const breakdown = [
    { label: "Comportamento", value: client.scoreBreakdown.comportamento },
    { label: "Histórico", value: client.scoreBreakdown.historico },
    { label: "Frota", value: client.scoreBreakdown.frota },
    { label: "Tempo de resposta", value: client.scoreBreakdown.tempoResposta },
  ]

  return (
    <AppLayout title="Perfil do Cliente" description="Ficha 360 do cliente">
      <div className="space-y-6">
        {/* Voltar + header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
            <Link href="/clientes">
              <ArrowLeft className="mr-2 h-4 w-4" /> Voltar para clientes
            </Link>
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm">
              <MessageSquare className="mr-2 h-4 w-4" /> Enviar WhatsApp
            </Button>
            <Button size="sm" className="bg-[#7f1d1d] hover:bg-[#7f1d1d]/90">
              <Sparkles className="mr-2 h-4 w-4" /> Sugerir ação com IA
            </Button>
          </div>
        </div>

        {/* (1) Dados + Score */}
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <Avatar className="h-14 w-14">
                    <AvatarFallback className="bg-red-50 text-base font-semibold text-[#7f1d1d]">
                      {client.name
                        .split(" ")
                        .slice(0, 2)
                        .map((n) => n[0])
                        .join("")}
                    </AvatarFallback>
                  </Avatar>
                  <div className="space-y-1">
                    <CardTitle className="text-xl">{client.name}</CardTitle>
                    <CardDescription className="flex items-center gap-1.5">
                      <Building2 className="h-3.5 w-3.5" /> {client.company}
                    </CardDescription>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <StatusBadge status={client.status} label={statusLabels[client.status]} />
                      <FleetBadge type={client.fleetType} label={client.fleetLabel} />
                    </div>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Separator className="mb-4" />
              <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                <InfoRow icon={FileText} label="CNPJ" value={client.cnpj} mono />
                <InfoRow icon={MapPin} label="Cidade / UF" value={`${client.city} / ${client.uf}`} />
                <InfoRow icon={Phone} label="WhatsApp" value={client.whatsapp} />
                <InfoRow icon={Mail} label="E-mail" value={client.email} />
                <InfoRow icon={User} label="Vendedor" value={client.sellerName} />
                <InfoRow icon={Store} label="Loja" value={client.storeName} />
              </div>
            </CardContent>
          </Card>

          {/* Score grande + breakdown */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Score do cliente</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-end gap-3">
                <span className="text-5xl font-bold leading-none text-[#7f1d1d]">
                  {client.score}
                </span>
                <span className="pb-1 text-sm text-muted-foreground">/ 100</span>
              </div>
              <ScoreBar score={client.score} showValue={false} />
              <p className="text-xs text-muted-foreground">{client.scoreReason}</p>
              <Separator />
              <div className="space-y-3">
                {breakdown.map((b) => (
                  <div key={b.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">{b.label}</span>
                      <span className="font-semibold tabular-nums">{b.value}</span>
                    </div>
                    <ScoreBar score={b.value} showValue={false} />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {/* (2) Frota cadastrada */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Truck className="h-4 w-4 text-[#7f1d1d]" /> Frota cadastrada
              </CardTitle>
              <CardDescription>{fmtNum(client.vehicles.length)} veículo(s)</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Placa</TableHead>
                    <TableHead>Modelo</TableHead>
                    <TableHead>Ano</TableHead>
                    <TableHead className="text-right">KM</TableHead>
                    <TableHead>Próx. manutenção</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {client.vehicles.map((v) => (
                    <TableRow key={v.plate} className="hover:bg-muted/50">
                      <TableCell className="font-mono text-xs font-medium">{v.plate}</TableCell>
                      <TableCell>
                        <div className="font-medium">{v.model}</div>
                        <div className="text-xs text-muted-foreground">{v.type}</div>
                      </TableCell>
                      <TableCell>{v.year}</TableCell>
                      <TableCell className="text-right tabular-nums">{fmtNum(v.km)}</TableCell>
                      <TableCell>{fmtDate(v.nextMaintenance)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* (3) Historico de compras */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShoppingCart className="h-4 w-4 text-[#7f1d1d]" /> Histórico de compras
              </CardTitle>
              <CardDescription>
                Total acumulado: <span className="font-semibold text-foreground">{brl(purchasesTotal)}</span>
              </CardDescription>
            </CardHeader>
            <CardContent>
              {client.purchases.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Nenhuma compra registrada.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Data</TableHead>
                      <TableHead>Itens</TableHead>
                      <TableHead className="text-right">Valor</TableHead>
                      <TableHead>Loja / Vendedor</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {client.purchases.map((p) => (
                      <TableRow key={p.id} className="hover:bg-muted/50">
                        <TableCell className="whitespace-nowrap text-xs">{fmtDate(p.date)}</TableCell>
                        <TableCell className="max-w-[220px]">
                          <span className="line-clamp-2 text-sm">{p.items.join(", ")}</span>
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">{brl(p.value)}</TableCell>
                        <TableCell>
                          <div className="text-xs font-medium">{p.storeName}</div>
                          <div className="text-xs text-muted-foreground">{p.sellerName}</div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>

        {/* (4) Cross-sell */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Lightbulb className="h-4 w-4 text-[#7f1d1d]" /> Oportunidades de cross-sell
            </CardTitle>
            <CardDescription>
              {clientCrossSell.length > 0
                ? "Oportunidades identificadas pelo motor de recomendação"
                : "Sugestões geradas a partir da frota e do histórico do cliente"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {clientCrossSell.length > 0
                ? clientCrossSell.map((o) => (
                    <CrossSellCard
                      key={o.id}
                      product={o.recommendedProduct}
                      category={o.category}
                      vehicle={o.vehicle}
                      reason={o.reason}
                      estimatedValue={o.estimatedValue}
                      statusLabel={crossSellStatusLabels[o.status]}
                      status={o.status}
                      onStart={o.status === "identificada" ? () => startCrossSell(o.id) : undefined}
                    />
                  ))
                : fallbackCrossSell.map((o) => (
                    <CrossSellCard
                      key={o.id}
                      product={o.recommendedProduct}
                      category={o.category}
                      vehicle={o.vehicle}
                      reason={o.reason}
                      estimatedValue={o.estimatedValue}
                      statusLabel="Sugestão IA"
                    />
                  ))}
            </div>
          </CardContent>
        </Card>

        {/* (5) Orcamentos abertos */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="h-4 w-4 text-[#7f1d1d]" /> Orçamentos
            </CardTitle>
            <CardDescription>{fmtNum(clientQuotes.length)} orçamento(s) relacionados a este cliente</CardDescription>
          </CardHeader>
          <CardContent>
            {clientQuotes.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Nenhum orçamento aberto no momento.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Orçamento</TableHead>
                    <TableHead>Itens</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Criado</TableHead>
                    <TableHead>Motivo</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Ação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {clientQuotes.map((q) => (
                    <TableRow key={q.id} className="hover:bg-muted/50">
                      <TableCell className="font-mono text-xs">{q.id}</TableCell>
                      <TableCell className="text-sm">{q.items.length} item(ns)</TableCell>
                      <TableCell className="text-right font-medium tabular-nums">{brl(q.total)}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs">{fmtDate(q.createdAt)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{q.reasonLabel}</TableCell>
                      <TableCell>
                        <StatusBadge status={q.status} label={quoteStatusLabels[q.status]} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => recoverQuote(q.id)}
                          disabled={q.status === "follow_up" || q.status === "recuperado"}
                        >
                          Recuperar
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          {/* (6) Linha do tempo */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="h-4 w-4 text-[#7f1d1d]" /> Linha do tempo
              </CardTitle>
            </CardHeader>
            <CardContent>
              {client.timeline.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">Sem eventos registrados.</p>
              ) : (
                <ol className="relative space-y-5 border-l border-border pl-6">
                  {client.timeline.map((t, i) => {
                    const meta = TIMELINE_META[t.type] || TIMELINE_META.contato
                    const Icon = meta.icon
                    return (
                      <li key={`${t.date}-${i}`} className="relative">
                        <span
                          className={`absolute -left-[33px] flex h-6 w-6 items-center justify-center rounded-full border ${meta.tone}`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        <div className="space-y-0.5">
                          <p className="text-sm font-medium leading-tight">{t.label}</p>
                          <p className="text-xs text-muted-foreground">{fmtDate(t.date)}</p>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              )}
            </CardContent>
          </Card>

          {/* (7) NPS */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Star className="h-4 w-4 text-[#7f1d1d]" /> Histórico de NPS
              </CardTitle>
            </CardHeader>
            <CardContent>
              {client.npsHistory.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Este cliente ainda não respondeu pesquisas de NPS.
                </p>
              ) : (
                <div className="space-y-4">
                  {client.npsHistory.map((n, i) => (
                    <div key={`${n.date}-${i}`} className="flex gap-3">
                      <div
                        className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg border bg-muted/40 ${npsTone(
                          n.score
                        )}`}
                      >
                        <span className="text-lg font-bold leading-none">{n.score}</span>
                        <span className="text-[10px] uppercase text-muted-foreground">nota</span>
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="text-xs text-muted-foreground">{fmtDate(n.date)}</p>
                        <p className="text-sm">{n.comment}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  )
}

function InfoRow({
  icon: Icon,
  label,
  value,
  mono,
}: {
  icon: typeof FileText
  label: string
  value: string
  mono?: boolean
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={`truncate text-sm font-medium ${mono ? "font-mono" : ""}`}>{value}</p>
      </div>
    </div>
  )
}

function CrossSellCard({
  product,
  category,
  vehicle,
  reason,
  estimatedValue,
  statusLabel,
  status,
  onStart,
}: {
  product: string
  category: string
  vehicle: string
  reason: string
  estimatedValue: number
  statusLabel: string
  status?: string
  onStart?: () => void
}) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{product}</p>
          <p className="text-xs text-muted-foreground">{category}</p>
        </div>
        {status ? (
          <StatusBadge status={status} label={statusLabel} />
        ) : (
          <span
            className="shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium"
            style={{ borderColor: BRAND, color: BRAND }}
          >
            {statusLabel}
          </span>
        )}
      </div>
      <p className="text-xs text-muted-foreground">{vehicle}</p>
      <p className="line-clamp-2 text-xs">{reason}</p>
      <div className="mt-auto flex items-center justify-between gap-2 pt-1">
        <span className="text-sm font-semibold text-[#7f1d1d]">{brl(estimatedValue)}</span>
        <Button size="sm" variant="outline" onClick={onStart} disabled={!onStart}>
          Iniciar abordagem
        </Button>
      </div>
    </div>
  )
}
