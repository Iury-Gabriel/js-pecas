"use client"

import { useEffect, useState, useCallback } from "react"
import { AppLayout } from "@/components/layout/app-layout"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { getProdutos } from "@/lib/api-jspecas"
import type { Produto } from "@/lib/js-pecas-types"

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })

export default function ProdutosPage() {
  const [search, setSearch] = useState("")
  const [items, setItems] = useState<Produto[]>([])

  const load = useCallback(async () => {
    setItems(await getProdutos(search || undefined).catch(() => []))
  }, [search])

  useEffect(() => {
    const t = setTimeout(load, 250)
    return () => clearTimeout(t)
  }, [load])

  return (
    <AppLayout title="Produtos" description="Catálogo de peças com estoque e regras de cross-sell">
      <div className="mb-4">
        <Input
          placeholder="Buscar por nome, SKU ou categoria..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="sm:max-w-sm"
        />
      </div>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>SKU</TableHead>
                <TableHead>Produto</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead>Preço</TableHead>
                <TableHead>Estoque</TableHead>
                <TableHead>Troca junto</TableHead>
                <TableHead>Intervalo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">Nenhum produto.</TableCell></TableRow>
              ) : (
                items.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-xs">{p.sku}</TableCell>
                    <TableCell>
                      <div className="font-medium">{p.name}</div>
                      {p.marca ? <div className="text-xs text-muted-foreground">{p.marca}</div> : null}
                    </TableCell>
                    <TableCell><Badge variant="outline">{p.categoria}</Badge></TableCell>
                    <TableCell className="font-semibold">{brl(p.preco)}</TableCell>
                    <TableCell>
                      <span className={p.estoque <= 0 ? "font-semibold text-red-600" : ""}>{p.estoque}</span>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{p.companionSkus.length ? p.companionSkus.join(", ") : "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{p.intervaloKm ? `${p.intervaloKm.toLocaleString("pt-BR")} km` : "—"}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </AppLayout>
  )
}
