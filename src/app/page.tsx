import AppShell from "@/components/AppShell";
import { tasks, videoMeta, waypoints } from "@/lib/content";

export default function Home() {
  const videosForClient = videoMeta.map(
    ({ id, title, channel, channel_url, url }) => ({
      id,
      title,
      channel,
      channel_url,
      url,
    }),
  );
  return (
    <main className="flex-1 flex flex-col min-h-0">
      <AppShell
        tasks={tasks}
        videos={videosForClient}
        waypoints={waypoints}
      />
    </main>
  );
}
