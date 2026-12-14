'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db } from '@/lib/db';
import { createSession, destroySession, verifyPassword } from '@/lib/auth';
import { rateLimit } from '@/lib/rateLimit';

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(200),
  next: z.string().optional(),
});

export type LoginState = { error?: string };

// Pre-computed hash so unknown emails take as long as wrong passwords (no user enumeration).
const DUMMY_HASH = '$2a$12$UZCm5iPP1IQDke/0oocAS.MlMTuyJ771M.cj9.lIVThqeQvBVb.Qe';

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: 'Enter a valid email and password.' };
  const { email, password, next } = parsed.data;

  const ip = headers().get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
  const limited = rateLimit(`login:${ip}:${email}`, 5, 15 * 60 * 1000);
  if (!limited.ok) {
    const minutes = Math.ceil(limited.retryAfterMs / 60000);
    return { error: `Too many attempts. Try again in ${minutes} minute(s).` };
  }

  const user = await db.user.findUnique({ where: { email } });
  const valid = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid || !user.active) return { error: 'Incorrect email or password.' };

  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await createSession(user);

  // Only allow redirects back into the CMS (prevents open redirects).
  redirect(next && next.startsWith('/admin') && !next.startsWith('//') ? next : '/admin');
}

export async function logout() {
  destroySession();
  redirect('/admin/login');
}
