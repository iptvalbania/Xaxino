import { Controller, Post, Body, UseGuards, Request } from '@nestjs/common';
import { BlackjackService } from './blackjack.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { IsNumber, IsString, Min } from 'class-validator';

class StartBlackjackDto {
  @IsNumber()
  @Min(0.01)
  betAmount: number;

  @IsString()
  clientSeed: string;
}

@Controller('games/blackjack')
@UseGuards(JwtAuthGuard)
export class BlackjackController {
  constructor(private blackjackService: BlackjackService) {}

  @Post('start')
  start(@Request() req, @Body() dto: StartBlackjackDto) {
    return this.blackjackService.startGame(req.user.sub, dto.betAmount, dto.clientSeed);
  }

  @Post('hit')
  hit(@Request() req) {
    return this.blackjackService.hit(req.user.sub);
  }

  @Post('stand')
  stand(@Request() req) {
    return this.blackjackService.stand(req.user.sub);
  }

  @Post('double')
  double(@Request() req) {
    return this.blackjackService.double(req.user.sub);
  }
}
