import { PrismaClient, Role, GameType } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Create Super Admin
  const hashedPassword = await bcrypt.hash('Admin@123456', 12);

  const superAdmin = await prisma.user.upsert({
    where: { email: 'superadmin@xaxino.com' },
    update: {},
    create: {
      email: 'superadmin@xaxino.com',
      username: 'superadmin',
      password: hashedPassword,
      role: Role.SUPER_ADMIN,
      balance: 999999,
    },
  });
  console.log('Super Admin created:', superAdmin.email);

  // Seed game configs
  const games = [
    { game: GameType.DICE, rtp: 99.0, minBet: 0.1, maxBet: 50000 },
    { game: GameType.CRASH, rtp: 97.0, minBet: 0.1, maxBet: 10000 },
    { game: GameType.MINES, rtp: 97.0, minBet: 0.1, maxBet: 5000 },
    { game: GameType.ROULETTE, rtp: 97.3, minBet: 0.5, maxBet: 10000 },
    { game: GameType.BLACKJACK, rtp: 99.5, minBet: 1, maxBet: 10000 },
    { game: GameType.SLOTS, rtp: 96.0, minBet: 0.1, maxBet: 500 },
  ];

  for (const g of games) {
    await prisma.gameConfig.upsert({
      where: { game: g.game },
      update: {},
      create: g,
    });
  }
  console.log('Game configs seeded');

  // Seed system config
  await prisma.systemConfig.upsert({
    where: { key: 'referral_commission_rate' },
    update: {},
    create: { key: 'referral_commission_rate', value: '5' },
  });

  console.log('Database seeded successfully!');
  console.log('Super Admin credentials:');
  console.log('  Email: superadmin@xaxino.com');
  console.log('  Password: Admin@123456');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
