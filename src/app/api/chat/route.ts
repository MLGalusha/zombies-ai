import { NextRequest } from "next/server";
import { getOpenAI, MODEL } from "@/lib/openai";
import { tasks, videoMeta, findVideo, waypoints } from "@/lib/content";
import type { References } from "@/types/content";

export const runtime = "nodejs";
export const maxDuration = 60;

type ClientMessage = { role: "user" | "assistant"; content: string };

const REFERENCES_OPEN = "<references>";
const REFERENCES_CLOSE = "</references>";

function systemPrompt(): string {
  return [
    "You are the Zombies AI assistant for Call of Duty: Infinite Warfare Zombies, specifically the map Rave in the Redwoods.",
    "Answer the user's question using ONLY the curated task data below as ground truth. Do not invent steps.",
    "Keep answers concise and concrete — 1-4 short paragraphs, reference specific step numbers when relevant.",
    "If the question is ambiguous, ask a clarifying question instead of guessing.",
    "",
    `IMPORTANT: the strings "${REFERENCES_OPEN}" and "${REFERENCES_CLOSE}" are reserved tokens. Never write them except exactly once, at the very end of your response, as a single machine-readable block in this format:`,
    `${REFERENCES_OPEN}{"task_ids":[...],"step_ids":[...],"waypoint_ids":[...],"suggested_video_id":"<one id from the Videos list, or null>"}${REFERENCES_CLOSE}`,
    "Include only ids that directly support your answer. If unsure, use empty arrays and null. Do not mention the word 'references' or the tokens above in your prose.",
    "",
    "=== Tasks ===",
    JSON.stringify(tasks),
    "",
    "=== Waypoints ===",
    JSON.stringify(waypoints),
    "",
    "=== Videos (metadata only; pick one whose topic_tags best match the question) ===",
    JSON.stringify(videoMeta),
  ].join("\n");
}

function parsePreliminaryReferences(buffered: string): {
  answer: string;
  prelim: {
    task_ids: string[];
    step_ids: string[];
    waypoint_ids: string[];
    suggested_video_id: string | null;
  } | null;
} {
  const openIdx = buffered.lastIndexOf(REFERENCES_OPEN);
  if (openIdx === -1) return { answer: buffered, prelim: null };
  const closeIdx = buffered.indexOf(
    REFERENCES_CLOSE,
    openIdx + REFERENCES_OPEN.length,
  );
  if (closeIdx === -1) return { answer: buffered.slice(0, openIdx), prelim: null };
  const jsonText = buffered.slice(openIdx + REFERENCES_OPEN.length, closeIdx);
  try {
    const parsed = JSON.parse(jsonText);
    return {
      answer: buffered.slice(0, openIdx).trimEnd(),
      prelim: {
        task_ids: Array.isArray(parsed.task_ids) ? parsed.task_ids : [],
        step_ids: Array.isArray(parsed.step_ids) ? parsed.step_ids : [],
        waypoint_ids: Array.isArray(parsed.waypoint_ids) ? parsed.waypoint_ids : [],
        suggested_video_id:
          typeof parsed.suggested_video_id === "string"
            ? parsed.suggested_video_id
            : null,
      },
    };
  } catch {
    return { answer: buffered.slice(0, openIdx), prelim: null };
  }
}

async function pickTimestamp(
  userQuestion: string,
  videoId: string,
): Promise<number | null> {
  const video = findVideo(videoId);
  if (!video || video.transcript.length === 0) return null;
  const transcriptText = video.transcript
    .map((s) => `[${Math.floor(s.start_sec)}s] ${s.text}`)
    .join("\n");
  const res = await getOpenAI().chat.completions.create({
    model: MODEL,
    messages: [
      {
        role: "system",
        content:
          "You pick the best starting timestamp in a YouTube transcript for a user's question. Return ONLY a JSON object of the form {\"start_sec\": <integer>}. Choose the earliest segment that begins explaining the answer. If nothing matches, return {\"start_sec\": 0}.",
      },
      {
        role: "user",
        content: `Question: ${userQuestion}\n\nTranscript of "${video.title}":\n${transcriptText}`,
      },
    ],
    response_format: { type: "json_object" },
    temperature: 0,
  });
  const content = res.choices[0]?.message?.content;
  if (!content) return null;
  try {
    const parsed = JSON.parse(content);
    return typeof parsed.start_sec === "number"
      ? Math.max(0, Math.floor(parsed.start_sec))
      : null;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  const { messages } = (await req.json()) as { messages: ClientMessage[] };
  if (!Array.isArray(messages) || messages.length === 0) {
    return new Response("messages required", { status: 400 });
  }
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  if (!lastUser) {
    return new Response("no user message", { status: 400 });
  }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encoder = new TextEncoder();
      let buffered = "";
      let emitted = 0;

      try {
        const completion = await getOpenAI().chat.completions.create({
          model: MODEL,
          stream: true,
          messages: [
            { role: "system", content: systemPrompt() },
            ...messages.map((m) => ({ role: m.role, content: m.content })),
          ],
        });

        for await (const chunk of completion) {
          const delta = chunk.choices[0]?.delta?.content ?? "";
          if (!delta) continue;
          buffered += delta;
          const openIdx = buffered.indexOf(REFERENCES_OPEN);
          const safeUntil = openIdx === -1 ? buffered.length : openIdx;
          if (safeUntil > emitted) {
            controller.enqueue(encoder.encode(buffered.slice(emitted, safeUntil)));
            emitted = safeUntil;
          }
        }

        const { prelim } = parsePreliminaryReferences(buffered);
        let startSec: number | null = null;
        if (prelim?.suggested_video_id) {
          startSec = await pickTimestamp(lastUser.content, prelim.suggested_video_id);
        }

        const final: References = {
          task_ids: prelim?.task_ids ?? [],
          step_ids: prelim?.step_ids ?? [],
          waypoint_ids: prelim?.waypoint_ids ?? [],
          suggested_video: prelim?.suggested_video_id
            ? { video_id: prelim.suggested_video_id, start_sec: startSec ?? 0 }
            : undefined,
        };
        controller.enqueue(
          encoder.encode(
            `\n${REFERENCES_OPEN}${JSON.stringify(final)}${REFERENCES_CLOSE}`,
          ),
        );
      } catch (err) {
        controller.enqueue(
          encoder.encode(
            `\n\n[error: ${err instanceof Error ? err.message : String(err)}]`,
          ),
        );
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
