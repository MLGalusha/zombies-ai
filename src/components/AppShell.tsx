"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Chat from "./Chat";
import VideoEmbed from "./VideoEmbed";
import ReferenceBar from "./ReferenceBar";
import type { Task, Video, Waypoint, References } from "@/types/content";

const MapCanvas = dynamic(() => import("./MapCanvas"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-zinc-900 flex items-center justify-center text-xs text-zinc-500">
      Loading map…
    </div>
  ),
});

type Props = {
  tasks: Task[];
  videos: Pick<Video, "id" | "title" | "channel" | "channel_url" | "url">[];
  waypoints: Waypoint[];
};

export default function AppShell({ tasks, videos, waypoints }: Props) {
  const [refs, setRefs] = useState<References | null>(null);

  return (
    <div className="flex-1 flex flex-col md:flex-row min-h-0">
      <section className="flex-1 flex flex-col min-h-0 md:border-r md:border-zinc-800">
        <Chat onReferences={setRefs} />
        <ReferenceBar
          refs={refs}
          tasks={tasks}
          videos={videos}
          waypoints={waypoints}
        />
      </section>
      <aside className="flex flex-col min-h-0 border-t md:border-t-0 border-zinc-800 md:flex-1">
        <div className="h-[40vh] md:h-auto md:flex-1 md:min-h-0 bg-zinc-900">
          <MapCanvas
            waypoints={waypoints}
            highlightedIds={refs?.waypoint_ids ?? []}
          />
        </div>
        <div className="border-t border-zinc-800 p-3">
          <VideoEmbed
            videoId={refs?.suggested_video?.video_id ?? null}
            startSec={refs?.suggested_video?.start_sec ?? 0}
          />
        </div>
      </aside>
    </div>
  );
}
