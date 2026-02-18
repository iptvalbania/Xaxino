import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { WalletService } from '../../wallet/wallet.service';
import { ProvablyFairService } from '../../common/provably-fair.service';
import { TransactionType, GameType } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';

export interface DiceBetDto {
  betAmount: number;
  targetNumber: number;
  direction: 'over' | 'under';
  clientSeed: string;
}

@Injectable()
export class DiceService {
  constructor(
    private prisma: PrismaService,
    private wallet: WalletService,
    private provablyFair: ProvablyFairService,
  ) {}

  calculateMultiplier(target: number, direction: 'over' | 'under', rtp = 99): number {
    let winChance: number;
    if (direction === 'over') {
      winChance = (100 - target) / 100;
    } else {
      winChance = target / 100;
    }
    if (winChance <= 0 || winChance >= 1) throw new BadRequestException('Invalid target');
    return parseFloat(((rtp / 100) / winChance).toFixed(4));
  }

  async placeBet(userId: string, dto: DiceBetDto) {
    // Validate
    if (dto.betAmount <= 0) throw new BadRequestException('Invalid bet amount');
    if (dto.targetNumber < 2 || dto.targetNumber > 98)
      throw new BadRequestException('Target must be between 2 and 98');

    // Check game config
    const config = await this.prisma.gameConfig.findUnique({ where: { game: GameType.DICE } });
    if (!config?.isEnabled) throw new BadRequestException('Game is disabled');
    if (dto.betAmount < config.minBet || dto.betAmount > config.maxBet)
      throw new BadRequestException(`Bet must be between ${config.minBet} and ${config.maxBet}`);

    const serverSeed = this.provablyFair.generateServerSeed();
    const nonce = await this.getNextNonce(userId);
    const hash = this.provablyFair.generateHash(serverSeed, dto.clientSeed, nonce);
    const roll = this.provablyFair.rollDice(serverSeed, dto.clientSeed, nonce);

    const multiplier = this.calculateMultiplier(dto.targetNumber, dto.direction, config.rtp);

    let isWin = false;
    if (dto.direction === 'over') {
      isWin = roll > dto.targetNumber;
    } else {
      isWin = roll < dto.targetNumber;
    }

    const winAmount = isWin ? parseFloat((dto.betAmount * multiplier).toFixed(2)) : 0;
    const profit = winAmount - dto.betAmount;

    // Debit bet
    await this.wallet.debit(userId, dto.betAmount, TransactionType.BET, `Dice bet`);

    // Credit win if applicable
    if (isWin) {
      await this.wallet.credit(userId, winAmount, TransactionType.WIN, `Dice win`);
    }

    // Record bet
    const bet = await this.prisma.bet.create({
      data: {
        userId,
        game: GameType.DICE,
        betAmount: dto.betAmount,
        winAmount,
        multiplier,
        profit,
        isWin,
        serverSeed,
        clientSeed: dto.clientSeed,
        nonce,
        hash,
        gameData: { roll, targetNumber: dto.targetNumber, direction: dto.direction },
      },
    });

    // Process referral commission
    if (!isWin) {
      await this.processReferralCommission(userId, dto.betAmount - winAmount, bet.id);
    }

    // Get updated balance
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { balance: true } });

    return {
      betId: bet.id,
      roll,
      isWin,
      multiplier,
      betAmount: dto.betAmount,
      winAmount,
      profit,
      serverSeedHash: this.provablyFair.hashServerSeed(serverSeed),
      clientSeed: dto.clientSeed,
      nonce,
      balance: user?.balance || 0,
    };
  }

  private async processReferralCommission(userId: string, houseProfitAmount: number, betId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { referredById: true },
    });
    if (!user?.referredById) return;

    const configRecord = await this.prisma.systemConfig.findUnique({
      where: { key: 'referral_commission_rate' },
    });
    const commissionRate = parseFloat(configRecord?.value || '5');
    const commission = parseFloat(((houseProfitAmount * commissionRate) / 100).toFixed(2));

    if (commission <= 0) return;

    await this.prisma.referralEarning.create({
      data: {
        subAdminId: user.referredById,
        userId,
        betId,
        profit: houseProfitAmount,
        commission,
        percentage: commissionRate,
      },
    });

    await this.wallet.credit(user.referredById, commission, TransactionType.REFERRAL_COMMISSION, 'Referral commission');
  }

  private async getNextNonce(userId: string): Promise<number> {
    const count = await this.prisma.bet.count({ where: { userId } });
    return count + 1;
  }

  async getBetHistory(userId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [bets, total] = await Promise.all([
      this.prisma.bet.findMany({
        where: { userId, game: GameType.DICE },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.bet.count({ where: { userId, game: GameType.DICE } }),
    ]);
    return { bets, total, page, limit };
  }

  async verifyBet(betId: string) {
    const bet = await this.prisma.bet.findUnique({ where: { id: betId } });
    if (!bet) throw new BadRequestException('Bet not found');

    const isValid = this.provablyFair.verify(bet.serverSeed, bet.clientSeed, bet.nonce, bet.hash);
    const roll = this.provablyFair.rollDice(bet.serverSeed, bet.clientSeed, bet.nonce);

    return {
      isValid,
      serverSeed: bet.serverSeed,
      clientSeed: bet.clientSeed,
      nonce: bet.nonce,
      hash: bet.hash,
      roll,
      gameData: bet.gameData,
    };
  }
}
