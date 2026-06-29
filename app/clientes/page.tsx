"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { AppLayout } from "@/components/layout/app-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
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
} from "@/components/ui/dialog"
import { Kpi, ScoreBar, StatusBadge, FleetBadge } from "@/components/jspecas/ui-bits"
import { Skeleton } from "@/components/ui/skeleton"
import { useApi } from "@/components/jspecas/use-api"
import { apiGet, apiSend } from "@/lib/jspecas-api"
import { toast } from "sonner"
import {
  statusLabels,
  fleetLabels,
  brl,
  fmtNum,
  fmtDate,
  type Client,
  type Campaign,
  type CampaignChannel,
  type ClientStatus,
  type FleetType,
} from "@/lib/mock/data"
import {
  Users,
  UserCheck,
  UserX,
  Sparkles,
  Search,
  Eye,
  MessageCircle,
  Megaphone,
  RotateCcw,
} from "lucide-react"

const PAGE_LIMIT = 40

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "todos", label: "Todos os status" },
  { value: "ativo", label: "Ativo" },
  { value: "inativo", label: "Inativo" },
  { value: "reengajando", label: "Reengajando" },
  { value: "novo", label: "Novo" },
]

const FLEET_OPTIONS: { value: string; label: string }[] = [
  { value: "todos", label: "Todas as frotas" },
  { value: "caminhao", label: "Caminhão" },
  { value: "onibus", label: "Ônibus" },
  { value: "agricola", label: "Agrícola" },
  { value: "construcao", label: "Construção" },
]

const SCORE_OPTIONS: { value: string; label: string }[] = [
  { value: "todos", label: "Qualquer score" },
  { value: "quente", label: "Quente (≥ 80)" },
  { value: "morno", label: "Morno (50–79)" },
  { value: "frio", label: "Frio (< 50)" },
]

const INACTIVITY_OPTIONS: { value: string; label: string }[] = [
  { value: "todos", label: "Qualquer inatividade" },
  { value: "30", label: "Até 30 dias" },
  { value: "60", label: "31–60 dias" },
  { value: "90", label: "61–90 dias" },
  { value: "90+", label: "Mais de 90 dias" },
]

const VALUE_OPTIONS: { value: string; label: string }[] = [
  { value: "todos", label: "Qualquer valor" },
  { value: "lt10", label: "Até R$ 10 mil" },
  { value: "10to50", label: "R$ 10 mil – 50 mil" },
  { value: "50to100", label: "R$ 50 mil – 100 mil" },
  { value: "gt100", label: "Acima de R$ 100 mil" },
]

function scoreTier(score: number): "quente" | "morno" | "frio" {
  if (score >= 80) return "quente"
  if (score >= 50) return "morno"
  return "frio"
}

export default function ClientesPage() {
  const { data, loading } = useApi(() => apiGet<Client[]>("/clientes"), [])
  const clients = useMemo(() => data ?? [], [data])

  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("todos")
  const [fleet, setFleet] = useState("todos")
  const [storeFilter, setStoreFilter] = useState("todos")
  const [scoreBand, setScoreBand] = useState("todos")
  const [inactivity, setInactivity] = useState("todos")
  const [valueBand, setValueBand] = useState("todos")
  const [campaignOpen, setCampaignOpen] = useState(false)
  const [campaignChannel, setCampaignChannel] = useState<CampaignChannel>("whatsapp")
  const [creatingCampaign, setCreatingCampaign] = useState(false)

  const stores = useMemo(() => {
    const map = new Map<string, { id: string; city: string; uf: string }>()
    for (const c of clients) {
      if (!map.has(c.storeId)) map.set(c.storeId, { id: c.storeId, city: c.city, uf: c.uf })
    }
    return [...map.values()].sort((a, b) => a.city.localeCompare(b.city))
  }, [clients])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return clients.filter((c) => {
      if (q) {
        const hay = `${c.name} ${c.company} ${c.cnpj} ${c.whatsapp}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      if (status !== "todos" && c.status !== status) return false
      if (fleet !== "todos" && c.fleetType !== fleet) return false
      if (storeFilter !== "todos" && c.storeId !== storeFilter) return false

      if (scoreBand !== "todos" && scoreTier(c.score) !== scoreBand) return false

      if (inactivity !== "todos") {
        const d = c.daysSinceLastPurchase
        if (inactivity === "30" && d > 30) return false
        if (inactivity === "60" && (d <= 30 || d > 60)) return false
        if (inactivity === "90" && (d <= 60 || d > 90)) return false
        if (inactivity === "90+" && d <= 90) return false
      }

      if (valueBand !== "todos") {
        const v = c.totalPurchased
        if (valueBand === "lt10" && v >= 10000) return false
        if (valueBand === "10to50" && (v < 10000 || v >= 50000)) return false
        if (valueBand === "50to100" && (v < 50000 || v >= 100000)) return false
        if (valueBand === "gt100" && v < 100000) return false
      }

      return true
    })
  }, [clients, search, status, fleet, storeFilter, scoreBand, inactivity, valueBand])

  const visible = useMemo(() => filtered.slice(0, PAGE_LIMIT), [filtered])

  const kpis = useMemo(() => {
    return {
      total: clients.length,
      ativos: clients.filter((c) => c.status === "ativo").length,
      inativos: clients.filter((c) => c.status === "inativo").length,
      novos: clients.filter((c) => c.status === "novo").length,
    }
  }, [clients])

  const filteredValue = useMemo(
    () => filtered.reduce((acc, c) => acc + c.totalPurchased, 0),
    [filtered],
  )

  function resetFilters() {
    setSearch("")
    setStatus("todos")
    setFleet("todos")
    setStoreFilter("todos")
    setScoreBand("todos")
    setInactivity("todos")
    setValueBand("todos")
  }

  async function createCampaign() {
    setCreatingCampaign(true)
    try {
      const segment = `Carteira filtrada · ${filtered.length} cliente(s)`
      await apiSend<Campaign>("/campanhas", "POST", {
        name: "Reengajamento da carteira",
        segment,
        channel: campaignChannel,
      })
      toast.success("Campanha de reengajamento criada")
      setCampaignOpen(false)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao criar campanha")
    } finally {
      setCreatingCampaign(false)
    }
  }

  if (loading || !data) {
    return (
      <AppLayout title="Base de Clientes (CRM)" description="Carteira completa de clientes">
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout title="Base de Clientes (CRM)" description="Carteira completa de clientes">
      <div className="space-y-6">
        {/* KPIs */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Kpi label="Total de clientes" value={fmtNum(kpis.total)} icon={Users} tone="brand" />
          <Kpi label="Ativos" value={fmtNum(kpis.ativos)} icon={UserCheck} tone="success" />
          <Kpi label="Inativos" value={fmtNum(kpis.inativos)} icon={UserX} tone="warning" />
          <Kpi label="Novos" value={fmtNum(kpis.novos)} icon={Sparkles} tone="info" />
        </div>

        {/* Filtros */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle className="text-base">Filtros & busca</CardTitle>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={resetFilters} className="gap-1 text-xs">
                <RotateCcw className="h-3.5 w-3.5" /> Limpar
              </Button>
              <Button
                size="sm"
                onClick={() => setCampaignOpen(true)}
                className="gap-1 bg-[#7f1d1d] text-white hover:bg-[#7f1d1d]/90"
              >
                <Megaphone className="h-4 w-4" /> Nova Campanha de Reengajamento
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Buscar por nome, empresa, CNPJ ou WhatsApp..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={fleet} onValueChange={setFleet}>
                <SelectTrigger><SelectValue placeholder="Frota" /></SelectTrigger>
                <SelectContent>
                  {FLEET_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={storeFilter} onValueChange={setStoreFilter}>
                <SelectTrigger><SelectValue placeholder="Loja/UF" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todas as lojas</SelectItem>
                  {stores.map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.city}/{s.uf}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={scoreBand} onValueChange={setScoreBand}>
                <SelectTrigger><SelectValue placeholder="Score" /></SelectTrigger>
                <SelectContent>
                  {SCORE_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={inactivity} onValueChange={setInactivity}>
                <SelectTrigger><SelectValue placeholder="Inatividade" /></SelectTrigger>
                <SelectContent>
                  {INACTIVITY_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={valueBand} onValueChange={setValueBand}>
                <SelectTrigger><SelectValue placeholder="Valor total" /></SelectTrigger>
                <SelectContent>
                  {VALUE_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Tabela */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle className="text-base">Carteira de clientes</CardTitle>
            <p className="text-sm text-muted-foreground">
              {filtered.length === 0
                ? "Nenhum cliente"
                : `Exibindo ${visible.length} de ${fmtNum(filtered.length)} · ${brl(filteredValue)} em vendas`}
            </p>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome / Empresa</TableHead>
                  <TableHead>Frota</TableHead>
                  <TableHead>Localização</TableHead>
                  <TableHead>Última compra</TableHead>
                  <TableHead className="text-right">Valor total</TableHead>
                  <TableHead className="w-[140px]">Score</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Vendedor</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="py-10 text-center text-sm text-muted-foreground">
                      Nenhum cliente encontrado com os filtros atuais.
                    </TableCell>
                  </TableRow>
                ) : (
                  visible.map((c) => (
                    <TableRow key={c.id} className="hover:bg-muted/50">
                      <TableCell>
                        <div className="font-medium">{c.name}</div>
                        <div className="text-xs text-muted-foreground">{c.company}</div>
                      </TableCell>
                      <TableCell>
                        <FleetBadge type={c.fleetType} label={fleetLabels[c.fleetType as FleetType]} />
                      </TableCell>
                      <TableCell className="text-sm">
                        <div>{c.city}/{c.uf}</div>
                        <div className="text-xs text-muted-foreground">{c.storeName}</div>
                      </TableCell>
                      <TableCell className="text-sm tabular-nums">{fmtDate(c.lastPurchase)}</TableCell>
                      <TableCell className="text-right text-sm font-medium tabular-nums">
                        {brl(c.totalPurchased)}
                      </TableCell>
                      <TableCell>
                        <ScoreBar score={c.score} showValue />
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={c.status} label={statusLabels[c.status as ClientStatus]} />
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{c.sellerName}</TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          <Button asChild variant="ghost" size="sm" className="h-8 gap-1 px-2 text-xs">
                            <Link href={`/clientes/${c.id}`}>
                              <Eye className="h-3.5 w-3.5" /> Ver perfil
                            </Link>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1 px-2 text-xs text-[#7f1d1d]"
                          >
                            <MessageCircle className="h-3.5 w-3.5" /> Contato
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            {filtered.length > PAGE_LIMIT ? (
              <div className="border-t px-4 py-3 text-center text-xs text-muted-foreground">
                Mostrando os primeiros {PAGE_LIMIT} de {fmtNum(filtered.length)} clientes. Refine os filtros para ver mais.
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* Dialog campanha */}
      <Dialog open={campaignOpen} onOpenChange={setCampaignOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-[#7f1d1d]" /> Nova Campanha de Reengajamento
            </DialogTitle>
            <DialogDescription>
              A campanha será disparada para a seleção atual da carteira.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 text-sm">
            <div className="rounded-lg border bg-muted/30 p-4 text-center">
              <p className="text-3xl font-bold text-[#7f1d1d]">{fmtNum(filtered.length)}</p>
              <p className="text-xs text-muted-foreground">clientes selecionados pelos filtros</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Valor em carteira</p>
                <p className="text-base font-semibold tabular-nums">{brl(filteredValue)}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Score frio (&lt; 50)</p>
                <p className="text-base font-semibold tabular-nums">
                  {fmtNum(filtered.filter((c) => c.score < 50).length)}
                </p>
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">Canal</p>
              <Select
                value={campaignChannel}
                onValueChange={(v) => setCampaignChannel(v as CampaignChannel)}
              >
                <SelectTrigger><SelectValue placeholder="Canal" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="whatsapp">WhatsApp</SelectItem>
                  <SelectItem value="email">E-mail</SelectItem>
                  <SelectItem value="ambos">WhatsApp + E-mail</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="ghost" onClick={() => setCampaignOpen(false)}>Cancelar</Button>
              <Button
                onClick={createCampaign}
                disabled={creatingCampaign}
                className="bg-[#7f1d1d] text-white hover:bg-[#7f1d1d]/90"
              >
                {creatingCampaign ? "Criando..." : "Criar campanha"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </AppLayout>
  )
}
