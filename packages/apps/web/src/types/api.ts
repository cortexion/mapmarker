export type MapRegion = "finland" | "nordic" | "usa" | "australia-nz";

export interface MapResponse {
  id: string;
  slug: string;
  name: string;
  region: MapRegion;
  createdAt: string;
  updatedAt: string;
  enableDeletion: boolean;
}

export interface MapSummaryResponse extends MapResponse {
  markerCount: number;
}

export interface MarkerResponse {
  id: string;
  name: string;
  lat: number;
  lng: number;
  createdAt: string;
  mapId: string;
  canModify: boolean;
}

export interface MapDetailResponse extends MapResponse {
  markers: MarkerResponse[];
}

export interface CreateMapRequest {
  name: string;
  region?: MapRegion;
}

export interface CreateMarkerRequest {
  name: string;
  lat: number;
  lng: number;
}

export type UpdateMarkerRequest = Partial<CreateMarkerRequest>;

export interface SuccessResponse {
  success: true;
}
