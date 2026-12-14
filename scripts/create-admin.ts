/**
 * Create (or reset) an admin account.
 * Usage: npm run admin:create -- <email> <name> <password>
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

async function main() {
  const [email, name, password] = process.argv.slice(2);
  if (!email || !name || !password) {
    console.error('Usage: npm run admin:create -- <email> "<name>" <password>');
    process.exit(1);
  }
  if (password.length < 10) {
    console.error('Password must be at least 10 characters.');
    process.exit(1);
  }
  const db = new PrismaClient();
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await db.user.upsert({
    where: { email: email.toLowerCase() },
    update: { name, passwordHash, role: 'ADMIN', active: true, tokenVersion: { increment: 1 } },
    create: { email: email.toLowerCase(), name, passwordHash, role: 'ADMIN' },
  });
  console.log(`Admin ready: ${user.email} (id ${user.id})`);
  await db.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
