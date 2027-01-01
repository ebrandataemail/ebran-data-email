import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { AppState, Platform } from "react-native";

import { canAcceptVaultResult, VaultAccessGate, type VaultLease } from "./vault-access";

/**
 * Fail closed until the screen is focused, a signed-in scope exists and the
 * app is active. Close the lease synchronously before clearing React state.
 * Android blur (e.g. notification shade) also invalidates pending responses.
 */
export function useVaultAccess(scope: string | null, clear: () => void) {
  const gateRef = useRef(new VaultAccessGate());
  const gate = gateRef.current;
  const [lease, setLease] = useState<VaultLease | null>(null);

  useFocusEffect(
    useCallback(() => {
      let focused = true;
      let foreground = AppState.currentState === "active";
      let windowFocused = true;

      function update() {
        if (focused && foreground && windowFocused && scope) {
          setLease(gate.open(scope));
        } else {
          gate.close();
          setLease(null);
          clear();
        }
      }

      // Register before opening the lease, including while a request is pending.
      const app = AppState.addEventListener("change", (state) => {
        foreground = state === "active";
        update();
      });
      const blur = Platform.OS === "android"
        ? AppState.addEventListener("blur", () => {
            windowFocused = false;
            update();
          })
        : null;
      const focus = Platform.OS === "android"
        ? AppState.addEventListener("focus", () => {
            windowFocused = true;
            update();
          })
        : null;

      update();
      return () => {
        focused = false;
        app.remove();
        blur?.remove();
        focus?.remove();
        gate.close();
        setLease(null);
        clear();
      };
    }, [scope, clear, gate]),
  );

  const isCurrent = useCallback(
    (candidate: VaultLease | null) =>
      AppState.currentState === "active" && gate.isCurrent(candidate),
    [gate],
  );

  const accepts = useCallback(
    (candidate: VaultLease, request: number, latest: number) =>
      canAcceptVaultResult(gate, candidate, request, latest, AppState.currentState === "active"),
    [gate],
  );

  // A new identity or route can render before the focus cleanup, so also
  // require the scope to match in the render itself.
  return {
    lease: lease?.scope === scope && isCurrent(lease) ? lease : null,
    isCurrent,
    accepts,
  };
}
