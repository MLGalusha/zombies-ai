"use client";

import type { Task, Video, Waypoint, References } from "@/types/content";

type Props = {
  refs: References | null;
  tasks: Task[];
  videos: Pick<Video, "id" | "title" | "channel" | "channel_url" | "url">[];
  waypoints: Waypoint[];
};

export default function ReferenceBar({ refs, tasks, videos, waypoints }: Props) {
  if (!refs) return null;
  const referencedTasks = refs.task_ids
    .map((id) => tasks.find((t) => t.id === id))
    .filter(Boolean) as Task[];
  const referencedWaypoints = refs.waypoint_ids
    .map((id) => waypoints.find((w) => w.id === id))
    .filter(Boolean) as Waypoint[];
  const video = refs.suggested_video
    ? videos.find((v) => v.id === refs.suggested_video!.video_id)
    : null;

  if (
    referencedTasks.length === 0 &&
    referencedWaypoints.length === 0 &&
    !video
  ) {
    return null;
  }

  return (
    <div className="text-xs text-zinc-400 px-4 py-2 border-t border-zinc-800 flex flex-wrap gap-x-4 gap-y-1">
      {referencedTasks.length > 0 && (
        <span>
          Task:{" "}
          <span className="text-zinc-200">
            {referencedTasks.map((t) => t.title).join(", ")}
          </span>
        </span>
      )}
      {referencedWaypoints.length > 0 && (
        <span>
          Location:{" "}
          <span className="text-zinc-200">
            {referencedWaypoints.map((w) => w.label).join(", ")}
          </span>
        </span>
      )}
      {video && (
        <span>
          Video:{" "}
          <a
            href={video.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-zinc-200 underline underline-offset-2"
          >
            {video.title}
          </a>{" "}
          by{" "}
          <a
            href={video.channel_url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-zinc-200 underline underline-offset-2"
          >
            {video.channel}
          </a>
        </span>
      )}
    </div>
  );
}
