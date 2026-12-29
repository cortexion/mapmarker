"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { ApiError, apiClient } from "@/lib/api/client";
import type { CreateMapRequest, MapRegion, MapResponse } from "@/types/api";
import { regionTranslationKeys } from "./region-config";

const regions: MapRegion[] = ["finland", "nordic", "usa", "australia-nz"];

export function MapCreationForm() {
  const t = useTranslations("MapForm");
  const regionName = useTranslations("Regions");
  const router = useRouter();
  const [name, setName] = useState("");
  const [region, setRegion] = useState<MapRegion>("finland");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(t("nameRequired"));
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      const request: CreateMapRequest = { name: trimmedName, region };
      const createdMap = await apiClient.post<MapResponse, CreateMapRequest>(
        "/maps",
        request,
      );
      router.push(`/maps/${createdMap.slug}`);
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.status === 403
          ? t("createForbidden")
          : t("createError"),
      );
      setIsSubmitting(false);
    }
  }

  return (
    <form className="listing-create-form" onSubmit={handleSubmit}>
      <div className="listing-form-field">
        <label htmlFor="map-name">{t("listingNameLabel")}</label>
        <input
          autoComplete="off"
          id="map-name"
          maxLength={120}
          onChange={(event) => setName(event.target.value)}
          placeholder={t("listingNamePlaceholder")}
          required
          value={name}
        />
      </div>

      <div className="listing-form-field">
        <label htmlFor="map-region">{t("regionLabel")}</label>
        <select
          id="map-region"
          onChange={(event) => {
            const nextRegion = regions.find(
              (mapRegion) => mapRegion === event.target.value,
            );
            if (nextRegion) setRegion(nextRegion);
          }}
          value={region}
        >
          {regions.map((mapRegion) => (
            <option key={mapRegion} value={mapRegion}>
              {regionName(regionTranslationKeys[mapRegion])}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <p className="listing-form-error" role="alert">
          {error}
        </p>
      ) : null}

      <button className="listing-create-button" disabled={isSubmitting} type="submit">
        {isSubmitting ? t("creating") : t("submit")}
      </button>
    </form>
  );
}
