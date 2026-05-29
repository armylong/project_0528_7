#!/bin/sh

set -e

echo "[Startup] 启动权限管理平台..."

echo "[Startup] 等待数据库连接..."

MAX_RETRIES=30
RETRY_COUNT=0

while [ $RETRY_COUNT -lt $MAX_RETRIES ]; do
  if npx prisma db push --accept-data-loss --skip-generate 2>&1; then
    echo "[Startup] 数据库连接成功！"
    break
  else
    RETRY_COUNT=$((RETRY_COUNT + 1))
    echo "[Startup] 数据库连接失败，重试 $RETRY_COUNT/$MAX_RETRIES..."
    sleep 3
  fi
done

if [ $RETRY_COUNT -ge $MAX_RETRIES ]; then
  echo "[Startup] 错误：无法连接到数据库，超过最大重试次数"
  exit 1
fi

echo "[Startup] 生成 Prisma Client..."
npx prisma generate

echo "[Startup] 同步数据库结构..."
npx prisma db push --accept-data-loss

echo "[Startup] 运行 Seed 数据（使用 upsert，可重复执行）..."
npx prisma db seed

echo ""
echo "[Startup] ==============================================="
echo "[Startup] 数据库初始化完成！"
echo "[Startup] "
echo "[Startup] 测试账号："
echo "[Startup]   员工: employee@example.com / password"
echo "[Startup]   主管: manager@example.com / password"
echo "[Startup]   审计: auditor@example.com / password"
echo "[Startup] "
echo "[Startup] 访问地址: http://localhost:3000"
echo "[Startup] ==============================================="
echo ""

echo "[Startup] 启动 Next.js 开发服务器..."
exec npm run dev
