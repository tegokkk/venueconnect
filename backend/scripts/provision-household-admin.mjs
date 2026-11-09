import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.ts';

const email = process.argv[2]?.trim().toLowerCase();
if (!email || !/^[^\s@]+@polinela\.ac\.id$/.test(email)) {
  throw new Error('Pass one verified @polinela.ac.id email address');
}
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const databaseSchema = new URL(process.env.DATABASE_URL).searchParams.get('schema') || 'public';
if (!/^[a-z][a-z0-9_]{0,62}$/i.test(databaseSchema)) throw new Error('Invalid database schema name');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL,
    options: `-c TimeZone=UTC -c search_path=${databaseSchema}` }, { schema: databaseSchema })
});
try {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, isActive: true, emailVerified: true } });
  if (!user?.isActive || !user.emailVerified) {
    throw new Error('The account must exist, be active, and have a verified email address');
  }
  await prisma.$transaction(async (tx) => {
    const role = await tx.role.upsert({
      where: { name: 'ADMIN' },
      create: { name: 'ADMIN', description: 'Pengelola Subbagian Rumah Tangga' },
      update: { description: 'Pengelola Subbagian Rumah Tangga' }
    });
    await tx.user.update({
      where: { id: user.id },
      data: { userType: 'INTERNAL', accountCategory: null, operatorUnit: 'SUBBAGIAN_RUMAH_TANGGA' }
    });
    await tx.userRole.deleteMany({ where: { userId: user.id } });
    await tx.userRole.create({ data: { userId: user.id, roleId: role.id } });
    await tx.authSession.deleteMany({ where: { userId: user.id } });
    await tx.auditEvent.create({
      data: { action: 'auth.household_admin_provisioned', entityType: 'User', entityId: user.id,
        metadata: { operatorUnit: 'SUBBAGIAN_RUMAH_TANGGA' } }
    });
  });
  console.log(`HOUSEHOLD_ADMIN_PROVISIONED userId=${user.id} sessionsRevoked=true`);
} finally {
  await prisma.$disconnect();
}
