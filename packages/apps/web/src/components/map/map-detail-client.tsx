"use client";

import dynamic from "next/dynamic";
import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiError, apiClient } from "@/lib/api/client";
import type {
  MapDetailResponse,
  MarkerResponse,
  SuccessResponse,
  UpdateMarkerRequest,
} from "@/types/api";
import { regionTranslationKeys } from "./region-config";

const InteractiveMap = dynamic(
  () => import("./interactive-map").then((module) => module.InteractiveMap),
  {
    ssr: false,
    loading: () => <MapCanvasLoading />,
  },
);

function MapCanvasLoading() {
  const t = useTranslations("MapPage");

  return (
    <div
      className="grid h-[min(70vh,680px)] min-h-[360px] place-items-center rounded-2xl bg-stone-200 text-sm text-stone-600"
      role="status"
    >
      {t("loading")}
    </div>
  );
}

type MarkerEditDraft = {
  markerId: string;
  name: string;
  lat: string;
  lng: string;
};

type BusyAction = "create-marker" | "delete-map" | string | null;

export function MapDetailClient({ slug }: Readonly<{ slug: string }>) {
  const t = useTranslations("MapPage");
  const regionName = useTranslations("Regions");
  const locale = useLocale();
  const router = useRouter();
  const [map, setMap] = useState<MapDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [busyAction, setBusyAction] = useState<BusyAction>(null);
  const [operationError, setOperationError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [markerName, setMarkerName] = useState("");
  const [markerLat, setMarkerLat] = useState("");
  const [markerLng, setMarkerLng] = useState("");
  const [isPickingLocation, setIsPickingLocation] = useState(false);
  const [locationPicked, setLocationPicked] = useState(false);
  const [editDraft, setEditDraft] = useState<MarkerEditDraft | null>(null);

  const refreshMap = useCallback(async () => {
    const updatedMap = await apiClient.get<MapDetailResponse>(
      `/maps/${encodeURIComponent(slug)}`,
    );
    setMap(updatedMap);
  }, [slug]);

  useEffect(() => {
    const controller = new AbortController();

    apiClient
      .get<MapDetailResponse>(`/maps/${encodeURIComponent(slug)}`, {
        signal: controller.signal,
      })
      .then(setMap)
      .catch((cause: unknown) => {
        if (cause instanceof Error && cause.name === "AbortError") {
          return;
        }
        setError(
          cause instanceof ApiError && cause.status === 403
            ? t("viewForbidden")
            : t("loadError"),
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [retryCount, slug, t]);

  function showOperationError(cause: unknown) {
    setOperationError(
      cause instanceof ApiError && cause.status === 403
        ? t("operationForbidden")
        : t("operationError"),
    );
    setSuccessMessage(null);
  }

  async function handleCreateMarker(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = markerName.trim();
    const lat = Number(markerLat);
    const lng = Number(markerLng);
    if (
      !trimmedName ||
      !markerLat.trim() ||
      !markerLng.trim() ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      setOperationError(t("invalidMarker"));
      setSuccessMessage(null);
      return;
    }

    setBusyAction("create-marker");
    setOperationError(null);
    setSuccessMessage(null);
    try {
      const createdMarker = await apiClient.post<
        MarkerResponse,
        { name: string; lat: number; lng: number }
      >(
        `/maps/${encodeURIComponent(slug)}/markers`,
        { name: trimmedName, lat, lng },
      );
      setMap((currentMap) =>
        currentMap
          ? { ...currentMap, markers: [...currentMap.markers, createdMarker] }
          : currentMap,
      );
      setMarkerName("");
      setMarkerLat("");
      setMarkerLng("");
      setLocationPicked(false);
      setIsPickingLocation(false);
      setSuccessMessage(t("markerCreated"));
      try {
        await refreshMap();
      } catch {
        setOperationError(t("refreshError"));
      }
    } catch (cause) {
      showOperationError(cause);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleUpdateMarker(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editDraft) return;

    const name = editDraft.name.trim();
    const lat = Number(editDraft.lat);
    const lng = Number(editDraft.lng);
    if (
      !name ||
      !editDraft.lat.trim() ||
      !editDraft.lng.trim() ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      setOperationError(t("invalidMarker"));
      setSuccessMessage(null);
      return;
    }

    setBusyAction(editDraft.markerId);
    setOperationError(null);
    setSuccessMessage(null);
    try {
      const request: UpdateMarkerRequest = { name, lat, lng };
      const updatedMarker = await apiClient.patch<
        MarkerResponse,
        UpdateMarkerRequest
      >(
        `/maps/${encodeURIComponent(slug)}/markers/${encodeURIComponent(editDraft.markerId)}`,
        request,
      );
      setMap((currentMap) =>
        currentMap
          ? {
              ...currentMap,
              markers: currentMap.markers.map((marker) =>
                marker.id === updatedMarker.id ? updatedMarker : marker,
              ),
            }
          : currentMap,
      );
      setEditDraft(null);
      setSuccessMessage(t("markerUpdated"));
      try {
        await refreshMap();
      } catch {
        setOperationError(t("refreshError"));
      }
    } catch (cause) {
      showOperationError(cause);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteMarker(marker: MarkerResponse) {
    if (!window.confirm(t("confirmDeleteMarker", { name: marker.name }))) {
      return;
    }

    setBusyAction(marker.id);
    setOperationError(null);
    setSuccessMessage(null);
    try {
      await apiClient.delete<SuccessResponse>(
        `/maps/${encodeURIComponent(slug)}/markers/${encodeURIComponent(marker.id)}`,
      );
      setMap((currentMap) =>
        currentMap
          ? {
              ...currentMap,
              markers: currentMap.markers.filter(
                (currentMarker) => currentMarker.id !== marker.id,
              ),
            }
          : currentMap,
      );
      setEditDraft(null);
      setSuccessMessage(t("markerDeleted"));
      try {
        await refreshMap();
      } catch {
        setOperationError(t("refreshError"));
      }
    } catch (cause) {
      showOperationError(cause);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteMap() {
    if (!map || !window.confirm(t("confirmDeleteMap", { name: map.name }))) {
      return;
    }

    setBusyAction("delete-map");
    setOperationError(null);
    try {
      await apiClient.delete<SuccessResponse>(`/maps/${encodeURIComponent(slug)}`);
      router.replace("/");
      router.refresh();
    } catch (cause) {
      showOperationError(cause);
      setBusyAction(null);
    }
  }

  function startEditing(marker: MarkerResponse) {
    setOperationError(null);
    setSuccessMessage(null);
    setIsPickingLocation(false);
    setEditDraft({
      markerId: marker.id,
      name: marker.name,
      lat: String(marker.lat),
      lng: String(marker.lng),
    });
  }

  function handleMapPick(lat: number, lng: number) {
    setMarkerLat(lat.toFixed(6));
    setMarkerLng(lng.toFixed(6));
    setLocationPicked(true);
    setIsPickingLocation(false);
  }

  const dateFormatter = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });

  return (
    <main className="mx-auto min-h-[60vh] w-full max-w-7xl px-6 py-12 sm:py-16">
      <Link className="text-sm font-semibold text-forest hover:underline" href="/">
        <span aria-hidden="true">←</span> {t("backToMaps")}
      </Link>

      {isLoading ? (
        <p className="mt-10 rounded-xl border border-stone-200 p-6 text-sm text-stone-600" role="status">
          {t("loading")}
        </p>
      ) : error ? (
        <div className="mt-10 rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-900" role="alert">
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
            {t("retry")}
          </button>
        </div>
      ) : map ? (
        <>
          <header className="mb-7 mt-8 flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.15em] text-stone-500">
                {regionName(regionTranslationKeys[map.region])}
              </p>
              <h1 className="mt-2 font-serif text-4xl tracking-tight text-forest sm:text-5xl">
                {map.name}
              </h1>
              <p className="mt-3 text-sm text-stone-600">
                {t("markerCount", { count: map.markers.length })}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <a className="button button-light" href="#marker-form">
                {t("addMarker")}
              </a>
              {map.enableDeletion === true ? (
                <button
                  className="button rounded border border-rose-300 text-rose-900 hover:bg-rose-50 disabled:opacity-60"
                  disabled={busyAction !== null}
                  onClick={handleDeleteMap}
                  type="button"
                >
                  {busyAction === "delete-map"
                    ? t("deletingMap")
                    : t("deleteMap")}
                </button>
              ) : null}
            </div>
          </header>

          <InteractiveMap
            markers={map.markers}
            region={map.region}
            emptyMessage={t("emptyMarkers")}
            mapLabel={t("mapLabel", { name: map.name })}
            isPickingLocation={isPickingLocation}
            onMapPick={handleMapPick}
          />

          <section className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
            <div>
              <h2 className="font-serif text-3xl text-forest">{t("markerListTitle")}</h2>
              <p className="mt-2 text-sm text-stone-600">{t("markerListIntro")}</p>

              {operationError ? (
                <p className="mt-5 rounded-lg bg-rose-50 p-3 text-sm text-rose-900" role="alert">
                  {operationError}
                </p>
              ) : null}
              {successMessage ? (
                <p className="mt-5 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900" role="status">
                  {successMessage}
                </p>
              ) : null}
              {isPickingLocation ? (
                <p className="mt-5 rounded-lg bg-lime-50 p-3 text-sm text-forest" role="status">
                  {t("pickLocationInstructions")}
                </p>
              ) : null}

              <ul className="mt-5 grid list-none gap-3 p-0">
                {map.markers.map((marker) => (
                  <li
                    className="rounded-xl border border-stone-200 bg-white/60 p-4 sm:p-5"
                    key={marker.id}
                  >
                    {marker.canModify === true &&
                    editDraft?.markerId === marker.id ? (
                      <form className="grid gap-4" onSubmit={handleUpdateMarker}>
                        <div className="grid gap-2">
                          <label className="text-sm font-semibold" htmlFor={`edit-name-${marker.id}`}>
                            {t("markerNameLabel")}
                          </label>
                          <input
                            className="min-h-11 rounded-lg border border-stone-300 bg-white px-3"
                            id={`edit-name-${marker.id}`}
                            maxLength={120}
                            onChange={(event) =>
                              setEditDraft({ ...editDraft, name: event.target.value })
                            }
                            required
                            value={editDraft.name}
                          />
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <CoordinateInput
                            id={`edit-lat-${marker.id}`}
                            label={t("latitudeLabel")}
                            max={90}
                            min={-90}
                            onChange={(value) =>
                              setEditDraft({ ...editDraft, lat: value })
                            }
                            value={editDraft.lat}
                          />
                          <CoordinateInput
                            id={`edit-lng-${marker.id}`}
                            label={t("longitudeLabel")}
                            max={180}
                            min={-180}
                            onChange={(value) =>
                              setEditDraft({ ...editDraft, lng: value })
                            }
                            value={editDraft.lng}
                          />
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            className="button button-light disabled:opacity-60"
                            disabled={busyAction !== null}
                            type="submit"
                          >
                            {busyAction === marker.id
                              ? t("savingMarker")
                              : t("saveMarker")}
                          </button>
                          <button
                            className="button rounded border border-stone-300"
                            disabled={busyAction !== null}
                            onClick={() => setEditDraft(null)}
                            type="button"
                          >
                            {t("cancel")}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0">
                          <h3 className="break-words font-serif text-xl text-forest">
                            {marker.name}
                          </h3>
                          <p className="mt-2 text-sm text-stone-600">
                            {t("coordinates", {
                              lat: marker.lat.toFixed(5),
                              lng: marker.lng.toFixed(5),
                            })}
                          </p>
                          <p className="mt-1 text-xs text-stone-500">
                            {t("markerCreatedAt", {
                              date: dateFormatter.format(new Date(marker.createdAt)),
                            })}
                          </p>
                        </div>
                        {marker.canModify === true ? (
                          <div className="flex flex-wrap gap-2">
                            <button
                              className="rounded border border-stone-300 px-3 py-2 text-sm font-semibold text-forest hover:bg-stone-50 disabled:opacity-60"
                              disabled={busyAction !== null}
                              onClick={() => startEditing(marker)}
                              type="button"
                            >
                              {t("editMarker")}
                            </button>
                            <button
                              className="rounded border border-rose-300 px-3 py-2 text-sm font-semibold text-rose-900 hover:bg-rose-50 disabled:opacity-60"
                              disabled={busyAction !== null}
                              onClick={() => handleDeleteMarker(marker)}
                              type="button"
                            >
                              {busyAction === marker.id
                                ? t("deletingMarker")
                                : t("deleteMarker")}
                            </button>
                          </div>
                        ) : null}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <form
              className="grid content-start gap-5 rounded-2xl border border-stone-200 bg-white/60 p-6 sm:p-7"
              id="marker-form"
              onSubmit={handleCreateMarker}
            >
              <div>
                <h2 className="font-serif text-3xl text-forest">{t("newMarkerTitle")}</h2>
                <p className="mt-2 text-sm leading-6 text-stone-600">{t("newMarkerIntro")}</p>
              </div>
              <div className="grid gap-2">
                <label className="text-sm font-semibold" htmlFor="marker-name">
                  {t("markerNameLabel")}
                </label>
                <input
                  className="min-h-11 rounded-lg border border-stone-300 bg-white px-3"
                  id="marker-name"
                  maxLength={120}
                  onChange={(event) => setMarkerName(event.target.value)}
                  required
                  value={markerName}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <CoordinateInput
                  id="marker-lat"
                  label={t("latitudeLabel")}
                  max={90}
                  min={-90}
                  onChange={setMarkerLat}
                  value={markerLat}
                />
                <CoordinateInput
                  id="marker-lng"
                  label={t("longitudeLabel")}
                  max={180}
                  min={-180}
                  onChange={setMarkerLng}
                  value={markerLng}
                />
              </div>
              <button
                className="w-fit rounded border border-forest px-4 py-2 text-sm font-semibold text-forest hover:bg-forest/5 disabled:opacity-60"
                disabled={busyAction !== null}
                onClick={() => {
                  setIsPickingLocation((picking) => !picking);
                  setOperationError(null);
                  setLocationPicked(false);
                }}
                type="button"
              >
                {isPickingLocation ? t("cancelPick") : t("pickOnMap")}
              </button>
              {locationPicked ? (
                <p className="-mt-3 text-sm text-forest" role="status">
                  {t("locationPicked")}
                </p>
              ) : null}
              <button
                className="button button-light w-fit disabled:cursor-not-allowed disabled:opacity-60"
                disabled={busyAction !== null}
                type="submit"
              >
                {busyAction === "create-marker"
                  ? t("creatingMarker")
                  : t("createMarker")}
              </button>
            </form>
          </section>
        </>
      ) : null}
    </main>
  );
}

function CoordinateInput({
  id,
  label,
  min,
  max,
  value,
  onChange,
}: Readonly<{
  id: string;
  label: string;
  min: number;
  max: number;
  value: string;
  onChange: (value: string) => void;
}>) {
  return (
    <div className="grid gap-2">
      <label className="text-sm font-semibold" htmlFor={id}>
        {label}
      </label>
      <input
        className="min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3"
        id={id}
        max={max}
        min={min}
        onChange={(event) => onChange(event.target.value)}
        required
        step="any"
        type="number"
        value={value}
      />
    </div>
  );
}
