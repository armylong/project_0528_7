import { NextResponse } from "next/server"
import prisma from "@/lib/db"

export async function GET() {
  try {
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

    return NextResponse.json(systems)
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "内部错误" },
      { status: 500 }
    )
  }
}
