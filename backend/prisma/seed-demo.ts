/**
 * Loads realistic sample organizations (Indian companies in IT services, retail, healthcare and
 * finance) so every screen of the app can be explored with believable data.
 *
 *   npm run db:seed:demo
 *
 * - Idempotent per organization: one that already exists is skipped, the others are loaded.
 * - Isolated: it only ever creates rows that belong to the sample organizations. No other organization
 *   (and no platform-level account) is touched.
 * - Refuses to run when NODE_ENV=production.
 * - Each organization is written in ONE transaction, so a failure leaves nothing half-seeded.
 *
 * The data lives in prisma/sample/*.ts (one file per company); the loader is prisma/sample/engine.ts.
 */
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/common/password';
import { env } from '../src/config/env';
import { dataset as bharat } from './sample/bharat-tech';
import { emailOf, loadDataset, OrgDataset } from './sample/engine';
import { dataset as gangotri } from './sample/gangotri-finserv';
import { dataset as kaveri } from './sample/kaveri-healthcare';
import { dataset as sahyadri } from './sample/sahyadri-retail';

/** Sample accounts only. This is sample data for a local development database, never real credentials. */
const SAMPLE_PASSWORD = 'Bharat@2026';

const DATASETS: OrgDataset[] = [bharat, sahyadri, kaveri, gangotri];

async function main() {
  if (env.NODE_ENV === 'production' || process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to load sample data when NODE_ENV=production.');
  }
  const prisma = new PrismaClient();
  try {
    const passwordHash = await hashPassword(SAMPLE_PASSWORD); // one hash is shared by all sample accounts
    for (const ds of DATASETS) {
      const r = await loadDataset(prisma, ds, passwordHash);
      if (r.status === 'exists') console.log(`- ${ds.name}: already loaded, skipped.`);
      else console.log(`- ${ds.name}: ${r.users} people, ${r.teams} teams, ${r.projects} projects, ${r.issues} tasks, ${r.comments} comments, ${r.notifications} notifications.`);
    }
    printCredentials();
  } finally {
    await prisma.$disconnect();
  }
}

function printCredentials() {
  console.log('\nSample organizations and their administrators (sample data for local development only):');
  for (const ds of DATASETS) {
    const admin = ds.users.find((u) => u.key === ds.adminKey)!;
    console.log(`  ${ds.name.padEnd(34)} admin: ${emailOf(ds, ds.adminKey)}  (${admin.name})`);
  }
  console.log('\nOther people sign in as firstname.lastname@<domain>; every sample account uses the same password.');
  console.log(`Password for all sample accounts: ${SAMPLE_PASSWORD}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
