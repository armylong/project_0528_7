import { RequestStatus, ApprovalStatus } from "@prisma/client"

type RequestTransition = {
  from: RequestStatus
  to: RequestStatus
  condition?: () => boolean
}

const requestTransitions: RequestTransition[] = [
  {
    from: RequestStatus.pending_approval,
    to: RequestStatus.approved,
  },
  {
    from: RequestStatus.pending_approval,
    to: RequestStatus.rejected,
  },
  {
    from: RequestStatus.approved,
    to: RequestStatus.granted,
  },
  {
    from: RequestStatus.granted,
    to: RequestStatus.recycled,
  },
]

export class RequestStateMachine {
  static canTransition(
    currentStatus: RequestStatus,
    targetStatus: RequestStatus
  ): boolean {
    return requestTransitions.some(
      (t) => t.from === currentStatus && t.to === targetStatus
    )
  }

  static validateTransition(
    currentStatus: RequestStatus,
    targetStatus: RequestStatus
  ): void {
    if (!this.canTransition(currentStatus, targetStatus)) {
      throw new Error(
        `Invalid state transition: ${currentStatus} -> ${targetStatus}`
      )
    }
  }

  static getFinalStatuses(): RequestStatus[] {
    return [RequestStatus.rejected, RequestStatus.recycled]
  }

  static isFinal(status: RequestStatus): boolean {
    return this.getFinalStatuses().includes(status)
  }
}

type ApprovalTransition = {
  from: ApprovalStatus
  to: ApprovalStatus
}

const approvalTransitions: ApprovalTransition[] = [
  {
    from: ApprovalStatus.pending,
    to: ApprovalStatus.approved,
  },
  {
    from: ApprovalStatus.pending,
    to: ApprovalStatus.rejected,
  },
]

export class ApprovalStateMachine {
  static canTransition(
    currentStatus: ApprovalStatus,
    targetStatus: ApprovalStatus
  ): boolean {
    return approvalTransitions.some(
      (t) => t.from === currentStatus && t.to === targetStatus
    )
  }

  static validateTransition(
    currentStatus: ApprovalStatus,
    targetStatus: ApprovalStatus
  ): void {
    if (!this.canTransition(currentStatus, targetStatus)) {
      throw new Error(
        `Invalid approval transition: ${currentStatus} -> ${targetStatus}`
      )
    }
  }

  static isFinal(status: ApprovalStatus): boolean {
    return [ApprovalStatus.approved, ApprovalStatus.rejected].includes(status)
  }
}
