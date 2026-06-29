"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import type { Store, Performance } from "@/lib/mock/data"

// Silhueta simplificada do Brasil (espaço 0-100 x 0-100), alinhada às coords mapX/mapY das lojas.
const BRAZIL_PATH =
  "M62,16 L70,18 L74,24 L84,28 L91,40 L84,52 L80,64 L76,74 L66,82 L60,93 L56,86 L52,76 L48,66 L44,56 L46,46 L50,34 L54,22 Z"

const PERF_COLOR: Record<Performance, string> = {
  acima: "#16a34a",
  meta: "#f59e0b",
  abaixo: "#dc2626",
}

export function BrazilMap({
  stores,
  onSelect,
  selectedId,
  className,
}: {
  stores: Store[]
  onSelect?: (store: Store) => void
  selectedId?: string
  className?: string
}) {
  const [hover, setHover] = useState<Store | null>(null)

  return (
    <div className={cn("relative", className)}>
      <svg viewBox="40 12 56 86" className="h-full w-full">
        <path d={BRAZIL_PATH} fill="var(--muted)" stroke="var(--border)" strokeWidth={0.6} className="text-muted" />
        {stores.map((s) => {
          const active = s.id === selectedId || hover?.id === s.id
          return (
            <g
              key={s.id}
              transform={`translate(${s.mapX}, ${s.mapY})`}
              className="cursor-pointer"
              onMouseEnter={() => setHover(s)}
              onMouseLeave={() => setHover(null)}
              onClick={() => onSelect?.(s)}
            >
              {active ? <circle r={2.8} fill={PERF_COLOR[s.performance]} opacity={0.25} /> : null}
              <circle r={active ? 1.7 : 1.2} fill={PERF_COLOR[s.performance]} stroke="#fff" strokeWidth={0.35} />
            </g>
          )
        })}
      </svg>

      {hover ? (
        <div className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 rounded-md border border-border bg-card px-3 py-1.5 text-center shadow-md">
          <p className="text-xs font-semibold text-foreground">{hover.name}</p>
          <p className="text-[11px] text-muted-foreground">
            {hover.city}/{hover.uf} · {hover.attainmentPct.toFixed(0)}% da meta
          </p>
        </div>
      ) : null}

      <div className="absolute bottom-2 right-2 flex flex-col gap-1 rounded-md border border-border bg-card/90 px-2 py-1.5 text-[11px]">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: PERF_COLOR.acima }} /> Acima da meta
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: PERF_COLOR.meta }} /> Na meta
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: PERF_COLOR.abaixo }} /> Abaixo
        </span>
      </div>
    </div>
  )
}
