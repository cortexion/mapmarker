"use client";

import { Popup } from "react-leaflet";

export function MarkerPopup({ name }: Readonly<{ name: string }>) {
  return (
    <Popup>
      <span className="font-semibold">{name}</span>
    </Popup>
  );
}
