import { createFileRoute, redirect } from "@tanstack/react-router";

// Homepage: the root forwards to /workboard (behind sign-in, so logged-out users hit /auth first).
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/workboard", search: { view: "board", taskId: undefined } });
  },
  head: () => ({
    meta: [
      { title: "Ebran Aset Digital - Arsip Data Pribadi Aman" },
      { name: "description", content: "Vault aset & akun digital bertenaga AI." },
      { property: "og:title", content: "Ebran Aset Digital - Arsip Data Pribadi Aman" },
      {
        property: "og:description",
        content: "Kelola akun, kredensial, 2FA, API key, dan dokumen dengan AI.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
