import { Controller, Post, Body, UseGuards, Request } from '@nestjs/common';
import { RouletteService } from './roulette.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { IsArray, IsString } from 'class-validator';

class SpinRouletteDto {
  @IsArray()
  bets: Array<{ type: string; value?: number; amount: number }>;

  @IsString()
  clientSeed: string;
}

@Controller('games/roulette')
@UseGuards(JwtAuthGuard)
export class RouletteController {
  constructor(private rouletteService: RouletteService) {}

  @Post('spin')
  spin(@Request() req, @Body() dto: SpinRouletteDto) {
    return this.rouletteService.spin(req.user.sub, dto.bets as any, dto.clientSeed);
  }
}
