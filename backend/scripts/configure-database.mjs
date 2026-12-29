/**
 * One-time helper:  npm run db:configure
 *
 * Asks for the PostgreSQL connection details (the password is typed hidden), TESTS the connection,
 * and only if it works rewrites the DATABASE_URL line of backend/.env (URL-encoding the password
 * for you). Nothing else in .env is touched, the password is never printed, and the script only
 * ever connects to the one database you name.
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { PrismaClient } = require('@prisma/client');

const envPath = path.resolve(process.cwd(), '.env');
if (!fs.existsSync(envPath)) {
  console.error('Could not find .env here. Open a terminal in the backend folder (d:\\Gauri\\projectflow\\backend) and try again.');
  process.exit(1);
}
if (!process.stdin.isTTY) {
  console.error('This needs an interactive terminal (so the password can be typed hidden). Run it from a normal terminal window.');
  process.exit(1);
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = async (label, fallback) => ((await rl.question(`${label} [${fallback}]: `)).trim() || fallback);

function askHidden(prompt) {
  return new Promise((resolve) => {
    process.stdout.write(prompt);
    const { stdin } = process;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let buf = '';
    const onData = (chunk) => {
      for (const c of chunk) {
        if (c === '\r' || c === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off('data', onData);
          process.stdout.write('\n');
          return resolve(buf);
        }
        if (c === '\u0003') {
          process.stdout.write('\n');
          process.exit(130); // Ctrl+C
        }
        if (c === '\u007f' || c === '\b') buf = buf.slice(0, -1);
        else buf += c;
      }
    };
    stdin.on('data', onData);
  });
}

console.log('\nProjectFlow database setup. Press Enter to accept the value in [brackets].\n');
const host = await ask('Host', 'localhost');
const port = await ask('Port', '5432');
const user = await ask('PostgreSQL user', 'postgres');
const database = await ask('Database name', 'projectflow');
rl.close();
const password = await askHidden(`Password for "${user}" (typing is hidden): `);

const url = `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${encodeURIComponent(database)}?schema=public`;

console.log('\nTesting the connection...');
const prisma = new PrismaClient({ datasources: { db: { url } }, log: [] });
try {
  const [row] = await prisma.$queryRaw`select current_database() as db, current_user as usr`;
  console.log(`Connected to database "${row.db}" as "${row.usr}".`);
} catch (e) {
  const code = e?.code ?? '';
  const hint =
    code === 'P1000' ? 'The user name or password is wrong.'
    : code === 'P1003' ? `The database "${database}" does not exist yet. Create it in DBeaver first.`
    : code === 'P1001' ? `PostgreSQL is not reachable at ${host}:${port}. Is the PostgreSQL service running?`
    : 'See the code above.';
  console.error(`\nCould not connect (${code || 'error'}). ${hint}\n.env was NOT changed. Run the command again to retry.`);
  await prisma.$disconnect();
  process.exit(1);
}
await prisma.$disconnect();

const original = fs.readFileSync(envPath, 'utf8');
const line = `DATABASE_URL="${url}"`;
const updated = /^DATABASE_URL=.*$/m.test(original) ? original.replace(/^DATABASE_URL=.*$/m, () => line) : `${line}\n${original}`;
fs.writeFileSync(envPath, updated);
console.log('\nDone. The DATABASE_URL line in .env has been updated (nothing else was changed).');
console.log('You can close this window and tell Claude: "done".');
