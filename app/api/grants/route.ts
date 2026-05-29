import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import prisma from "@/lib/db"
import { UserRole } from "@prisma/client"

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "未授权" },
        { status: 401 }
      )
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
    })

    if (!user) {
      return NextResponse.json(
        { error: "用户不存在" },
        { status: 404 }
      )
    }

    if (user.role !== UserRole.manager && user.role !== UserRole.auditor) {
      return NextResponse.json(
        { error: "只有主管和审计可以查看授权列表" },
        { status: 403 }
      )
    }

    const grants = await prisma.grant.findMany({
      include: {
        user: true,
        permission: {
          include: { system: true },
        },
        request: true,
      },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json(grants)
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "内部错误" },
      { status: 500 }
    )
  }
}
