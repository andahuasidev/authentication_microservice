import bcrypt from 'bcryptjs';
import { prisma } from '../config/database';
import { config } from '../config';

/**
 * Seeds the first ADMIN user from environment variables.
 * Safe to run on every startup – skips if admin already exists.
 */
export async function seedAdmin(): Promise<void> {
  if (!config.admin.email || !config.admin.password) return;

  const existing = await prisma.user.findUnique({ where: { email: config.admin.email } });
  if (existing) return;

  const passwordHash = await bcrypt.hash(config.admin.password, 12);
  await prisma.user.create({
    data: {
      email: config.admin.email,
      passwordHash,
      name: 'Admin',
      role: 'ADMIN',
    },
  });

  console.log(`[Seed] Admin user created: ${config.admin.email}`);
}
