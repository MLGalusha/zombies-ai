"use client";

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: HTMLElement,
        opts: {
          videoId: string;
          playerVars?: { start?: number; modestbranding?: number; rel?: number };
          events?: { onReady?: () => void };
        },
      ) => YTPlayer;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

type YTPlayer = {
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  loadVideoById: (opts: { videoId: string; startSeconds?: number }) => void;
  destroy: () => void;
};

let apiLoading: Promise<void> | null = null;
function loadYouTubeAPI(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.YT) return Promise.resolve();
  if (apiLoading) return apiLoading;
  apiLoading = new Promise<void>((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    document.head.appendChild(script);
  });
  return apiLoading;
}

type Props = {
  videoId: string | null;
  startSec: number;
};

export default function VideoEmbed({ videoId, startSec }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const currentIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!videoId || !mountRef.current) return;
    let cancelled = false;
    loadYouTubeAPI().then(() => {
      if (cancelled || !mountRef.current || !window.YT) return;
      if (playerRef.current && currentIdRef.current === videoId) {
        playerRef.current.seekTo(startSec, true);
        return;
      }
      if (playerRef.current) {
        playerRef.current.loadVideoById({ videoId, startSeconds: startSec });
        currentIdRef.current = videoId;
        return;
      }
      const host = document.createElement("div");
      mountRef.current.innerHTML = "";
      mountRef.current.appendChild(host);
      playerRef.current = new window.YT.Player(host, {
        videoId,
        playerVars: { start: startSec, modestbranding: 1, rel: 0 },
      });
      currentIdRef.current = videoId;
    });
    return () => {
      cancelled = true;
    };
  }, [videoId, startSec]);

  useEffect(() => {
    return () => {
      playerRef.current?.destroy();
      playerRef.current = null;
      currentIdRef.current = null;
    };
  }, []);

  if (!videoId) {
    return (
      <div className="w-full aspect-video bg-zinc-900 border border-zinc-800 rounded-md flex items-center justify-center text-xs text-zinc-500">
        Ask a question to see a relevant clip
      </div>
    );
  }

  return (
    <div className="w-full aspect-video bg-black rounded-md overflow-hidden">
      <div ref={mountRef} className="w-full h-full" />
    </div>
  );
}
