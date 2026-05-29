"use client"

import { useSession, signOut } from "next-auth/react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Button } from "./ui/button"
import { cn } from "@/lib/utils"

const navItems = [
  { href: "/", label: "权限目录", roles: ["employee", "manager", "auditor"] },
  { href: "/requests", label: "我的申请", roles: ["employee", "manager", "auditor"] },
  { href: "/approvals", label: "主管审批", roles: ["manager"] },
  { href: "/grants", label: "授权列表", roles: ["manager", "auditor"] },
]

export function Navbar() {
  const { data: session, status } = useSession()
  const pathname = usePathname()

  if (status === "loading" || !session) {
    return null
  }

  const filteredNavItems = navItems.filter((item) =>
    item.roles.includes(session.user.role)
  )

  return (
    <nav className="border-b bg-background">
      <div className="flex h-16 items-center px-4 md:px-6">
        <Link href="/" className="font-bold text-lg mr-6">
          权限管理平台
        </Link>
        <div className="flex items-center space-x-4 flex-1">
          {filteredNavItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "text-sm font-medium transition-colors hover:text-primary",
                pathname === item.href
                  ? "text-foreground"
                  : "text-muted-foreground"
              )}
            >
              {item.label}
            </Link>
          ))}
        </div>
        <div className="flex items-center space-x-4">
          <span className="text-sm text-muted-foreground">
            {session.user.name} ({session.user.role === "employee" ? "员工" : session.user.role === "manager" ? "主管" : "审计"})
          </span>
          <Button variant="outline" size="sm" onClick={() => signOut()}>
            退出
          </Button>
        </div>
      </div>
    </nav>
  )
}
