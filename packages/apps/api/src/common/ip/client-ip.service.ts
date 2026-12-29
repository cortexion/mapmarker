import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { createProxyTrustFunction, extractClientIp, type ForwardedIpHeaders } from './client-ip.js';

@Injectable()
export class ClientIpService {
  private readonly trustProxy: ReturnType<typeof createProxyTrustFunction>;

  constructor(configService: ConfigService) {
    this.trustProxy = createProxyTrustFunction(
      configService.getOrThrow<string[]>('trustedProxyRanges'),
    );
  }

  getClientIp(request: Pick<Request, 'headers' | 'socket'>): string {
    const headers: ForwardedIpHeaders = {};
    const forwardedFor = request.headers['x-forwarded-for'];
    const realIp = request.headers['x-real-ip'];

    if (forwardedFor !== undefined) headers['x-forwarded-for'] = forwardedFor;
    if (realIp !== undefined) headers['x-real-ip'] = realIp;

    const clientIp = extractClientIp(request.socket.remoteAddress, headers, this.trustProxy);

    if (!clientIp) {
      throw new BadRequestException();
    }

    return clientIp;
  }
}
