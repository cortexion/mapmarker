import { parseTrustedProxyRanges } from '../common/ip/client-ip.js';

export interface AppConfiguration {
  port: number;
  corsOrigin: string;
  trustedProxyRanges: string[];
}

export default function configuration(): AppConfiguration {
  const port = Number(process.env.PORT ?? 3001);
  const corsOrigin = process.env.CORS_ORIGIN?.trim() || 'http://localhost:3000';

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }

  const parsedCorsOrigin = new URL(corsOrigin);
  if (
    !['http:', 'https:'].includes(parsedCorsOrigin.protocol) ||
    parsedCorsOrigin.origin !== corsOrigin
  ) {
    throw new Error('CORS_ORIGIN must be a single HTTP or HTTPS origin');
  }

  return {
    port,
    corsOrigin,
    trustedProxyRanges: parseTrustedProxyRanges(process.env.TRUST_PROXY),
  };
}
