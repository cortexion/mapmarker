export interface MapOwnership {
  creatorIP: string;
  deletedAt: Date | null;
}

export interface MarkerOwnership {
  creatorIP: string;
}

export function canViewMap(map: Pick<MapOwnership, 'deletedAt'>): boolean {
  return map.deletedAt === null;
}

export function canDeleteMap(map: MapOwnership, requesterIP: string | undefined): boolean {
  return canViewMap(map) && requesterIP !== undefined && map.creatorIP === requesterIP;
}

export function canCreateMarkerOnMap(map: Pick<MapOwnership, 'deletedAt'>): boolean {
  return canViewMap(map);
}

export function canModifyMarker(
  marker: MarkerOwnership,
  mapCreatorIP: string,
  requesterIP: string | undefined,
): boolean {
  return (
    requesterIP !== undefined && (requesterIP === mapCreatorIP || requesterIP === marker.creatorIP)
  );
}
