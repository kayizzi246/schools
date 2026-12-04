export * from '@prisma/client';
import { PrismaClient } from '@prisma/client';

/** Create a Prisma client. Apps should create one per process. */
export function createPrismaClient(url?: string) {
  return new PrismaClient(url ? { datasources: { db: { url } } } : undefined);
}
