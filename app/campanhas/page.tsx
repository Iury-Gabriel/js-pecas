"use client"

import { useMemo, useState } from "react"
import { AppLayout } from "@/components/layout/app-layout"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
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
import { toast } from "sonner"
import { useApi } from "@/components/jspecas/use-api"
import { apiGet, apiSend } from "@/lib/jspecas-api"
import { Kpi, StatusBadge } from "@/components/jspecas/ui-bits"
import { Bars } from "@/components/jspecas/charts"
import {
  campaignStatusLabels,
  campaignChannelLabels,
  fleetLabels,
  brl,
  brlShort,
  fmtNum,
  fmtPct,
  fmtDate,
  type Campaign,
  type CampaignTemplate,
  type Client,
  type CampaignStatus,
  type CampaignChannel,
} from "@/lib/mock/data"

type CalendarMonth = { mes: string; campanhas: number; sazonalidade: string }
import {
  Megaphone,
  Users,
  MessageSquare,
  DollarSign,
  Plus,
  Pencil,
  Check,
  ChevronLeft,
  ChevronRight,
  Send,
  Mail,
  MessagesSquare,
  CalendarDays,
  FileText,
  Target,
  Sparkles,
} from "lucide-react"

const STATUS_FILTERS: ("todos" | CampaignStatus)[] = [
  "todos",
  "rascunho",
  "agendada",
  "em_andamento",
  "concluida",
]

const channelIcon: Record<CampaignChannel, typeof Send> = {
  whatsapp: MessagesSquare,
  email: Mail,
  ambos: Send,
}

const WIZARD_STEPS = [
  { n: 1, label: "Objetivo", icon: Target },
  { n: 2, label: "Segmento", icon: Users },
  { n: 3, label: "Mensagem", icon: MessageSquare },
  { n: 4, label: "Canal & Envio", icon: Send },
  { n: 5, label: "Revisão", icon: Check },
]

const REGIOES = ["Sul", "Sudeste", "Centro-Oeste", "Nordeste", "Norte"]

export default function CampanhasPage() {
  const {
    data: campaigns,
    loading: loadingCampaigns,
    refetch: refetchCampaigns,
  } = useApi(() => apiGet<Campaign[]>("/campanhas"), [])
  const { data: campaignTemplates, loading: loadingTemplates } = useApi(
    () => apiGet<CampaignTemplate[]>("/campanhas/templates"),
    [],
  )
  const { data: campaignCalendar, loading: loadingCalendar } = useApi(
    () => apiGet<CalendarMonth[]>("/campanhas/calendar"),
    [],
  )
  const { data: clients, loading: loadingClients } = useApi(
    () => apiGet<Client[]>("/clientes"),
    [],
  )

  const [statusFilter, setStatusFilter] = useState<"todos" | CampaignStatus>("todos")
  const [search, setSearch] = useState("")
  const [wizardOpen, setWizardOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // -------- Wizard state --------
  const [step, setStep] = useState(1)
  const [wName, setWName] = useState("")
  const [wObjetivo, setWObjetivo] = useState("reengajamento")
  const [wFrota, setWFrota] = useState<string>("todas")
  const [wRegiao, setWRegiao] = useState<string>("todas")
  const [wScore, setWScore] = useState<string>("todos")
  const [wStatus, setWStatus] = useState<string>("todos")
  const [wMsg, setWMsg] = useState(
    "Olá {nome}, a JS Peças preparou uma condição especial para a frota {frota} da {empresa}. Fale com seu vendedor {vendedor}!",
  )
  const [wCanal, setWCanal] = useState<CampaignChannel>("whatsapp")
  const [wData, setWData] = useState("")

  // -------- KPIs --------
  const kpis = useMemo(() => {
    const list = campaigns ?? []
    const ativas = list.filter(
      (c) => c.status === "em_andamento" || c.status === "agendada",
    ).length
    const alcance = list.reduce((s, c) => s + c.metrics.sent, 0)
    const respondidos = list.reduce((s, c) => s + c.metrics.responded, 0)
    const enviados = list.reduce((s, c) => s + c.metrics.sent, 0)
    const taxaResp = enviados ? (respondidos / enviados) * 100 : 0
    const receita = list.reduce((s, c) => s + c.metrics.revenue, 0)
    return { ativas, alcance, taxaResp, receita }
  }, [campaigns])

  // -------- Filtered table --------
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (campaigns ?? []).filter((c) => {
      if (statusFilter !== "todos" && c.status !== statusFilter) return false
      if (q && !c.name.toLowerCase().includes(q) && !c.segment.toLowerCase().includes(q))
        return false
      return true
    })
  }, [campaigns, statusFilter, search])

  // -------- Wizard audience estimate --------
  const audience = useMemo(() => {
    let pool = clients ?? []
    if (wFrota !== "todas") pool = pool.filter((c) => c.fleetType === wFrota)
    if (wRegiao !== "todas") {
      // estimativa proporcional por região (mock visual)
      pool = pool.filter((_, i) => i % REGIOES.length === REGIOES.indexOf(wRegiao))
    }
    if (wScore === "alto") pool = pool.filter((c) => c.score >= 70)
    else if (wScore === "medio") pool = pool.filter((c) => c.score >= 40 && c.score < 70)
    else if (wScore === "baixo") pool = pool.filter((c) => c.score < 40)
    if (wStatus !== "todos") pool = pool.filter((c) => c.status === wStatus)
    return pool.length
  }, [clients, wFrota, wRegiao, wScore, wStatus])

  function resetWizard() {
    setStep(1)
    setWName("")
    setWObjetivo("reengajamento")
    setWFrota("todas")
    setWRegiao("todas")
    setWScore("todos")
    setWStatus("todos")
    setWMsg(
      "Olá {nome}, a JS Peças preparou uma condição especial para a frota {frota} da {empresa}. Fale com seu vendedor {vendedor}!",
    )
    setWCanal("whatsapp")
    setWData("")
  }

  function openWizard() {
    resetWizard()
    setWizardOpen(true)
  }

  async function handleDispatch() {
    if (submitting) return
    setSubmitting(true)
    try {
      await apiSend<Campaign>("/campanhas", "POST", {
        name: wName.trim() || "Campanha sem nome",
        segment: segmentSummary,
        channel: wCanal,
      })
      await refetchCampaigns()
      toast.success("Campanha criada e agendada.")
      setWizardOpen(false)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao criar campanha.")
    } finally {
      setSubmitting(false)
    }
  }

  const segmentSummary = useMemo(() => {
    const parts: string[] = []
    parts.push(wFrota === "todas" ? "Todas as frotas" : fleetLabels[wFrota as keyof typeof fleetLabels])
    parts.push(wRegiao === "todas" ? "Todas as regiões" : wRegiao)
    if (wScore !== "todos") parts.push(`Score ${wScore}`)
    if (wStatus !== "todos") parts.push(`Status ${wStatus}`)
    return parts.join(" · ")
  }, [wFrota, wRegiao, wScore, wStatus])

  const loading =
    loadingCampaigns ||
    loadingTemplates ||
    loadingCalendar ||
    loadingClients ||
    !campaigns ||
    !campaignTemplates ||
    !campaignCalendar ||
    !clients

  if (loading) {
    return (
      <AppLayout
        title="Campanhas Segmentadas"
        description="Disparo e acompanhamento de campanhas"
      >
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28 w-full" />
            ))}
          </div>
          <Skeleton className="h-10 w-72" />
          <Skeleton className="h-96 w-full" />
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout
      title="Campanhas Segmentadas"
      description="Disparo e acompanhamento de campanhas"
    >
      <div className="space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Kpi
            label="Campanhas ativas"
            value={fmtNum(kpis.ativas)}
            hint="agendadas + em andamento"
            icon={Megaphone}
            tone="brand"
          />
          <Kpi
            label="Alcance total"
            value={brlShort(kpis.alcance).replace("R$", "").trim()}
            hint={`${fmtNum(kpis.alcance)} envios`}
            icon={Users}
            tone="info"
          />
          <Kpi
            label="Taxa média de resposta"
            value={fmtPct(kpis.taxaResp)}
            icon={MessageSquare}
            tone="success"
          />
          <Kpi
            label="Receita gerada"
            value={brlShort(kpis.receita)}
            icon={DollarSign}
            tone="brand"
            delta={{ value: "12,3% vs período ant.", positive: true }}
          />
        </div>

        <Tabs defaultValue="lista" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList>
              <TabsTrigger value="lista">
                <Megaphone className="mr-1.5 h-4 w-4" /> Campanhas
              </TabsTrigger>
              <TabsTrigger value="calendario">
                <CalendarDays className="mr-1.5 h-4 w-4" /> Calendário
              </TabsTrigger>
              <TabsTrigger value="templates">
                <FileText className="mr-1.5 h-4 w-4" /> Templates
              </TabsTrigger>
            </TabsList>
            <Button
              className="bg-[#7f1d1d] hover:bg-[#991b1b]"
              onClick={openWizard}
            >
              <Plus className="mr-1.5 h-4 w-4" /> Nova Campanha
            </Button>
          </div>

          {/* -------------------- LISTA -------------------- */}
          <TabsContent value="lista" className="space-y-4">
            <Card>
              <CardHeader className="gap-3 pb-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <CardTitle className="text-base">Todas as campanhas</CardTitle>
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      placeholder="Buscar nome ou segmento..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="h-9 w-56"
                    />
                    <div className="flex flex-wrap gap-1">
                      {STATUS_FILTERS.map((s) => (
                        <Button
                          key={s}
                          size="sm"
                          variant={statusFilter === s ? "default" : "outline"}
                          className={
                            statusFilter === s ? "bg-[#7f1d1d] hover:bg-[#991b1b]" : ""
                          }
                          onClick={() => setStatusFilter(s)}
                        >
                          {s === "todos" ? "Todos" : campaignStatusLabels[s]}
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Campanha</TableHead>
                      <TableHead>Segmento</TableHead>
                      <TableHead>Canal</TableHead>
                      <TableHead>Envio</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Enviados</TableHead>
                      <TableHead className="text-right">Abertos</TableHead>
                      <TableHead className="text-right">Respostas</TableHead>
                      <TableHead className="text-right">Convertidos</TableHead>
                      <TableHead className="text-right">Receita</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((c) => {
                      const Icon = channelIcon[c.channel]
                      return (
                        <TableRow key={c.id} className="hover:bg-muted/50">
                          <TableCell className="font-medium">{c.name}</TableCell>
                          <TableCell className="text-muted-foreground">
                            {c.segment}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="gap-1 font-normal">
                              <Icon className="h-3 w-3" />
                              {campaignChannelLabels[c.channel]}
                            </Badge>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-muted-foreground">
                            {fmtDate(c.sendDate)}
                          </TableCell>
                          <TableCell>
                            <StatusBadge
                              status={c.status}
                              label={campaignStatusLabels[c.status]}
                            />
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {fmtNum(c.metrics.sent)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {fmtNum(c.metrics.opened)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {fmtNum(c.metrics.responded)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {fmtNum(c.metrics.converted)}
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums">
                            {brl(c.metrics.revenue)}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                    {filtered.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={10}
                          className="py-10 text-center text-muted-foreground"
                        >
                          Nenhuma campanha encontrada com os filtros atuais.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* -------------------- CALENDÁRIO -------------------- */}
          <TabsContent value="calendario" className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle className="text-base">
                    Campanhas por mês — 2º semestre
                  </CardTitle>
                  <CardDescription>Volume planejado e sazonalidade</CardDescription>
                </CardHeader>
                <CardContent>
                  <Bars
                    data={campaignCalendar ?? []}
                    xKey="mes"
                    series={[
                      { key: "campanhas", label: "Campanhas", color: "#7f1d1d" },
                    ]}
                  />
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Sazonalidade</CardTitle>
                  <CardDescription>Gatilhos comerciais do período</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {(campaignCalendar ?? []).map((m) => (
                    <div
                      key={m.mes}
                      className="flex items-center justify-between rounded-lg border p-2.5"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-8 text-sm font-semibold text-[#7f1d1d]">
                          {m.mes}
                        </span>
                        <span className="text-sm text-muted-foreground">
                          {m.campanhas} campanha{m.campanhas !== 1 ? "s" : ""}
                        </span>
                      </div>
                      {m.sazonalidade ? (
                        <Badge className="gap-1 bg-red-50 text-[#7f1d1d] hover:bg-red-50">
                          <Sparkles className="h-3 w-3" />
                          {m.sazonalidade}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* -------------------- TEMPLATES -------------------- */}
          <TabsContent value="templates" className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              {(campaignTemplates ?? []).map((t) => (
                <Card key={t.id} className="flex flex-col">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <CardTitle className="text-base">{t.name}</CardTitle>
                        <Badge variant="outline" className="mt-1 font-normal">
                          {t.type}
                        </Badge>
                      </div>
                      <Button variant="outline" size="sm">
                        <Pencil className="mr-1.5 h-3.5 w-3.5" /> Editar
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="flex-1">
                    <p className="rounded-lg bg-muted/50 p-3 text-sm leading-relaxed text-muted-foreground">
                      {t.body}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* ==================== WIZARD DIALOG ==================== */}
      <Dialog open={wizardOpen} onOpenChange={setWizardOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Nova Campanha</DialogTitle>
            <DialogDescription>
              Passo {step} de 5 — configure e dispare sua campanha segmentada
            </DialogDescription>
          </DialogHeader>

          {/* Stepper */}
          <div className="flex items-center justify-between">
            {WIZARD_STEPS.map((s, i) => {
              const Icon = s.icon
              const active = s.n === step
              const done = s.n < step
              return (
                <div key={s.n} className="flex flex-1 items-center">
                  <div className="flex flex-col items-center gap-1">
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold ${
                        active
                          ? "bg-[#7f1d1d] text-white"
                          : done
                            ? "bg-red-100 text-[#7f1d1d]"
                            : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                    </div>
                    <span
                      className={`text-[10px] ${active ? "font-medium text-foreground" : "text-muted-foreground"}`}
                    >
                      {s.label}
                    </span>
                  </div>
                  {i < WIZARD_STEPS.length - 1 && (
                    <div
                      className={`mx-1 h-0.5 flex-1 ${s.n < step ? "bg-[#7f1d1d]" : "bg-muted"}`}
                    />
                  )}
                </div>
              )
            })}
          </div>

          <Separator />

          <div className="min-h-[260px] space-y-4">
            {/* Step 1 - objetivo */}
            {step === 1 && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="cname">Nome da campanha</Label>
                  <Input
                    id="cname"
                    placeholder="Ex: Inverno — Baterias e Arrefecimento"
                    value={wName}
                    onChange={(e) => setWName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Objetivo</Label>
                  <Select value={wObjetivo} onValueChange={setWObjetivo}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="reengajamento">Reengajar inativos</SelectItem>
                      <SelectItem value="cross_sell">Cross-sell / Up-sell</SelectItem>
                      <SelectItem value="sazonal">Oferta sazonal</SelectItem>
                      <SelectItem value="boas_vindas">Boas-vindas</SelectItem>
                      <SelectItem value="recuperacao">Recuperar orçamentos</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {/* Step 2 - segmento */}
            {step === 2 && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Tipo de frota</Label>
                    <Select value={wFrota} onValueChange={setWFrota}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todas">Todas</SelectItem>
                        {Object.entries(fleetLabels).map(([k, v]) => (
                          <SelectItem key={k} value={k}>
                            {v}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Região</Label>
                    <Select value={wRegiao} onValueChange={setWRegiao}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todas">Todas</SelectItem>
                        {REGIOES.map((r) => (
                          <SelectItem key={r} value={r}>
                            {r}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Faixa de score</Label>
                    <Select value={wScore} onValueChange={setWScore}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todos">Todos</SelectItem>
                        <SelectItem value="alto">Alto (70+)</SelectItem>
                        <SelectItem value="medio">Médio (40–69)</SelectItem>
                        <SelectItem value="baixo">Baixo (&lt;40)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Status do cliente</Label>
                    <Select value={wStatus} onValueChange={setWStatus}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todos">Todos</SelectItem>
                        <SelectItem value="ativo">Ativo</SelectItem>
                        <SelectItem value="inativo">Inativo</SelectItem>
                        <SelectItem value="reengajando">Reengajando</SelectItem>
                        <SelectItem value="novo">Novo</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="rounded-lg border border-[#7f1d1d]/30 bg-red-50 p-4 text-center">
                  <p className="text-xs text-muted-foreground">Esta segmentação atingirá</p>
                  <p className="text-3xl font-bold text-[#7f1d1d]">
                    {fmtNum(audience)}
                  </p>
                  <p className="text-xs text-muted-foreground">clientes (estimativa)</p>
                </div>
              </div>
            )}

            {/* Step 3 - mensagem */}
            {step === 3 && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="msg">Mensagem</Label>
                  <Textarea
                    id="msg"
                    rows={5}
                    value={wMsg}
                    onChange={(e) => setWMsg(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Variáveis disponíveis:{" "}
                    {["{nome}", "{empresa}", "{frota}", "{vendedor}", "{loja}"].map((v) => (
                      <code
                        key={v}
                        className="mr-1 rounded bg-muted px-1 py-0.5 text-[11px]"
                      >
                        {v}
                      </code>
                    ))}
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label>Pré-visualização</Label>
                  <div className="rounded-lg border bg-muted/40 p-3">
                    <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-emerald-100 px-3 py-2 text-sm text-emerald-950">
                      {wMsg
                        .replaceAll("{nome}", "Carlos")
                        .replaceAll("{empresa}", "Almeida Transportes")
                        .replaceAll("{frota}", "Caminhão")
                        .replaceAll("{vendedor}", "Marina")
                        .replaceAll("{loja}", "JS Peças Curitiba")}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Step 4 - canal & envio */}
            {step === 4 && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Canal de envio</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {(Object.keys(campaignChannelLabels) as CampaignChannel[]).map((ch) => {
                      const Icon = channelIcon[ch]
                      const active = wCanal === ch
                      return (
                        <button
                          key={ch}
                          type="button"
                          onClick={() => setWCanal(ch)}
                          className={`flex flex-col items-center gap-1.5 rounded-lg border p-3 text-sm transition ${
                            active
                              ? "border-[#7f1d1d] bg-red-50 text-[#7f1d1d]"
                              : "hover:bg-muted/50"
                          }`}
                        >
                          <Icon className="h-5 w-5" />
                          {campaignChannelLabels[ch]}
                        </button>
                      )
                    })}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="data">Data de disparo</Label>
                  <Input
                    id="data"
                    type="date"
                    value={wData}
                    onChange={(e) => setWData(e.target.value)}
                  />
                </div>
              </div>
            )}

            {/* Step 5 - revisão */}
            {step === 5 && (
              <div className="space-y-3">
                <div className="rounded-lg border p-4">
                  <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-muted-foreground">Nome</dt>
                      <dd className="font-medium">{wName || "Campanha sem nome"}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Objetivo</dt>
                      <dd className="font-medium">{wObjetivo}</dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-muted-foreground">Segmento</dt>
                      <dd className="font-medium">{segmentSummary}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Alcance estimado</dt>
                      <dd className="font-medium text-[#7f1d1d]">
                        {fmtNum(audience)} clientes
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Canal</dt>
                      <dd className="font-medium">{campaignChannelLabels[wCanal]}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Disparo</dt>
                      <dd className="font-medium">
                        {wData ? fmtDate(wData) : "Imediato"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">
                        Receita potencial (est.)
                      </dt>
                      <dd className="font-medium">
                        {brl(Math.round(audience * 0.04 * 1800))}
                      </dd>
                    </div>
                  </dl>
                </div>
                <div className="rounded-lg bg-muted/40 p-3 text-sm text-muted-foreground">
                  {wMsg}
                </div>
              </div>
            )}
          </div>

          <Separator />

          <DialogFooter className="flex-row justify-between sm:justify-between">
            <Button
              variant="outline"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
            >
              <ChevronLeft className="mr-1 h-4 w-4" /> Voltar
            </Button>
            {step < 5 ? (
              <Button
                className="bg-[#7f1d1d] hover:bg-[#991b1b]"
                onClick={() => setStep((s) => Math.min(5, s + 1))}
              >
                Avançar <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            ) : (
              <Button
                className="bg-[#7f1d1d] hover:bg-[#991b1b]"
                onClick={handleDispatch}
                disabled={submitting}
              >
                <Send className="mr-1.5 h-4 w-4" /> Disparar campanha
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  )
}
