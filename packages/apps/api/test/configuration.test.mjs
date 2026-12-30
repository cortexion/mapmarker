import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCorsOrigins } from '../dist/config/configuration.js';

test('defaults CORS to the local web origin', () => {
  assert.deepEqual(parseCorsOrigins(undefined), ['http://localhost:3000']);
});

test('parses a comma-separated list of exact frontend origins', () => {
  assert.deepEqual(
    parseCorsOrigins('http://localhost:3000, https://mapmarker-web.onrender.com'),
    ['http://localhost:3000', 'https://mapmarker-web.onrender.com'],
  );
});

test('deduplicates configured frontend origins', () => {
  assert.deepEqual(
    parseCorsOrigins('https://mapmarker-web.onrender.com,https://mapmarker-web.onrender.com'),
    ['https://mapmarker-web.onrender.com'],
  );
});

test('rejects invalid, wildcard, and non-origin CORS values', () => {
  assert.throws(() => parseCorsOrigins('not-an-origin'));
  assert.throws(() => parseCorsOrigins('*'));
  assert.throws(() => parseCorsOrigins('https://mapmarker-web.onrender.com/'));
  assert.throws(() => parseCorsOrigins('https://mapmarker-web.onrender.com,'));
});
