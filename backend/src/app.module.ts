import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { WalletModule } from './wallet/wallet.module';
import { AdminModule } from './admin/admin.module';
import { SubAdminModule } from './subadmin/subadmin.module';
import { DiceModule } from './games/dice/dice.module';
import { CrashModule } from './games/crash/crash.module';
import { MinesModule } from './games/mines/mines.module';
import { RouletteModule } from './games/roulette/roulette.module';
import { BlackjackModule } from './games/blackjack/blackjack.module';
import { SlotsModule } from './games/slots/slots.module';

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
    PrismaModule,
    RedisModule,
    AuthModule,
    UsersModule,
    WalletModule,
    AdminModule,
    SubAdminModule,
    DiceModule,
    CrashModule,
    MinesModule,
    RouletteModule,
    BlackjackModule,
    SlotsModule,
  ],
})
export class AppModule {}
