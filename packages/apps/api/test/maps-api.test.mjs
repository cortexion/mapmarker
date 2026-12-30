import assert from 'node:assert/strict';
import test from 'node:test';
import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../dist/app.module.js';
import { PrivacyExceptionFilter } from '../dist/common/filters/privacy-exception.filter.js';
import { parseCorsOrigins } from '../dist/config/configuration.js';
import { PrismaService } from '../dist/prisma/prisma.service.js';
import { nanoid } from 'nanoid';

test('Maps REST endpoints validate input, enforce IP ownership, and omit creator IPs', async (t) => {
  const previousTrustProxy = process.env.TRUST_PROXY;
  process.env.TRUST_PROXY = '127.0.0.1';

  const prisma = createFakePrisma();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .compile();
  const app = moduleRef.createNestApplication();
  app.enableCors({
    origin: parseCorsOrigins(
      'http://localhost:3000,https://mapmarker-web.onrender.com',
    ),
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new PrivacyExceptionFilter());
  await app.init();
  t.after(async () => {
    await app.close();
    if (previousTrustProxy === undefined) {
      delete process.env.TRUST_PROXY;
    } else {
      process.env.TRUST_PROXY = previousTrustProxy;
    }
  });

  const api = request(app.getHttpServer());
  const allowedPreflight = await api
    .options('/maps')
    .set('Origin', 'https://mapmarker-web.onrender.com')
    .set('Access-Control-Request-Method', 'GET');
  assert.equal(allowedPreflight.status, 204);
  assert.equal(
    allowedPreflight.headers['access-control-allow-origin'],
    'https://mapmarker-web.onrender.com',
  );

  const disallowedPreflight = await api
    .options('/maps')
    .set('Origin', 'https://unlisted.example')
    .set('Access-Control-Request-Method', 'GET');
  assert.equal(disallowedPreflight.headers['access-control-allow-origin'], undefined);

  const mapOwner = '198.51.100.10';
  const markerOwner = '198.51.100.20';
  const markerOwnerTwo = '198.51.100.21';
  const stranger = '203.0.113.30';

  const invalidMap = await api.post('/maps').send({ name: '' });
  assert.equal(invalidMap.status, 400);

  const invalidRegion = await api.post('/maps').send({ name: 'Bad region', region: 'mars' });
  assert.equal(invalidRegion.status, 400);

  const forbiddenCreatorIp = await api
    .post('/maps')
    .send({ name: 'Injected owner', creatorIP: stranger });
  assert.equal(forbiddenCreatorIp.status, 400);
  assert.doesNotMatch(JSON.stringify(forbiddenCreatorIp.body), new RegExp(stranger));

  const createdMapResponse = await api
    .post('/maps')
    .set('X-Forwarded-For', mapOwner)
    .send({ name: 'Helsinki' });
  assert.equal(createdMapResponse.status, 201);
  assert.equal(createdMapResponse.body.region, 'finland');
  assert.equal(createdMapResponse.body.enableDeletion, true);
  assert.match(createdMapResponse.body.slug, /^[A-Za-z0-9_-]{12}$/);
  assert.doesNotMatch(JSON.stringify(createdMapResponse.body), /creatorIP|198\.51\.100\.10/);
  const mapSlug = createdMapResponse.body.slug;

  const secondMapResponse = await api
    .post('/maps')
    .set('X-Forwarded-For', stranger)
    .send({ name: 'New Zealand', region: 'australia-nz' });
  assert.equal(secondMapResponse.status, 201);
  assert.equal(secondMapResponse.body.region, 'australia-nz');
  assert.equal(secondMapResponse.body.enableDeletion, true);
  const secondMapSlug = secondMapResponse.body.slug;
  assert.equal(prisma.maps.find((map) => map.slug === mapSlug).creatorIP, mapOwner);

  const invalidLatitude = await api
    .post(`/maps/${mapSlug}/markers`)
    .send({ name: 'Invalid coordinates', lat: 90.01, lng: 0 });
  assert.equal(invalidLatitude.status, 400);

  const invalidLongitude = await api
    .post(`/maps/${mapSlug}/markers`)
    .send({ name: 'Invalid coordinates', lat: 0, lng: -180.01 });
  assert.equal(invalidLongitude.status, 400);

  const createdMarkerResponse = await api
    .post(`/maps/${mapSlug}/markers`)
    .set('X-Forwarded-For', markerOwner)
    .send({ name: 'Market square', lat: 60.17, lng: 24.94 });
  assert.equal(createdMarkerResponse.status, 201);
  assert.equal(createdMarkerResponse.body.canModify, true);
  assert.doesNotMatch(JSON.stringify(createdMarkerResponse.body), /creatorIP|198\.51\.100\.20/);
  const markerId = createdMarkerResponse.body.id;
  assert.equal(prisma.markers.find((marker) => marker.id === markerId).creatorIP, markerOwner);

  const emptyMarkerName = await api
    .post(`/maps/${mapSlug}/markers`)
    .send({ name: '   ', lat: 0, lng: 0 });
  assert.equal(emptyMarkerName.status, 400);

  const secondMarkerResponse = await api
    .post(`/maps/${mapSlug}/markers`)
    .set('X-Forwarded-For', markerOwnerTwo)
    .send({ name: 'Harbor', lat: 60.1, lng: 24.9 });
  assert.equal(secondMarkerResponse.status, 201);
  const secondMarkerId = secondMarkerResponse.body.id;

  const detailForStranger = await api.get(`/maps/${mapSlug}`).set('X-Forwarded-For', stranger);
  assert.equal(detailForStranger.status, 200);
  assert.equal(detailForStranger.body.enableDeletion, false);
  assert.equal(
    detailForStranger.body.markers.every((marker) => !marker.canModify),
    true,
  );
  assert.doesNotMatch(JSON.stringify(detailForStranger.body), /creatorIP|198\.51\.100\./);

  const detailForMapOwner = await api.get(`/maps/${mapSlug}`).set('X-Forwarded-For', mapOwner);
  assert.equal(detailForMapOwner.status, 200);
  assert.equal(detailForMapOwner.body.enableDeletion, true);
  assert.equal(
    detailForMapOwner.body.markers.every((marker) => marker.canModify),
    true,
  );
  assert.doesNotMatch(JSON.stringify(detailForMapOwner.body), /creatorIP|198\.51\.100\./);

  const strangerUpdate = await api
    .patch(`/maps/${mapSlug}/markers/${markerId}`)
    .set('X-Forwarded-For', stranger)
    .send({ name: 'Not allowed' });
  assert.equal(strangerUpdate.status, 403);
  assert.doesNotMatch(
    JSON.stringify(strangerUpdate.body),
    /creatorIP|198\.51\.100\.10|203\.0\.113\.30/,
  );

  const invalidUpdate = await api
    .patch(`/maps/${mapSlug}/markers/${markerId}`)
    .set('X-Forwarded-For', markerOwner)
    .send({ lat: -90.01 });
  assert.equal(invalidUpdate.status, 400);

  const mapOwnerUpdate = await api
    .patch(`/maps/${mapSlug}/markers/${secondMarkerId}`)
    .set('X-Forwarded-For', mapOwner)
    .send({ name: 'Updated by map owner' });
  assert.equal(mapOwnerUpdate.status, 200);
  assert.equal(mapOwnerUpdate.body.canModify, true);
  assert.equal(mapOwnerUpdate.body.name, 'Updated by map owner');
  assert.doesNotMatch(JSON.stringify(mapOwnerUpdate.body), /creatorIP|198\.51\.100\.10/);

  const markerOwnerUpdate = await api
    .patch(`/maps/${mapSlug}/markers/${markerId}`)
    .set('X-Forwarded-For', markerOwner)
    .send({ lng: 25.1 });
  assert.equal(markerOwnerUpdate.status, 200);
  assert.equal(markerOwnerUpdate.body.lng, 25.1);
  assert.equal(markerOwnerUpdate.body.canModify, true);
  assert.doesNotMatch(JSON.stringify(markerOwnerUpdate.body), /creatorIP|198\.51\.100\.20/);

  const crossMapMarker = await api
    .post(`/maps/${secondMapSlug}/markers`)
    .set('X-Forwarded-For', markerOwnerTwo)
    .send({ name: 'Other map marker', lat: 1, lng: 1 });
  const crossMapDelete = await api
    .delete(`/maps/${mapSlug}/markers/${crossMapMarker.body.id}`)
    .set('X-Forwarded-For', mapOwner);
  assert.equal(crossMapDelete.status, 404);

  const listForOwner = await api.get('/maps').set('X-Forwarded-For', mapOwner);
  assert.equal(listForOwner.status, 200);
  assert.equal(listForOwner.body[0].slug, secondMapSlug);
  assert.equal(listForOwner.body.find((map) => map.slug === mapSlug).markerCount, 2);
  assert.equal(listForOwner.body.find((map) => map.slug === mapSlug).enableDeletion, true);
  assert.doesNotMatch(JSON.stringify(listForOwner.body), /creatorIP|198\.51\.100\./);

  const deniedMarkerDelete = await api
    .delete(`/maps/${mapSlug}/markers/${markerId}`)
    .set('X-Forwarded-For', stranger);
  assert.equal(deniedMarkerDelete.status, 403);

  const mapOwnerMarkerDelete = await api
    .delete(`/maps/${mapSlug}/markers/${secondMarkerId}`)
    .set('X-Forwarded-For', mapOwner);
  assert.equal(mapOwnerMarkerDelete.status, 200);
  assert.deepEqual(mapOwnerMarkerDelete.body, { success: true });

  const markerOwnerDelete = await api
    .delete(`/maps/${mapSlug}/markers/${markerId}`)
    .set('X-Forwarded-For', markerOwner);
  assert.equal(markerOwnerDelete.status, 200);
  assert.equal(prisma.markers.length, 1);

  const remainingMarker = await api
    .post(`/maps/${mapSlug}/markers`)
    .set('X-Forwarded-For', markerOwner)
    .send({ name: 'Keep on soft delete', lat: 60, lng: 24 });
  assert.equal(remainingMarker.status, 201);

  const deniedMapDelete = await api.delete(`/maps/${mapSlug}`).set('X-Forwarded-For', stranger);
  assert.equal(deniedMapDelete.status, 403);

  const mapDelete = await api.delete(`/maps/${mapSlug}`).set('X-Forwarded-For', mapOwner);
  assert.equal(mapDelete.status, 200);
  assert.deepEqual(mapDelete.body, { success: true });
  assert.ok(prisma.maps.find((map) => map.slug === mapSlug).deletedAt instanceof Date);
  assert.ok(prisma.markers.some((marker) => marker.id === remainingMarker.body.id));

  const deletedMapRead = await api.get(`/maps/${mapSlug}`);
  assert.equal(deletedMapRead.status, 404);
  const deletedMapMarkerCreate = await api
    .post(`/maps/${mapSlug}/markers`)
    .send({ name: 'No longer allowed', lat: 0, lng: 0 });
  assert.equal(deletedMapMarkerCreate.status, 404);
  const deletedMapMarkerUpdate = await api
    .patch(`/maps/${mapSlug}/markers/${remainingMarker.body.id}`)
    .send({ name: 'No longer allowed' });
  assert.equal(deletedMapMarkerUpdate.status, 404);
  const deletedMapMarkerDelete = await api.delete(
    `/maps/${mapSlug}/markers/${remainingMarker.body.id}`,
  );
  assert.equal(deletedMapMarkerDelete.status, 404);

  const listAfterDelete = await api.get('/maps');
  assert.equal(listAfterDelete.status, 200);
  assert.equal(
    listAfterDelete.body.some((map) => map.slug === mapSlug),
    false,
  );

  const invalidSlug = await api.get('/maps/not-a-valid-slug');
  assert.equal(invalidSlug.status, 400);
  const invalidMarkerId = await api
    .patch(`/maps/${secondMapSlug}/markers/!`)
    .set('X-Forwarded-For', stranger)
    .send({ name: 'Invalid id' });
  assert.equal(invalidMarkerId.status, 400);
  const unknownMap = await api.get('/maps/AAAAAAAAAAAA');
  assert.equal(unknownMap.status, 404);
  const missingMarker = await api
    .delete(`/maps/${secondMapSlug}/markers/missing-marker`)
    .set('X-Forwarded-For', stranger);
  assert.equal(missingMarker.status, 404);

  prisma.forceMapConflict = true;
  const conflict = await api
    .post('/maps')
    .set('X-Forwarded-For', mapOwner)
    .send({ name: 'Slug conflict' });
  assert.equal(conflict.status, 409);
  assert.doesNotMatch(JSON.stringify(conflict.body), /creatorIP|198\.51\.100\./);
});

function createFakePrisma() {
  const maps = [];
  const markers = [];
  const prisma = {
    maps,
    markers,
    forceMapConflict: false,

    async createMap(data) {
      if (prisma.forceMapConflict) {
        prisma.forceMapConflict = false;
        throw Object.assign(new Error('unique slug'), { code: 'P2002' });
      }

      const map = {
        id: `map-${maps.length + 1}`,
        slug: nanoid(12),
        createdAt: new Date(Date.now() + maps.length),
        updatedAt: new Date(Date.now() + maps.length),
        deletedAt: null,
        ...data,
      };
      maps.push(map);
      return map;
    },

    map: {
      async findMany({ where }) {
        return maps
          .filter((map) => where.deletedAt === undefined || map.deletedAt === where.deletedAt)
          .sort((left, right) => right.createdAt - left.createdAt)
          .map((map) => ({
            ...map,
            _count: {
              markers: markers.filter((marker) => marker.mapId === map.id).length,
            },
          }));
      },

      async findFirst({ where, include }) {
        const map = maps.find((candidate) =>
          Object.entries(where).every(([key, value]) => candidate[key] === value),
        );
        if (!map) return null;

        return include?.markers
          ? {
              ...map,
              markers: markers.filter((marker) => marker.mapId === map.id),
            }
          : map;
      },

      async updateMany({ where, data }) {
        const map = maps.find((candidate) =>
          Object.entries(where).every(([key, value]) => candidate[key] === value),
        );
        if (!map) return { count: 0 };
        Object.assign(map, data);
        return { count: 1 };
      },
    },

    marker: {
      async create({ data }) {
        if (!maps.some((map) => map.id === data.mapId && map.deletedAt === null)) {
          throw Object.assign(new Error('missing map'), { code: 'P2003' });
        }

        const marker = {
          id: `marker-${markers.length + 1}`,
          createdAt: new Date(),
          ...data,
        };
        markers.push(marker);
        return marker;
      },

      async findFirst({ where }) {
        return (
          markers.find((marker) =>
            Object.entries(where).every(([key, value]) => marker[key] === value),
          ) ?? null
        );
      },

      async update({ where, data }) {
        const marker = markers.find((candidate) => candidate.id === where.id);
        if (!marker) throw Object.assign(new Error('missing marker'), { code: 'P2025' });
        Object.assign(marker, data);
        return marker;
      },

      async delete({ where }) {
        const index = markers.findIndex((marker) => marker.id === where.id);
        if (index < 0) throw Object.assign(new Error('missing marker'), { code: 'P2025' });
        return markers.splice(index, 1)[0];
      },
    },
  };

  return prisma;
}
