import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { CrashService } from './crash.service';

@WebSocketGateway({
  namespace: 'crash',
  cors: { origin: '*', credentials: true },
})
export class CrashGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server;
  private readonly logger = new Logger(CrashGateway.name);
  private userSockets = new Map<string, string>(); // userId -> socketId

  constructor(private crashService: CrashService) {}

  afterInit() {
    this.crashService.setCallbacks(
      (state) => this.server.emit('tick', { multiplier: state.multiplier, players: state.players }),
      (state) =>
        this.server.emit('crashed', {
          multiplier: state.multiplier,
          players: state.players,
          crashPoint: state.crashPoint,
        }),
      (state) =>
        this.server.emit('waiting', {
          roundId: state.roundId,
          serverSeedHash: state.serverSeedHash,
        }),
    );
    this.crashService.startGameLoop();
    this.logger.log('Crash gateway initialized');
  }

  handleConnection(client: Socket) {
    const token = client.handshake.auth?.token;
    if (token) {
      try {
        // Attach user info to socket
        const payload = this.decodeToken(token);
        if (payload) {
          client.data.userId = payload.sub;
          client.data.username = payload.email;
          this.userSockets.set(payload.sub, client.id);
        }
      } catch {}
    }

    // Send current game state
    const state = this.crashService.getCurrentGame();
    if (state) {
      client.emit('gameState', {
        state: state.state,
        multiplier: state.multiplier,
        players: state.players,
        serverSeedHash: state.serverSeedHash,
        roundId: state.roundId,
      });
    }
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    if (client.data.userId) {
      this.userSockets.delete(client.data.userId);
    }
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('placeBet')
  async handlePlaceBet(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { betAmount: number; autoCashout?: number },
  ) {
    if (!client.data.userId) {
      return { error: 'Not authenticated' };
    }
    try {
      const result = await this.crashService.placeBet(
        client.data.userId,
        client.data.username,
        data.betAmount,
        data.autoCashout,
      );
      this.server.emit('playerBet', {
        userId: client.data.userId,
        username: client.data.username,
        betAmount: data.betAmount,
        autoCashout: data.autoCashout,
      });
      return result;
    } catch (err) {
      return { error: err.message };
    }
  }

  @SubscribeMessage('cashout')
  async handleCashout(@ConnectedSocket() client: Socket) {
    if (!client.data.userId) return { error: 'Not authenticated' };
    try {
      const result = await this.crashService.cashout(client.data.userId);
      this.server.emit('playerCashout', {
        userId: client.data.userId,
        username: client.data.username,
        multiplier: result?.multiplier,
        winAmount: result?.winAmount,
      });
      return result;
    } catch (err) {
      return { error: err.message };
    }
  }

  @SubscribeMessage('getHistory')
  async handleGetHistory() {
    return this.crashService.getHistory();
  }

  private decodeToken(token: string): any {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return null;
      const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
      return payload;
    } catch {
      return null;
    }
  }
}
