import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { WalletService } from '../../wallet/wallet.service';
import { ProvablyFairService } from '../../common/provably-fair.service';
import { TransactionType, GameType } from '@prisma/client';

interface MinesSession {
  userId: string;
  betAmount: number;
  mineCount: number;
  mines: number[];
  revealed: number[];
  serverSeed: string;
  clientSeed: string;
  nonce: number;
  multiplier: number;
  active: boolean;
}

@Injectable()
export class MinesService {
  private readonly TOTAL_CELLS = 25;

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private wallet: WalletService,
    private provablyFair: ProvablyFairService,
  ) {}

  private getMultiplier(revealed: number, mines: number, rtp = 97): number {
    let probability = 1;
    const safe = this.TOTAL_CELLS - mines;
    for (let i = 0; i < revealed; i++) {
      probability *= (safe - i) / (this.TOTAL_CELLS - i);
    }
    if (probability <= 0) return 1;
    const multiplier = (rtp / 100) / probability;
    return parseFloat(multiplier.toFixed(4));
  }

  async startGame(userId: string, betAmount: number, mineCount: number, clientSeed: string) {
    if (betAmount <= 0) throw new BadRequestException('Invalid bet amount');
    if (mineCount < 1 || mineCount > 24) throw new BadRequestException('Mine count must be 1-24');

    // Check for active game
    const existing = await this.redis.get(`mines:session:${userId}`);
    if (existing) throw new BadRequestException('You have an active game. Cash out first.');

    const config = await this.prisma.gameConfig.findUnique({ where: { game: GameType.MINES } });
    if (!config?.isEnabled) throw new BadRequestException('Game is disabled');

    const nonce = await this.prisma.bet.count({ where: { userId } }) + 1;
    const serverSeed = this.provablyFair.generateServerSeed();
    const mines = this.provablyFair.generateMinesField(serverSeed, clientSeed, nonce, mineCount);

    // Debit bet
    await this.wallet.debit(userId, betAmount, TransactionType.BET, 'Mines bet');

    const session: MinesSession = {
      userId,
      betAmount,
      mineCount,
      mines,
      revealed: [],
      serverSeed,
      clientSeed,
      nonce,
      multiplier: 1.0,
      active: true,
    };

    await this.redis.set(`mines:session:${userId}`, JSON.stringify(session), 3600);

    return {
      betAmount,
      mineCount,
      totalCells: this.TOTAL_CELLS,
      serverSeedHash: this.provablyFair.hashServerSeed(serverSeed),
      clientSeed,
      nextMultiplier: this.getMultiplier(1, mineCount, config.rtp),
    };
  }

  async reveal(userId: string, cellIndex: number) {
    const sessionStr = await this.redis.get(`mines:session:${userId}`);
    if (!sessionStr) throw new BadRequestException('No active game');

    const session: MinesSession = JSON.parse(sessionStr);
    if (!session.active) throw new BadRequestException('Game is over');
    if (cellIndex < 0 || cellIndex >= this.TOTAL_CELLS) throw new BadRequestException('Invalid cell');
    if (session.revealed.includes(cellIndex)) throw new BadRequestException('Already revealed');

    const isMine = session.mines.includes(cellIndex);

    if (isMine) {
      // Game over - lose
      session.active = false;
      await this.redis.del(`mines:session:${userId}`);

      const config = await this.prisma.gameConfig.findUnique({ where: { game: GameType.MINES } });

      await this.prisma.bet.create({
        data: {
          userId,
          game: GameType.MINES,
          betAmount: session.betAmount,
          winAmount: 0,
          multiplier: 0,
          profit: -session.betAmount,
          isWin: false,
          serverSeed: session.serverSeed,
          clientSeed: session.clientSeed,
          nonce: session.nonce,
          hash: this.provablyFair.generateHash(session.serverSeed, session.clientSeed, session.nonce),
          gameData: { mines: session.mines, revealed: session.revealed, hitMine: cellIndex },
        },
      });

      return {
        isMine: true,
        gameOver: true,
        mines: session.mines,
        revealed: session.revealed,
        betAmount: session.betAmount,
      };
    }

    // Safe cell
    session.revealed.push(cellIndex);
    const config = await this.prisma.gameConfig.findUnique({ where: { game: GameType.MINES } });
    session.multiplier = this.getMultiplier(session.revealed.length, session.mineCount, config?.rtp || 97);

    await this.redis.set(`mines:session:${userId}`, JSON.stringify(session), 3600);

    const canCashout = session.revealed.length > 0;
    const currentWin = parseFloat((session.betAmount * session.multiplier).toFixed(2));
    const nextMultiplier =
      session.revealed.length < this.TOTAL_CELLS - session.mineCount
        ? this.getMultiplier(session.revealed.length + 1, session.mineCount, config?.rtp || 97)
        : null;

    return {
      isMine: false,
      gameOver: false,
      cellIndex,
      multiplier: session.multiplier,
      currentWin,
      nextMultiplier,
      revealedCount: session.revealed.length,
      canCashout,
    };
  }

  async cashout(userId: string) {
    const sessionStr = await this.redis.get(`mines:session:${userId}`);
    if (!sessionStr) throw new BadRequestException('No active game');

    const session: MinesSession = JSON.parse(sessionStr);
    if (!session.active) throw new BadRequestException('Game is over');
    if (session.revealed.length === 0) throw new BadRequestException('Reveal at least one cell first');

    const winAmount = parseFloat((session.betAmount * session.multiplier).toFixed(2));
    const profit = winAmount - session.betAmount;

    await this.wallet.credit(userId, winAmount, TransactionType.WIN, `Mines cashout ${session.multiplier}x`);

    await this.prisma.bet.create({
      data: {
        userId,
        game: GameType.MINES,
        betAmount: session.betAmount,
        winAmount,
        multiplier: session.multiplier,
        profit,
        isWin: true,
        serverSeed: session.serverSeed,
        clientSeed: session.clientSeed,
        nonce: session.nonce,
        hash: this.provablyFair.generateHash(session.serverSeed, session.clientSeed, session.nonce),
        gameData: { mines: session.mines, revealed: session.revealed, cashedOut: true },
      },
    });

    await this.redis.del(`mines:session:${userId}`);

    return {
      success: true,
      winAmount,
      multiplier: session.multiplier,
      profit,
      mines: session.mines,
      serverSeed: session.serverSeed,
      clientSeed: session.clientSeed,
      nonce: session.nonce,
    };
  }

  async getActiveGame(userId: string) {
    const sessionStr = await this.redis.get(`mines:session:${userId}`);
    if (!sessionStr) return null;
    const session: MinesSession = JSON.parse(sessionStr);
    return {
      betAmount: session.betAmount,
      mineCount: session.mineCount,
      revealed: session.revealed,
      multiplier: session.multiplier,
      currentWin: parseFloat((session.betAmount * session.multiplier).toFixed(2)),
    };
  }
}
