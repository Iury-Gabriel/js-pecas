"use client"

import { useEffect, useMemo, useState } from "react"
import { Search, ShieldCheck } from "lucide-react"
import { roleLabels } from "@/lib/auth-context"
import type { UserRole } from "@/lib/domain-data"
import {
  PERMISSION_CATEGORIES,
  PERMISSION_DETAILS,
  PERMISSION_EDITOR_GROUPS,
  PERMISSION_SCOPE_DETAILS,
  PERMISSION_SCOPE_KEYS,
  ROLE_PERMISSION_EDITOR_ROLE_DESCRIPTIONS,
  type PermissionCategoryId,
  type PermissionEditorGroup,
  type PermissionKey,
  type PermissionScopeKey,
  type RolePermissionSet,
} from "@/lib/role-permissions"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

type RolePermissionEditorDialogProps = {
  canEdit: boolean
  isSaving: boolean
  onOpenChange: (open: boolean) => void
  onSave: (role: UserRole, permissionSet: RolePermissionSet) => Promise<boolean>
  open: boolean
  role: UserRole
  value: RolePermissionSet
}

const ALL_PERMISSION_KEYS = Object.keys(PERMISSION_DETAILS) as PermissionKey[]

export function RolePermissionEditorDialog({
  canEdit,
  isSaving,
  onOpenChange,
  onSave,
  open,
  role,
  value,
}: RolePermissionEditorDialogProps) {
  const [search, setSearch] = useState("")
  const [selectedCategoryId, setSelectedCategoryId] = useState<PermissionCategoryId>("geral")
  const [draft, setDraft] = useState<RolePermissionSet>(value)

  useEffect(() => {
    if (!open) return
    setDraft(value)
    setSearch("")
    setSelectedCategoryId("geral")
  }, [open, role, value])

  const selectedCount = useMemo(
    () => ALL_PERMISSION_KEYS.filter((permissionKey) => draft[permissionKey]).length,
    [draft]
  )

  const filteredGroups = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase()

    return PERMISSION_EDITOR_GROUPS.filter((group) => {
      if (group.categoryId !== selectedCategoryId) return false
      if (!normalizedSearch) return true

      const permissions = [...group.umbrella, ...group.granular].map(
        (permissionKey) => PERMISSION_DETAILS[permissionKey]
      )

      return [
        group.label,
        group.description,
        ...permissions.flatMap((permission) => [
          permission.label,
          permission.code,
          permission.description,
        ]),
      ].some((item) => item.toLowerCase().includes(normalizedSearch))
    })
  }, [search, selectedCategoryId])

  const visibleCategoryPermissionKeys = useMemo(() => {
    const sourceGroups = filteredGroups.length
      ? filteredGroups
      : PERMISSION_EDITOR_GROUPS.filter((group) => group.categoryId === selectedCategoryId)

    return Array.from(
      new Set(sourceGroups.flatMap((group) => [...group.umbrella, ...group.granular]))
    )
  }, [filteredGroups, selectedCategoryId])

  const isSelectedCategoryFullyChecked =
    visibleCategoryPermissionKeys.length > 0 &&
    visibleCategoryPermissionKeys.every((permissionKey) => draft[permissionKey])

  function getCategoryPermissionKeys(categoryId: PermissionCategoryId) {
    return Array.from(
      new Set(
        PERMISSION_EDITOR_GROUPS.filter((group) => group.categoryId === categoryId).flatMap(
          (group) => [...group.umbrella, ...group.granular]
        )
      )
    )
  }

  function handleTogglePermission(permissionKey: PermissionKey, checked: boolean) {
    setDraft((current) => ({
      ...current,
      [permissionKey]: checked,
    }))
  }

  function handleTogglePermissionBatch(permissionKeys: PermissionKey[], checked: boolean) {
    setDraft((current) => {
      const next = { ...current }

      permissionKeys.forEach((permissionKey) => {
        next[permissionKey] = checked
      })

      return next
    })
  }

  function handleScopeChange(scopeKey: PermissionScopeKey, value: string) {
    setDraft((current) => ({
      ...current,
      [scopeKey]: value,
    }))
  }

  async function handleSave() {
    const wasSaved = await onSave(role, draft)
    if (wasSaved) {
      onOpenChange(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex h-[95vh] max-h-[95vh] max-w-[min(96vw,1400px)] flex-col gap-0 overflow-hidden border-border p-0 sm:max-w-[min(96vw,1400px)]"
        showCloseButton
      >
        <DialogHeader className="shrink-0 border-b border-border px-6 py-4">
          <DialogTitle>Editar cargo — {roleLabels[role]}</DialogTitle>
          <DialogDescription>
            {ROLE_PERMISSION_EDITOR_ROLE_DESCRIPTIONS[role]}
          </DialogDescription>
        </DialogHeader>

        <div className="grid min-h-0 flex-1 overflow-hidden lg:grid-cols-[240px_minmax(0,1fr)]">
          <aside className="overflow-y-auto border-b border-border bg-muted/30 p-3 lg:border-b-0 lg:border-r">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Categorias
            </p>
            <div className="space-y-1">
              {PERMISSION_CATEGORIES.map((category) => {
                const isActive = category.id === selectedCategoryId
                const isScopeCategory = category.id === "escopos"
                const categoryPermissionKeys = isScopeCategory ? [] : getCategoryPermissionKeys(category.id)
                const categorySelectedCount = categoryPermissionKeys.filter(
                  (permissionKey) => draft[permissionKey]
                ).length

                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => setSelectedCategoryId(category.id)}
                    className={cn(
                      "flex w-full items-start justify-between rounded-xl border px-3 py-3 text-left transition",
                      isActive
                        ? "border-primary/20 bg-background shadow-sm"
                        : "border-transparent hover:border-border hover:bg-background/80"
                    )}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">{category.label}</p>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                        {category.description}
                      </p>
                    </div>
                    <Badge variant={isActive ? "default" : "secondary"} className="ml-3 shrink-0">
                      {isScopeCategory
                        ? `${PERMISSION_SCOPE_KEYS.length}`
                        : `${categorySelectedCount}/${categoryPermissionKeys.length}`}
                    </Badge>
                  </button>
                )
              })}
            </div>
          </aside>

          <section className="flex min-h-0 flex-col overflow-hidden">
            {selectedCategoryId !== "escopos" && (
              <div className="border-b border-border px-5 py-3">
                <div className="flex flex-col gap-3 md:flex-row md:items-center">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Buscar permissao por nome ou codigo..."
                      className="pl-9"
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!canEdit || visibleCategoryPermissionKeys.length === 0}
                    onClick={() =>
                      handleTogglePermissionBatch(
                        visibleCategoryPermissionKeys,
                        !isSelectedCategoryFullyChecked
                      )
                    }
                  >
                    {isSelectedCategoryFullyChecked ? "Desmarcar categoria" : "Marcar categoria"}
                  </Button>
                </div>
              </div>
            )}

            <ScrollArea className="min-h-0 flex-1">
              <div className="space-y-5 px-5 py-4">
                {selectedCategoryId === "escopos" ? (
                  <div className="space-y-4">
                    {PERMISSION_SCOPE_KEYS.map((scopeKey) => {
                      const scope = PERMISSION_SCOPE_DETAILS[scopeKey]
                      const currentOption = scope.options.find((o) => o.value === draft[scopeKey])

                      return (
                        <section key={scopeKey} className="rounded-2xl border border-border bg-card">
                          <div className="border-b border-border px-4 py-4">
                            <h3 className="text-base font-semibold text-foreground">{scope.label}</h3>
                            <p className="mt-1 text-sm text-muted-foreground">{scope.description}</p>
                          </div>
                          <div className="space-y-3 px-4 py-4">
                            <Select
                              value={draft[scopeKey]}
                              onValueChange={(value) => handleScopeChange(scopeKey, value)}
                              disabled={!canEdit}
                            >
                              <SelectTrigger className="w-full text-sm">
                                <SelectValue placeholder="Selecione" />
                              </SelectTrigger>
                              <SelectContent>
                                {scope.options.map((option) => (
                                  <SelectItem key={option.value} value={option.value}>
                                    {option.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            {currentOption ? (
                              <p className="text-sm text-muted-foreground">{currentOption.description}</p>
                            ) : null}
                          </div>
                        </section>
                      )
                    })}
                  </div>
                ) : filteredGroups.length > 0 ? (
                  filteredGroups.map((group) => (
                    <PermissionGroupSection
                      key={group.id}
                      canEdit={canEdit}
                      draft={draft}
                      group={group}
                      onToggleBatch={handleTogglePermissionBatch}
                      onTogglePermission={handleTogglePermission}
                    />
                  ))
                ) : (
                  <div className="flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/20 px-6 text-center">
                    <ShieldCheck className="h-10 w-10 text-muted-foreground" />
                    <p className="mt-4 text-sm font-medium text-foreground">Nenhuma permissao encontrada</p>
                    <p className="mt-1 max-w-md text-sm text-muted-foreground">
                      Ajuste a busca ou selecione outra categoria para encontrar as permissoes desse cargo.
                    </p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </section>
        </div>

        <DialogFooter className="border-t border-border px-6 py-4 sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {selectedCount} de {ALL_PERMISSION_KEYS.length} permissoes selecionadas
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            {canEdit ? (
              <Button type="button" onClick={() => void handleSave()} disabled={isSaving}>
                {isSaving ? "Salvando..." : "Salvar"}
              </Button>
            ) : null}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function PermissionGroupSection({
  canEdit,
  draft,
  group,
  onToggleBatch,
  onTogglePermission,
}: {
  canEdit: boolean
  draft: RolePermissionSet
  group: PermissionEditorGroup
  onToggleBatch: (permissionKeys: PermissionKey[], checked: boolean) => void
  onTogglePermission: (permissionKey: PermissionKey, checked: boolean) => void
}) {
  const groupPermissionKeys = [...group.umbrella, ...group.granular]
  const selectedCount = groupPermissionKeys.filter((permissionKey) => draft[permissionKey]).length
  const isFullyChecked = groupPermissionKeys.length > 0 && selectedCount === groupPermissionKeys.length

  return (
    <section className="rounded-2xl border border-border bg-card">
      <div className="flex flex-col gap-3 border-b border-border px-4 py-4 md:flex-row md:items-start md:justify-between">
        <div>
          <h3 className="text-base font-semibold text-foreground">{group.label}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{group.description}</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">
            {selectedCount}/{groupPermissionKeys.length}
          </Badge>
          {groupPermissionKeys.length > 1 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={!canEdit}
              onClick={() => onToggleBatch(groupPermissionKeys, !isFullyChecked)}
            >
              {isFullyChecked ? "Limpar grupo" : "Marcar grupo"}
            </Button>
          ) : null}
        </div>
      </div>

      <div className="space-y-4 px-4 py-4">
        {group.umbrella.length > 0 ? (
          <PermissionSectionList
            canEdit={canEdit}
            draft={draft}
            permissionKeys={group.umbrella}
            title="Acesso geral"
            subtitle="Permissoes principais de visualizacao e entrada no modulo."
            onTogglePermission={onTogglePermission}
          />
        ) : null}

        {group.granular.length > 0 ? (
          <PermissionSectionList
            canEdit={canEdit}
            draft={draft}
            permissionKeys={group.granular}
            title="Sub-acoes"
            subtitle="Controles granulares para operacoes especificas dentro do modulo."
            onTogglePermission={onTogglePermission}
          />
        ) : null}
      </div>
    </section>
  )
}

function PermissionSectionList({
  canEdit,
  draft,
  permissionKeys,
  title,
  subtitle,
  onTogglePermission,
}: {
  canEdit: boolean
  draft: RolePermissionSet
  permissionKeys: PermissionKey[]
  title: string
  subtitle: string
  onTogglePermission: (permissionKey: PermissionKey, checked: boolean) => void
}) {
  return (
    <div>
      <div className="mb-3">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </div>
      <div className="grid gap-3 xl:grid-cols-2">
        {permissionKeys.map((permissionKey) => {
          const permission = PERMISSION_DETAILS[permissionKey]
          const checked = Boolean(draft[permissionKey])

          return (
            <label
              key={permissionKey}
              className={cn(
                "flex cursor-pointer gap-3 rounded-2xl border px-3 py-2.5 transition",
                checked ? "border-primary/30 bg-primary/5" : "border-border hover:bg-muted/30",
                !canEdit && "cursor-default"
              )}
            >
              <Checkbox
                checked={checked}
                disabled={!canEdit}
                onCheckedChange={(nextChecked) => onTogglePermission(permissionKey, nextChecked === true)}
                className="mt-0.5"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <p className="text-sm font-medium text-foreground">{permission.label}</p>
                  <span className="font-mono text-[11px] text-muted-foreground">{permission.code}</span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{permission.description}</p>
              </div>
            </label>
          )
        })}
      </div>
    </div>
  )
}
