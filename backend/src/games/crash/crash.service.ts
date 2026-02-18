import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { WalletService } from '../../wallet/wallet.service';
import { ProvablyFairService } from '../../common/provably-fair.service';
import { TransactionType, GameType } from '@prisma/client';

export type CrashState = 'waiting' | 'starting' | 'running' | 'crashed';

export interface CrashPlayer {
  userId: string;
  username: string;
  betAmount: number;
  autoCashout?: number;
  cashedOut: boolean;
  cashoutMultiplier?: number;
  winAmount?: number;
}

export interface CrashGameState {
  roundId: string;
  state: CrashState;
  multiplier: number;
  crashPoint: number;
  players: Record<string, CrashPlayer>;
  startTime: number;
  serverSeedHash: string;
}

@Injectable()
export class CrashService {
  private readonly logger = new Logger(CrashService.name);
  private currentGame: CrashGameState | null = null;
  private gameInterval: NodeJS.Timeout | null = null;
  private onTickCallback: ((state: CrashGameState) => void) | null = null;
  private onCrashCallback: ((state: CrashGameState) => void) | null = null;
  private onWaitingCallback: ((state: CrashGameState) => void) | null = null;

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private wallet: WalletService,
    private provablyFair: ProvablyFairService,
  ) {}

  setCallbacks(
    onTick: (state: CrashGameState) => void,
    onCrash: (state: CrashGameState) => void,
    onWaiting: (state: CrashGameState) => void,
  ) {
    this.onTickCallback = onTick;
    this.onCrashCallback = onCrash;
    this.onWaitingCallback = onWaiting;
  }

  getCurrentGame(): CrashGameState | null {
    return this.currentGame;
  }

  async startGameLoop() {
    this.logger.log('Starting crash game loop');
    await this.startNewRound();
  }

  private async startNewRound() {
    const serverSeed = this.provablyFair.generateServerSeed();
    const clientSeed = 'house';
    const roundId = `crash_${Date.now()}`;
    const nonce = Math.floor(Math.random() * 1000000);
    const crashPoint = this.provablyFair.generateCrashPoint(serverSeed, clientSeed, nonce, 3);

    this.currentGame = {
      roundId,
      state: 'waiting',
      multiplier: 1.0,
      crashPoint,
      players: {},
      startTime: 0,
      serverSeedHash: this.provablyFair.hashServerSeed(serverSeed),
    };

    // Store server seed securely
    await this.redis.set(`crash:seed:${roundId}`, serverSeed, 3600);
    await this.redis.set(`crash:nonce:${roundId}`, nonce.toString(), 3600);

    this.onWaitingCallback?.(this.currentGame);
    this.logger.log(`New crash round: ${roundId}, crash point: ${crashPoint}`);

    // Wait for bets (5 seconds)
    await new Promise((r) => setTimeout(r, 5000));
    await this.runRound(serverSeed, crashPoint);
  }

  private async runRound(serverSeed: string, crashPoint: number) {
    if (!this.currentGame) return;

    this.currentGame.state = 'running';
    this.currentGame.startTime = Date.now();

    // Debit bets
    for (const [userId, player] of Object.entries(this.currentGame.players)) {
      try {
        await this.wallet.debit(userId, player.betAmount, TransactionType.BET, 'Crash bet');
      } catch (err) {
        delete this.currentGame.players[userId];
      }
    }

    const tickInterval = 100; // ms
    const increment = 0.01;

    return new Promise<void>((resolve) => {
      this.gameInterval = setInterval(async () => {
        if (!this.currentGame) return;

        // Exponential multiplier growth
        const elapsed = (Date.now() - this.currentGame.startTime) / 1000;
        this.currentGame.multiplier = parseFloat((Math.pow(1.06, elapsed)).toFixed(2));

        // Check auto cashouts
        for (const [userId, player] of Object.entries(this.currentGame.players)) {
          if (!player.cashedOut && player.autoCashout && this.currentGame.multiplier >= player.autoCashout) {
            await this.processCashout(userId, this.currentGame.multiplier);
          }
        }

        this.onTickCallback?.(this.currentGame);

        if (this.currentGame.multiplier >= crashPoint) {
          clearInterval(this.gameInterval!);
          this.currentGame.state = 'crashed';
          this.currentGame.multiplier = crashPoint;
          this.onCrashCallback?.(this.currentGame);

          // Record bets for non-cashed out players
          await this.recordBets(serverSeed);

          // Start new round after delay
          setTimeout(() => this.startNewRound(), 3000);
          resolve();
        }
      }, tickInterval);
    });
  }

  async placeBet(userId: string, username: string, betAmount: number, autoCashout?: number) {
    if (!this.currentGame || this.currentGame.state !== 'waiting') {
      throw new BadRequestException('Cannot bet now, wait for next round');
    }
    if (betAmount <= 0) throw new BadRequestException('Invalid bet amount');
    if (this.currentGame.players[userId]) throw new BadRequestException('Already bet this round');

    this.currentGame.players[userId] = {
      userId,
      username,
      betAmount,
      autoCashout,
      cashedOut: false,
    };

    return { success: true, betAmount, autoCashout };
  }

  async cashout(userId: string) {
    if (!this.currentGame || this.currentGame.state !== 'running') {
      throw new BadRequestException('Game not running');
    }
    return this.processCashout(userId, this.currentGame.multiplier);
  }

  private async processCashout(userId: string, multiplier: number) {
    if (!this.currentGame) return;
    const player = this.currentGame.players[userId];
    if (!player || player.cashedOut) return;

    player.cashedOut = true;
    player.cashoutMultiplier = multiplier;
    const winAmount = parseFloat((player.betAmount * multiplier).toFixed(2));
    player.winAmount = winAmount;

    await this.wallet.credit(userId, winAmount, TransactionType.WIN, `Crash cashout @${multiplier}x`);
    return { success: true, multiplier, winAmount };
  }

  private async recordBets(serverSeed: string) {
    if (!this.currentGame) return;
    const roundId = this.currentGame.roundId;
    const nonceStr = await this.redis.get(`crash:nonce:${roundId}`);
    const nonce = parseInt(nonceStr || '0');

    for (const [userId, player] of Object.entries(this.currentGame.players)) {
      const isWin = player.cashedOut;
      const winAmount = player.winAmount || 0;
      const profit = winAmount - player.betAmount;

      await this.prisma.bet.create({
        data: {
          userId,
          game: GameType.CRASH,
          betAmount: player.betAmount,
          winAmount,
          multiplier: player.cashoutMultiplier || 0,
          profit,
          isWin,
          serverSeed,
          clientSeed: 'house',
          nonce,
          hash: this.provablyFair.generateHash(serverSeed, 'house', nonce),
          gameData: {
            crashPoint: this.currentGame.crashPoint,
            cashoutMultiplier: player.cashoutMultiplier,
          },
        },
      });
    }
  }

  async getHistory(limit = 20) {
    const bets = await this.prisma.bet.findMany({
      where: { game: GameType.CRASH },
      orderBy: { createdAt: 'desc' },
      take: limit,
      distinct: ['nonce'],
      select: { gameData: true, createdAt: true },
    });
    return bets.map((b) => ({
      crashPoint: (b.gameData as any)?.crashPoint,
      createdAt: b.createdAt,
    }));
  }
}
