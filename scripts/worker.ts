import { PrismaClient, GrantStatus, RequestStatus } from "@prisma/client"
import { mockAccessProvider } from "../lib/mock-access-provider"

const prisma = new PrismaClient()

const SCAN_INTERVAL_MS = 60 * 1000

async function scanAndRecycle() {
  console.log(`[Worker] 开始扫描过期授权...`)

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

  if (expiredGrants.length === 0) {
    console.log(`[Worker] 没有发现过期授权`)
    return
  }

  console.log(`[Worker] 发现 ${expiredGrants.length} 个过期授权`)

  let successCount = 0
  let failCount = 0

  for (const grant of expiredGrants) {
    try {
      await prisma.$transaction(async (tx) => {
        const revokeResult = await mockAccessProvider.revoke(
          grant.userId,
          grant.permissionId,
          grant.id
        )

        if (!revokeResult.success) {
          throw new Error("Mock revoke failed")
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

      console.log(`[Worker] 成功回收授权: ${grant.id}`)
      successCount++
    } catch (error) {
      console.error(`[Worker] 回收授权失败: ${grant.id}`, error)
      failCount++
    }
  }

  console.log(`[Worker] 扫描完成: 成功 ${successCount}, 失败 ${failCount}`)
}

async function startWorker() {
  console.log(`[Worker] 启动到期回收 Worker`)
  console.log(`[Worker] 扫描间隔: ${SCAN_INTERVAL_MS / 1000} 秒`)

  await scanAndRecycle()

  setInterval(async () => {
    await scanAndRecycle()
  }, SCAN_INTERVAL_MS)
}

startWorker().catch((error) => {
  console.error("[Worker] 启动失败:", error)
  process.exit(1)
})
