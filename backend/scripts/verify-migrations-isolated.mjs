import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { Client } from 'pg';
import { fileURLToPath } from 'node:url';

if (!process.env.DATABASE_URL) process.loadEnvFile('.env');
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');

const schema = `codex_verify_${randomBytes(6).toString('hex')}`;
const baseUrl = new URL(process.env.DATABASE_URL);
const testUrl = new URL(baseUrl);
testUrl.searchParams.set('schema', schema);
const client = new Client({ connectionString: baseUrl.toString() });

await client.connect();
let created = false;
try {
  await client.query(`CREATE SCHEMA "${schema}"`);
  created = true;
  const prismaCli = fileURLToPath(new URL('../node_modules/prisma/build/index.js', import.meta.url));
  const run = spawnSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, DATABASE_URL: testUrl.toString() },
    encoding: 'utf8', timeout: 180_000
  });
  if (run.status !== 0) {
    throw new Error(`Isolated migration failed (exit ${run.status ?? 'unknown'})`);
  }
  const required = ['Booking', 'AuthSession', 'AuthAccount', 'AuthVerification', 'AuthRateLimit', 'BuildingAssignment'];
  for (const table of required) {
    const result = await client.query('SELECT to_regclass($1) AS table_name', [`"${schema}"."${table}"`]);
    if (!result.rows[0]?.table_name) throw new Error(`Missing table after migration: ${table}`);
  }
  console.log(`ISOLATED_MIGRATIONS_OK schema=${schema} tables=${required.length}`);
} finally {
  if (created && /^codex_verify_[0-9a-f]{12}$/.test(schema)) {
    await client.query(`DROP SCHEMA "${schema}" CASCADE`);
  }
  await client.end();
}
