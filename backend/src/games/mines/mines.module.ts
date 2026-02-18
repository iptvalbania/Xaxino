import { Module } from '@nestjs/common';
import { MinesService } from './mines.service';
import { MinesController } from './mines.controller';
import { WalletModule } from '../../wallet/wallet.module';
import { ProvablyFairService } from '../../common/provably-fair.service';

@Module({
  imports: [WalletModule],
  providers: [MinesService, ProvablyFairService],
  controllers: [MinesController],
})
export class MinesModule {}
