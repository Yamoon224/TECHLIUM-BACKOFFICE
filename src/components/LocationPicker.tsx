"use client";

import "leaflet/dist/leaflet.css";
import type { Map as LeafletMap, Marker } from "leaflet";
import { useEffect, useRef } from "react";
import { useAppearance } from "@/components/AppearanceProvider";

/** Abidjan: where the map opens while the shop has no point yet. */
const DEFAULT_CENTER: [number, number] = [5.3013244, -4.0021515];

export interface PickedPoint {
  latitude: number;
  longitude: number;
}

/** Seven decimals is about a centimetre: more than a shop needs, and what the form shows. */
const round = (value: number) => Math.round(value * 1e7) / 1e7;

/**
 * A map to place the shop: click anywhere, or drag the pin, and `onPick` receives the coordinates.
 * The pin follows the point when it is typed in the fields instead (`latitude` / `longitude`).
 * OpenStreetMap tiles, no API key.
 */
export function LocationPicker({
  latitude,
  longitude,
  onPick,
}: {
  latitude: number | null;
  longitude: number | null;
  onPick: (point: PickedPoint) => void;
}) {
  const { tr } = useAppearance();
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const placePin = useRef<((at: { lat: number; lng: number }) => void) | null>(null);
  const onPickRef = useRef(onPick);
  const latest = useRef({ latitude, longitude });

  useEffect(() => {
    onPickRef.current = onPick;
    latest.current = { latitude, longitude };
  });

  // The map is built once, in the browser only (Leaflet needs `window`).
  useEffect(() => {
    let cancelled = false;

    void import("leaflet").then((module) => {
      if (cancelled || !container.current || map.current) return;

      const L = (module as { default?: typeof import("leaflet") }).default ?? module;
      const { latitude: lat, longitude: lng } = latest.current;
      const hasPoint = lat !== null && lng !== null && Number.isFinite(lat) && Number.isFinite(lng);

      const instance = L.map(container.current, { scrollWheelZoom: false }).setView(hasPoint ? [lat, lng] : DEFAULT_CENTER, hasPoint ? 16 : 13);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(instance);

      // A plain CSS pin: Leaflet's default marker images do not survive bundling.
      const icon = L.divIcon({
        className: "",
        html: '<span style="display:block;width:24px;height:24px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#f59e0b;border:3px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.5)"></span>',
        iconSize: [24, 24],
        iconAnchor: [12, 24],
      });

      const place = (at: { lat: number; lng: number }) => {
        if (marker.current) marker.current.setLatLng(at);
        else {
          marker.current = L.marker(at, { icon, draggable: true }).addTo(instance);
          marker.current.on("dragend", () => {
            const moved = marker.current?.getLatLng();
            if (moved) onPickRef.current({ latitude: round(moved.lat), longitude: round(moved.lng) });
          });
        }
      };

      placePin.current = place;
      if (hasPoint) place({ lat, lng });

      instance.on("click", (event) => {
        place(event.latlng);
        onPickRef.current({ latitude: round(event.latlng.lat), longitude: round(event.latlng.lng) });
      });

      map.current = instance;
      // The card may still be laying out when the map is created.
      setTimeout(() => instance.invalidateSize(), 0);
    });

    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
      placePin.current = null;
    };
  }, []);

  // A point typed in the fields moves the pin and the view.
  useEffect(() => {
    const instance = map.current;
    if (!instance || latitude === null || longitude === null || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return;

    const at = { lat: latitude, lng: longitude };
    const current = marker.current?.getLatLng();
    if (current && Math.abs(current.lat - at.lat) < 1e-9 && Math.abs(current.lng - at.lng) < 1e-9) return;

    placePin.current?.(at);
    instance.setView(at, Math.max(instance.getZoom(), 15));
  }, [latitude, longitude]);

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={container}
        role="application"
        aria-label={tr("Carte pour placer la boutique")}
        className="relative z-0 h-72 w-full overflow-hidden rounded-sm border border-line"
      />
      <p className="text-xs text-ink-soft">{tr("Cliquez sur la carte ou déplacez le repère : la latitude et la longitude se remplissent toutes seules.")}</p>
    </div>
  );
}
