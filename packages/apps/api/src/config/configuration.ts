import { parseTrustedProxyRanges } from '../common/ip/client-ip.js';

export interface AppConfiguration {
  port: number;
  corsOrigins: string[];
  trustedProxyRanges: string[];
}

export default function configuration(): AppConfiguration {
  const port = Number(process.env.PORT ?? 3001);
  const corsOriginValue =
    process.env.CORS_ORIGIN?.trim() || process.env.WEB_ORIGIN?.trim();

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }

  return {
    port,
    corsOrigins: parseCorsOrigins(corsOriginValue),
    trustedProxyRanges: parseTrustedProxyRanges(process.env.TRUST_PROXY),
  };
}

export function parseCorsOrigins(value: string | undefined): string[] {
  if (!value?.trim()) {
    return ['http://localhost:3000'];
  }

  const origins = value.split(',').map((origin) => origin.trim());
  if (origins.some((origin) => origin.length === 0)) {
    throw new Error('CORS_ORIGIN must contain comma-separated HTTP or HTTPS origins');
  }

  for (const origin of origins) {
    let parsedOrigin: URL;
    try {
      parsedOrigin = new URL(origin);
    } catch {
      throw new Error('CORS_ORIGIN must contain only HTTP or HTTPS origins');
    }

    if (
      !['http:', 'https:'].includes(parsedOrigin.protocol) ||
      parsedOrigin.origin !== origin
    ) {
      throw new Error('CORS_ORIGIN must contain only exact HTTP or HTTPS origins');
    }
  }

  return [...new Set(origins)];
}
