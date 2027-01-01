// lovable-skill: supabase-auth-expo@1. A newer skill release replaces this file; extend behavior in app code.

import type { Session } from "@supabase/supabase-js";

import { useEffect, useState } from "react";

import { supabase } from "../integrations/supabase/client";
import { finishLocalLogout, type LogoutResult } from "./logout-result";

let signingOut = false;

export async function getAccessToken(): Promise<string | null> {
  if (signingOut) return null;
  const { data, error } = await supabase.auth.getSession();
  return signingOut || error ? null : (data.session?.access_token ?? null);
}

export function useSession(): { session: Session | null; loading: boolean } {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    let observedEvent = false;
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      observedEvent = true;
      if (!alive) return;
      setSession(next);
      setLoading(false);
    });
    // Do not let a late initial read restore a session after SIGNED_OUT.
    void supabase.auth.getSession().then(({ data: current, error }) => {
      if (!alive || observedEvent) return;
      setSession(error ? null : current.session);
      setLoading(false);
    }).catch(() => {
      if (!alive || observedEvent) return;
      setSession(null);
      setLoading(false);
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);
  return { session, loading };
}

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function signUp(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
}

export async function signOut(): Promise<LogoutResult> {
  if (signingOut) return { localCleared: false, remoteConfirmed: false };
  signingOut = true;
  try {
    return await finishLocalLogout(
      () => supabase.auth.signOut({ scope: "local" }),
      async () => {
        const { data, error } = await supabase.auth.getSession();
        return { sessionPresent: Boolean(data.session), error };
      },
    );
  } finally {
    signingOut = false;
  }
}
