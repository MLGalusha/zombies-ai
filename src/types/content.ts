export type MapId = "rave-in-the-redwoods";

export type TaskCategory =
  | "power"
  | "perks"
  | "pap"
  | "wonder-weapon"
  | "main-ee"
  | "side-ee"
  | "buildable"
  | "boss"
  | "setup"
  | "other";

export type Step = {
  id: string;
  task_id: string;
  text: string;
  cues?: string;
  rave_mode_required?: boolean;
  waypoint_ids?: string[];
};

export type Task = {
  id: string;
  map_id: MapId;
  title: string;
  description: string;
  category: TaskCategory;
  steps: Step[];
  cross_refs: string[];
  source_guide_url: string;
};

export type TranscriptSegment = {
  start_sec: number;
  end_sec: number;
  text: string;
};

export type VideoChapter = {
  start_sec: number;
  title: string;
};

export type Video = {
  id: string;
  title: string;
  channel: string;
  channel_url: string;
  url: string;
  published_at: string;
  duration_sec: number;
  resolution_max: string;
  has_chapters: boolean;
  chapters?: VideoChapter[];
  topic_tags: string[];
  transcript: TranscriptSegment[];
};

export type WaypointKind =
  | "spawn"
  | "perk"
  | "power"
  | "pap"
  | "ee"
  | "boss"
  | "buildable"
  | "other";

export type Waypoint = {
  id: string;
  map_id: MapId;
  x: number;
  y: number;
  label: string;
  kind: WaypointKind;
  task_ids?: string[];
};

export type References = {
  task_ids: string[];
  step_ids: string[];
  waypoint_ids: string[];
  suggested_video?: {
    video_id: string;
    start_sec: number;
  };
};
