import type { MapRegion } from "@/types/api";

export interface RegionView {
  center: [number, number];
  zoom: number;
}

export const regionTranslationKeys = {
  finland: "finland",
  nordic: "nordic",
  usa: "usa",
  "australia-nz": "australiaNz",
} as const satisfies Record<MapRegion, string>;

export const regionViews: Record<MapRegion, RegionView> = {
  finland: { center: [64.5, 26], zoom: 5 },
  nordic: { center: [62, 15], zoom: 4 },
  usa: { center: [39, -98], zoom: 4 },
  "australia-nz": { center: [-35, 155], zoom: 4 },
};
