import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { WalletService } from '../../wallet/wallet.service';
import { ProvablyFairService } from '../../common/provably-fair.service';
import { TransactionType, GameType } from '@prisma/client';

type Card = { suit: string; value: string; numericValue: number };
type GamePhase = 'betting' | 'playing' | 'dealer' | 'finished';

interface BlackjackSession {
  userId: string;
  betAmount: number;
  playerCards: Card[];
  dealerCards: Card[];
  deck: Card[];
  phase: GamePhase;
  serverSeed: string;
  clientSeed: string;
  nonce: number;
  doubled: boolean;
}

const SUITS = ['♠', '♥', '♦', '♣'];
const VALUES = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

@Injectable()
export class BlackjackService {
  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private wallet: WalletService,
    private provablyFair: ProvablyFairService,
  ) {}

  private createDeck(): Card[] {
    const deck: Card[] = [];
    for (const suit of SUITS) {
      for (const value of VALUES) {
        const numericValue = ['J', 'Q', 'K'].includes(value) ? 10 : value === 'A' ? 11 : parseInt(value);
        deck.push({ suit, value, numericValue });
      }
    }
    return deck;
  }

  private shuffleDeck(deck: Card[], seed: string): Card[] {
    const shuffled = [...deck];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const hash = this.provablyFair.generateHash(seed, `shuffle`, i);
      const j = parseInt(hash.slice(0, 8), 16) % (i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  private getHandValue(cards: Card[]): number {
    let value = cards.reduce((sum, c) => sum + c.numericValue, 0);
    let aces = cards.filter((c) => c.value === 'A').length;
    while (value > 21 && aces > 0) {
      value -= 10;
      aces--;
    }
    return value;
  }

  async startGame(userId: string, betAmount: number, clientSeed: string) {
    const existing = await this.redis.get(`blackjack:session:${userId}`);
    if (existing) throw new BadRequestException('Active game in progress. Finish it first.');

    const config = await this.prisma.gameConfig.findUnique({ where: { game: GameType.BLACKJACK } });
    if (!config?.isEnabled) throw new BadRequestException('Game is disabled');

    const nonce = await this.prisma.bet.count({ where: { userId } }) + 1;
    const serverSeed = this.provablyFair.generateServerSeed();
    const deck = this.shuffleDeck(this.createDeck(), serverSeed);

    const playerCards = [deck.pop()!, deck.pop()!];
    const dealerCards = [deck.pop()!, deck.pop()!];

    await this.wallet.debit(userId, betAmount, TransactionType.BET, 'Blackjack bet');

    const session: BlackjackSession = {
      userId,
      betAmount,
      playerCards,
      dealerCards,
      deck,
      phase: 'playing',
      serverSeed,
      clientSeed,
      nonce,
      doubled: false,
    };

    await this.redis.set(`blackjack:session:${userId}`, JSON.stringify(session), 3600);

    const playerValue = this.getHandValue(playerCards);
    const isBlackjack = playerValue === 21;

    if (isBlackjack) {
      return this.stand(userId); // Auto-win
    }

    return {
      playerCards,
      dealerVisibleCard: dealerCards[0],
      playerValue,
      phase: 'playing',
      canDouble: true,
    };
  }

  async hit(userId: string) {
    const sessionStr = await this.redis.get(`blackjack:session:${userId}`);
    if (!sessionStr) throw new BadRequestException('No active game');

    const session: BlackjackSession = JSON.parse(sessionStr);
    if (session.phase !== 'playing') throw new BadRequestException('Cannot hit now');

    const card = session.deck.pop()!;
    session.playerCards.push(card);
    const playerValue = this.getHandValue(session.playerCards);

    if (playerValue > 21) {
      session.phase = 'finished';
      await this.redis.del(`blackjack:session:${userId}`);
      await this.recordResult(session, 'bust');
      return {
        playerCards: session.playerCards,
        dealerCards: session.dealerCards,
        playerValue,
        dealerValue: this.getHandValue(session.dealerCards),
        result: 'bust',
        profit: -session.betAmount,
      };
    }

    await this.redis.set(`blackjack:session:${userId}`, JSON.stringify(session), 3600);
    return {
      playerCards: session.playerCards,
      dealerVisibleCard: session.dealerCards[0],
      playerValue,
      phase: 'playing',
      canDouble: false,
    };
  }

  async stand(userId: string) {
    const sessionStr = await this.redis.get(`blackjack:session:${userId}`);
    if (!sessionStr) throw new BadRequestException('No active game');

    const session: BlackjackSession = JSON.parse(sessionStr);

    // Dealer plays
    while (this.getHandValue(session.dealerCards) < 17) {
      session.dealerCards.push(session.deck.pop()!);
    }

    const playerValue = this.getHandValue(session.playerCards);
    const dealerValue = this.getHandValue(session.dealerCards);

    let result: string;
    let winAmount = 0;

    if (dealerValue > 21 || playerValue > dealerValue) {
      result = 'win';
      winAmount = session.betAmount * 2;
    } else if (playerValue === dealerValue) {
      result = 'push';
      winAmount = session.betAmount; // Return bet
    } else {
      result = 'lose';
    }

    if (winAmount > 0) {
      await this.wallet.credit(userId, winAmount, TransactionType.WIN, `Blackjack ${result}`);
    }

    await this.redis.del(`blackjack:session:${userId}`);
    await this.recordResult(session, result, winAmount);

    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { balance: true } });

    return {
      playerCards: session.playerCards,
      dealerCards: session.dealerCards,
      playerValue,
      dealerValue,
      result,
      winAmount,
      profit: winAmount - session.betAmount,
      balance: user?.balance || 0,
    };
  }

  async double(userId: string) {
    const sessionStr = await this.redis.get(`blackjack:session:${userId}`);
    if (!sessionStr) throw new BadRequestException('No active game');

    const session: BlackjackSession = JSON.parse(sessionStr);
    if (session.doubled) throw new BadRequestException('Already doubled');

    await this.wallet.debit(userId, session.betAmount, TransactionType.BET, 'Blackjack double');
    session.betAmount *= 2;
    session.doubled = true;

    const card = session.deck.pop()!;
    session.playerCards.push(card);

    await this.redis.set(`blackjack:session:${userId}`, JSON.stringify(session), 3600);
    return this.stand(userId);
  }

  private async recordResult(session: BlackjackSession, result: string, winAmount = 0) {
    const profit = winAmount - session.betAmount;
    await this.prisma.bet.create({
      data: {
        userId: session.userId,
        game: GameType.BLACKJACK,
        betAmount: session.betAmount,
        winAmount,
        multiplier: winAmount > 0 ? winAmount / session.betAmount : 0,
        profit,
        isWin: result === 'win',
        serverSeed: session.serverSeed,
        clientSeed: session.clientSeed,
        nonce: session.nonce,
        hash: this.provablyFair.generateHash(session.serverSeed, session.clientSeed, session.nonce),
        gameData: {
          result,
          playerCards: session.playerCards,
          dealerCards: session.dealerCards,
          playerValue: this.getHandValue(session.playerCards),
          dealerValue: this.getHandValue(session.dealerCards),
        },
      },
    });
  }
}
