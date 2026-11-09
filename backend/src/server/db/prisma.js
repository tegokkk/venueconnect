import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.ts';

const globalForPrisma = globalThis;

// Prisma's pg adapter normalizes timestamptz text as UTC. Require a UTC
// PostgreSQL session so inserted and returned instants keep their true offset.
const databaseSchema = process.env.DATABASE_URL
  ? new URL(process.env.DATABASE_URL).searchParams.get('schema')
  : null;
if (databaseSchema && !/^[a-z][a-z0-9_]{0,62}$/i.test(databaseSchema)) {
  throw new Error('Invalid database schema name');
}
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  options: `-c TimeZone=UTC${databaseSchema ? ` -c search_path=${databaseSchema}` : ''}`
}, { schema: databaseSchema || 'public' });

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
