"use client"

import { useEffect, useState, useCallback } from "react"
import { AppLayout } from "@/components/layout/app-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { toast } from "sonner"
import { getRecoveryPanel, getOrcamentos, recoverOrcamento, runRecovery } from "@/lib/api-jspecas"
import type { Orcamento, RecoveryPanel } from "@/lib/js-pecas-types"
import { RotateCcw, Loader2, Send } from "lucide-react"

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString("pt-BR") : "—")

const motivoLabel: Record<string, string> = {
  preco: "Preço",
  duvida_tecnica: "Dúvida técnica",
  estoque: "Estoque",
  sem_resposta: "Sem resposta",
}

export default function RecuperacaoPage() {
  const [panel, setPanel] = useState<RecoveryPanel | null>(null)
  const [abandonados, setAbandonados] = useState<Orcamento[]>([])
  const [busy, setBusy] = useState(false)
  const [rowBusy, setRowBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    const [p, list] = await Promise.all([
      getRecoveryPanel().catch(() => null),
      getOrcamentos("abandonado").catch(() => []),
    ])
    setPanel(p)
    setAbandonados(list)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function handleRun() {
    setBusy(true)
    try {
      const r = await runRecovery()
      toast.success(`${r.detectedAbandoned} novos abandonos detectados • ${r.recoveries} recuperações disparadas`)
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha")
    } finally {
      setBusy(false)
    }
  }

  async function handleRecover(id: string) {
    setRowBusy(id)
    try {
      await recoverOrcamento(id)
      toast.success("Mensagem de recuperação enviada")
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha")
    } finally {
      setRowBusy(null)
    }
  }

  const maxMotivo = panel ? Math.max(...panel.porMotivo.map((m) => m.total), 1) : 1

  return (
    <AppLayout title="Recuperação de Orçamentos" description="Régua automática para recuperar vendas iniciadas e não concluídas">
      <div className="mb-4 flex justify-end">
        <Button onClick={handleRun} disabled={busy} className="bg-[#7f1d1d] hover:bg-[#991b1b]">
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RotateCcw className="mr-2 h-4 w-4" />}
          Rodar recuperação agora
        </Button>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card><CardContent className="p-5"><p className="text-xs uppercase text-muted-foreground">Abandonados</p><p className="text-2xl font-bold">{panel?.totalAbandonados ?? "—"}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs uppercase text-muted-foreground">Taxa de recuperação</p><p className="text-2xl font-bold text-emerald-600">{panel?.taxaRecuperacao ?? 0}%</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs uppercase text-muted-foreground">Receita recuperada</p><p className="text-2xl font-bold">{brl(panel?.receitaRecuperada ?? 0)}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs uppercase text-muted-foreground">Valor em risco</p><p className="text-2xl font-bold text-amber-600">{brl(panel?.totalValorAbandonado ?? 0)}</p></CardContent></Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle className="text-base">Tentativas por motivo</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {(panel?.porMotivo || []).length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma tentativa registrada.</p>
            ) : (
              panel!.porMotivo.map((m) => (
                <div key={m.motivo}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="text-muted-foreground">{motivoLabel[m.motivo] || m.motivo}</span>
                    <span className="font-semibold">{m.total}</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-muted">
                    <div className="h-2.5 rounded-full bg-[#7f1d1d]" style={{ width: `${Math.round((m.total / maxMotivo) * 100)}%` }} />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Orçamentos abandonados</CardTitle></CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nº</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Motivo</TableHead>
                  <TableHead>Tentativas</TableHead>
                  <TableHead>Abandonado</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {abandonados.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">Nenhum orçamento abandonado.</TableCell></TableRow>
                ) : (
                  abandonados.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell className="font-medium">#{o.numero}</TableCell>
                      <TableCell>{(o.client && "name" in o.client && o.client.name) || "—"}</TableCell>
                      <TableCell className="font-semibold">{brl(o.total)}</TableCell>
                      <TableCell><Badge variant="outline">{motivoLabel[o.motivoAbandono || "sem_resposta"]}</Badge></TableCell>
                      <TableCell>{o._count?.recoveryAttempts ?? 0}/3</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{fmtDate(o.abandonedAt)}</TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={rowBusy === o.id || (o._count?.recoveryAttempts ?? 0) >= 3}
                          onClick={() => handleRecover(o.id)}
                        >
                          {rowBusy === o.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  )
}
