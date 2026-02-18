import { Module } from '@nestjs/common';
import { CrashService } from './crash.service';
import { CrashGateway } from './crash.gateway';
import { WalletModule } from '../../wallet/wallet.module';
import { ProvablyFairService } from '../../common/provably-fair.service';

@Module({
  imports: [WalletModule],
  providers: [CrashService, CrashGateway, ProvablyFairService],
  exports: [CrashService],
})
export class CrashModule {}
