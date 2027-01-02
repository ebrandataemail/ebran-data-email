import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import { AssetCommandPalette } from "@/components/vault/AssetCommandPalette";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      throw redirect({ to: "/auth", search: { redirect: location.href, deletion: undefined } });
    }
    return { user: data.user };
  },
  component: () => (
    <>
      <Outlet />
      <AssetCommandPalette />
    </>
  ),
});
