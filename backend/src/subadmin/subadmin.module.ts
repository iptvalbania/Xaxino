import { Module } from '@nestjs/common';
import { SubAdminService } from './subadmin.service';
import { SubAdminController } from './subadmin.controller';
import { UsersModule } from '../users/users.module';
import { WalletModule } from '../wallet/wallet.module';

@Module({
  imports: [UsersModule, WalletModule],
  providers: [SubAdminService],
  controllers: [SubAdminController],
})
export class SubAdminModule {}
