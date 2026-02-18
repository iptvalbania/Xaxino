import {
  Controller,
  Post,
  Get,
  Put,
  Body,
  Param,
  Query,
  UseGuards,
  DefaultValuePipe,
  ParseIntPipe,
} from '@nestjs/common';
import { AdminService } from './admin.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role, GameType } from '@prisma/client';
import { IsEmail, IsString, IsNumber, IsOptional, IsEnum, MinLength, IsBoolean } from 'class-validator';

class CreateUserDto {
  @IsEmail()
  email: string;

  @IsString()
  username: string;

  @IsString()
  @MinLength(8)
  password: string;

  @IsEnum(Role)
  role: Role;

  @IsOptional()
  @IsNumber()
  balance?: number;

  @IsOptional()
  @IsString()
  referredById?: string;
}

class AdjustBalanceDto {
  @IsNumber()
  amount: number;

  @IsOptional()
  @IsString()
  description?: string;
}

class UpdateGameConfigDto {
  @IsOptional()
  @IsNumber()
  rtp?: number;

  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;

  @IsOptional()
  @IsNumber()
  minBet?: number;

  @IsOptional()
  @IsNumber()
  maxBet?: number;
}

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SUPER_ADMIN, Role.ADMIN)
export class AdminController {
  constructor(private adminService: AdminService) {}

  @Get('stats')
  getStats() {
    return this.adminService.getPlatformStats();
  }

  @Post('users')
  createUser(@Body() dto: CreateUserDto) {
    return this.adminService.createUser(dto);
  }

  @Get('users')
  getUsers(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    return this.adminService.getAllUsers(page, limit);
  }

  @Put('users/:id/balance')
  adjustBalance(@Param('id') id: string, @Body() dto: AdjustBalanceDto) {
    return this.adminService.adjustBalance(id, dto.amount, dto.description);
  }

  @Put('users/:id/toggle')
  toggleUser(@Param('id') id: string) {
    return this.adminService.toggleUser(id);
  }

  @Get('bets')
  getBets(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit: number,
    @Query('game') game?: GameType,
  ) {
    return this.adminService.getAllBets(page, limit, game);
  }

  @Get('bets/recent')
  getRecentBets() {
    return this.adminService.getRecentBets();
  }

  @Get('games')
  getGameConfigs() {
    return this.adminService.getGameConfigs();
  }

  @Put('games/:game')
  updateGameConfig(@Param('game') game: GameType, @Body() dto: UpdateGameConfigDto) {
    return this.adminService.updateGameConfig(game, dto);
  }

  @Get('config')
  getSystemConfig() {
    return this.adminService.getSystemConfig();
  }

  @Put('config/:key')
  updateConfig(@Param('key') key: string, @Body() body: { value: string }) {
    return this.adminService.updateSystemConfig(key, body.value);
  }
}
