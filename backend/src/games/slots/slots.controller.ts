import { Controller, Post, Body, UseGuards, Request } from '@nestjs/common';
import { SlotsService } from './slots.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { IsNumber, IsString, Min } from 'class-validator';

class SpinSlotsDto {
  @IsNumber()
  @Min(0.01)
  betAmount: number;

  @IsString()
  clientSeed: string;
}

@Controller('games/slots')
@UseGuards(JwtAuthGuard)
export class SlotsController {
  constructor(private slotsService: SlotsService) {}

  @Post('spin')
  spin(@Request() req, @Body() dto: SpinSlotsDto) {
    return this.slotsService.spin(req.user.sub, dto.betAmount, dto.clientSeed);
  }
}
