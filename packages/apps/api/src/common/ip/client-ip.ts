import { isIP } from 'node:net';
import ipaddr from 'ipaddr.js';
import proxyaddr from 'proxy-addr';

export type ProxyTrustFunction = (address: string, index: number) => boolean;

export interface ForwardedIpHeaders {
  'x-forwarded-for'?: string | string[];
  'x-real-ip'?: string | string[];
}

export function parseTrustedProxyRanges(value: string | undefined): string[] {
  if (!value?.trim()) {
    return [];
  }

  const ranges = value.split(',').map((range) => range.trim());
  if (ranges.some((range) => range.length === 0)) {
    throw new Error('TRUST_PROXY must contain comma-separated IP addresses or CIDR ranges');
  }

  for (const range of ranges) {
    const parts = range.split('/');
    const address = parts[0];
    const family = address ? isIP(address) : 0;

    if (parts.length > 2 || family === 0) {
      throw new Error('TRUST_PROXY must contain only explicit IP addresses or CIDR ranges');
    }

    if (parts.length === 2) {
      const prefix = parts[1];
      const maxPrefix = family === 4 ? 32 : 128;
      if (!prefix || !/^\d+$/.test(prefix) || Number(prefix) < 1 || Number(prefix) > maxPrefix) {
        throw new Error('TRUST_PROXY CIDR prefixes must be specific and valid');
      }
    }
  }

  return ranges;
}

export function createProxyTrustFunction(ranges: readonly string[]): ProxyTrustFunction {
  const validatedRanges = parseTrustedProxyRanges(ranges.join(','));
  if (validatedRanges.length === 0) {
    return () => false;
  }

  return proxyaddr.compile(validatedRanges);
}

export function normalizeIpAddress(value: string | undefined): string | undefined {
  const address = value?.trim();
  if (!address || isIP(address) === 0) {
    return undefined;
  }

  const parsed = ipaddr.parse(address);
  if (parsed instanceof ipaddr.IPv6 && parsed.isIPv4MappedAddress()) {
    return parsed.toIPv4Address().toString();
  }

  return parsed.toString();
}

export function extractClientIp(
  remoteAddress: string | undefined,
  headers: ForwardedIpHeaders,
  trustProxy: ProxyTrustFunction,
): string | undefined {
  const remoteIp = normalizeIpAddress(remoteAddress);
  if (!remoteIp || !trustProxy(remoteIp, 0)) {
    return remoteIp;
  }

  const forwardedFor = splitHeaderValues(headers['x-forwarded-for']);
  if (forwardedFor.length > 0) {
    let clientIp = remoteIp;
    let hopIndex = 0;

    for (let index = forwardedFor.length - 1; index >= 0; index -= 1) {
      if (!trustProxy(clientIp, hopIndex)) {
        break;
      }

      const nextIp = normalizeIpAddress(forwardedFor[index]);
      if (!nextIp) {
        return remoteIp;
      }

      clientIp = nextIp;
      hopIndex += 1;
    }

    return trustProxy(clientIp, hopIndex) ? remoteIp : clientIp;
  }

  const realIpValues = splitHeaderValues(headers['x-real-ip']);
  for (let index = realIpValues.length - 1; index >= 0; index -= 1) {
    const clientIp = normalizeIpAddress(realIpValues[index]);
    if (clientIp) {
      return clientIp;
    }
  }

  return remoteIp;
}

function splitHeaderValues(value: string | string[] | undefined): string[] {
  if (!value) {
    return [];
  }

  const values = Array.isArray(value) ? value : [value];
  return values
    .flatMap((header) => header.split(','))
    .map((address) => address.trim())
    .filter(Boolean);
}
