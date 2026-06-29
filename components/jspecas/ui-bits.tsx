"use client"

import * as React from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

// ----------------------------------------------------------------------------
// KPI — card de métrica com ícone, valor, label, delta opcional
// ----------------------------------------------------------------------------
type Tone = "default" | "brand" | "success" | "warning" | "danger" | "info"

const kpiTone: Record<Tone, { box: string; icon: string; value: string }> = {
  default: { box: "bg-muted", icon: "text-muted-foreground", value: "text-foreground" },
  brand: { box: "bg-red-50", icon: "text-[#7f1d1d]", value: "text-foreground" },
  success: { box: "bg-emerald-50", icon: "text-emerald-600", value: "text-foreground" },
  warning: { box: "bg-amber-50", icon: "text-amber-600", value: "text-foreground" },
  danger: { box: "bg-red-50", icon: "text-red-600", value: "text-red-600" },
  info: { box: "bg-blue-50", icon: "text-blue-600", value: "text-foreground" },
}

export function Kpi({
  label,
  value,
  hint,
  icon: Icon,
  tone = "brand",
  delta,
  className,
}: {
  label: string
  value: React.ReactNode
  hint?: string
  icon?: React.ComponentType<{ className?: string }>
  tone?: Tone
  delta?: { value: string; positive?: boolean }
  className?: string
}) {
  const t = kpiTone[tone]
  return (
    <Card className={cn("border-border", className)}>
      <CardContent className="flex items-start justify-between gap-3 p-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className={cn("mt-1 text-2xl font-bold leading-tight", t.value)}>{value}</p>
          {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
          {delta ? (
            <p className={cn("mt-1 text-xs font-medium", delta.positive ? "text-emerald-600" : "text-red-600")}>
              {delta.positive ? "▲" : "▼"} {delta.value}
            </p>
          ) : null}
        </div>
        {Icon ? (
          <div className={cn("shrink-0 rounded-lg p-2", t.box)}>
            <Icon className={cn("h-5 w-5", t.icon)} />
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}

// ----------------------------------------------------------------------------
// ScoreBar — barra 0-100 colorida por faixa
// ----------------------------------------------------------------------------
export function scoreColor(score: number) {
  if (score >= 80) return { bar: "bg-red-600", text: "text-red-600", label: "Quente" }
  if (score >= 50) return { bar: "bg-amber-500", text: "text-amber-600", label: "Morno" }
  return { bar: "bg-sky-500", text: "text-sky-600", label: "Frio" }
}

export function ScoreBar({ score, showValue = true, className }: { score: number; showValue?: boolean; className?: string }) {
  const c = scoreColor(score)
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="h-2 w-full min-w-[60px] overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full transition-all", c.bar)} style={{ width: `${Math.max(2, Math.min(100, score))}%` }} />
      </div>
      {showValue ? <span className={cn("w-7 shrink-0 text-right text-xs font-semibold tabular-nums", c.text)}>{score}</span> : null}
    </div>
  )
}

// ----------------------------------------------------------------------------
// StatusBadge — badge colorido genérico por chave de status
// ----------------------------------------------------------------------------
const STATUS_TONE: Record<string, string> = {
  // clientes
  ativo: "bg-emerald-100 text-emerald-700 border-emerald-200",
  inativo: "bg-slate-100 text-slate-600 border-slate-200",
  reengajando: "bg-amber-100 text-amber-700 border-amber-200",
  novo: "bg-blue-100 text-blue-700 border-blue-200",
  // leads / score
  quente: "bg-red-100 text-red-700 border-red-200",
  morno: "bg-amber-100 text-amber-700 border-amber-200",
  frio: "bg-sky-100 text-sky-700 border-sky-200",
  // orçamentos
  aberto: "bg-blue-100 text-blue-700 border-blue-200",
  abandonado: "bg-red-100 text-red-700 border-red-200",
  follow_up: "bg-amber-100 text-amber-700 border-amber-200",
  recuperado: "bg-emerald-100 text-emerald-700 border-emerald-200",
  perdido: "bg-slate-100 text-slate-600 border-slate-200",
  // cross-sell
  identificada: "bg-blue-100 text-blue-700 border-blue-200",
  abordagem: "bg-amber-100 text-amber-700 border-amber-200",
  convertida: "bg-emerald-100 text-emerald-700 border-emerald-200",
  descartada: "bg-slate-100 text-slate-600 border-slate-200",
  // atendimento
  aguardando_ia: "bg-blue-100 text-blue-700 border-blue-200",
  aguardando_humano: "bg-amber-100 text-amber-700 border-amber-200",
  resolvido: "bg-emerald-100 text-emerald-700 border-emerald-200",
  // campanhas
  rascunho: "bg-slate-100 text-slate-600 border-slate-200",
  agendada: "bg-blue-100 text-blue-700 border-blue-200",
  em_andamento: "bg-amber-100 text-amber-700 border-amber-200",
  concluida: "bg-emerald-100 text-emerald-700 border-emerald-200",
  // reengajamento
  respondeu: "bg-blue-100 text-blue-700 border-blue-200",
  nao_respondeu: "bg-slate-100 text-slate-600 border-slate-200",
  reativou: "bg-emerald-100 text-emerald-700 border-emerald-200",
  // indicações
  negociacao: "bg-amber-100 text-amber-700 border-amber-200",
  fechou: "bg-emerald-100 text-emerald-700 border-emerald-200",
  // estoque / performance
  ok: "bg-emerald-100 text-emerald-700 border-emerald-200",
  baixo: "bg-amber-100 text-amber-700 border-amber-200",
  zerado: "bg-red-100 text-red-700 border-red-200",
  encalhado: "bg-violet-100 text-violet-700 border-violet-200",
  acima: "bg-emerald-100 text-emerald-700 border-emerald-200",
  meta: "bg-amber-100 text-amber-700 border-amber-200",
  // ações
  pendente: "bg-red-100 text-red-700 border-red-200",
  tomou_acao: "bg-emerald-100 text-emerald-700 border-emerald-200",
}

export function StatusBadge({ status, label, className }: { status: string; label?: string; className?: string }) {
  const tone = STATUS_TONE[status] || "bg-slate-100 text-slate-600 border-slate-200"
  return (
    <Badge variant="outline" className={cn("border font-medium", tone, className)}>
      {label || status}
    </Badge>
  )
}

// Badge de tipo de frota
const FLEET_TONE: Record<string, string> = {
  caminhao: "bg-red-50 text-red-700 border-red-200",
  onibus: "bg-blue-50 text-blue-700 border-blue-200",
  agricola: "bg-emerald-50 text-emerald-700 border-emerald-200",
  construcao: "bg-amber-50 text-amber-700 border-amber-200",
}
export function FleetBadge({ type, label }: { type: string; label: string }) {
  return (
    <Badge variant="outline" className={cn("border font-medium", FLEET_TONE[type] || "bg-slate-50 text-slate-600 border-slate-200")}>
      {label}
    </Badge>
  )
}

// ----------------------------------------------------------------------------
// ProgressBar — barra de progresso (meta) com cor por % atingido
// ----------------------------------------------------------------------------
export function GoalBar({ pct, className }: { pct: number; className?: string }) {
  const color = pct >= 100 ? "bg-emerald-500" : pct >= 85 ? "bg-amber-500" : "bg-red-500"
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="h-2 w-full min-w-[60px] overflow-hidden rounded-full bg-muted">
        <div className={cn("h-full rounded-full", color)} style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
      <span className="w-12 shrink-0 text-right text-xs font-semibold tabular-nums text-muted-foreground">{pct.toFixed(0)}%</span>
    </div>
  )
}

// ----------------------------------------------------------------------------
// AlertRow — linha de alerta (usada em painéis de alertas)
// ----------------------------------------------------------------------------
export function AlertRow({
  icon: Icon,
  title,
  value,
  tone = "warning",
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  value?: React.ReactNode
  tone?: "warning" | "danger" | "info"
}) {
  const tones = {
    warning: "text-amber-600 bg-amber-50",
    danger: "text-red-600 bg-red-50",
    info: "text-blue-600 bg-blue-50",
  }
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
      <div className="flex items-center gap-3">
        <span className={cn("rounded-md p-1.5", tones[tone])}>
          <Icon className="h-4 w-4" />
        </span>
        <span className="text-sm text-foreground">{title}</span>
      </div>
      {value != null ? <span className="text-sm font-semibold text-foreground">{value}</span> : null}
    </div>
  )
}
