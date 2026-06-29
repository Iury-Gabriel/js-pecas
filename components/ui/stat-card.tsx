import * as React from "react"

import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"

type StatTone =
  | "default"
  | "primary"
  | "success"
  | "warning"
  | "info"
  | "destructive"

interface StatCardProps {
  label: string
  value: React.ReactNode
  icon?: React.ReactNode
  tone?: StatTone
  className?: string
  valueClassName?: string
}

const toneStyles: Record<
  StatTone,
  {
    iconContainer: string
    icon: string
    value: string
  }
> = {
  default: {
    iconContainer: "bg-muted",
    icon: "text-muted-foreground",
    value: "text-foreground",
  },
  primary: {
    iconContainer: "bg-primary/10",
    icon: "text-primary",
    value: "text-foreground",
  },
  success: {
    iconContainer: "bg-success/10",
    icon: "text-success",
    value: "text-success",
  },
  warning: {
    iconContainer: "bg-warning/10",
    icon: "text-warning",
    value: "text-foreground",
  },
  info: {
    iconContainer: "bg-info/10",
    icon: "text-info",
    value: "text-foreground",
  },
  destructive: {
    iconContainer: "bg-destructive/10",
    icon: "text-destructive",
    value: "text-destructive",
  },
}

export function StatCard({
  label,
  value,
  icon,
  tone = "default",
  className,
  valueClassName,
}: StatCardProps) {
  const toneStyle = toneStyles[tone]

  return (
    <Card className={cn("border-border bg-card", className)}>
      <CardContent className="flex items-center gap-3 p-4">
        {icon ? (
          <div
            className={cn(
              "rounded-lg p-2 [&_svg]:h-4 [&_svg]:w-4",
              toneStyle.iconContainer
            )}
          >
            <div className={cn("h-4 w-4", toneStyle.icon)}>{icon}</div>
          </div>
        ) : null}
        <div>
          <p className={cn("text-xl font-bold", toneStyle.value, valueClassName)}>{value}</p>
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  )
}
