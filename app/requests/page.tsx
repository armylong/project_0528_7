"use client"

import { useState, useEffect } from "react"
import {
  getMyRequests,
  withdrawRequest,
} from "@/lib/actions"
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
import { Loader2 } from "lucide-react"
import { RequestStatus } from "@prisma/client"
import { format } from "date-fns"
import { zhCN } from "date-fns/locale"

type Request = Awaited<ReturnType<typeof getMyRequests>>[0]

function getStatusBadge(status: RequestStatus) {
  const statusMap: Record<RequestStatus, { variant: "default" | "secondary" | "destructive" | "outline"; label: string }> = {
    pending_approval: { variant: "secondary", label: "待审批" },
    approved: { variant: "default", label: "已批准" },
    rejected: { variant: "destructive", label: "已拒绝" },
    granted: { variant: "default", label: "已授权" },
    recycled: { variant: "outline", label: "已回收" },
  }

  const config = statusMap[status]
  return (
    <Badge variant={config.variant}>
      {config.label}
    </Badge>
  )
}

export default function MyRequestsPage() {
  const [requests, setRequests] = useState<Request[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null)

  async function loadRequests() {
    try {
      setLoading(true)
      setError(null)
      const data = await getMyRequests()
      setRequests(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载失败")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadRequests()
  }, [])

  async function handleWithdraw(requestId: string) {
    try {
      setWithdrawingId(requestId)
      await withdrawRequest(requestId)
      await loadRequests()
    } catch (err) {
      setError(err instanceof Error ? err.message : "撤回失败")
    } finally {
      setWithdrawingId(null)
    }
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">我的申请</h1>
        <p className="text-muted-foreground">
          查看您的权限申请历史和当前状态
        </p>
      </div>

      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <Card>
          <CardContent className="py-8 flex justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </CardContent>
        </Card>
      ) : requests.length === 0 ? (
        <Card>
          <CardContent className="py-8">
            <p className="text-center text-muted-foreground">
              暂无申请记录
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>系统</TableHead>
                  <TableHead>权限</TableHead>
                  <TableHead>申请原因</TableHead>
                  <TableHead>申请时间</TableHead>
                  <TableHead>期限</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead className="text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell className="font-medium">
                      {request.permission.system.name}
                    </TableCell>
                    <TableCell>
                      {request.permission.name}
                    </TableCell>
                    <TableCell className="max-w-xs truncate">
                      {request.reason}
                    </TableCell>
                    <TableCell>
                      {format(new Date(request.createdAt), "yyyy-MM-dd HH:mm", { locale: zhCN })}
                    </TableCell>
                    <TableCell>
                      {request.durationDays} 天
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(request.status)}
                    </TableCell>
                    <TableCell className="text-right">
                      {request.status === RequestStatus.pending_approval && (
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleWithdraw(request.id)}
                          disabled={withdrawingId === request.id}
                        >
                          {withdrawingId === request.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            "撤回"
                          )}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
