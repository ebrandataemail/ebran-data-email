import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

// The clipboard module may be missing from an older installed shell: check before loading it, so launch never crashes.
const available = Platform.OS === "web" || requireOptionalNativeModule("ExpoClipboard") != null;

/** Copies text; resolves false when this build has no clipboard support yet. */
export async function copyText(value: string): Promise<boolean> {
  if (!available) return false;
  try {
    const Clipboard = require("expo-clipboard") as typeof import("expo-clipboard");
    await Clipboard.setStringAsync(value);
    return true;
  } catch {
    return false;
  }
}
