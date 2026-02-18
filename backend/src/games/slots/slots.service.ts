import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { WalletService } from '../../wallet/wallet.service';
import { ProvablyFairService } from '../../common/provably-fair.service';
import { TransactionType, GameType } from '@prisma/client';

const SYMBOLS = ['🍒', '🍋', '🍊', '🍇', '⭐', '💎', '7️⃣', '🎰'];
const SYMBOL_WEIGHTS = [30, 25, 20, 15, 5, 3, 1.5, 0.5];
const PAYLINES = [
  [0, 1, 2, 3, 4],
  [5, 6, 7, 8, 9],
  [10, 11, 12, 13, 14],
  [0, 6, 12, 8, 4],
  [10, 6, 2, 8, 14],
];

@Injectable()
export class SlotsService {
  constructor(
    private prisma: PrismaService,
    private wallet: WalletService,
    private provablyFair: ProvablyFairService,
  ) {}

  private getPayoutMultiplier(symbol: number, count: number): number {
    const payouts: Record<number, Record<number, number>> = {
      7: { 5: 500, 4: 100, 3: 25 },
      6: { 5: 100, 4: 25, 3: 10 },
      5: { 5: 50, 4: 15, 3: 5 },
      4: { 5: 25, 4: 8, 3: 3 },
      3: { 5: 15, 4: 5, 3: 2 },
      2: { 5: 10, 4: 4, 3: 2 },
      1: { 5: 8, 4: 3, 3: 1 },
      0: { 5: 5, 4: 2, 3: 1 },
    };
    return payouts[symbol]?.[count] || 0;
  }

  private generateReel(serverSeed: string, reelIndex: number, nonce: number): number {
    const hash = this.provablyFair.generateHash(serverSeed, `reel:${reelIndex}`, nonce);
    const float = this.provablyFair.hashToFloat(hash);
    let cumWeight = 0;
    const total = SYMBOL_WEIGHTS.reduce((a, b) => a + b, 0);
    const rand = float * total;
    for (let i = 0; i < SYMBOL_WEIGHTS.length; i++) {
      cumWeight += SYMBOL_WEIGHTS[i];
      if (rand < cumWeight) return i;
    }
    return 0;
  }

  private generateGrid(serverSeed: string, nonce: number): number[][] {
    const grid: number[][] = [];
    for (let row = 0; row < 3; row++) {
      const rowSymbols: number[] = [];
      for (let col = 0; col < 5; col++) {
        rowSymbols.push(this.generateReel(serverSeed, row * 5 + col, nonce));
      }
      grid.push(rowSymbols);
    }
    return grid;
  }

  private calculateWins(grid: number[][]): { paylineIndex: number; symbol: number; count: number; multiplier: number }[] {
    const flat = grid.flat();
    const wins: any[] = [];

    PAYLINES.forEach((payline, idx) => {
      const symbols = payline.map((pos) => flat[pos]);
      const first = symbols[0];
      let count = 1;
      for (let i = 1; i < symbols.length; i++) {
        if (symbols[i] === first) count++;
        else break;
      }
      if (count >= 3) {
        const multiplier = this.getPayoutMultiplier(first, count);
        if (multiplier > 0) {
          wins.push({ paylineIndex: idx, symbol: first, count, multiplier });
        }
      }
    });

    return wins;
  }

  async spin(userId: string, betAmount: number, clientSeed: string) {
    const config = await this.prisma.gameConfig.findUnique({ where: { game: GameType.SLOTS } });
    if (!config?.isEnabled) throw new BadRequestException('Game is disabled');
    if (betAmount < config.minBet || betAmount > config.maxBet) {
      throw new BadRequestException(`Bet must be between ${config.minBet} and ${config.maxBet}`);
    }

    const nonce = await this.prisma.bet.count({ where: { userId } }) + 1;
    const serverSeed = this.provablyFair.generateServerSeed();
    const grid = this.generateGrid(serverSeed, nonce);
    const wins = this.calculateWins(grid);

    const totalMultiplier = wins.reduce((sum, w) => sum + w.multiplier, 0);
    const winAmount = parseFloat((betAmount * totalMultiplier).toFixed(2));

    await this.wallet.debit(userId, betAmount, TransactionType.BET, 'Slots spin');
    if (winAmount > 0) {
      await this.wallet.credit(userId, winAmount, TransactionType.WIN, `Slots win ${totalMultiplier}x`);
    }

    await this.prisma.bet.create({
      data: {
        userId,
        game: GameType.SLOTS,
        betAmount,
        winAmount,
        multiplier: totalMultiplier,
        profit: winAmount - betAmount,
        isWin: winAmount > 0,
        serverSeed,
        clientSeed,
        nonce,
        hash: this.provablyFair.generateHash(serverSeed, clientSeed, nonce),
        gameData: { grid, wins, symbols: SYMBOLS },
      },
    });

    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { balance: true } });

    return {
      grid,
      symbols: SYMBOLS,
      wins,
      totalMultiplier,
      betAmount,
      winAmount,
      profit: winAmount - betAmount,
      serverSeedHash: this.provablyFair.hashServerSeed(serverSeed),
      balance: user?.balance || 0,
    };
  }
}
