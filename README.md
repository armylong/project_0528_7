# 账号权限申请与到期回收平台 MVP

一个基于 Next.js 14 的企业级权限管理平台 MVP，实现了完整的权限申请、审批、授权和到期回收闭环。

## 技术栈

- **框架**: Next.js 14 (App Router)
- **语言**: TypeScript
- **UI**: shadcn/ui + Tailwind CSS
- **表单**: React Hook Form + Zod
- **ORM**: Prisma
- **数据库**: PostgreSQL
- **认证**: NextAuth.js
- **加密**: bcryptjs

## 核心功能

1. **权限目录**: 浏览所有可用的系统和权限项
2. **申请流程**: 员工申请权限，选择授权期限
3. **审批流程**: 主管审批/驳回申请，审批人不能审批自己的申请
4. **Mock授权**: 审批通过后自动执行Mock授权，写入日志
5. **到期回收**: 自动/手动扫描过期授权并回收
6. **审计查看**: 审计账号只读查看授权和日志

## 数据模型 (7张表)

| 表名 | 说明 |
|------|------|
| users | 用户表（员工/主管/审计） |
| systems | 系统表 |
| permission_items | 权限项表 |
| access_requests | 权限申请表 |
| approval_tasks | 审批任务表 |
| grants | 授权记录表 |
| provider_logs | Provider日志表 |

## 状态机

### 申请状态
- `pending_approval` - 待审批
- `approved` - 已批准
- `rejected` - 已拒绝
- `granted` - 已授权
- `recycled` - 已回收

状态流转: `pending_approval` → `approved`/`rejected` → `granted` (如果approved) → `recycled`

### 授权状态
- `active` - 有效
- `expired` - 已过期
- `recycled` - 已回收

## 快速启动

### 方式一: Docker Compose (推荐)

```bash
# 1. 克隆项目
cd next-prisma-mvp

# 2. 启动服务
docker-compose up -d

# 3. 等待数据库启动后，运行数据库迁移和seed
# 进入app容器
docker exec -it access_platform_app sh

# 在容器内运行
npx prisma db push
npx prisma db seed

# 或者在本机运行（需要先安装依赖）
npm install
npx prisma db push
npx prisma db seed

# 4. 访问应用
# 打开浏览器访问 http://localhost:3000
```

### 方式二: 本地开发

```bash
# 1. 安装依赖
npm install

# 2. 启动PostgreSQL (需要本地或Docker运行)
# 使用Docker:
docker run -d \
  --name postgres \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=access_platform \
  -p 5432:5432 \
  postgres:15-alpine

# 3. 配置环境变量 (已配置 .env)
# DATABASE_URL="postgresql://postgres:postgres@localhost:5432/access_platform?schema=public"

# 4. 运行数据库迁移
npx prisma db push

# 5. 运行Seed数据
npx prisma db seed

# 6. 启动开发服务器
npm run dev

# 7. 访问 http://localhost:3000
```

## 测试账号

Seed后会创建以下测试账号:

| 角色 | 邮箱 | 密码 | 说明 |
|------|------|------|------|
| 员工 | employee@example.com | password | 可申请权限、查看自己的申请 |
| 主管 | manager@example.com | password | 可审批申请、管理授权、触发扫描 |
| 审计 | auditor@example.com | password | 只读查看授权列表和日志 |

## 验收流程示例

### 场景: 员工申请"数据平台只读"权限

1. **员工申请**
   - 使用 `employee@example.com` 登录
   - 进入"权限目录"
   - 找到"数据平台" -> "数据平台只读"
   - 点击"申请"
   - 选择授权期限（如7天），填写申请原因
   - 提交申请

2. **主管审批**
   - 使用 `manager@example.com` 登录
   - 进入"主管审批"
   - 看到员工的申请待办
   - 点击"通过"（或"驳回"）

3. **Mock授权生效**
   - 审批通过后，系统自动执行Mock授权
   - 写入 `provider_logs` 表，记录授权操作

4. **验证授权**
   - 主管或审计进入"授权列表"
   - 可以看到新创建的授权记录
   - 查看"Provider日志"，可以看到授权日志

5. **设置过期并触发回收**
   - 方式1: 等待授权自然过期（取决于申请时选择的期限）
   - 方式2: 手动将数据库中的 `expires_at` 设为过去时间
   - 主管进入"授权列表"，点击"扫描过期授权"
   - 系统扫描过期授权，执行Mock回收
   - 授权状态变为"已回收"，申请状态变为"已回收"

6. **审计账号查看**
   - 使用 `auditor@example.com` 登录
   - 进入"授权列表"
   - 可以查看所有授权记录和Provider日志（只读）

## API 接口示例

### 认证

```bash
# 登录 (通过表单提交到 NextAuth)
POST /api/auth/callback/credentials
Content-Type: application/x-www-form-urlencoded

email=employee@example.com&password=password
```

### 权限目录

```bash
# 获取所有系统和权限项 (公开)
GET /api/permissions

# 响应示例:
[
  {
    "id": "cuid",
    "name": "数据平台",
    "code": "data_platform",
    "description": "企业级数据分析与可视化平台",
    "permissions": [
      {
        "id": "cuid",
        "name": "数据平台只读",
        "code": "data_readonly",
        "description": "数据平台只读访问权限"
      }
    ]
  }
]
```

### 授权列表

```bash
# 获取授权列表 (需要登录)
GET /api/grants
Authorization: Session Cookie

# 响应示例:
[
  {
    "id": "cuid",
    "userId": "cuid",
    "permissionId": "cuid",
    "grantedAt": "2024-01-01T00:00:00.000Z",
    "expiresAt": "2024-01-08T00:00:00.000Z",
    "status": "active",
    "user": { "name": "李员工" },
    "permission": {
      "name": "数据平台只读",
      "system": { "name": "数据平台" }
    }
  }
]
```

### Provider 日志

```bash
# 获取Provider日志 (需要登录)
GET /api/logs
Authorization: Session Cookie

# 响应示例:
[
  {
    "id": "cuid",
    "userId": "cuid",
    "permissionId": "cuid",
    "grantId": "cuid",
    "action": "grant",
    "externalId": "ext-123456-abcdef",
    "success": true,
    "createdAt": "2024-01-01T00:00:00.000Z"
  }
]
```

### 手动触发扫描

```bash
# 触发过期授权扫描 (需要主管角色)
POST /api/scan
Authorization: Session Cookie

# 响应示例:
{
  "total": 2,
  "successCount": 2,
  "results": [
    { "grantId": "cuid1", "success": true },
    { "grantId": "cuid2", "success": true }
  ]
}
```

## Server Actions (内部API)

以下Actions在页面中直接调用:

- `getSystemsWithPermissions()` - 获取权限目录
- `submitRequest(permissionId, reason, durationDays)` - 提交申请
- `withdrawRequest(requestId)` - 撤回申请
- `getMyRequests()` - 获取我的申请
- `getApprovalTasks()` - 获取审批待办
- `approveRequest(taskId, comment)` - 审批通过
- `rejectRequest(taskId, comment)` - 审批驳回
- `getGrants()` - 获取授权列表
- `scanExpiredGrants()` - 扫描过期授权
- `getProviderLogs(limit)` - 获取Provider日志

## Worker 脚本

```bash
# 启动后台Worker (每分钟扫描一次过期授权)
npm run worker

# 或使用 tsx 直接运行
npx tsx scripts/worker.ts
```

## 项目结构

```
next-prisma-mvp/
├── app/                          # Next.js App Router
│   ├── api/                      # API Routes
│   │   ├── auth/[...nextauth]/  # NextAuth 认证
│   │   ├── grants/               # 授权列表 API
│   │   ├── logs/                 # Provider 日志 API
│   │   ├── permissions/          # 权限目录 API
│   │   └── scan/                 # 扫描过期 API
│   ├── apply/[permissionId]/    # 申请表单页
│   ├── approvals/                # 主管审批页
│   ├── grants/                   # 授权列表页
│   ├── login/                    # 登录页
│   ├── requests/                 # 我的申请页
│   ├── globals.css               # 全局样式
│   ├── layout.tsx                # 根布局
│   └── page.tsx                  # 首页(权限目录)
├── components/                   # 组件
│   ├── ui/                       # shadcn/ui 基础组件
│   │   ├── alert.tsx
│   │   ├── badge.tsx
│   │   ├── button.tsx
│   │   ├── card.tsx
│   │   ├── form.tsx
│   │   ├── input.tsx
│   │   ├── label.tsx
│   │   ├── select.tsx
│   │   ├── table.tsx
│   │   └── textarea.tsx
│   ├── navbar.tsx                # 导航栏
│   └── session-provider.tsx      # Session Provider
├── lib/                          # 工具库
│   ├── actions.ts                # Server Actions
│   ├── auth.ts                   # NextAuth 配置
│   ├── db.ts                     # Prisma Client
│   ├── mock-access-provider.ts   # Mock 授权Provider
│   ├── state-machine.ts          # 状态机
│   └── utils.ts                  # 工具函数
├── prisma/                       # Prisma 配置
│   ├── schema.prisma             # 数据模型
│   └── seed.ts                   # Seed 数据
├── scripts/
│   └── worker.ts                 # 到期回收 Worker
├── types/
│   └── next-auth.d.ts            # NextAuth 类型扩展
├── docker-compose.yml            # Docker Compose 配置
├── Dockerfile                    # Docker 镜像构建
├── package.json
├── tailwind.config.js
└── tsconfig.json
```

## 企业级特性

### 1. 审批状态机

- 严格的状态流转验证
- 不允许非法状态转换
- 审批人不能审批自己的申请
- 使用数据库事务保证原子性

### 2. 到期回收

- 授权记录包含 `expires_at` 字段
- Worker 每分钟自动扫描过期授权
- 支持手动触发扫描（主管）
- 回收时调用 `MockAccessProvider.revoke()`
- 写入回收日志

## 业务规则

1. **审批限制**: 审批人不能审批自己的申请
2. **重复申请**: 同一用户不能同时拥有同一权限的多个有效授权
3. **过期处理**: 已过期授权不能续期，只能重新申请
4. **撤回限制**: 只能撤回"待审批"状态的申请
5. **审计只读**: 审计账号只能查看，不能操作

## 开发命令

```bash
# 安装依赖
npm install

# 开发模式
npm run dev

# 构建生产版本
npm run build

# 运行生产版本
npm run start

# 代码检查
npm run lint

# 数据库操作
npm run db:generate   # 生成 Prisma Client
npm run db:push       # 推送 Schema 到数据库
npm run db:seed       # 运行 Seed 数据

# 启动 Worker
npm run worker
```

## 注意事项

1. **Mock Provider**: 所有外部接口（邮件、LDAP、IAM）都使用 Mock 实现，真实环境需要替换
2. **密码安全**: 生产环境请使用强密码和 HTTPS
3. **JWT Secret**: 生产环境请更换 `NEXTAUTH_SECRET`
4. **数据库**: 生产环境请配置数据库连接池和备份策略
5. **Worker**: 生产环境建议使用定时任务（如 Kubernetes CronJob）替代本地 Worker

## 许可证

MIT License
