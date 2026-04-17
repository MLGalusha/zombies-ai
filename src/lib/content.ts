import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Task, Video, Waypoint } from "@/types/content";

const CONTENT_DIR = join(process.cwd(), "content", "rave-in-the-redwoods");

export const tasks: Task[] = JSON.parse(
  readFileSync(join(CONTENT_DIR, "tasks.json"), "utf8"),
);

export const videos: Video[] = JSON.parse(
  readFileSync(join(CONTENT_DIR, "videos.json"), "utf8"),
);

export const waypoints: Waypoint[] = JSON.parse(
  readFileSync(join(CONTENT_DIR, "waypoints.json"), "utf8"),
);

export const videoMeta = videos.map(
  ({ transcript: _t, ...rest }) => rest,
);

export function findVideo(id: string): Video | undefined {
  return videos.find((v) => v.id === id);
}
