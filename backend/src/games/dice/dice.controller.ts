import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Request,
  Query,
  Param,
  DefaultValuePipe,
  ParseIntPipe,
} from '@nestjs/common';
import { DiceService, DiceBetDto } from './dice.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { IsNumber, IsString, IsIn, Min, Max } from 'class-validator';

class PlaceDiceBetDto {
  @IsNumber()
  @Min(0.01)
  betAmount: number;

  @IsNumber()
  @Min(2)
  @Max(98)
  targetNumber: number;

  @IsString()
  @IsIn(['over', 'under'])
  direction: 'over' | 'under';

  @IsString()
  clientSeed: string;
}

@Controller('games/dice')
@UseGuards(JwtAuthGuard)
export class DiceController {
  constructor(private diceService: DiceService) {}

  @Post('bet')
  placeBet(@Request() req, @Body() dto: PlaceDiceBetDto) {
    return this.diceService.placeBet(req.user.sub, dto);
  }

  @Get('history')
  getHistory(
    @Request() req,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    return this.diceService.getBetHistory(req.user.sub, page, limit);
  }

  @Get('verify/:betId')
  verifyBet(@Param('betId') betId: string) {
    return this.diceService.verifyBet(betId);
  }
}
