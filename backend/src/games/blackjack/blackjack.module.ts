import { Module } from '@nestjs/common';
import { BlackjackService } from './blackjack.service';
import { BlackjackController } from './blackjack.controller';
import { WalletModule } from '../../wallet/wallet.module';
import { ProvablyFairService } from '../../common/provably-fair.service';

@Module({
  imports: [WalletModule],
  providers: [BlackjackService, ProvablyFairService],
  controllers: [BlackjackController],
})
export class BlackjackModule {}
