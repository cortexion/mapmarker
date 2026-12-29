import { Module } from '@nestjs/common';
import { ClientIpService } from './ip/client-ip.service.js';

@Module({
  providers: [ClientIpService],
  exports: [ClientIpService],
})
export class CommonModule {}
