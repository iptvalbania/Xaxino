import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { WalletService } from '../../wallet/wallet.service';
import { ProvablyFairService } from '../../common/provably-fair.service';
import { TransactionType, GameType } from '@prisma/client';

type BetType = 'straight' | 'red' | 'black' | 'odd' | 'even' | 'low' | 'high' | 'dozen' | 'column';

const RED_NUMBERS = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];

interface RouletteBet {
  type: BetType;
  value?: number;
  amount: number;
}

@Injectable()
export class RouletteService {
  constructor(
    private prisma: PrismaService,
    private wallet: WalletService,
    private provablyFair: ProvablyFairService,
  ) {}

  private getMultiplier(betType: BetType, value: number | undefined): number {
    const multipliers: Record<BetType, number> = {
      straight: 36,
      red: 2,
      black: 2,
      odd: 2,
      even: 2,
      low: 2,
      high: 2,
      dozen: 3,
      column: 3,
    };
    return multipliers[betType] || 1;
  }

  private isWin(betType: BetType, betValue: number | undefined, result: number): boolean {
    switch (betType) {
      case 'straight': return betValue === result;
      case 'red': return RED_NUMBERS.includes(result);
      case 'black': return result > 0 && !RED_NUMBERS.includes(result);
      case 'odd': return result > 0 && result % 2 !== 0;
      case 'even': return result > 0 && result % 2 === 0;
      case 'low': return result >= 1 && result <= 18;
      case 'high': return result >= 19 && result <= 36;
      case 'dozen':
        if (betValue === 1) return result >= 1 && result <= 12;
        if (betValue === 2) return result >= 13 && result <= 24;
        return result >= 25 && result <= 36;
      case 'column':
        if (betValue === 1) return result % 3 === 1;
        if (betValue === 2) return result % 3 === 2;
        return result % 3 === 0 && result !== 0;
      default: return false;
    }
  }

  async spin(userId: string, bets: RouletteBet[], clientSeed: string) {
    if (!bets || bets.length === 0) throw new BadRequestException('No bets placed');

    const config = await this.prisma.gameConfig.findUnique({ where: { game: GameType.ROULETTE } });
    if (!config?.isEnabled) throw new BadRequestException('Game is disabled');

    const totalBet = bets.reduce((sum, b) => sum + b.amount, 0);
    if (totalBet < config.minBet || totalBet > config.maxBet) {
      throw new BadRequestException(`Total bet must be between ${config.minBet} and ${config.maxBet}`);
    }

    const nonce = await this.prisma.bet.count({ where: { userId } }) + 1;
    const serverSeed = this.provablyFair.generateServerSeed();
    const result = this.provablyFair.generateRouletteResult(serverSeed, clientSeed, nonce);

    // Debit total bet
    await this.wallet.debit(userId, totalBet, TransactionType.BET, 'Roulette spin');

    let totalWin = 0;
    const betResults = bets.map((bet) => {
      const win = this.isWin(bet.type, bet.value, result);
      const winAmount = win ? parseFloat((bet.amount * this.getMultiplier(bet.type, bet.value)).toFixed(2)) : 0;
      totalWin += winAmount;
      return { ...bet, win, winAmount, multiplier: this.getMultiplier(bet.type, bet.value) };
    });

    if (totalWin > 0) {
      await this.wallet.credit(userId, totalWin, TransactionType.WIN, `Roulette win`);
    }

    await this.prisma.bet.create({
      data: {
        userId,
        game: GameType.ROULETTE,
        betAmount: totalBet,
        winAmount: totalWin,
        multiplier: totalWin / totalBet,
        profit: totalWin - totalBet,
        isWin: totalWin > 0,
        serverSeed,
        clientSeed,
        nonce,
        hash: this.provablyFair.generateHash(serverSeed, clientSeed, nonce),
        gameData: { result, bets: betResults },
      },
    });

    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { balance: true } });

    return {
      result,
      betResults,
      totalBet,
      totalWin,
      profit: totalWin - totalBet,
      serverSeedHash: this.provablyFair.hashServerSeed(serverSeed),
      balance: user?.balance || 0,
    };
  }
}
