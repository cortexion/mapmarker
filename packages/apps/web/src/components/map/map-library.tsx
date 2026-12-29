"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ApiError, apiClient } from "@/lib/api/client";
import type { MapSummaryResponse } from "@/types/api";

export function MapLibrary() {
  const t = useTranslations("HomePage");
  const [maps, setMaps] = useState<MapSummaryResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    apiClient
      .get<MapSummaryResponse[]>("/maps", { signal: controller.signal })
      .then(setMaps)
      .catch((cause: unknown) => {
        if (cause instanceof Error && cause.name === "AbortError") {
          return;
        }
        setError(
          cause instanceof ApiError && cause.status === 403
            ? t("mapsForbidden")
            : t("mapsError"),
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [retryCount, t]);

  if (isLoading) {
    return (
      <p className="mt-8 rounded-xl border border-stone-200 p-6 text-sm text-stone-600" role="status">
        {t("mapsLoading")}
      </p>
    );
  }

  if (error) {
    return (
      <div className="mt-8 rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-900" role="alert">
        <p>{error}</p>
        <button
          className="mt-4 rounded-md bg-rose-900 px-4 py-2 font-semibold text-white hover:bg-rose-800"
          onClick={() => {
            setIsLoading(true);
            setError(null);
            setRetryCount((count) => count + 1);
          }}
          type="button"
        >
          {t("mapsRetry")}
        </button>
      </div>
    );
  }

  if (maps.length === 0) {
    return (
      <p className="listing-empty" role="status">
        <strong>{t("emptyTitle")}</strong> {t("emptyDescription")}
      </p>
    );
  }

  return (
    <ul className="map-list">
      {maps.map((map) => (
        <li key={map.id}>
          <Link className="map-list-row" href={`/maps/${map.slug}`}>
            <svg className="map-list-icon" viewBox="0 0 28 28" fill="none" aria-hidden="true">
              <path d="m3 6 7-3 8 3 7-3v19l-7 3-8-3-7 3V6Z" />
              <path d="M10 3v19m8-16v19" />
            </svg>
            <span className="map-list-copy">
              <strong>{map.name}</strong>
              <span>{t("mapSummary", { count: map.markerCount, slug: map.slug })}</span>
            </span>
            <svg className="map-list-chevron" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="m6 3 5 5-5 5" />
            </svg>
          </Link>
        </li>
      ))}
    </ul>
  );
}
