"use client";

import { Icon } from "leaflet";
import { Marker } from "react-leaflet";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";
import type { MarkerResponse } from "@/types/api";
import { MarkerPopup } from "./marker-popup";

const markerIconInstance = new Icon({
  iconRetinaUrl: markerIcon2x.src,
  iconUrl: markerIcon.src,
  shadowUrl: markerShadow.src,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

export function MapMarker({ marker }: Readonly<{ marker: MarkerResponse }>) {
  return (
    <Marker
      position={[marker.lat, marker.lng]}
      icon={markerIconInstance}
      title={marker.name}
      alt={marker.name}
    >
      <MarkerPopup name={marker.name} />
    </Marker>
  );
}
