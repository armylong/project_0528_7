import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { getToken } from "next-auth/jwt"

export const config = {
  matcher: [
    "/api/grants/:path*",
    "/api/logs/:path*",
    "/api/scan/:path*",
    "/approvals/:path*",
    "/grants/:path*",
    "/((?!login|api/auth|_next/static|_next/image|favicon.ico).*)",
  ],
}

export async function middleware(request: NextRequest) {
  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  })

  const { pathname } = request.nextUrl

  if (!token) {
    const loginUrl = new URL("/login", request.url)
    loginUrl.searchParams.set("callbackUrl", pathname)
    return NextResponse.redirect(loginUrl)
  }

  const userRole = token.role as string
  const userId = token.id as string

  if (pathname.startsWith("/api/grants")) {
    if (!isManagerOrAuditor(userRole)) {
      return NextResponse.json(
        { error: "无权限访问授权列表" },
        { status: 403 }
      )
    }
    return NextResponse.next()
  }

  if (pathname.startsWith("/api/logs")) {
    if (!isManagerOrAuditor(userRole)) {
      return NextResponse.json(
        { error: "无权限访问Provider日志" },
        { status: 403 }
      )
    }
    return NextResponse.next()
  }

  if (pathname.startsWith("/api/scan")) {
    if (!isManager(userRole)) {
      return NextResponse.json(
        { error: "只有主管可以触发扫描" },
        { status: 403 }
      )
    }
    return NextResponse.next()
  }

  if (pathname.startsWith("/approvals")) {
    if (!isManager(userRole)) {
      return NextResponse.json(
        { error: "只有主管可以访问审批页面" },
        { status: 403 }
      )
    }
    return NextResponse.next()
  }

  if (pathname.startsWith("/grants")) {
    if (!isManagerOrAuditor(userRole)) {
      return NextResponse.json(
        { error: "只有主管和审计可以查看授权列表" },
        { status: 403 }
      )
    }
    return NextResponse.next()
  }

  return NextResponse.next()
}

function isManager(role: string): boolean {
  return role === "manager"
}

function isManagerOrAuditor(role: string): boolean {
  return role === "manager" || role === "auditor"
}

function isEmployee(role: string): boolean {
  return role === "employee"
}
