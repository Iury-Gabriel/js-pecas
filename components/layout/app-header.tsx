"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Bell, Menu, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { useAuth } from "@/lib/auth-context"
import {
  getNotifications,
  getUnreadNotificationsCount,
  markNotificationAsRead,
} from "@/lib/api"
import type { Notification } from "@/lib/domain-data"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface AppHeaderProps {
  title: string
  description?: string
  onMenuClick?: () => void
}

export function AppHeader({ title, description, onMenuClick }: AppHeaderProps) {
  const { user } = useAuth()
  const router = useRouter()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)

  async function refreshNotifications() {
    if (!user?.id) return

    try {
      const [feed, countPayload] = await Promise.all([
        getNotifications(user.id, { onlyUnread: true, limit: 5 }),
        getUnreadNotificationsCount(user.id),
      ])
      setNotifications(feed)
      setUnreadCount(countPayload.unread)
    } catch {
      setNotifications([])
      setUnreadCount(0)
    }
  }

  useEffect(() => {
    if (!user?.id) return

    void refreshNotifications()
    const interval = setInterval(() => {
      void refreshNotifications()
    }, 30000)

    return () => clearInterval(interval)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  const unreadLabel = useMemo(() => {
    if (unreadCount <= 0) return null
    if (unreadCount > 99) return "99+"
    return String(unreadCount)
  }, [unreadCount])

  async function handleNotificationClick(notification: Notification) {
    if (!user?.id) return

    try {
      if (!notification.isRead) {
        await markNotificationAsRead(user.id, notification.id)
      }
    } catch {
      // no-op
    } finally {
      await refreshNotifications()
      if (notification.href) {
        router.push(notification.href)
      }
    }
  }

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/60 sm:px-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" className="md:hidden" onClick={onMenuClick}>
          <Menu className="h-5 w-5" />
          <span className="sr-only">Abrir menu</span>
        </Button>
        <div>
          <h1 className="text-lg font-semibold text-foreground">{title}</h1>
          {description ? <p className="hidden text-sm text-muted-foreground md:block">{description}</p> : null}
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-4">
        <div className="relative hidden md:block">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" placeholder="Buscar clientes, demandas..." className="w-64 pl-9" />
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative">
              <Bell className="h-5 w-5" />
              {unreadLabel ? (
                <Badge className="absolute -right-1 -top-1 h-5 min-w-5 px-1 text-xs">{unreadLabel}</Badge>
              ) : null}
              <span className="sr-only">Notificações</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <DropdownMenuLabel>Notificações</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {notifications.length === 0 ? (
              <DropdownMenuItem className="text-sm text-muted-foreground" disabled>
                Nenhuma notificação nova.
              </DropdownMenuItem>
            ) : (
              notifications.map((notification) => (
                <DropdownMenuItem
                  key={notification.id}
                  className="flex cursor-pointer flex-col items-start gap-1 py-3"
                  onClick={() => {
                    void handleNotificationClick(notification)
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-destructive" />
                    <span className="font-medium">{notification.title}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{notification.description}</p>
                </DropdownMenuItem>
              ))
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="hidden items-center gap-2 rounded-full bg-success/10 px-3 py-1.5 sm:flex">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
          </span>
          <span className="text-xs font-medium text-success">Online</span>
        </div>
      </div>
    </header>
  )
}
