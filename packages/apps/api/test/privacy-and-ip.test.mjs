import assert from 'node:assert/strict';
import test from 'node:test';
import { Logger } from '@nestjs/common';
import { toMapDetailResponseDto } from '../dist/common/dto/map-response.dto.js';
import { PrivacyExceptionFilter } from '../dist/common/filters/privacy-exception.filter.js';
import {
  createProxyTrustFunction,
  extractClientIp,
  normalizeIpAddress,
  parseTrustedProxyRanges,
} from '../dist/common/ip/client-ip.js';
import {
  canCreateMarkerOnMap,
  canDeleteMap,
  canModifyMarker,
  canViewMap,
} from '../dist/common/ownership/ownership.js';

const noTrustedProxies = createProxyTrustFunction([]);
const trustedProxies = createProxyTrustFunction(parseTrustedProxyRanges('10.0.0.0/8'));

test('normalizes IPv4-mapped IPv6 and canonicalizes IPv6', () => {
  assert.equal(normalizeIpAddress('::ffff:192.0.2.15'), '192.0.2.15');
  assert.equal(normalizeIpAddress('2001:0db8:0:0:0:0:0:1'), '2001:db8::1');
  assert.equal(extractClientIp('2001:0db8::1', {}, noTrustedProxies), '2001:db8::1');
});

test('uses the socket IPv4 address and ignores forwarded headers by default', () => {
  assert.equal(
    extractClientIp(
      '192.0.2.15',
      {
        'x-forwarded-for': '198.51.100.20',
        'x-real-ip': '198.51.100.30',
      },
      noTrustedProxies,
    ),
    '192.0.2.15',
  );
});

test('walks a multi-hop X-Forwarded-For chain from trusted proxies', () => {
  assert.equal(
    extractClientIp('10.0.0.3', { 'x-forwarded-for': '198.51.100.20, 10.0.0.2' }, trustedProxies),
    '198.51.100.20',
  );
});

test('uses X-Real-IP only when the immediate peer is trusted', () => {
  assert.equal(
    extractClientIp('10.0.0.3', { 'x-real-ip': '2001:db8::1' }, trustedProxies),
    '2001:db8::1',
  );
});

test('falls back to the trusted peer for malformed forwarding chains', () => {
  assert.equal(
    extractClientIp('10.0.0.3', { 'x-forwarded-for': 'not-an-ip' }, trustedProxies),
    '10.0.0.3',
  );
});

test('rejects wildcard and all-address proxy trust ranges', () => {
  assert.throws(() => parseTrustedProxyRanges('*'));
  assert.throws(() => parseTrustedProxyRanges('0.0.0.0/0'));
  assert.throws(() => parseTrustedProxyRanges('::/0'));
  assert.throws(() => createProxyTrustFunction(['0.0.0.0/0']));
});

test('applies map and marker ownership rules without authentication', () => {
  const map = { creatorIP: '192.0.2.1', deletedAt: null };
  const deletedMap = { ...map, deletedAt: new Date() };
  const marker = { creatorIP: '198.51.100.2' };

  assert.equal(canViewMap(map), true);
  assert.equal(canViewMap(deletedMap), false);
  assert.equal(canDeleteMap(map, '192.0.2.1'), true);
  assert.equal(canDeleteMap(map, '198.51.100.2'), false);
  assert.equal(canCreateMarkerOnMap(map), true);
  assert.equal(canCreateMarkerOnMap(deletedMap), false);
  assert.equal(canModifyMarker(marker, map.creatorIP, map.creatorIP), true);
  assert.equal(canModifyMarker(marker, map.creatorIP, marker.creatorIP), true);
  assert.equal(canModifyMarker(marker, map.creatorIP, '203.0.113.3'), false);
});

test('serializes map and nested markers without creator IPs', () => {
  const createdAt = new Date('2026-01-01T00:00:00.000Z');
  const response = toMapDetailResponseDto(
    {
      id: 'map-id',
      slug: 'map-slug',
      name: 'Public map',
      creatorIP: '192.0.2.1',
      region: 'finland',
      createdAt,
      updatedAt: createdAt,
      deletedAt: null,
      markers: [
        {
          id: 'marker-id',
          name: 'Public marker',
          lat: 60.17,
          lng: 24.94,
          creatorIP: '198.51.100.2',
          createdAt,
          mapId: 'map-id',
        },
      ],
    },
    '192.0.2.1',
  );

  assert.equal(response.enableDeletion, true);
  assert.equal(response.markers[0].canModify, true);
  assert.doesNotMatch(JSON.stringify(response), /creatorIP|192\.0\.2\.1|198\.51\.100\.2/);
});

test('returns generic exception responses without exception details', () => {
  let responseBody;
  const loggedMessages = [];
  const response = {
    status() {
      return this;
    },
    json(body) {
      responseBody = body;
    },
  };
  const host = {
    switchToHttp() {
      return { getResponse: () => response };
    },
  };
  const exception = new Error('Failed for 192.0.2.1 with private data');
  exception.code = 'P2039';
  exception.meta = {
    driverAdapterError: {
      cause: {
        originalCode: '23514',
        originalMessage: 'private database message',
      },
    },
  };
  const originalLoggerError = Logger.prototype.error;
  Logger.prototype.error = function (message) {
    loggedMessages.push(String(message));
  };

  try {
    new PrivacyExceptionFilter().catch(exception, host);
  } finally {
    Logger.prototype.error = originalLoggerError;
  }

  assert.deepEqual(responseBody, {
    statusCode: 500,
    message: 'Internal server error',
  });
  assert.doesNotMatch(JSON.stringify(responseBody), /192\.0\.2\.1/);
  assert.match(loggedMessages[0], /Error, code=P2039, databaseCode=23514/);
  assert.doesNotMatch(
    loggedMessages.join('\n'),
    /192\.0\.2\.1|private data|private database message/,
  );
});
