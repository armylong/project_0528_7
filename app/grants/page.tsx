"use client"

import { useState, useEffect } from "react"
import { getGrants, scanExpiredGrants, getProviderLogs } from "@/lib/actions"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loader2, RefreshCw } from "lucide-react"
import { GrantStatus, ProviderAction } from "@prisma/client"
import { format } from "date-fns"
import { zhCN } from "date-fns/locale"

type Grant = Awaited<ReturnType<typeof getGrants>>[0]
type ProviderLog = Awaited<ReturnType<typeof getProviderLogs>>[0]

function getStatusBadge(status: GrantStatus) {
  const statusMap: Record<GrantStatus, { variant: "default" | "secondary" | "destructive" | "outline"; label: string }> = {
    active: { variant: "default", label: "有效" },
    expired: { variant: "secondary", label: "已过期" },
    recycled: { variant: "outline", label: "已回收" },
  }

  const config = statusMap[status]
  return (
    <Badge variant={config.variant}>
      {config.label}
    </Badge>
  )
}

function getActionBadge(action: ProviderAction) {
  return (
    <Badge variant={action === ProviderAction.grant ? "default" : "destructive"}>
      {action === ProviderAction.grant ? "授权" : "回收"}
    </Badge>
  )
}

export default function GrantsPage() {
  const [grants, setGrants] = useState<Grant[]>([])
  const [logs, setLogs] = useState<ProviderLog[]>([])
  const [loading, setLoading] = useState(true)
  const [scanning, setScanning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  async function loadData() {
    try {
      setLoading(true)
      setError(null)
      const [grantsData, logsData] = await Promise.all([
        getGrants(),
        getProviderLogs(),
      ])
      setGrants(grantsData)
      setLogs(logsData)
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载失败")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  async function handleScanExpired() {
    try {
      setScanning(true)
      setError(null)
      setSuccessMessage(null)
      const result = await scanExpiredGrants()
      setSuccessMessage(
        `扫描完成：发现 ${result.total} 个过期授权，成功回收 ${result.successCount} 个`
      )
      await loadData()
    } catch (err) {
      setError(err instanceof Error ? err.message : "扫描失败")
    } finally {
      setScanning(false)
    }
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex justify-between items-start mb-8">
        <div>
          <h1 className="text-3xl font-bold mb-2">授权列表</h1>
          <p className="text-muted-foreground">
            查看所有权限授权记录和Provider日志
          </p>
        </div>
        <Button
          onClick={handleScanExpired}
          disabled={scanning}
        >
          {scanning ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              扫描中...
            </>
          ) : (
            <>
              <RefreshCw className="mr-2 h-4 w-4" />
              扫描过期授权
            </>
          )}
        </Button>
      </div>

      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {successMessage && (
        <Alert className="mb-6 border-green-500 bg-green-50 text-green-800">
          <AlertDescription>{successMessage}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-8">
        <Card>
          <CardHeader>
            <CardTitle>授权记录</CardTitle>
            <CardDescription>
              所有权限授权的历史记录
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="py-8 flex justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : grants.length === 0 ? (
              <div className="py-8 text-center text-muted-foreground">
                暂无授权记录
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>用户</TableHead>
                    <TableHead>系统</TableHead>
                    <TableHead>权限</TableHead>
                    <TableHead>授权时间</TableHead>
                    <TableHead>到期时间</TableHead>
                    <TableHead>状态</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {grants.map((grant) => (
                    <TableRow key={grant.id}>
                      <TableCell className="font-medium">
                        {"user" in grant ? (grant as any).user.name : "-"}
                      </TableCell>
                      <TableCell>
                        {grant.permission.system.name}
                      </TableCell>
                      <TableCell>
                        {grant.permission.name}
                      </TableCell>
                      <TableCell>
                        {format(new Date(grant.grantedAt), "yyyy-MM-dd HH:mm", { locale: zhCN })}
                      </TableCell>
                      <TableCell>
                        {format(new Date(grant.expiresAt), "yyyy-MM-dd HH:mm", { locale: zhCN })}
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(grant.status)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Provider 日志</CardTitle>
            <CardDescription>
              Mock授权Provider的操作日志
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {logs.length === 0 ? (
              <div className="py-8 text-center text-muted-foreground">
                暂无日志记录
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>时间</TableHead>
                    <TableHead>操作</TableHead>
                    <TableHead>用户ID</TableHead>
                    <TableHead>权限ID</TableHead>
                    <TableHead>外部ID</TableHead>
                    <TableHead>状态</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-muted-foreground">
                        {format(new Date(log.createdAt), "yyyy-MM-dd HH:mm:ss", { locale: zhCN })}
                      </TableCell>
                      <TableCell>
                        {getActionBadge(log.action)}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {log.userId.slice(0, 8)}...
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {log.permissionId?.slice(0, 8) || "-"}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {log.externalId || "-"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={log.success ? "default" : "destructive"}>
                          {log.success ? "成功" : "失败"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
