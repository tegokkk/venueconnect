import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.ts';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required in .env');

const databaseUrl = new URL(process.env.DATABASE_URL);
if (process.env.NODE_ENV === 'production' || !['localhost', '127.0.0.1', '[::1]'].includes(databaseUrl.hostname)) {
  throw new Error('Demo accounts can only be seeded into a local development database.');
}
const databaseSchema = databaseUrl.searchParams.get('schema') || 'public';
const adapter = new PrismaPg(
  {
    connectionString: process.env.DATABASE_URL,
    options: `-c TimeZone=UTC -c search_path=${databaseSchema}`
  },
  { schema: databaseSchema }
);
const prisma = new PrismaClient({ adapter });

/**
 * Daftar Akun Resmi Berdasarkan UML Proposal VenueConnect Polinela (Tabel 8, 9, 10, 11):
 * 1. Sivitas Akademika (Mahasiswa, Dosen, dan Teknisi)
 * 2. Masyarakat Umum
 * 3. Pengelola (Rumah Tangga)
 * 4. BLU (Badan Layanan Umum)
 * 5. Penjaga Gedung
 */
const UML_ACCOUNTS = [
  {
    email: 'admin@polinela.ac.id',
    name: 'Pengelola (Rumah Tangga)',
    password: 'AdminPolinela2026!',
    userType: 'INTERNAL',
    accountCategory: null,
    operatorUnit: 'SUBBAGIAN_RUMAH_TANGGA',
    roles: ['ADMIN', 'APPROVER']
  },
  {
    email: 'blu@polinela.ac.id',
    name: 'BLU (Badan Layanan Umum)',
    password: 'BluPolinela2026!',
    userType: 'INTERNAL',
    accountCategory: null,
    operatorUnit: 'BLU_POLINELA',
    roles: ['PAYMENT_VERIFIER']
  },
  {
    email: 'penjaga@polinela.ac.id',
    name: 'Penjaga Gedung',
    password: 'PenjagaPolinela2026!',
    userType: 'INTERNAL',
    accountCategory: null,
    operatorUnit: 'PENJAGA_GEDUNG',
    roles: ['BUILDING_OFFICER']
  },
  {
    email: 'mahasiswa@students.polinela.ac.id',
    name: 'Sivitas Akademika (Mahasiswa)',
    password: 'Mahasiswa2026!',
    userType: 'INTERNAL',
    accountCategory: 'MAHASISWA',
    operatorUnit: null,
    roles: ['MEMBER']
  },
  {
    email: 'sivitas@polinela.ac.id',
    name: 'Sivitas Akademika (Dosen dan Teknisi)',
    password: 'SivitasPolinela2026!',
    userType: 'INTERNAL',
    accountCategory: 'DOSEN_PEGAWAI',
    operatorUnit: null,
    roles: ['MEMBER']
  },
  {
    email: 'umum@gmail.com',
    name: 'Masyarakat Umum',
    password: 'UmumPolinela2026!',
    userType: 'EXTERNAL',
    accountCategory: 'UMUM',
    operatorUnit: null,
    roles: ['MEMBER']
  }
];

const ROLE_DESCRIPTIONS = {
  ADMIN: 'Pengelola (Rumah Tangga)',
  APPROVER: 'Kewenangan Persetujuan Pengelola Rumah Tangga',
  PAYMENT_VERIFIER: 'BLU (Badan Layanan Umum)',
  BUILDING_OFFICER: 'Penjaga Gedung (Pemegang Kunci)',
  MEMBER: 'Pemohon (Sivitas Akademika & Masyarakat Umum)'
};

async function seed() {
  console.log('--- Mulai Sinkronisasi Akun Berdasarkan UML Proposal ---');

  // 1. Pastikan seluruh Role tersedia
  const roleMap = {};
  for (const [roleName, description] of Object.entries(ROLE_DESCRIPTIONS)) {
    const role = await prisma.role.upsert({
      where: { name: roleName },
      update: { description },
      create: { name: roleName, description }
    });
    roleMap[roleName] = role.id;
  }

  // 2. Upsert seluruh akun UML
  const createdUsersByEmail = {};
  for (const account of UML_ACCOUNTS) {
    const hashedPassword = await hashPassword(account.password);

    const user = await prisma.user.upsert({
      where: { email: account.email },
      update: {
        name: account.name,
        userType: account.userType,
        accountCategory: account.accountCategory,
        operatorUnit: account.operatorUnit,
        emailVerified: true,
        isActive: true
      },
      create: {
        email: account.email,
        name: account.name,
        userType: account.userType,
        accountCategory: account.accountCategory,
        operatorUnit: account.operatorUnit,
        emailVerified: true,
        isActive: true
      }
    });

    createdUsersByEmail[account.email] = user;

    // Sinkronkan UserRole (hapus role yang tidak sesuai, pasang role yang sesuai)
    await prisma.userRole.deleteMany({
      where: {
        userId: user.id,
        roleId: { notIn: account.roles.map((r) => roleMap[r]) }
      }
    });

    for (const roleName of account.roles) {
      await prisma.userRole.upsert({
        where: {
          userId_roleId: {
            userId: user.id,
            roleId: roleMap[roleName]
          }
        },
        update: {},
        create: {
          userId: user.id,
          roleId: roleMap[roleName]
        }
      });
    }

    // Upsert AuthAccount (credential)
    const existingAuthAccount = await prisma.authAccount.findFirst({
      where: {
        userId: user.id,
        providerId: 'credential'
      }
    });

    if (existingAuthAccount) {
      await prisma.authAccount.update({
        where: { id: existingAuthAccount.id },
        data: {
          accountId: user.id,
          password: hashedPassword,
          updatedAt: new Date()
        }
      });
    } else {
      await prisma.authAccount.create({
        data: {
          id: randomUUID(),
          userId: user.id,
          accountId: user.id,
          providerId: 'credential',
          password: hashedPassword,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      });
    }

    console.log(`[READY] ${account.name} -> ${account.email} (${account.roles.join(', ')})`);
  }

  // 3. Berikan BuildingAssignment ke seluruh gedung aktif untuk Penjaga Gedung & Pengelola Rumah Tangga
  const activeBuildings = await prisma.building.findMany({
    where: { isActive: true },
    select: { id: true }
  });
  const penjagaUser = createdUsersByEmail['penjaga@polinela.ac.id'];
  const adminUser = createdUsersByEmail['admin@polinela.ac.id'];

  for (const building of activeBuildings) {
    await prisma.buildingAssignment.upsert({
      where: {
        userId_buildingId_role: {
          userId: penjagaUser.id,
          buildingId: building.id,
          role: 'BUILDING_OFFICER'
        }
      },
      update: {},
      create: {
        userId: penjagaUser.id,
        buildingId: building.id,
        role: 'BUILDING_OFFICER'
      }
    });
    await prisma.buildingAssignment.upsert({
      where: {
        userId_buildingId_role: {
          userId: adminUser.id,
          buildingId: building.id,
          role: 'APPROVER'
        }
      },
      update: {},
      create: {
        userId: adminUser.id,
        buildingId: building.id,
        role: 'APPROVER'
      }
    });
  }

  // 4. Hapus seluruh akun yang TIDAK ADA di UML Proposal (setelah memindahkan relasi transaksi agar data tetap utuh)
  const allowedEmails = UML_ACCOUNTS.map((a) => a.email);
  const nonUmlUsers = await prisma.user.findMany({
    where: { email: { notIn: allowedEmails } }
  });

  const sivitasDosenUser = createdUsersByEmail['sivitas@polinela.ac.id'];
  const mahasiswaUser = createdUsersByEmail['mahasiswa@students.polinela.ac.id'];
  const umumUser = createdUsersByEmail['umum@gmail.com'];
  const bluUser = createdUsersByEmail['blu@polinela.ac.id'];

  for (const oldUser of nonUmlUsers) {
    // Tentukan target pengganti berdasarkan kategori/peran lama
    let targetRequesterId = umumUser.id;
    if (oldUser.accountCategory === 'DOSEN_PEGAWAI') {
      targetRequesterId = sivitasDosenUser.id;
    } else if (oldUser.accountCategory === 'MAHASISWA') {
      targetRequesterId = mahasiswaUser.id;
    }

    await prisma.$transaction(async (tx) => {
      // Pindahkan Booking & UploadedDocuments jika ada
      await tx.booking.updateMany({
        where: { requesterId: oldUser.id },
        data: { requesterId: targetRequesterId }
      });
      await tx.bookingDocument.updateMany({
        where: { uploadedById: oldUser.id },
        data: { uploadedById: targetRequesterId }
      });

      // Pindahkan UsageHandover ke Penjaga Gedung
      await tx.usageHandover.updateMany({
        where: { officerId: oldUser.id },
        data: { officerId: penjagaUser.id }
      });

      // Pindahkan ApprovalHistory, ApprovalStep, BuildingBlock, BookingStatusHistory, AuditEvent ke Pengelola Rumah Tangga
      await tx.approvalHistory.updateMany({
        where: { actorId: oldUser.id },
        data: { actorId: adminUser.id }
      });
      await tx.approvalStep.updateMany({
        where: { assigneeId: oldUser.id },
        data: { assigneeId: adminUser.id }
      });
      await tx.buildingBlock.updateMany({
        where: { createdById: oldUser.id },
        data: { createdById: adminUser.id }
      });
      await tx.bookingStatusHistory.updateMany({
        where: { actorId: oldUser.id },
        data: { actorId: adminUser.id }
      });
      await tx.auditEvent.updateMany({
        where: { actorId: oldUser.id },
        data: { actorId: adminUser.id }
      });

      // Pindahkan verifikasi pembayaran & tarif ke BLU
      await tx.payment.updateMany({
        where: { verifiedById: oldUser.id },
        data: { verifiedById: bluUser.id }
      });
      await tx.buildingRate.updateMany({
        where: { approvedById: oldUser.id },
        data: { approvedById: bluUser.id }
      });

      // Hapus user non-UML
      await tx.user.delete({
        where: { id: oldUser.id }
      });
    });

    console.log(`[DELETED NON-UML USER] ${oldUser.email} (${oldUser.name})`);
  }

  console.log('--- Selesai Sinkronisasi & Pembersihan User Sesuai UML ---');
}

seed()
  .catch((err) => {
    console.error('[ERROR] Gagal menyinkronkan akun:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
