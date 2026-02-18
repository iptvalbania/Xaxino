import { Module } from '@nestjs/common';
import { DiceService } from './dice.service';
import { DiceController } from './dice.controller';
import { WalletModule } from '../../wallet/wallet.module';
import { ProvablyFairService } from '../../common/provably-fair.service';

@Module({
  imports: [WalletModule],
  providers: [DiceService, ProvablyFairService],
  controllers: [DiceController],
})
export class DiceModule {}
