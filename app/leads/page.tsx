"use client"

import { useState, useMemo } from "react"
import { AppLayout } from "@/components/layout/app-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import { Separator } from "@/components/ui/separator"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Skeleton } from "@/components/ui/skeleton"
import { Kpi, ScoreBar, GoalBar, StatusBadge, scoreColor } from "@/components/jspecas/ui-bits"
import { Donut } from "@/components/jspecas/charts"
import { useApi } from "@/components/jspecas/use-api"
import { apiGet, apiSend } from "@/lib/jspecas-api"
import { toast } from "sonner"
import {
  brl,
  brlShort,
  fmtNum,
  fmtPct,
  relTime,
  tierLabels,
  type Client,
  type LeadTier,
} from "@/lib/mock/data"
import {
  Flame,
  ThermometerSun,
  Snowflake,
  Users,
  Sparkles,
  TrendingUp,
  AlertTriangle,
  Search,
  Send,
  Phone,
  Megaphone,
  MessageSquare,
  Mail,
} from "lucide-react"

const NURTURE_STAGES = [
  "Boas-vindas",
  "Apresentação de catálogo",
  "Oferta dirigida",
  "Follow-up final",
]

const TIER_COLORS: Record<LeadTier, string> = {
  quente: "#dc2626",
  morno: "#f59e0b",
  frio: "#0ea5e9",
}

function lastContactText(hours: number) {
  return relTime(hours * 60)
}

export default function LeadsPage() {
  const { data, loading, refetch } = useApi(() => apiGet<Client[]>("/leads"), [])
  const leads = useMemo(() => data ?? [], [data])

  const hot = useMemo(() => leads.filter((l) => l.tier === "quente"), [leads])
  const warm = useMemo(() => leads.filter((l) => l.tier === "morno"), [leads])
  const cold = useMemo(() => leads.filter((l) => l.tier === "frio"), [leads])

  const [tab, setTab] = useState<LeadTier>("quente")
  const [query, setQuery] = useState("")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = useMemo(
    () => leads.find((l) => l.id === selectedId) ?? null,
    [leads, selectedId]
  )

  // KPIs derivados
  const total = leads.length
  // "novos esta semana": estimativa pelos leads contatados há < 168h (7 dias)
  const novosSemana = useMemo(
    () => leads.filter((l) => l.lastContactHours <= 168 && l.status === "novo").length,
    [leads]
  )
  // Previsão de receita dos quentes: ticket médio histórico * fator de propensão
  const previsaoQuentes = useMemo(
    () =>
      hot.reduce((acc, l) => {
        const ticket = l.purchases.length
          ? l.totalPurchased / l.purchases.length
          : l.totalPurchased * 0.15
        return acc + ticket * (l.score / 100)
      }, 0),
    [hot]
  )

  const distData = useMemo(
    () => [
      { name: tierLabels.quente, value: hot.length },
      { name: tierLabels.morno, value: warm.length },
      { name: tierLabels.frio, value: cold.length },
    ],
    [hot.length, warm.length, cold.length]
  )

  const current = tab === "quente" ? hot : tab === "morno" ? warm : cold
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return current
    return current.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.company.toLowerCase().includes(q) ||
        l.sellerName.toLowerCase().includes(q)
    )
  }, [current, query])

  const hotAtRisk = hot.filter((l) => l.lastContactHours > 2).length

  if (loading || !data) {
    return (
      <AppLayout title="Score de Leads e Qualificação" description="Leads quentes, mornos e frios">
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            <Skeleton className="h-72 w-full" />
            <Skeleton className="h-72 w-full lg:col-span-2" />
          </div>
          <Skeleton className="h-96 w-full" />
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout title="Score de Leads e Qualificação" description="Leads quentes, mornos e frios">
      <div className="space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
          <Kpi label="Total de leads" value={fmtNum(total)} icon={Users} tone="brand" />
          <Kpi label="Leads quentes" value={fmtNum(hot.length)} icon={Flame} tone="danger" hint={`${fmtPct((hot.length / total) * 100, 0)} da base`} />
          <Kpi label="Leads mornos" value={fmtNum(warm.length)} icon={ThermometerSun} tone="warning" hint={`${fmtPct((warm.length / total) * 100, 0)} da base`} />
          <Kpi label="Leads frios" value={fmtNum(cold.length)} icon={Snowflake} tone="info" hint={`${fmtPct((cold.length / total) * 100, 0)} da base`} />
          <Kpi label="Novos esta semana" value={fmtNum(novosSemana)} icon={Sparkles} tone="success" />
          <Kpi label="Previsão receita (quentes)" value={brlShort(previsaoQuentes)} icon={TrendingUp} tone="brand" delta={{ value: "propensão x score", positive: true }} />
        </div>

        {/* Distribuição + alerta */}
        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Distribuição por temperatura</CardTitle>
            </CardHeader>
            <CardContent>
              <Donut
                data={distData}
                colors={[TIER_COLORS.quente, TIER_COLORS.morno, TIER_COLORS.frio]}
                height={240}
              />
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-base">Saúde da carteira de leads</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                  <div className="flex items-center gap-2 text-red-700">
                    <Flame className="h-4 w-4" />
                    <span className="text-sm font-semibold">Quentes (80-100)</span>
                  </div>
                  <p className="mt-2 text-2xl font-bold text-red-700">{fmtNum(hot.length)}</p>
                  <p className="text-xs text-red-600">{hotAtRisk} sem contato +2h</p>
                </div>
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <div className="flex items-center gap-2 text-amber-700">
                    <ThermometerSun className="h-4 w-4" />
                    <span className="text-sm font-semibold">Mornos (50-79)</span>
                  </div>
                  <p className="mt-2 text-2xl font-bold text-amber-700">{fmtNum(warm.length)}</p>
                  <p className="text-xs text-amber-600">em sequência de nurturing</p>
                </div>
                <div className="rounded-lg border border-sky-200 bg-sky-50 p-3">
                  <div className="flex items-center gap-2 text-sky-700">
                    <Snowflake className="h-4 w-4" />
                    <span className="text-sm font-semibold">Frios (0-49)</span>
                  </div>
                  <p className="mt-2 text-2xl font-bold text-sky-700">{fmtNum(cold.length)}</p>
                  <p className="text-xs text-sky-600">alvo de campanhas</p>
                </div>
              </div>

              {hotAtRisk > 0 ? (
                <div className="flex items-center gap-3 rounded-lg border border-red-300 bg-red-50 p-3">
                  <span className="rounded-md bg-red-100 p-1.5 text-red-600">
                    <AlertTriangle className="h-4 w-4" />
                  </span>
                  <p className="text-sm text-red-700">
                    <strong>{hotAtRisk} leads quentes</strong> aguardando contato há mais de 2 horas. Risco de perda — priorize o atendimento.
                  </p>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>

        {/* Tabs de leads */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0">
            <CardTitle className="text-base">Leads qualificados</CardTitle>
            <div className="relative w-full max-w-xs">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar cliente, empresa ou vendedor…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-8"
              />
            </div>
          </CardHeader>
          <CardContent>
            <Tabs value={tab} onValueChange={(v) => setTab(v as LeadTier)}>
              <TabsList>
                <TabsTrigger value="quente" className="gap-1.5">
                  <Flame className="h-3.5 w-3.5" /> Quentes
                  <Badge variant="secondary" className="ml-1">{hot.length}</Badge>
                </TabsTrigger>
                <TabsTrigger value="morno" className="gap-1.5">
                  <ThermometerSun className="h-3.5 w-3.5" /> Mornos
                  <Badge variant="secondary" className="ml-1">{warm.length}</Badge>
                </TabsTrigger>
                <TabsTrigger value="frio" className="gap-1.5">
                  <Snowflake className="h-3.5 w-3.5" /> Frios
                  <Badge variant="secondary" className="ml-1">{cold.length}</Badge>
                </TabsTrigger>
              </TabsList>

              {/* QUENTES */}
              <TabsContent value="quente" className="mt-4">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Cliente</TableHead>
                      <TableHead className="w-[160px]">Score</TableHead>
                      <TableHead>Motivo do score</TableHead>
                      <TableHead>Último contato</TableHead>
                      <TableHead>Vendedor</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((l) => {
                      const atRisk = l.lastContactHours > 2
                      return (
                        <TableRow
                          key={l.id}
                          onClick={() => setSelectedId(l.id)}
                          className={`cursor-pointer ${atRisk ? "bg-red-50/60 hover:bg-red-50" : "hover:bg-muted/50"}`}
                        >
                          <TableCell>
                            <div className="font-medium">{l.name}</div>
                            <div className="text-xs text-muted-foreground">{l.company}</div>
                          </TableCell>
                          <TableCell><ScoreBar score={l.score} /></TableCell>
                          <TableCell className="max-w-[260px] text-sm text-muted-foreground">{l.scoreReason}</TableCell>
                          <TableCell>
                            {atRisk ? (
                              <span className="inline-flex items-center gap-1 text-sm font-semibold text-red-600">
                                <AlertTriangle className="h-3.5 w-3.5" /> {lastContactText(l.lastContactHours)}
                              </span>
                            ) : (
                              <span className="text-sm">{lastContactText(l.lastContactHours)}</span>
                            )}
                          </TableCell>
                          <TableCell className="text-sm">{l.sellerName}</TableCell>
                        </TableRow>
                      )
                    })}
                    {filtered.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                          Nenhum lead encontrado.
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </TableBody>
                </Table>
              </TabsContent>

              {/* MORNOS */}
              <TabsContent value="morno" className="mt-4">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Cliente</TableHead>
                      <TableHead className="w-[160px]">Score</TableHead>
                      <TableHead>Etapa do nurturing</TableHead>
                      <TableHead>Último contato</TableHead>
                      <TableHead>Vendedor</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((l) => {
                      const stageIdx = Math.min(NURTURE_STAGES.length - 1, Math.max(0, l.nurtureStage - 1))
                      return (
                        <TableRow key={l.id} onClick={() => setSelectedId(l.id)} className="cursor-pointer hover:bg-muted/50">
                          <TableCell>
                            <div className="font-medium">{l.name}</div>
                            <div className="text-xs text-muted-foreground">{l.company}</div>
                          </TableCell>
                          <TableCell><ScoreBar score={l.score} /></TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-700">
                                {l.nurtureStage}/{NURTURE_STAGES.length}
                              </Badge>
                              <span className="text-sm text-muted-foreground">{NURTURE_STAGES[stageIdx]}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-sm">{lastContactText(l.lastContactHours)}</TableCell>
                          <TableCell className="text-sm">{l.sellerName}</TableCell>
                        </TableRow>
                      )
                    })}
                    {filtered.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                          Nenhum lead encontrado.
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </TableBody>
                </Table>
              </TabsContent>

              {/* FRIOS */}
              <TabsContent value="frio" className="mt-4">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Cliente</TableHead>
                      <TableHead className="w-[160px]">Score</TableHead>
                      <TableHead>Motivo do score</TableHead>
                      <TableHead>Desde último contato</TableHead>
                      <TableHead>Campanha</TableHead>
                      <TableHead>Vendedor</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((l) => {
                      const inCampaign = l.status === "reengajando" || l.score >= 30
                      return (
                        <TableRow key={l.id} onClick={() => setSelectedId(l.id)} className="cursor-pointer hover:bg-muted/50">
                          <TableCell>
                            <div className="font-medium">{l.name}</div>
                            <div className="text-xs text-muted-foreground">{l.company}</div>
                          </TableCell>
                          <TableCell><ScoreBar score={l.score} /></TableCell>
                          <TableCell className="max-w-[260px] text-sm text-muted-foreground">{l.scoreReason}</TableCell>
                          <TableCell className="text-sm">{lastContactText(l.lastContactHours)}</TableCell>
                          <TableCell>
                            {inCampaign ? (
                              <Badge variant="outline" className="gap-1 border-violet-200 bg-violet-50 text-violet-700">
                                <Megaphone className="h-3 w-3" /> Campanha ativa
                              </Badge>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-sm">{l.sellerName}</TableCell>
                        </TableRow>
                      )
                    })}
                    {filtered.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                          Nenhum lead encontrado.
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </TableBody>
                </Table>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>

      {/* Painel lateral do lead */}
      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelectedId(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {selected ? (
            <LeadPanel
              lead={selected}
              onContact={async () => {
                try {
                  await apiSend<Client>(`/leads/${selected.id}`, "PATCH", { lastContactHours: 0 })
                  await refetch()
                  toast.success("Contato registrado", {
                    description: `${selected.name} — tempo sem contato zerado.`,
                  })
                } catch {
                  toast.error("Não foi possível registrar o contato.")
                }
              }}
            />
          ) : null}
        </SheetContent>
      </Sheet>
    </AppLayout>
  )
}

function LeadPanel({ lead, onContact }: { lead: Client; onContact: () => void }) {
  const c = scoreColor(lead.score)
  const sb = lead.scoreBreakdown
  const breakdown: { label: string; pct: number }[] = [
    { label: "Comportamento", pct: sb.comportamento },
    { label: "Histórico de compras", pct: sb.historico },
    { label: "Perfil de frota", pct: sb.frota },
    { label: "Tempo de resposta", pct: sb.tempoResposta },
  ]

  return (
    <>
      <SheetHeader>
        <SheetTitle className="flex items-center gap-3">
          <Avatar className="h-9 w-9">
            <AvatarFallback className="bg-red-50 text-xs font-semibold text-[#7f1d1d]">
              {lead.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
            </AvatarFallback>
          </Avatar>
          <span>{lead.name}</span>
        </SheetTitle>
        <SheetDescription>{lead.company} · {lead.city}/{lead.uf}</SheetDescription>
      </SheetHeader>

      <div className="space-y-5 px-4 pb-6">
        <div className="flex items-center gap-3">
          <StatusBadge status={lead.tier} label={tierLabels[lead.tier]} />
          <StatusBadge status={lead.status} />
          <span className={`ml-auto text-2xl font-bold ${c.text}`}>{lead.score}</span>
        </div>
        <ScoreBar score={lead.score} showValue={false} />

        <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
          <p className="font-medium text-foreground">Por que este score?</p>
          <p className="mt-1 text-muted-foreground">{lead.scoreReason}</p>
        </div>

        <Separator />

        <div>
          <p className="mb-3 text-sm font-semibold">Composição do score</p>
          <div className="space-y-3">
            {breakdown.map((b) => (
              <div key={b.label}>
                <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                  <span>{b.label}</span>
                </div>
                <GoalBar pct={b.pct} />
              </div>
            ))}
          </div>
        </div>

        <Separator />

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-xs text-muted-foreground">Total comprado</p>
            <p className="font-semibold">{brl(lead.totalPurchased)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Orçamentos abertos</p>
            <p className="font-semibold">{lead.openQuotesCount}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Último contato</p>
            <p className="font-semibold">{lastContactText(lead.lastContactHours)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Vendedor</p>
            <p className="font-semibold">{lead.sellerName}</p>
          </div>
        </div>

        <Separator />

        {/* Ações por nível */}
        <div>
          <p className="mb-2 text-sm font-semibold">Ações recomendadas</p>
          <div className="space-y-2">
            {lead.tier === "quente" ? (
              <>
                <Button onClick={onContact} className="w-full justify-start gap-2 bg-[#7f1d1d] hover:bg-[#7f1d1d]/90">
                  <Phone className="h-4 w-4" /> Ligar agora (prioridade alta)
                </Button>
                <Button onClick={onContact} variant="outline" className="w-full justify-start gap-2">
                  <Send className="h-4 w-4" /> Enviar proposta no WhatsApp
                </Button>
              </>
            ) : null}
            {lead.tier === "morno" ? (
              <>
                <Button onClick={onContact} className="w-full justify-start gap-2 bg-[#7f1d1d] hover:bg-[#7f1d1d]/90">
                  <MessageSquare className="h-4 w-4" /> Avançar etapa do nurturing
                </Button>
                <Button onClick={onContact} variant="outline" className="w-full justify-start gap-2">
                  <Send className="h-4 w-4" /> Enviar oferta dirigida
                </Button>
              </>
            ) : null}
            {lead.tier === "frio" ? (
              <>
                <Button onClick={onContact} className="w-full justify-start gap-2 bg-[#7f1d1d] hover:bg-[#7f1d1d]/90">
                  <Megaphone className="h-4 w-4" /> Incluir em campanha de reengajamento
                </Button>
                <Button onClick={onContact} variant="outline" className="w-full justify-start gap-2">
                  <Mail className="h-4 w-4" /> Enviar e-mail de reativação
                </Button>
              </>
            ) : null}
            <Button onClick={onContact} variant="secondary" className="w-full justify-start gap-2">
              <Phone className="h-4 w-4" /> Registrar contato (zerar tempo sem contato)
            </Button>
          </div>
        </div>
      </div>
    </>
  )
}
