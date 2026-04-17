"use client";

import { useEffect, useMemo, useRef } from "react";
import L, { CRS, LatLngBoundsExpression } from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Waypoint } from "@/types/content";

const IMAGE_WIDTH = 1693;
const IMAGE_HEIGHT = 1080;
const IMAGE_URL = "/map-rave.png";

type Props = {
  waypoints: Waypoint[];
  highlightedIds: string[];
};

function makePinIcon(highlighted: boolean): L.DivIcon {
  const color = highlighted ? "#f59e0b" : "#e4e4e7";
  const ring = highlighted ? "animate-ping bg-amber-400" : "";
  return L.divIcon({
    className: "",
    html: `<div class="relative flex items-center justify-center">
      <div class="absolute w-6 h-6 rounded-full ${ring} opacity-70"></div>
      <div class="w-3 h-3 rounded-full border border-zinc-900" style="background:${color}"></div>
    </div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

export default function MapCanvas({ waypoints, highlightedIds }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());

  const highlightedSet = useMemo(
    () => new Set(highlightedIds),
    [highlightedIds],
  );

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const bounds: LatLngBoundsExpression = [
      [0, 0],
      [IMAGE_HEIGHT, IMAGE_WIDTH],
    ];
    const map = L.map(containerRef.current, {
      crs: CRS.Simple,
      minZoom: -2,
      maxZoom: 2,
      zoomControl: false,
      attributionControl: false,
      zoomSnap: 0.25,
    });
    L.imageOverlay(IMAGE_URL, bounds).addTo(map);
    map.fitBounds(bounds);
    map.setMaxBounds(bounds);
    mapRef.current = map;
    const ro = new ResizeObserver(() => {
      map.invalidateSize();
      map.fitBounds(bounds);
    });
    ro.observe(containerRef.current);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const existing = markersRef.current;
    for (const [id, marker] of existing) {
      if (!waypoints.find((w) => w.id === id)) {
        marker.remove();
        existing.delete(id);
      }
    }
    for (const wp of waypoints) {
      const latY = IMAGE_HEIGHT - wp.y;
      const lng = wp.x;
      const highlighted = highlightedSet.has(wp.id);
      const icon = makePinIcon(highlighted);
      let marker = existing.get(wp.id);
      if (!marker) {
        marker = L.marker([latY, lng], { icon }).bindTooltip(wp.label, {
          direction: "top",
          offset: [0, -8],
          className: "!bg-zinc-900 !border-zinc-700 !text-zinc-100 !text-xs",
        });
        marker.addTo(map);
        existing.set(wp.id, marker);
      } else {
        marker.setIcon(icon);
      }
    }
  }, [waypoints, highlightedSet]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || highlightedIds.length === 0) return;
    const targets = waypoints.filter((w) => highlightedIds.includes(w.id));
    if (targets.length === 0) return;
    if (targets.length === 1) {
      const t = targets[0];
      map.flyTo([IMAGE_HEIGHT - t.y, t.x], map.getZoom(), { duration: 0.6 });
    } else {
      const lats = targets.map((t) => IMAGE_HEIGHT - t.y);
      const lngs = targets.map((t) => t.x);
      map.flyToBounds(
        [
          [Math.min(...lats), Math.min(...lngs)],
          [Math.max(...lats), Math.max(...lngs)],
        ],
        { padding: [40, 40], duration: 0.6 },
      );
    }
  }, [highlightedIds, waypoints]);

  return <div ref={containerRef} className="w-full h-full bg-zinc-900" />;
}
