"use server"

import { getServerSession } from "next-auth"
import { authOptions } from "./auth"
import prisma from "./db"
import { RequestStateMachine, ApprovalStateMachine } from "./state-machine"
import { mockAccessProvider } from "./mock-access-provider"
import {
  RequestStatus,
  ApprovalStatus,
  GrantStatus,
  UserRole,
} from "@prisma/client"
import { addDays } from "date-fns"

async function getCurrentUser() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) {
    throw new Error("未登录")
  }
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
  })
  if (!user) {
    throw new Error("用户不存在")
  }
  return user
}

export async function getSystemsWithPermissions() {
  const systems = await prisma.system.findMany({
    where: { isActive: true },
    include: {
      permissions: {
        where: { isActive: true },
        orderBy: { name: "asc" },
      },
    },
    orderBy: { name: "asc" },
  })
  return systems
}

export async function submitRequest(permissionId: string, reason: string, durationDays: number = 7) {
  const user = await getCurrentUser()

  const permission = await prisma.permissionItem.findUnique({
    where: { id: permissionId },
    include: { system: true },
  })

  if (!permission || !permission.isActive) {
    throw new Error("权限项不存在或已停用")
  }

  const activeGrants = await prisma.grant.findMany({
    where: {
      userId: user.id,
      permissionId: permissionId,
      status: GrantStatus.active,
    },
  })

  if (activeGrants.length > 0) {
    throw new Error("您已拥有该权限的有效授权")
  }

  let approverId: string | null = null
  
  if (user.managerId) {
    const manager = await prisma.user.findUnique({
      where: { id: user.managerId },
    })
    if (manager && manager.role === UserRole.manager) {
      approverId = manager.id
    }
  }

  if (!approverId) {
    const managers = await prisma.user.findMany({
      where: { role: UserRole.manager },
      take: 1,
    })
    if (managers.length > 0) {
      approverId = managers[0].id
    } else {
      throw new Error("没有可用的审批人，请联系系统管理员")
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    const request = await tx.accessRequest.create({
      data: {
        userId: user.id,
        permissionId: permissionId,
        reason,
        durationDays,
        status: RequestStatus.pending_approval,
      },
    })

    await tx.approvalTask.create({
      data: {
        requestId: request.id,
        approverId: approverId!,
        status: ApprovalStatus.pending,
      },
    })

    return request
  })

  return result
}

export async function withdrawRequest(requestId: string) {
  const user = await getCurrentUser()

  const request = await prisma.accessRequest.findUnique({
    where: { id: requestId },
  })

  if (!request) {
    throw new Error("申请不存在")
  }

  if (request.userId !== user.id) {
    throw new Error("无权撤回此申请")
  }

  if (request.status !== RequestStatus.pending_approval) {
    throw new Error("只能撤回待审批的申请")
  }

  await prisma.$transaction(async (tx) => {
    await tx.approvalTask.deleteMany({
      where: { requestId: requestId },
    })

    await tx.accessRequest.delete({
      where: { id: requestId },
    })
  })

  return { success: true }
}

export async function getMyRequests() {
  const user = await getCurrentUser()

  const requests = await prisma.accessRequest.findMany({
    where: { userId: user.id },
    include: {
      permission: {
        include: { system: true },
      },
      approvalTasks: {
        include: { approver: true },
      },
    },
    orderBy: { createdAt: "desc" },
  })

  return requests
}

export async function getApprovalTasks() {
  const user = await getCurrentUser()

  if (user.role !== UserRole.manager) {
    throw new Error("只有主管可以查看审批任务")
  }

  const tasks = await prisma.approvalTask.findMany({
    where: {
      approverId: user.id,
      status: ApprovalStatus.pending,
    },
    include: {
      request: {
        include: {
          user: true,
          permission: {
            include: { system: true },
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  })

  return tasks
}

export async function approveRequest(taskId: string, comment?: string) {
  const user = await getCurrentUser()

  if (user.role !== UserRole.manager) {
    throw new Error("只有主管可以审批")
  }

  const task = await prisma.approvalTask.findUnique({
    where: { id: taskId },
    include: { request: true },
  })

  if (!task) {
    throw new Error("审批任务不存在")
  }

  if (task.approverId !== user.id) {
    throw new Error("无权审批此任务")
  }

  if (task.request.userId === user.id) {
    throw new Error("不能审批自己的申请")
  }

  ApprovalStateMachine.validateTransition(task.status, ApprovalStatus.approved)
  RequestStateMachine.validateTransition(task.request.status, RequestStatus.approved)

  const result = await prisma.$transaction(async (tx) => {
    await tx.approvalTask.update({
      where: { id: taskId },
      data: {
        status: ApprovalStatus.approved,
        comment,
        approvedAt: new Date(),
      },
    })

    const updatedRequest = await tx.accessRequest.update({
      where: { id: task.requestId },
      data: {
        status: RequestStatus.approved,
      },
    })

    const grantResult = await mockAccessProvider.grant(
      updatedRequest.userId,
      updatedRequest.permissionId,
      updatedRequest.id
    )

    if (!grantResult.success) {
      throw new Error("授权失败")
    }

    const grant = await tx.grant.create({
      data: {
        requestId: updatedRequest.id,
        userId: updatedRequest.userId,
        permissionId: updatedRequest.permissionId,
        expiresAt: addDays(new Date(), updatedRequest.durationDays),
        status: GrantStatus.active,
      },
    })

    await tx.accessRequest.update({
      where: { id: updatedRequest.id },
      data: {
        status: RequestStatus.granted,
      },
    })

    return { request: updatedRequest, grant }
  })

  return result
}

export async function rejectRequest(taskId: string, comment?: string) {
  const user = await getCurrentUser()

  if (user.role !== UserRole.manager) {
    throw new Error("只有主管可以审批")
  }

  const task = await prisma.approvalTask.findUnique({
    where: { id: taskId },
    include: { request: true },
  })

  if (!task) {
    throw new Error("审批任务不存在")
  }

  if (task.approverId !== user.id) {
    throw new Error("无权审批此任务")
  }

  if (task.request.userId === user.id) {
    throw new Error("不能审批自己的申请")
  }

  ApprovalStateMachine.validateTransition(task.status, ApprovalStatus.rejected)
  RequestStateMachine.validateTransition(task.request.status, RequestStatus.rejected)

  await prisma.$transaction(async (tx) => {
    await tx.approvalTask.update({
      where: { id: taskId },
      data: {
        status: ApprovalStatus.rejected,
        comment,
        approvedAt: new Date(),
      },
    })

    await tx.accessRequest.update({
      where: { id: task.requestId },
      data: {
        status: RequestStatus.rejected,
      },
    })
  })

  return { success: true }
}

export async function getGrants() {
  const user = await getCurrentUser()

  if (user.role !== UserRole.manager && user.role !== UserRole.auditor) {
    throw new Error("只有主管和审计可以查看授权列表")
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

  return grants
}

export async function scanExpiredGrants() {
  const user = await getCurrentUser()

  if (user.role !== UserRole.manager) {
    throw new Error("只有主管可以触发扫描")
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

  return {
    total: expiredGrants.length,
    successCount: results.filter((r) => r.success).length,
    results,
  }
}

export async function getProviderLogs(limit: number = 50) {
  const user = await getCurrentUser()

  if (user.role !== UserRole.manager && user.role !== UserRole.auditor) {
    throw new Error("只有主管和审计可以查看Provider日志")
  }

  const logs = await prisma.providerLog.findMany({
    take: limit,
    orderBy: { createdAt: "desc" },
  })
  return logs
}
