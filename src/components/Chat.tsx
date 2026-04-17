"use client";

import { useCallback, useRef, useState } from "react";
import type { References } from "@/types/content";

type Message = { role: "user" | "assistant"; content: string };

const REFERENCES_OPEN = "<references>";
const REFERENCES_CLOSE = "</references>";

function stripLooseTags(text: string): string {
  return text
    .replace(/<references[^>]*>[\s\S]*?<\/references>/g, "")
    .replace(/<\/?references[^>]*>?/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trimEnd();
}

function splitReferences(raw: string): { text: string; refs: References | null } {
  const openIdx = raw.lastIndexOf(REFERENCES_OPEN);
  if (openIdx === -1) return { text: stripLooseTags(raw), refs: null };
  const closeIdx = raw.indexOf(REFERENCES_CLOSE, openIdx + REFERENCES_OPEN.length);
  const text = stripLooseTags(raw.slice(0, openIdx));
  if (closeIdx === -1) return { text, refs: null };
  try {
    const parsed = JSON.parse(
      raw.slice(openIdx + REFERENCES_OPEN.length, closeIdx),
    );
    return { text, refs: parsed as References };
  } catch {
    return { text, refs: null };
  }
}

type Props = {
  onReferences: (refs: References | null) => void;
};

export default function Chat({ onReferences }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const send = useCallback(async () => {
    const trimmed = input.trim();
    if (!trimmed || streaming) return;
    const userMsg: Message = { role: "user", content: trimmed };
    const history = [...messages, userMsg];
    setMessages([...history, { role: "assistant", content: "" }]);
    setInput("");
    setStreaming(true);
    onReferences(null);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });
      if (!res.ok || !res.body) {
        throw new Error(`HTTP ${res.status}`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffered = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffered += decoder.decode(value, { stream: true });
        const { text } = splitReferences(buffered);
        setMessages((prev) => {
          const next = [...prev];
          next[next.length - 1] = { role: "assistant", content: text };
          return next;
        });
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
      }
      const { text, refs } = splitReferences(buffered);
      setMessages((prev) => {
        const next = [...prev];
        next[next.length - 1] = { role: "assistant", content: text };
        return next;
      });
      onReferences(refs);
    } catch (err) {
      setMessages((prev) => {
        const next = [...prev];
        next[next.length - 1] = {
          role: "assistant",
          content: `Error: ${err instanceof Error ? err.message : String(err)}`,
        };
        return next;
      });
    } finally {
      setStreaming(false);
    }
  }, [input, messages, streaming, onReferences]);

  return (
    <div className="flex h-full flex-col">
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-4 py-4 space-y-4"
      >
        {messages.length === 0 ? (
          <div className="text-zinc-500 text-sm">
            Ask a question about Rave in the Redwoods.
            <div className="mt-3 space-y-1 text-xs text-zinc-600">
              <div>&ldquo;Where is Pack-a-Punch?&rdquo;</div>
              <div>&ldquo;How do I turn on the power?&rdquo;</div>
              <div>&ldquo;What are the Main Easter Egg steps?&rdquo;</div>
            </div>
          </div>
        ) : (
          messages.map((m, i) => (
            <div
              key={i}
              className={
                m.role === "user"
                  ? "ml-auto max-w-[85%] rounded-lg bg-zinc-800 px-3 py-2 text-sm"
                  : "mr-auto max-w-[95%] text-sm whitespace-pre-wrap"
              }
            >
              {m.content || (streaming ? "…" : "")}
            </div>
          ))
        )}
      </div>
      <div className="border-t border-zinc-800 p-3 flex gap-2">
        <input
          className="flex-1 rounded-md bg-zinc-900 border border-zinc-800 px-3 py-2 text-sm focus:outline-none focus:border-zinc-600"
          placeholder="Ask about Rave…"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          disabled={streaming}
        />
        <button
          onClick={send}
          disabled={streaming || !input.trim()}
          className="rounded-md bg-zinc-100 text-zinc-900 px-4 py-2 text-sm font-medium disabled:opacity-40"
        >
          Send
        </button>
      </div>
    </div>
  );
}
