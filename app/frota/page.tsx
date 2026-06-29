"use client"

import { useEffect, useState } from "react"
import { AppLayout } from "@/components/layout/app-layout"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { getFrota } from "@/lib/api-jspecas"
import type { Veiculo } from "@/lib/js-pecas-types"

const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString("pt-BR") : "—")

export default function FrotaPage() {
  const [items, setItems] = useState<Veiculo[]>([])

  useEffect(() => {
    getFrota().then(setItems).catch(() => setItems([]))
  }, [])

  return (
    <AppLayout title="Frota dos Clientes" description="Veículos cadastrados — base para o cross-sell por manutenção">
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliente</TableHead>
                <TableHead>Veículo</TableHead>
                <TableHead>Placa</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>KM estimada</TableHead>
                <TableHead>Última revisão</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">Nenhum veículo cadastrado.</TableCell></TableRow>
              ) : (
                items.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell className="font-medium">{v.client?.name || "—"}</TableCell>
                    <TableCell>{v.marca} {v.modelo} {v.ano || ""}</TableCell>
                    <TableCell className="font-mono text-xs">{v.placa || "—"}</TableCell>
                    <TableCell>{v.tipo ? <Badge variant="outline">{v.tipo}</Badge> : "—"}</TableCell>
                    <TableCell>{v.kmEstimada ? `${v.kmEstimada.toLocaleString("pt-BR")} km` : "—"}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{fmtDate(v.lastServiceAt)}</TableCell>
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
