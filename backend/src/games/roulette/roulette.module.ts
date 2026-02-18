import { Module } from '@nestjs/common';
import { RouletteService } from './roulette.service';
import { RouletteController } from './roulette.controller';
import { WalletModule } from '../../wallet/wallet.module';
import { ProvablyFairService } from '../../common/provably-fair.service';

@Module({
  imports: [WalletModule],
  providers: [RouletteService, ProvablyFairService],
  controllers: [RouletteController],
})
export class RouletteModule {}
