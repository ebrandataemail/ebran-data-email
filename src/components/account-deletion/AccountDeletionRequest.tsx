import { useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

// Temporary typed extension until the reviewed SQL candidate is deployed and types regenerated.
type DeletionDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Functions"> & {
    Functions: Database["public"]["Functions"] & {
      request_account_deletion: {
        Args: { p_confirmation: string };
        Returns: string;
      };
    };
  };
};

export function AccountDeletionRequest() {
  const enabled = import.meta.env.VITE_ACCOUNT_DELETION_REQUESTS_ENABLED === "true";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!enabled || busy || confirmation !== "HAPUS AKUN") return;
    setBusy(true);
    setError("");
    try {
      // Password goes only to Supabase Auth, not to the request RPC.
      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError || !data.session || !data.user?.email_confirmed_at) {
        throw new Error("verification");
      }
      setPassword("");
      const client = supabase as unknown as SupabaseClient<DeletionDatabase>;
      const { data: id, error: requestError } = await client.rpc("request_account_deletion", {
        p_confirmation: confirmation,
      });
      if (requestError || typeof id !== "string") {
        throw new Error("request");
      }
      setReceipt(id);
    } catch {
      setError(
        "Permintaan belum tercatat. Periksa akses akun atau hubungi kontak privasi untuk verifikasi manual, termasuk jika akun menggunakan MFA.",
      );
    } finally {
      setPassword("");
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-subtle px-4 py-12">
      <div className="w-full max-w-md space-y-4 rounded-xl border border-border bg-card p-6 shadow-card">
        <h1 className="text-xl font-semibold text-foreground">Permintaan penghapusan akun</h1>
        <p className="text-sm text-muted-foreground">
          Ajukan penghapusan akun Ebran Aset Digital beserta data terkait. Permintaan ini tidak
          langsung menghapus akun. Simpan dahulu data yang masih diperlukan.
        </p>
        {receipt ? (
          <div role="status" className="space-y-2 rounded-lg border border-border p-3 text-sm">
            <p className="font-semibold">Permintaan tercatat untuk peninjauan.</p>
            <p>Nomor referensi:</p>
            <p className="break-all font-mono">{receipt}</p>
            <p>Pengelola akan memverifikasi cakupan dan mengonfirmasi hasil. Data belum dihapus.</p>
          </div>
        ) : enabled ? (
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="deletion-email">Email akun yang ingin dihapus</Label>
              <Input
                id="deletion-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deletion-password">Masukkan kembali kata sandi</Label>
              <Input
                id="deletion-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="deletion-confirmation">Ketik HAPUS AKUN untuk mengonfirmasi</Label>
              <Input
                id="deletion-confirmation"
                autoComplete="off"
                required
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
              />
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button
              type="submit"
              variant="destructive"
              className="w-full"
              disabled={busy || confirmation !== "HAPUS AKUN"}
            >
              {busy ? "Memverifikasi..." : "Ajukan permintaan"}
            </Button>
          </form>
        ) : (
          <p role="status" className="text-sm">
            Formulir terverifikasi belum diaktifkan. Gunakan jalur email di bawah ini.
          </p>
        )}
        <p className="text-sm">
          Tidak dapat masuk atau ingin menanyakan status?{" "}
          <a className="underline" href="mailto:greygandaw@gmail.com">greygandaw@gmail.com</a>.
          Jangan kirim kata sandi atau OTP melalui email.
        </p>
        <a className="text-sm underline" href="/delete-account.html">
          Kembali ke informasi penghapusan akun
        </a>
      </div>
    </main>
  );
}
