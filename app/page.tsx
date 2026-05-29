import { getSystemsWithPermissions } from "@/lib/actions"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Lock, Shield } from "lucide-react"
import Link from "next/link"

export const dynamic = "force-dynamic"

async function PermissionCatalogPage() {
  const systems = await getSystemsWithPermissions()

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">权限目录</h1>
        <p className="text-muted-foreground">
          浏览所有可用的系统权限，选择需要的权限进行申请
        </p>
      </div>

      {systems.length === 0 ? (
        <Card>
          <CardContent className="py-8">
            <p className="text-center text-muted-foreground">
              暂无可用的系统权限
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6">
          {systems.map((system) => (
            <Card key={system.id}>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <Shield className="h-6 w-6 text-primary" />
                  <div>
                    <CardTitle className="text-xl">{system.name}</CardTitle>
                    <CardDescription>
                      {system.code} - {system.description || "暂无描述"}
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {system.permissions.length === 0 ? (
                    <p className="text-muted-foreground col-span-full">
                      该系统暂无可用权限项
                    </p>
                  ) : (
                    system.permissions.map((permission) => (
                      <div
                        key={permission.id}
                        className="flex items-start justify-between p-4 border rounded-lg bg-card"
                      >
                        <div className="flex items-start gap-3">
                          <Lock className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                          <div>
                            <div className="font-medium">{permission.name}</div>
                            <div className="text-sm text-muted-foreground">
                              {permission.code}
                            </div>
                            {permission.description && (
                              <div className="text-sm text-muted-foreground mt-1">
                                {permission.description}
                              </div>
                            )}
                          </div>
                        </div>
                        <Link href={`/apply/${permission.id}`}>
                          <Button size="sm" variant="outline">
                            申请
                          </Button>
                        </Link>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

export default PermissionCatalogPage
