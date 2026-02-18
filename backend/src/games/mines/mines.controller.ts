import { Controller, Post, Get, Body, UseGuards, Request } from '@nestjs/common';
import { MinesService } from './mines.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { IsNumber, IsString, Min, Max } from 'class-validator';

class StartMinesDto {
  @IsNumber()
  @Min(0.01)
  betAmount: number;

  @IsNumber()
  @Min(1)
  @Max(24)
  mineCount: number;

  @IsString()
  clientSeed: string;
}

class RevealDto {
  @IsNumber()
  @Min(0)
  @Max(24)
  cellIndex: number;
}

@Controller('games/mines')
@UseGuards(JwtAuthGuard)
export class MinesController {
  constructor(private minesService: MinesService) {}

  @Post('start')
  start(@Request() req, @Body() dto: StartMinesDto) {
    return this.minesService.startGame(req.user.sub, dto.betAmount, dto.mineCount, dto.clientSeed);
  }

  @Post('reveal')
  reveal(@Request() req, @Body() dto: RevealDto) {
    return this.minesService.reveal(req.user.sub, dto.cellIndex);
  }

  @Post('cashout')
  cashout(@Request() req) {
    return this.minesService.cashout(req.user.sub);
  }

  @Get('active')
  getActive(@Request() req) {
    return this.minesService.getActiveGame(req.user.sub);
  }
}
