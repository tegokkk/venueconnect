import { randomBytes } from 'node:crypto';
import { Client } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.ts';

if (!process.env.DATABASE_URL) process.loadEnvFile('.env');
const schema = `codex_verify_${randomBytes(6).toString('hex')}`;
const url = new URL(process.env.DATABASE_URL);
const admin = new Client({ connectionString: url.toString() });
await admin.connect();
try {
  await admin.query(`CREATE SCHEMA "${schema}"`);
  const testUrl = new URL(url);
  testUrl.searchParams.set('schema', schema);
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: testUrl.toString(), options: `-c TimeZone=UTC -c search_path=${schema}` }, { schema }) });
  try {
    const rows = await prisma.$queryRawUnsafe('SELECT current_schema() AS schema');
    if (rows[0]?.schema !== schema) throw new Error(`Unexpected Prisma schema: ${rows[0]?.schema}`);
    console.log(`ISOLATED_SCHEMA_ROUTING_OK schema=${schema}`);
  } finally {
    await prisma.$disconnect();
  }
} finally {
  await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
  await admin.end();
}
