import { execSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';
import { prepareEnv, TEST_SCHEMA } from './test-env';

/**
 * Recreates the isolated test schema from the real migrations (including the audit-log trigger)
 * once per run. Only the `pf_test` schema is ever dropped.
 */
export default async function globalSetup() {
  const { url } = prepareEnv();
  // Safety net: whatever the URL says, the schema we are about to DROP must be the isolated test schema.
  const parsed = new URL(url);
  const schema = parsed.searchParams.get('schema');
  if (schema !== TEST_SCHEMA) {
    throw new Error(`Refusing to run: expected the isolated "${TEST_SCHEMA}" schema but the connection uses "${schema}"`);
  }
  // Second safety net: only ever touch a database that is clearly this project's, never e.g. "postgres" or another app's DB.
  const database = decodeURIComponent(parsed.pathname.replace(/^\//, ''));
  if (!/projectflow/i.test(database) && process.env.ALLOW_ANY_TEST_DATABASE !== 'true') {
    throw new Error(`Refusing to run the API tests against database "${database}": its name must contain "projectflow". Check DATABASE_URL in backend/.env.`);
  }

  const client = new PrismaClient({ datasources: { db: { url } } });
  try {
    await client.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${TEST_SCHEMA}" CASCADE`);
    await client.$executeRawUnsafe(`CREATE SCHEMA "${TEST_SCHEMA}"`);
  } finally {
    await client.$disconnect();
  }
  execSync('npx prisma migrate deploy', { stdio: 'inherit', env: { ...process.env, DATABASE_URL: url } });
}
