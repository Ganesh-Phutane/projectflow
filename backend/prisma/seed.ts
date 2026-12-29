/**
 * Creates the platform-level Super Admin from SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD (backend/.env).
 * Safe to run repeatedly: an existing Super Admin is left untouched.
 *
 *   npm run db:seed
 */
import { PrismaClient, Role } from '@prisma/client';
import { hashPassword } from '../src/common/password';
import { env } from '../src/config/env';

async function main() {
  const email = env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const password = env.SUPER_ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error('Set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD (min 10 characters) in backend/.env first.');
  }
  const prisma = new PrismaClient();
  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      console.log(`Super Admin ${email} already exists (role ${existing.role}); nothing to do.`);
      return;
    }
    await prisma.user.create({
      data: { email, name: 'Platform Super Admin', role: Role.SUPER_ADMIN, organizationId: null, passwordHash: await hashPassword(password) },
    });
    console.log(`Created Super Admin ${email}. Sign in, then create your first organization.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
