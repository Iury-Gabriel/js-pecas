"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useAuth, roleLabels } from "@/lib/auth-context"
import { normalizeAvatarUrl } from "@/lib/api"
import { AppSidebar } from "./app-sidebar"
import { AppHeader } from "./app-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Skeleton } from "@/components/ui/skeleton"
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import {
  LayoutDashboard,
  Users,
  Settings,
  LogOut,
  MessageCircle,
  FileText,
  RotateCcw,
  Sparkles,
  Package,
  Flame,
  Briefcase,
  Store,
  Megaphone,
  Star,
  Gift,
  BarChart3,
} from "lucide-react"

interface AppLayoutProps {
  children: React.ReactNode
  title: string
  description?: string
}

type NavItem = {
  name: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  permission: keyof NonNullable<ReturnType<typeof useAuth>["permissions"]>
}

const navigation: NavItem[] = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard, permission: "canViewDashboard" },
  { name: "Atendimento", href: "/atendimento", icon: MessageCircle, permission: "canViewDashboard" },
  { name: "Clientes", href: "/clientes", icon: Users, permission: "canViewClients" },
  { name: "Leads", href: "/leads", icon: Flame, permission: "canViewDashboard" },
  { name: "Orçamentos", href: "/orcamentos", icon: FileText, permission: "canViewDashboard" },
  { name: "Cross-sell", href: "/crosssell", icon: Sparkles, permission: "canViewDashboard" },
  { name: "Reengajamento", href: "/reengajamento", icon: RotateCcw, permission: "canViewDashboard" },
  { name: "Vendedores", href: "/vendedores", icon: Briefcase, permission: "canViewDashboard" },
  { name: "Lojas", href: "/lojas", icon: Store, permission: "canViewDashboard" },
  { name: "Campanhas", href: "/campanhas", icon: Megaphone, permission: "canViewDashboard" },
  { name: "NPS", href: "/nps", icon: Star, permission: "canViewDashboard" },
  { name: "Indicações", href: "/indicacoes", icon: Gift, permission: "canViewDashboard" },
  { name: "Estoque", href: "/estoque", icon: Package, permission: "canViewDashboard" },
  { name: "Relatórios", href: "/relatorios", icon: BarChart3, permission: "canViewDashboard" },
  { name: "Configurações", href: "/configuracoes", icon: Settings, permission: "canViewSettings" },
]

export function AppLayout({ children, title, description }: AppLayoutProps) {
  const { user, isLoading, permissions, logout } = useAuth()
  const pathname = usePathname()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  const routePermissionMap: { path: string; permission: keyof NonNullable<typeof permissions> }[] = [
    { path: "/clientes", permission: "canViewClients" },
    { path: "/configuracoes", permission: "canViewSettings" },
  ]
  const requiredPermission = routePermissionMap.find((r) => pathname.startsWith(r.path))?.permission

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="w-full max-w-md space-y-4 p-8">
          <Skeleton className="h-12 w-48" />
          <Skeleton className="h-2 w-full" />
          <Skeleton className="h-2 w-3/4" />
        </div>
      </div>
    )
  }
  if (!user) return null

  const navItems = navigation.filter((item) => !permissions || permissions[item.permission])

  const denied = requiredPermission && permissions && !permissions[requiredPermission]

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar collapsed={collapsed} onToggleCollapse={() => setCollapsed((p) => !p)} />

      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent side="left" className="w-[280px] border-r-white/20 bg-[#7f1d1d] p-0 text-white">
          <SheetHeader className="border-b border-white/20 px-4 py-4 text-left">
            <SheetTitle className="flex items-center gap-2 text-white">
              <span className="flex h-9 w-9 items-center justify-center rounded-md bg-white text-base font-extrabold text-[#7f1d1d]">JS</span>
              <span className="text-base font-bold">JS Peças</span>
            </SheetTitle>
          </SheetHeader>
          <div className="flex min-h-0 flex-1 flex-col">
            <nav className="sidebar-scroll min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-4">
              {navItems.map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    pathname === item.href ? "bg-white/20 text-white" : "text-white/80 hover:bg-white/10 hover:text-white"
                  )}
                >
                  <item.icon className="h-5 w-5" />
                  {item.name}
                </Link>
              ))}
            </nav>
            <div className="border-t border-white/20 p-4">
              <div className="mb-3 flex items-center gap-2">
                <Avatar className="h-9 w-9 border border-white/20">
                  <AvatarImage src={normalizeAvatarUrl(user.avatar) || undefined} alt={user.name} />
                  <AvatarFallback className="bg-white/20 text-white">
                    {user.name.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="text-sm font-medium text-white">{user.name}</p>
                  <p className="text-xs text-white/70">{roleLabels[user.role]}</p>
                </div>
              </div>
              <Button variant="ghost" className="w-full justify-start text-white hover:bg-white/10 hover:text-white" onClick={() => { setMobileMenuOpen(false); logout() }}>
                <LogOut className="mr-2 h-4 w-4" /> Sair
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <div className={cn("transition-all duration-200", collapsed ? "md:pl-20" : "md:pl-64")}>
        <AppHeader title={title} description={description} onMenuClick={() => setMobileMenuOpen(true)} />
        <main className="p-4 sm:p-6">
          {denied ? (
            <Card className="mx-auto max-w-xl">
              <CardHeader>
                <CardTitle>Acesso restrito</CardTitle>
                <CardDescription>Seu perfil não tem permissão para acessar esta tela.</CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild><Link href="/">Voltar ao dashboard</Link></Button>
              </CardContent>
            </Card>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  )
}
