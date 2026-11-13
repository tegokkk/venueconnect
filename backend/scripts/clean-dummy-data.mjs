import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.ts';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required in .env');
}

const databaseSchema = new URL(process.env.DATABASE_URL).searchParams.get('schema') || 'public';
const adapter = new PrismaPg(
  {
    connectionString: process.env.DATABASE_URL,
    options: `-c TimeZone=UTC -c search_path=${databaseSchema}`
  },
  { schema: databaseSchema }
);
const prisma = new PrismaClient({ adapter });

async function cleanDummyData() {
  console.log('--- Memeriksa jumlah data dummy sebelum pembersihan ---');
  const before = {
    bookings: await prisma.booking.count(),
    approvalSteps: await prisma.approvalStep.count(),
    approvalHistory: await prisma.approvalHistory.count(),
    payments: await prisma.payment.count(),
    usageHandovers: await prisma.usageHandover.count(),
    bookingDocuments: await prisma.bookingDocument.count(),
    bookingStatusHistory: await prisma.bookingStatusHistory.count(),
    buildingBlocks: await prisma.buildingBlock.count(),
    notifications: await prisma.notification.count(),
    auditEvents: await prisma.auditEvent.count(),
    websitePageViews: await prisma.websitePageView.count()
  };
  console.table(before);

  await prisma.$transaction(async (tx) => {
    await tx.approvalHistory.deleteMany({});
    await tx.approvalStep.deleteMany({});
    await tx.payment.deleteMany({});
    await tx.usageHandover.deleteMany({});
    await tx.bookingDocument.deleteMany({});
    await tx.bookingStatusHistory.deleteMany({});
    await tx.booking.deleteMany({});
    await tx.buildingBlock.deleteMany({});
    await tx.notification.deleteMany({});
    await tx.auditEvent.deleteMany({});
    await tx.websitePageView.deleteMany({});
  });

  // Bersihkan file dummy di storage/private jika ada
  const storageDir = path.resolve(process.cwd(), process.env.STORAGE_LOCAL_PATH || './storage/private');
  try {
    const entries = await fs.readdir(storageDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name === '.gitkeep') continue;
      await fs.rm(path.join(storageDir, entry.name), { recursive: true, force: true });
    }
    console.log(`[CLEANED] Direktori berkas lokal dibersihkan: ${storageDir}`);
  } catch {
    // Abaikan jika direktori belum dibuat
  }

  console.log('--- Jumlah data setelah pembersihan ---');
  const after = {
    bookings: await prisma.booking.count(),
    approvalSteps: await prisma.approvalStep.count(),
    approvalHistory: await prisma.approvalHistory.count(),
    payments: await prisma.payment.count(),
    usageHandovers: await prisma.usageHandover.count(),
    bookingDocuments: await prisma.bookingDocument.count(),
    bookingStatusHistory: await prisma.bookingStatusHistory.count(),
    buildingBlocks: await prisma.buildingBlock.count(),
    notifications: await prisma.notification.count(),
    auditEvents: await prisma.auditEvent.count(),
    websitePageViews: await prisma.websitePageView.count(),
    masterUsersUml: await prisma.user.count(),
    masterBuildings: await prisma.building.count(),
    masterRates: await prisma.buildingRate.count()
  };
  console.table(after);
  console.log('--- Selesai membersihkan seluruh data dummy pengajuan & transaksi ---');
}

cleanDummyData()
  .catch((err) => {
    console.error('[ERROR] Gagal membersihkan data dummy:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

