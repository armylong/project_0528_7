import prisma from "./db"
import { ProviderAction } from "@prisma/client"

export interface GrantResult {
  success: boolean
  externalId?: string
  error?: string
}

export interface RevokeResult {
  success: boolean
  error?: string
}

class MockAccessProvider {
  async grant(
    userId: string,
    permissionId: string,
    grantId: string
  ): Promise<GrantResult> {
    const externalId = `ext-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    
    await prisma.providerLog.create({
      data: {
        userId,
        permissionId,
        grantId,
        action: ProviderAction.grant,
        externalId,
        success: true,
        rawResponse: JSON.stringify({
          provider: "MockAccessProvider",
          action: "grant",
          userId,
          permissionId,
          externalId,
          timestamp: new Date().toISOString(),
        }),
      },
    })

    console.log(`[MockAccessProvider] Granted permission ${permissionId} to user ${userId}. External ID: ${externalId}`)

    return {
      success: true,
      externalId,
    }
  }

  async revoke(
    userId: string,
    permissionId: string,
    grantId: string
  ): Promise<RevokeResult> {
    await prisma.providerLog.create({
      data: {
        userId,
        permissionId,
        grantId,
        action: ProviderAction.revoke,
        success: true,
        rawResponse: JSON.stringify({
          provider: "MockAccessProvider",
          action: "revoke",
          userId,
          permissionId,
          grantId,
          timestamp: new Date().toISOString(),
        }),
      },
    })

    console.log(`[MockAccessProvider] Revoked permission ${permissionId} from user ${userId}. Grant ID: ${grantId}`)

    return {
      success: true,
    }
  }
}

export const mockAccessProvider = new MockAccessProvider()
