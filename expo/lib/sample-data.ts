// Sample-data mode for store screenshots: opening a link with `lovable-sample-data=1` shows made-up
// records in place of the signed-in Vault, and `lovable-sample-data=0` turns it off. Held in memory
// only, so a restart turns it off; nothing is written and no backend read happens while it is on.
import { useLocalSearchParams } from "expo-router";

import type { ListVaultAccountsOutput } from "./api.gen";

let enabled = false;

/** True while the sample-data mode is on; reads the screen's link to switch it. */
export function useSampleData(): boolean {
  const raw = useLocalSearchParams()["lovable-sample-data"];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === "1") enabled = true;
  else if (value === "0") enabled = false;
  return enabled;
}

const entry = (id: number, email: string, provider: string, usageTag: string, project?: string) => ({
  id: `sample-${id}`,
  email,
  provider,
  hasPassword: true,
  hasAltPassword: false,
  lovableStatus: "active",
  usageTag,
  note: null,
  projects: project ? [{ id: `sample-project-${id}`, name: project, url: null, note: null }] : [],
});

export const sampleAccounts: ListVaultAccountsOutput["accounts"] = [
  entry(1, "studio.kopi@example.com", "Gmail", "Utama · Toko Kopi Senja", "Toko Kopi Senja"),
  entry(2, "admin.senja@example.com", "Gmail", "Admin situs"),
  entry(3, "iklan.batik@example.com", "Gmail", "Iklan · Batik Larasati", "Batik Larasati"),
  entry(4, "keuangan.rumah@example.com", "Outlook", "Tagihan & langganan"),
  entry(5, "portofolio.dimas@example.com", "Gmail", "Portofolio", "Portofolio Dimas"),
  entry(6, "cadangan.arsip@example.com", "Yahoo", "Cadangan"),
  entry(7, "newsletter.sore@example.com", "Gmail", "Buletin · Kabar Sore", "Kabar Sore"),
  entry(8, "dukungan.klinik@example.com", "Outlook", "Layanan pelanggan", "Klinik Sehat Bersama"),
  entry(9, "developer.uji@example.com", "Gmail", "Akun pengujian"),
  entry(10, "toko.online@example.com", "Gmail", "Marketplace", "Rak Buku Kita"),
  entry(11, "acara.komunitas@example.com", "Gmail", "Pendaftaran acara"),
  entry(12, "domain.hosting@example.com", "Proton", "Domain & hosting"),
];
