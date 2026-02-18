import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Request,
  DefaultValuePipe,
  ParseIntPipe,
} from '@nestjs/common';
import { SubAdminService } from './subadmin.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '@prisma/client';
import { IsEmail, IsString, MinLength } from 'class-validator';

class CreateSubAdminUserDto {
  @IsEmail()
  email: string;

  @IsString()
  username: string;

  @IsString()
  @MinLength(8)
  password: string;
}

@Controller('subadmin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SUB_ADMIN, Role.ADMIN, Role.SUPER_ADMIN)
export class SubAdminController {
  constructor(private subAdminService: SubAdminService) {}

  @Get('dashboard')
  getDashboard(@Request() req) {
    return this.subAdminService.getDashboard(req.user.sub);
  }

  @Post('users')
  createUser(@Request() req, @Body() dto: CreateSubAdminUserDto) {
    return this.subAdminService.createUser(req.user.sub, dto);
  }

  @Get('earnings')
  getEarnings(
    @Request() req,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    return this.subAdminService.getEarnings(req.user.sub, page, limit);
  }

  @Get('performance')
  getPerformance(@Request() req) {
    return this.subAdminService.getPerformanceStats(req.user.sub);
  }
}
