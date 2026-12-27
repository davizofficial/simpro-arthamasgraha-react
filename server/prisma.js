import { PrismaClient } from '@prisma/client';

let prismaInstance = null;

export function getPrismaClient() {
  if (!process.env.DATABASE_URL) {
    return null;
  }
  if (!prismaInstance) {
    prismaInstance = new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    });
  }
  return prismaInstance;
}

export async function checkPrismaHealth() {
  const prisma = getPrismaClient();
  if (!prisma) {
    return { enabled: false, status: 'sqlite-fallback' };
  }
  await prisma.$queryRaw`SELECT 1`;
  const [projectsCount, usersCount] = await Promise.all([
    prisma.project.count(),
    prisma.user.count(),
  ]);
  return {
    enabled: true,
    status: 'connected',
    provider: 'postgresql',
    projectsCount,
    usersCount,
  };
}

/**
 * Mengambil ringkasan konteks proyek, keuangan, dan logistik via Prisma ORM
 * untuk kebutuhan prompt LLM (Groq AI).
 */
export async function fetchAiContextFromPrisma(prisma, projectId = null) {
  const projectWhere = projectId ? { id: Number(projectId) } : {};
  const [projects, recentTransactions, pendingRequests, pendingSurveys] = await Promise.all([
    prisma.project.findMany({
      where: projectWhere,
      orderBy: { id: 'asc' },
      take: 15,
      select: {
        id: true,
        projectCode: true,
        name: true,
        location: true,
        clientName: true,
        budget: true,
        spent: true,
        progress: true,
        targetProgress: true,
        status: true,
      },
    }),
    prisma.projectTransaction.findMany({
      where: projectId ? { projectId: Number(projectId) } : {},
      orderBy: { id: 'desc' },
      take: 10,
      select: {
        projectName: true,
        category: true,
        description: true,
        amount: true,
        type: true,
        date: true,
      },
    }),
    prisma.materialRequest.findMany({
      where: { status: 'pending', ...(projectId ? { projectId: Number(projectId) } : {}) },
      take: 10,
      select: {
        projectName: true,
        materialName: true,
        quantity: true,
        materialUnit: true,
        totalPrice: true,
      },
    }),
    prisma.siteSurvey.findMany({
      where: { status: 'pending', ...(projectId ? { projectId: Number(projectId) } : {}) },
      take: 10,
      select: {
        projectName: true,
        userName: true,
        areaSize: true,
        date: true,
      },
    }),
  ]);

  return { projects, recentTransactions, pendingRequests, pendingSurveys };
}
