import type { Map as PrismaMap, Marker as PrismaMarker } from '../../generated/prisma/client.js';
import { MapRegion } from './map-region.js';
import { canDeleteMap } from '../ownership/ownership.js';
import { toMarkerResponseDto, type MarkerResponseDto } from './marker-response.dto.js';

export interface MapResponseDto {
  id: string;
  slug: string;
  name: string;
  region: MapRegion;
  createdAt: Date;
  updatedAt: Date;
  enableDeletion: boolean;
}

export interface MapSummaryResponseDto extends MapResponseDto {
  markerCount: number;
}

export interface MapDetailResponseDto extends MapResponseDto {
  markers: MarkerResponseDto[];
}

function mapResponseFields(map: PrismaMap, requesterIP: string | undefined): MapResponseDto {
  return {
    id: map.id,
    slug: map.slug,
    name: map.name,
    region: toMapRegion(map.region),
    createdAt: map.createdAt,
    updatedAt: map.updatedAt,
    enableDeletion: canDeleteMap(map, requesterIP),
  };
}

function toMapRegion(region: string): MapRegion {
  switch (region) {
    case MapRegion.Finland:
    case MapRegion.Nordic:
    case MapRegion.Usa:
    case MapRegion.AustraliaNz:
      return region;
    default:
      throw new Error('The database contains an unsupported map region.');
  }
}

export function toMapResponseDto(map: PrismaMap, requesterIP: string | undefined): MapResponseDto {
  return mapResponseFields(map, requesterIP);
}

export function toMapSummaryResponseDto(
  map: PrismaMap & { _count: { markers: number } },
  requesterIP: string | undefined,
): MapSummaryResponseDto {
  return {
    ...mapResponseFields(map, requesterIP),
    markerCount: map._count.markers,
  };
}

export function toMapDetailResponseDto(
  map: PrismaMap & { markers: PrismaMarker[] },
  requesterIP: string | undefined,
): MapDetailResponseDto {
  return {
    ...mapResponseFields(map, requesterIP),
    markers: map.markers.map((marker) => toMarkerResponseDto(marker, map.creatorIP, requesterIP)),
  };
}
