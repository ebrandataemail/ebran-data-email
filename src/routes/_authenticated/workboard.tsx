import { createFileRoute } from "@tanstack/react-router";
import { WorkboardView, type WorkboardSection } from "@/components/workboard/WorkboardView";

const isWorkboardSection = (value: unknown): value is WorkboardSection =>
  value === "board" || value === "manager" || value === "inbox" || value === "calendar";

function WorkboardRouteView() {
  const { view, taskId } = Route.useSearch();
  return <WorkboardView section={view} taskId={taskId} />;
}

export const Route = createFileRoute("/_authenticated/workboard")({
  validateSearch: (search: Record<string, unknown>) => ({
    view: isWorkboardSection(search.view) ? search.view : "board",
    taskId: typeof search.taskId === "string" ? search.taskId : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Task Board / Kanban · Ebran Aset Digital" },
      {
        name: "description",
        content:
          "Graphic workspace, timeline tugas, kalender, dan sekretaris AI dalam satu halaman.",
      },
      { property: "og:title", content: "Papan Kerja · Ebran Aset Digital" },
      {
        property: "og:description",
        content:
          "Graphic workspace, timeline tugas, kalender, dan sekretaris AI dalam satu halaman.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WorkboardRouteView,
});
