import { Module } from '@nestjs/common';
import { CommonModule } from '../common/common.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { MapsController } from './maps.controller.js';
import { MapsService } from './maps.service.js';

@Module({
  imports: [CommonModule, PrismaModule],
  controllers: [MapsController],
  providers: [MapsService],
})
export class MapsModule {}
