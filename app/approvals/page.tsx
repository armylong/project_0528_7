"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import {
  getApprovalTasks,
  approveRequest,
  rejectRequest,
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
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loader2, Check, X } from "lucide-react"
import { format } from "date-fns"
import { zhCN } from "date-fns/locale"

type Task = Awaited<ReturnType<typeof getApprovalTasks>>[0]

export default function ApprovalsPage() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [processingId, setProcessingId] = useState<string | null>(null)
  const router = useRouter()

  async function loadTasks() {
    try {
      setLoading(true)
      setError(null)
      const data = await getApprovalTasks()
      setTasks(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载失败")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadTasks()
  }, [])

  async function handleApprove(taskId: string) {
    try {
      setProcessingId(taskId)
      await approveRequest(taskId, "审批通过")
      await loadTasks()
    } catch (err) {
      setError(err instanceof Error ? err.message : "审批失败")
    } finally {
      setProcessingId(null)
    }
  }

  async function handleReject(taskId: string) {
    try {
      setProcessingId(taskId)
      await rejectRequest(taskId, "审批驳回")
      await loadTasks()
    } catch (err) {
      setError(err instanceof Error ? err.message : "审批失败")
    } finally {
      setProcessingId(null)
    }
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">主管审批</h1>
        <p className="text-muted-foreground">
          处理待审批的权限申请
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
      ) : tasks.length === 0 ? (
        <Card>
          <CardContent className="py-8">
            <p className="text-center text-muted-foreground">
              暂无待审批的申请
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>申请人</TableHead>
                  <TableHead>系统</TableHead>
                  <TableHead>权限</TableHead>
                  <TableHead>申请原因</TableHead>
                  <TableHead>申请时间</TableHead>
                  <TableHead>期限</TableHead>
                  <TableHead className="text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tasks.map((task) => (
                  <TableRow key={task.id}>
                    <TableCell className="font-medium">
                      {task.request.user.name}
                    </TableCell>
                    <TableCell>
                      {task.request.permission.system.name}
                    </TableCell>
                    <TableCell>
                      {task.request.permission.name}
                    </TableCell>
                    <TableCell className="max-w-xs truncate">
                      {task.request.reason}
                    </TableCell>
                    <TableCell>
                      {format(new Date(task.request.createdAt), "yyyy-MM-dd HH:mm", { locale: zhCN })}
                    </TableCell>
                    <TableCell>
                      {task.request.durationDays} 天
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="default"
                          size="sm"
                          onClick={() => handleApprove(task.id)}
                          disabled={processingId === task.id}
                        >
                          {processingId === task.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <>
                              <Check className="mr-1 h-4 w-4" />
                              通过
                            </>
                          )}
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleReject(task.id)}
                          disabled={processingId === task.id}
                        >
                          {processingId === task.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <>
                              <X className="mr-1 h-4 w-4" />
                              驳回
                            </>
                          )}
                        </Button>
                      </div>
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
