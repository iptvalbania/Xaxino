import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';

@Injectable()
export class ProvablyFairService {
  generateServerSeed(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  hashServerSeed(serverSeed: string): string {
    return crypto.createHash('sha256').update(serverSeed).digest('hex');
  }

  generateHash(serverSeed: string, clientSeed: string, nonce: number): string {
    const message = `${serverSeed}:${clientSeed}:${nonce}`;
    return crypto.createHmac('sha256', serverSeed).update(message).digest('hex');
  }

  hashToFloat(hash: string): number {
    const hex = hash.slice(0, 8);
    const int = parseInt(hex, 16);
    return int / 0xffffffff;
  }

  rollDice(serverSeed: string, clientSeed: string, nonce: number): number {
    const hash = this.generateHash(serverSeed, clientSeed, nonce);
    const float = this.hashToFloat(hash);
    return parseFloat((float * 100).toFixed(2));
  }

  generateCrashPoint(serverSeed: string, clientSeed: string, nonce: number, houseEdge = 3): number {
    const hash = this.generateHash(serverSeed, clientSeed, nonce);
    const float = this.hashToFloat(hash);
    // Crash formula with house edge
    const crash = Math.max(1.0, (100 - houseEdge) / (float * 100));
    return parseFloat(crash.toFixed(2));
  }

  generateMinesField(
    serverSeed: string,
    clientSeed: string,
    nonce: number,
    mineCount: number,
    totalCells = 25,
  ): number[] {
    const hash = this.generateHash(serverSeed, clientSeed, nonce);
    const positions: number[] = Array.from({ length: totalCells }, (_, i) => i);

    // Fisher-Yates shuffle using hash bytes
    const hashBytes = Buffer.from(hash, 'hex');
    for (let i = positions.length - 1; i > 0; i--) {
      const j = hashBytes[i % hashBytes.length] % (i + 1);
      [positions[i], positions[j]] = [positions[j], positions[i]];
    }

    return positions.slice(0, mineCount);
  }

  generateRouletteResult(serverSeed: string, clientSeed: string, nonce: number): number {
    const hash = this.generateHash(serverSeed, clientSeed, nonce);
    const float = this.hashToFloat(hash);
    return Math.floor(float * 37); // 0-36
  }

  generateSlotResult(
    serverSeed: string,
    clientSeed: string,
    nonce: number,
    reels = 5,
    symbols = 8,
  ): number[] {
    const result: number[] = [];
    for (let i = 0; i < reels; i++) {
      const hash = this.generateHash(serverSeed, `${clientSeed}:reel${i}`, nonce);
      const float = this.hashToFloat(hash);
      result.push(Math.floor(float * symbols));
    }
    return result;
  }

  verify(serverSeed: string, clientSeed: string, nonce: number, hash: string): boolean {
    const expectedHash = this.generateHash(serverSeed, clientSeed, nonce);
    return expectedHash === hash;
  }
}
