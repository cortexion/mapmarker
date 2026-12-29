import type { Marker } from '../../generated/prisma/client.js';
import { canModifyMarker } from '../ownership/ownership.js';

export interface MarkerResponseDto {
  id: string;
  mapId: string;
  name: string;
  lat: number;
  lng: number;
  createdAt: Date;
  canModify: boolean;
}

export function toMarkerResponseDto(
  marker: Marker,
  mapCreatorIP: string,
  requesterIP: string | undefined,
): MarkerResponseDto {
  return {
    id: marker.id,
    mapId: marker.mapId,
    name: marker.name,
    lat: marker.lat,
    lng: marker.lng,
    createdAt: marker.createdAt,
    canModify: canModifyMarker(marker, mapCreatorIP, requesterIP),
  };
}
