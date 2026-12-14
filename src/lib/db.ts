import { PrismaClient } from '@prisma/client';

/**
 * Single Prisma client instance.
 * In development, Next.js hot-reloads modules, so the client is cached on
 * globalThis to avoid exhausting MySQL connections.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db;
