import { PrismaClient, UserRole } from "@prisma/client"
import bcrypt from "bcryptjs"

const prisma = new PrismaClient()

async function main() {
  console.log("开始 seed 数据库...")

  const passwordHash = await bcrypt.hash("password", 10)

  const manager = await prisma.user.upsert({
    where: { email: "manager@example.com" },
    update: {},
    create: {
      email: "manager@example.com",
      password: passwordHash,
      name: "张主管",
      role: UserRole.manager,
      department: "技术部",
    },
  })

  console.log(`创建/更新主管账号: ${manager.email}`)

  const employee = await prisma.user.upsert({
    where: { email: "employee@example.com" },
    update: {},
    create: {
      email: "employee@example.com",
      password: passwordHash,
      name: "李员工",
      role: UserRole.employee,
      department: "技术部",
      managerId: manager.id,
    },
  })

  console.log(`创建/更新员工账号: ${employee.email}`)

  const auditor = await prisma.user.upsert({
    where: { email: "auditor@example.com" },
    update: {},
    create: {
      email: "auditor@example.com",
      password: passwordHash,
      name: "王审计",
      role: UserRole.auditor,
      department: "审计部",
    },
  })

  console.log(`创建/更新审计账号: ${auditor.email}`)

  const dataPlatform = await prisma.system.upsert({
    where: { code: "data_platform" },
    update: {},
    create: {
      name: "数据平台",
      code: "data_platform",
      description: "企业级数据分析与可视化平台",
    },
  })

  console.log(`创建/更新系统: ${dataPlatform.name}`)

  const crmSystem = await prisma.system.upsert({
    where: { code: "crm" },
    update: {},
    create: {
      name: "CRM系统",
      code: "crm",
      description: "客户关系管理系统",
    },
  })

  console.log(`创建/更新系统: ${crmSystem.name}`)

  const erpSystem = await prisma.system.upsert({
    where: { code: "erp" },
    update: {},
    create: {
      name: "ERP系统",
      code: "erp",
      description: "企业资源计划系统",
    },
  })

  console.log(`创建/更新系统: ${erpSystem.name}`)

  const dataReadonly = await prisma.permissionItem.upsert({
    where: {
      code_systemId: {
        code: "data_readonly",
        systemId: dataPlatform.id,
      },
    },
    update: {},
    create: {
      name: "数据平台只读",
      code: "data_readonly",
      description: "数据平台只读访问权限，可以查看报表和数据",
      systemId: dataPlatform.id,
    },
  })

  console.log(`创建/更新权限: ${dataReadonly.name}`)

  const dataAdmin = await prisma.permissionItem.upsert({
    where: {
      code_systemId: {
        code: "data_admin",
        systemId: dataPlatform.id,
      },
    },
    update: {},
    create: {
      name: "数据平台管理员",
      code: "data_admin",
      description: "数据平台完整管理权限，可以管理用户和数据",
      systemId: dataPlatform.id,
    },
  })

  console.log(`创建/更新权限: ${dataAdmin.name}`)

  const crmReadonly = await prisma.permissionItem.upsert({
    where: {
      code_systemId: {
        code: "crm_readonly",
        systemId: crmSystem.id,
      },
    },
    update: {},
    create: {
      name: "CRM只读",
      code: "crm_readonly",
      description: "CRM系统只读访问权限",
      systemId: crmSystem.id,
    },
  })

  console.log(`创建/更新权限: ${crmReadonly.name}`)

  const crmSales = await prisma.permissionItem.upsert({
    where: {
      code_systemId: {
        code: "crm_sales",
        systemId: crmSystem.id,
      },
    },
    update: {},
    create: {
      name: "CRM销售操作",
      code: "crm_sales",
      description: "CRM系统销售操作权限",
      systemId: crmSystem.id,
    },
  })

  console.log(`创建/更新权限: ${crmSales.name}`)

  const erpFinance = await prisma.permissionItem.upsert({
    where: {
      code_systemId: {
        code: "erp_finance",
        systemId: erpSystem.id,
      },
    },
    update: {},
    create: {
      name: "ERP财务权限",
      code: "erp_finance",
      description: "ERP系统财务模块访问权限",
      systemId: erpSystem.id,
    },
  })

  console.log(`创建/更新权限: ${erpFinance.name}`)

  console.log("")
  console.log("Seed 完成！")
  console.log("")
  console.log("测试账号：")
  console.log("")
  console.log("员工账号:")
  console.log("  邮箱: employee@example.com")
  console.log("  密码: password")
  console.log("  姓名: 李员工")
  console.log("  角色: employee")
  console.log("")
  console.log("主管账号:")
  console.log("  邮箱: manager@example.com")
  console.log("  密码: password")
  console.log("  姓名: 张主管")
  console.log("  角色: manager")
  console.log("")
  console.log("审计账号:")
  console.log("  邮箱: auditor@example.com")
  console.log("  密码: password")
  console.log("  姓名: 王审计")
  console.log("  角色: auditor")
  console.log("")
  console.log("可用权限:")
  console.log("  - 数据平台只读 (data_readonly)")
  console.log("  - 数据平台管理员 (data_admin)")
  console.log("  - CRM只读 (crm_readonly)")
  console.log("  - CRM销售操作 (crm_sales)")
  console.log("  - ERP财务权限 (erp_finance)")
}

main()
  .then(async () => {
    await prisma.$disconnect()
  })
  .catch(async (e) => {
    console.error(e)
    await prisma.$disconnect()
    process.exit(1)
  })
