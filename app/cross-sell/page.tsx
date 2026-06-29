"use client"

import { useEffect, useState, useCallback } from "react"
import { AppLayout } from "@/components/layout/app-layout"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { getCrossSell, getElegiveis, suggestCrossSell, sendCrossSell, updateCrossSell } from "@/lib/api-jspecas"
import type { CrossSellOffer, Cliente } from "@/lib/js-pecas-types"
import { Sparkles, Send, Loader2, Check, X, Truck } from "lucide-react"

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })

const statusStyle: Record<string, string> = {
  sugerido: "bg-slate-100 text-slate-700",
  enviado: "bg-blue-100 text-blue-700",
  aceito: "bg-emerald-100 text-emerald-700",
  recusado: "bg-red-100 text-red-700",
  expirado: "bg-amber-100 text-amber-700",
}

export default function CrossSellPage() {
  const [offers, setOffers] = useState<CrossSellOffer[]>([])
  const [elegiveis, setElegiveis] = useState<Cliente[]>([])
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    const [o, e] = await Promise.all([getCrossSell().catch(() => []), getElegiveis().catch(() => [])])
    setOffers(o)
    setElegiveis(e)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function suggest(clientId: string) {
    setBusy(`sug-${clientId}`)
    try {
      await suggestCrossSell(clientId)
      toast.success("Oferta de cross-sell gerada pela IA")
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha")
    } finally {
      setBusy(null)
    }
  }

  async function act(id: string, fn: () => Promise<unknown>, msg: string) {
    setBusy(id)
    try {
      await fn()
      toast.success(msg)
      await load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha")
    } finally {
      setBusy(null)
    }
  }

  return (
    <AppLayout title="Cross-sell Inteligente" description="Ofertas complementares por frota e histórico de compras">
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <h2 className="text-sm font-semibold uppercase text-muted-foreground">Ofertas geradas</h2>
          {offers.length === 0 ? (
            <Card><CardContent className="p-6 text-sm text-muted-foreground">Nenhuma oferta ainda. Gere a partir dos clientes elegíveis ao lado.</CardContent></Card>
          ) : (
            offers.map((o) => (
              <Card key={o.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">{o.client?.name || "Cliente"}</CardTitle>
                    <Badge className={statusStyle[o.status]}>{o.status}</Badge>
                  </div>
                  {o.vehicle ? (
                    <p className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Truck className="h-3 w-3" /> {o.vehicle.marca} {o.vehicle.modelo} {o.vehicle.ano || ""}
                    </p>
                  ) : null}
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {o.products.map((p) => (
                      <Badge key={p.sku} variant="outline" className="font-normal">
                        {p.nome} · {brl(p.preco)}
                      </Badge>
                    ))}
                  </div>
                  {o.message ? <p className="rounded-lg bg-muted/50 p-3 text-sm">{o.message}</p> : null}
                  <div className="flex flex-wrap gap-2">
                    {o.status === "sugerido" ? (
                      <Button size="sm" disabled={busy === o.id} className="bg-[#7f1d1d] hover:bg-[#991b1b]" onClick={() => act(o.id, () => sendCrossSell(o.id), "Oferta enviada no WhatsApp")}>
                        {busy === o.id ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Send className="mr-1 h-4 w-4" />} Enviar
                      </Button>
                    ) : null}
                    {o.status === "enviado" ? (
                      <>
                        <Button size="sm" variant="outline" className="text-emerald-700" disabled={busy === o.id} onClick={() => act(o.id, () => updateCrossSell(o.id, "aceito"), "Marcado como aceito")}>
                          <Check className="mr-1 h-4 w-4" /> Aceito
                        </Button>
                        <Button size="sm" variant="ghost" className="text-red-600" disabled={busy === o.id} onClick={() => act(o.id, () => updateCrossSell(o.id, "recusado"), "Marcado como recusado")}>
                          <X className="mr-1 h-4 w-4" /> Recusado
                        </Button>
                      </>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        <div className="space-y-4">
          <h2 className="text-sm font-semibold uppercase text-muted-foreground">Clientes elegíveis</h2>
          {elegiveis.length === 0 ? (
            <Card><CardContent className="p-6 text-sm text-muted-foreground">Nenhum cliente elegível no momento.</CardContent></Card>
          ) : (
            elegiveis.map((c) => (
              <Card key={c.id}>
                <CardContent className="flex items-center justify-between gap-2 p-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{c.name}</p>
                    <p className="text-xs text-muted-foreground">{c.vehicles?.length || 0} veículo(s) · {brl(c.totalCompras)}</p>
                  </div>
                  <Button size="sm" variant="outline" disabled={busy === `sug-${c.id}`} onClick={() => suggest(c.id)}>
                    {busy === `sug-${c.id}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  </Button>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </AppLayout>
  )
}
