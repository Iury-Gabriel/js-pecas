"use client"

import { useEffect, useState, useCallback } from "react"
import { AppLayout } from "@/components/layout/app-layout"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { getIntegrationsStatus, getIntegration, updateIntegration } from "@/lib/api-jspecas"
import type { IntegrationsStatus } from "@/lib/js-pecas-types"
import { Bot, MessageCircle, KeyRound, Loader2 } from "lucide-react"

function ProviderKeyCard({ provider, label, placeholder }: { provider: string; label: string; placeholder: string }) {
  const [hasKey, setHasKey] = useState(false)
  const [enabled, setEnabled] = useState(false)
  const [value, setValue] = useState("")
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const s = await getIntegration(provider).catch(() => null)
    if (s) {
      setHasKey(s.hasKey)
      setEnabled(s.enabled)
    }
  }, [provider])

  useEffect(() => {
    load()
  }, [load])

  async function save() {
    setBusy(true)
    try {
      const r = await updateIntegration(provider, { apiKey: value })
      setHasKey(r.hasKey)
      setEnabled(r.enabled)
      setValue("")
      toast.success(`Chave da ${label} salva`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-lg border p-4">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-medium">{label}</span>
        {hasKey ? <Badge className="bg-emerald-100 text-emerald-700">Configurada</Badge> : <Badge variant="outline">Sem chave</Badge>}
      </div>
      <div className="flex gap-2">
        <Input type="password" placeholder={placeholder} value={value} onChange={(e) => setValue(e.target.value)} />
        <Button onClick={save} disabled={busy || !value.trim()} variant="outline">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
        </Button>
      </div>
    </div>
  )
}

export default function ConfiguracoesPage() {
  const [status, setStatus] = useState<IntegrationsStatus | null>(null)

  useEffect(() => {
    getIntegrationsStatus().then(setStatus).catch(() => setStatus(null))
  }, [])

  return (
    <AppLayout title="Configurações" description="Integrações de IA e WhatsApp">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><Bot className="h-4 w-4" /> Motor de IA</CardTitle>
            <CardDescription>
              Provider ativo:{" "}
              <b>{status?.ai.provider || "—"}</b>
              {status?.ai.model && status.ai.provider !== "mock" ? ` (${status.ai.model})` : ""}{" "}
              {status?.ai.enabled ? (
                <Badge className="ml-1 bg-emerald-100 text-emerald-700">ativo</Badge>
              ) : (
                <Badge variant="outline" className="ml-1">modo simulado</Badge>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Defina <code>AI_PROVIDER=anthropic</code> (ou <code>openai</code>) no <code>.env</code> do backend e cadastre a chave abaixo.
              Sem chave, a IA opera em modo simulado (heurístico) — útil para demonstração.
            </p>
            <ProviderKeyCard provider="anthropic" label="Anthropic (Claude)" placeholder="sk-ant-..." />
            <ProviderKeyCard provider="openai" label="OpenAI (GPT-4o)" placeholder="sk-..." />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><MessageCircle className="h-4 w-4" /> WhatsApp</CardTitle>
            <CardDescription>
              Provider:{" "}
              <b>{status?.whatsapp.provider || "—"}</b>{" "}
              {status?.whatsapp.simulated ? (
                <Badge variant="outline" className="ml-1">simulado</Badge>
              ) : (
                <Badge className="ml-1 bg-emerald-100 text-emerald-700">conectado</Badge>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="text-muted-foreground">
              Configure o envio real definindo no <code>.env</code> do backend:
            </p>
            <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
              <li><code>WHATSAPP_PROVIDER=zapi</code> + <code>ZAPI_INSTANCE_ID</code>, <code>ZAPI_TOKEN</code>, <code>ZAPI_CLIENT_TOKEN</code></li>
              <li>ou <code>WHATSAPP_PROVIDER=evolution</code> + <code>EVOLUTION_BASE_URL</code>, <code>EVOLUTION_INSTANCE</code>, <code>EVOLUTION_API_KEY</code></li>
            </ul>
            <p className="rounded-lg bg-muted/50 p-3 text-xs">
              Webhook de recebimento: <code>POST /api/whatsapp/webhook</code>. Enquanto não houver credenciais, o sistema usa o simulador (página Atendimento).
            </p>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  )
}
