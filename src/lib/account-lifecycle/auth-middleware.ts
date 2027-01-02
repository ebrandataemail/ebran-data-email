import { createMiddleware } from "@tanstack/react-start";
import { requireSupabaseAuth as baseAuth } from "@/integrations/supabase/auth-middleware";

export const requireLifecycleAuth = createMiddleware({ type: "function" })
  .middleware([baseAuth])
  .server(async ({ context, next }) => {
    const { accountSessionAllowed } = await import("./session-guard.server");
    if (!(await accountSessionAllowed(context.supabase))) {
      throw new Error("Unauthorized: Account access unavailable");
    }
    return next();
  });
