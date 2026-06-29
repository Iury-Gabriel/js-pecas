"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { useAuth, roleLabels, roleColors } from "@/lib/auth-context"
import { normalizeAvatarUrl } from "@/lib/api"
import {
  LayoutDashboard,
  Users,
  Settings,
  ChevronDown,
  LogOut,
  ChevronsLeft,
  ChevronsRight,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

type SidebarNavItem = {
  name: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  permission: keyof NonNullable<ReturnType<typeof useAuth>["permissions"]>
}

const navigation: SidebarNavItem[] = [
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
]

const bottomNavigation: SidebarNavItem[] = [
  { name: "Configurações", href: "/configuracoes", icon: Settings, permission: "canViewSettings" },
]

interface AppSidebarProps {
  collapsed?: boolean
  onToggleCollapse?: () => void
}

function BrandLogo({ collapsed }: { collapsed: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex h-9 w-9 items-center justify-center rounded-md bg-white font-extrabold text-[#7f1d1d]">JS</div>
      {!collapsed ? (
        <div className="leading-tight">
          <p className="text-sm font-bold text-white">JS Peças</p>
          <p className="text-[10px] uppercase tracking-wider text-white/60">Vendas IA</p>
        </div>
      ) : null}
    </div>
  )
}

export function AppSidebar({ collapsed = false, onToggleCollapse }: AppSidebarProps) {
  const pathname = usePathname()
  const { user, logout, permissions } = useAuth()

  if (!user) return null

  const userInitials = user.name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase()
  const allow = (item: SidebarNavItem) => !permissions || permissions[item.permission]
  const filteredNavigation = navigation.filter(allow)
  const filteredBottom = bottomNavigation.filter(allow)

  const linkClass = (isActive: boolean) =>
    cn(
      "flex items-center rounded-lg py-2.5 text-sm font-medium transition-colors",
      collapsed ? "justify-center px-2" : "gap-3 px-3",
      isActive ? "bg-white/20 text-white" : "text-white/80 hover:bg-white/10 hover:text-white"
    )

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 z-40 hidden h-screen flex-col border-r md:flex",
        collapsed ? "w-20" : "w-64",
        "border-white/10 bg-[#7f1d1d] text-white"
      )}
    >
      <div className={cn("flex h-16 items-center border-b border-white/10 px-3", collapsed ? "justify-center" : "justify-between")}>
        <BrandLogo collapsed={collapsed} />
        {!collapsed ? (
          <Button variant="ghost" size="icon" className="h-8 w-8 text-white hover:bg-white/10 hover:text-white" onClick={onToggleCollapse}>
            <ChevronsLeft className="h-4 w-4" />
          </Button>
        ) : null}
      </div>

      <div className="sidebar-scroll min-h-0 flex-1 overflow-y-auto">
        <nav className={cn("space-y-1 pb-4 pt-5", collapsed ? "px-2" : "px-3")}>
          {collapsed ? (
            <div className="mb-3 flex justify-center">
              <Button variant="ghost" size="icon" className="h-8 w-8 text-white hover:bg-white/10 hover:text-white" onClick={onToggleCollapse}>
                <ChevronsRight className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <p className="mb-2 px-3 text-xs font-medium uppercase tracking-wider text-white/60">Menu principal</p>
          )}
          {filteredNavigation.map((item) => (
            <Link key={item.name} href={item.href} className={linkClass(pathname === item.href)} title={item.name}>
              <item.icon className="h-5 w-5" />
              {!collapsed ? item.name : null}
            </Link>
          ))}
        </nav>

        {filteredBottom.length > 0 ? (
          <div className={cn("border-t border-white/10 py-4", collapsed ? "px-2" : "px-3")}>
            {filteredBottom.map((item) => (
              <Link key={item.name} href={item.href} className={linkClass(pathname === item.href)} title={item.name}>
                <item.icon className="h-5 w-5" />
                {!collapsed ? item.name : null}
              </Link>
            ))}
          </div>
        ) : null}
      </div>

      <div className={cn("border-t border-white/10 p-3", collapsed ? "px-2" : "px-3")}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className={cn("flex w-full items-center rounded-lg py-2.5 text-left transition-colors hover:bg-white/10", collapsed ? "justify-center px-2" : "gap-3 px-3")}>
              <Avatar className="h-9 w-9 border border-white/20">
                <AvatarImage src={normalizeAvatarUrl(user.avatar) || undefined} alt={user.name} />
                <AvatarFallback className={cn("text-sm font-medium", roleColors[user.role])}>{userInitials}</AvatarFallback>
              </Avatar>
              {!collapsed ? (
                <>
                  <div className="flex-1 truncate">
                    <p className="text-sm font-medium text-white">{user.name}</p>
                    <p className="text-xs text-white/70">{roleLabels[user.role]}</p>
                  </div>
                  <ChevronDown className="h-4 w-4 text-white/70" />
                </>
              ) : null}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem className="text-destructive" onClick={logout}>
              <LogOut className="mr-2 h-4 w-4" />
              Sair
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </aside>
  )
}
