import { Module } from '@nestjs/common';
import { SlotsService } from './slots.service';
import { SlotsController } from './slots.controller';
import { WalletModule } from '../../wallet/wallet.module';
import { ProvablyFairService } from '../../common/provably-fair.service';

@Module({
  imports: [WalletModule],
  providers: [SlotsService, ProvablyFairService],
  controllers: [SlotsController],
})
export class SlotsModule {}
