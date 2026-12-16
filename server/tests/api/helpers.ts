import request from 'supertest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/prisma.js';
import { assertSafeTestDatabaseUrl } from './setup.js';

export { assertSafeTestDatabaseUrl as assertSafeTestDatabase };

assertSafeTestDatabaseUrl();

export const app = createApp();

export async function resetDatabase(): Promise<void> {
  assertSafeTestDatabaseUrl();

  const rows = await prisma.$queryRaw<Array<{ db: string }>>`SELECT current_database() AS db`;
  const activeDb = rows[0]?.db ?? '';
  if (!activeDb.toLowerCase().includes('test')) {
    throw new Error(
      `API tests refused to wipe database "${activeDb}": active PostgreSQL database name must contain "test".`
    );
  }

  await prisma.settlement.deleteMany();
  await prisma.expenseSplit.deleteMany();
  await prisma.expensePayer.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.stop.deleteMany();
  await prisma.tripMember.deleteMany();
  await prisma.trip.deleteMany();
  await prisma.user.deleteMany();
}

export async function registerAndGetAgent(user: {
  name: string;
  email: string;
  password: string;
  upiId?: string;
}) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send(user);
  return { agent, res };
}
