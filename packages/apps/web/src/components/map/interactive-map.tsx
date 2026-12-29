"use client";

import { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import type { MapRegion, MarkerResponse } from "@/types/api";
import { regionViews } from "./region-config";
import { MapMarker } from "./map-marker";

interface InteractiveMapProps {
  markers: MarkerResponse[];
  region: MapRegion;
  emptyMessage: string;
  mapLabel: string;
  isPickingLocation?: boolean;
  onMapPick?: (lat: number, lng: number) => void;
}

function MapResizeHandler() {
  const map = useMap();

  useEffect(() => {
    const container = map.getContainer();
    const observer = new ResizeObserver(() => {
      map.invalidateSize({ pan: false });
    });
    observer.observe(container);

    return () => observer.disconnect();
  }, [map]);

  return null;
}

function MapLocationPicker({
  enabled,
  onMapPick,
}: Readonly<{
  enabled: boolean;
  onMapPick?: (lat: number, lng: number) => void;
}>) {
  useMapEvents({
    click(event) {
      if (enabled && onMapPick) {
        onMapPick(event.latlng.lat, event.latlng.lng);
      }
    },
  });

  return null;
}

export function InteractiveMap({
  markers,
  region,
  emptyMessage,
  mapLabel,
  isPickingLocation = false,
  onMapPick,
}: InteractiveMapProps) {
  const view = regionViews[region];

  return (
    <section aria-label={mapLabel}>
      <div
        className={`h-[min(70vh,680px)] min-h-[360px] w-full overflow-hidden rounded-2xl border border-stone-200 ${
          isPickingLocation ? "cursor-crosshair" : ""
        }`}
      >
        <MapContainer
          center={view.center}
          zoom={view.zoom}
          scrollWheelZoom
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapResizeHandler />
          <MapLocationPicker
            enabled={isPickingLocation}
            onMapPick={onMapPick}
          />
          {markers.map((marker) => (
            <MapMarker key={marker.id} marker={marker} />
          ))}
        </MapContainer>
      </div>
      {markers.length === 0 ? (
        <p className="mt-4 text-sm text-stone-600" role="status">
          {emptyMessage}
        </p>
      ) : null}
    </section>
  );
}
