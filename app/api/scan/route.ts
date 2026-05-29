import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import prisma from "@/lib/db"
import { GrantStatus, RequestStatus, UserRole } from "@prisma/client"
import { mockAccessProvider } from "@/lib/mock-access-provider"

export async function POST() {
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

    if (!user || user.role !== UserRole.manager) {
      return NextResponse.json(
        { error: "只有主管可以触发扫描" },
        { status: 403 }
      )
    }

    const now = new Date()

    const expiredGrants = await prisma.grant.findMany({
      where: {
        status: GrantStatus.active,
        expiresAt: {
          lte: now,
        },
      },
      include: {
        request: true,
      },
    })

    const results = []

    for (const grant of expiredGrants) {
      try {
        await prisma.$transaction(async (tx) => {
          const revokeResult = await mockAccessProvider.revoke(
            grant.userId,
            grant.permissionId,
            grant.id
          )

          if (!revokeResult.success) {
            throw new Error("回收失败")
          }

          await tx.grant.update({
            where: { id: grant.id },
            data: {
              status: GrantStatus.recycled,
              recycledAt: new Date(),
            },
          })

          await tx.accessRequest.update({
            where: { id: grant.requestId },
            data: {
              status: RequestStatus.recycled,
            },
          })
        })

        results.push({
          grantId: grant.id,
          success: true,
        })
      } catch (error) {
        results.push({
          grantId: grant.id,
          success: false,
          error: error instanceof Error ? error.message : "未知错误",
        })
      }
    }

    return NextResponse.json({
      total: expiredGrants.length,
      successCount: results.filter((r) => r.success).length,
      results,
    })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "内部错误" },
      { status: 500 }
    )
  }
}
