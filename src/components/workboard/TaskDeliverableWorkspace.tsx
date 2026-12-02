import { useCallback, useEffect, useState } from "react";
import { CalendarDays, CheckCircle2, ExternalLink, FileText, History, Link2, MessageSquare, Plus, Send, Upload } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import type { WorkboardTask } from "./useWorkboardData";

type Deliverable = {
  id: string; task_id: string; title: string; deliverable_type: string; description: string | null;
  content: string | null; url: string | null; file_path: string | null; file_name: string | null;
  mime_type: string | null; status: string; metadata: Record<string, unknown>; created_at: string; updated_at: string;
};
type Version = { id: string; deliverable_id: string; version_number: number; title: string; snapshot: Record<string, unknown>; change_note: string | null; created_at: string };
type Review = { id: string; deliverable_id: string | null; decision: string; note: string | null; created_at: string };
type Comment = { id: string; deliverable_id: string | null; comment: string; created_at: string };

const configs: Record<string, { label: string; heading: string; description: string; examples: string[] }> = {
  content: { label: "Content Writing", heading: "Document & Draft Preview", description: "Simpan naskah, copy, artikel, caption, dan revisi konten.", examples: ["Artikel blog", "Caption media sosial", "Email campaign"] },
  social_media: { label: "Social Media", heading: "Content Calendar & Post Preview", description: "Kelola konsep posting, caption, kanal, dan jadwal publikasi.", examples: ["Instagram post", "TikTok", "LinkedIn"] },
  video: { label: "Video Production", heading: "Video Deliverables", description: "Kelola file video, storyboard, script, dan tautan preview.", examples: ["Storyboard", "Rough cut", "Final video"] },
  website: { label: "Website Development", heading: "Website & Deployment Preview", description: "Catat URL staging/production, build, dokumentasi, dan changelog.", examples: ["Staging URL", "Frontend build", "Release notes"] },
  ads_marketing: { label: "Ads & Marketing", heading: "Campaign & Report Preview", description: "Simpan campaign plan, materi iklan, KPI, dan laporan performa.", examples: ["Campaign plan", "Ad creative", "Performance report"] },
  seo: { label: "SEO", heading: "SEO Audit & Ranking Report", description: "Kelola audit, keyword research, optimasi, dan laporan ranking.", examples: ["SEO audit", "Keyword map", "Monthly report"] },
  research: { label: "Research", heading: "Research & Findings", description: "Dokumentasikan temuan, sumber, analisis, dan rekomendasi.", examples: ["Research brief", "Source list", "Findings"] },
  strategy: { label: "Strategy", heading: "Strategy Canvas & Roadmap", description: "Kelola strategi, roadmap, milestone, dan keputusan.", examples: ["Strategic plan", "Roadmap", "Milestone"] },
  analytics: { label: "Data & Analytics", heading: "Data & Report Preview", description: "Simpan dataset, dashboard URL, visualisasi, dan insight.", examples: ["Dataset", "Dashboard", "Analytics report"] },
  branding: { label: "Branding", heading: "Brand Asset Library", description: "Kelola guideline, logo, brand asset, dan dokumentasi identitas.", examples: ["Brand guideline", "Logo pack", "Brand assets"] },
  general: { label: "General", heading: "General Deliverables", description: "Kelola hasil pekerjaan, file, tautan, checklist, dan catatan.", examples: ["Dokumen", "File hasil", "Referensi URL"] },
};

/** Kontrol form: satu gaya untuk semua input/select/textarea (sama dengan Input design system). */
const control =
  "w-full rounded-lg border border-input bg-card px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";

export function TaskDeliverableWorkspace({ task }: { task: WorkboardTask }) {
  const config = configs[task.task_type || "general"] || configs.general;
  const [items, setItems] = useState<Deliverable[]>([]);
  const [versions, setVersions] = useState<Version[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [title, setTitle] = useState("");
  const [editingId, setEditingId] = useState("");
  const [kind, setKind] = useState("document");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [url, setUrl] = useState("");
  const [changeNote, setChangeNote] = useState("");
  const [commentDraft, setCommentDraft] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [filePreviewUrl, setFilePreviewUrl] = useState("");
  const selected = items.find((item) => item.id === selectedId) || items[0];
  useEffect(() => {
    let active = true;
    setFilePreviewUrl("");
    if (selected?.file_path) {
      void supabase.storage.from("client-files").createSignedUrl(selected.file_path, 3600).then(({ data, error }) => {
        if (!active) return;
        if (error || !data?.signedUrl) return;
        setFilePreviewUrl(data.signedUrl);
      });
    }
    return () => { active = false; };
  }, [selected?.id, selected?.file_path]);
  const load = useCallback(async () => {
    if (task.id.startsWith("demo-task-")) { setItems([]); setVersions([]); setReviews([]); setComments([]); return; }
    const [a,b,c,d] = await Promise.all([
      (supabase.from("task_deliverables" as any) as any).select("*").eq("task_id", task.id).order("updated_at", { ascending: false }),
      (supabase.from("task_deliverable_versions" as any) as any).select("*").eq("task_id", task.id).order("created_at", { ascending: false }),
      (supabase.from("task_reviews" as any) as any).select("*").eq("task_id", task.id).order("created_at", { ascending: false }),
      (supabase.from("task_comments" as any) as any).select("*").eq("task_id", task.id).order("created_at", { ascending: false }),
    ]);
    const error = [a,b,c,d].find((r: any) => r.error)?.error;
    if (error) throw error;
    setItems((a.data || []) as Deliverable[]); setVersions((b.data || []) as Version[]);
    setReviews((c.data || []) as Review[]); setComments((d.data || []) as Comment[]);
  }, [task.id]);
  useEffect(() => { void load().catch((e) => toast.error(e.message || "Gagal memuat deliverable")); }, [load]);
  const saveVersion = async (item: Deliverable, note: string) => {
    const current = versions.filter((v) => v.deliverable_id === item.id).reduce((m,v) => Math.max(m,v.version_number),0);
    const { error } = await (supabase.from("task_deliverable_versions" as any) as any).insert({
      task_id: task.id, deliverable_id: item.id, version_number: current + 1, title: item.title,
      snapshot: { title: item.title, deliverable_type: item.deliverable_type, description: item.description, content: item.content, url: item.url, file_path: item.file_path, file_name: item.file_name, status: item.status },
      change_note: note || null,
    });
    if (error) throw error;
  };
  async function createDeliverable(event: React.FormEvent) {
    event.preventDefault(); if (task.id.startsWith("demo-task-")) { toast.error("Data contoh belum tersimpan. Buat task baru untuk menyimpan deliverable."); return; } if (!title.trim()) return;
    setBusy(true);
    try {
      const payload = {
        title: title.trim(), deliverable_type: kind, description: description.trim() || null,
        content: content.trim() || null, url: url.trim() || null, updated_at: new Date().toISOString(),
      };
      const result = editingId
        ? await (supabase.from("task_deliverables" as any) as any).update(payload).eq("id", editingId).select("*").single()
        : await (supabase.from("task_deliverables" as any) as any).insert({ ...payload, task_id: task.id }).select("*").single();
      if (result.error) throw result.error;
      await saveVersion(result.data as Deliverable, editingId ? (changeNote.trim() || "Deliverable diperbarui") : "Versi awal");
      if (!editingId) await (supabase.from("task_activities" as any) as any).insert({ task_id: task.id, event_type: "deliverable_created", title: "Deliverable dibuat", description: title.trim() });
      setTitle(""); setDescription(""); setContent(""); setUrl(""); setChangeNote(""); setEditingId(""); setSelectedId(result.data.id);
      await load(); toast.success(editingId ? "Perubahan dan versi baru tersimpan" : "Deliverable dan versi pertama tersimpan");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Gagal menyimpan deliverable"); }
    finally { setBusy(false); }
  }
  async function uploadFile(file?: File) {
    if (!file) return; if (file.size > 50 * 1024 * 1024) { toast.error("Ukuran file maksimal 50 MB"); return; } if (task.id.startsWith("demo-task-")) { toast.error("Data contoh belum tersimpan. Buat task baru untuk mengunggah file."); return; }
    setBusy(true);
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) throw authError || new Error("Sesi login tidak ditemukan");
      const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
      const path = `${auth.user.id}/${task.client_id}/tasks/${task.id}/${crypto.randomUUID()}-${safe}`;
      const { error: uploadError } = await supabase.storage.from("client-files").upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;
      const { data, error } = await (supabase.from("task_deliverables" as any) as any).insert({
        task_id: task.id, title: file.name, deliverable_type: "file", file_path: path, file_name: file.name, mime_type: file.type,
      }).select("*").single();
      if (error) { await supabase.storage.from("client-files").remove([path]); throw error; }
      await saveVersion(data as Deliverable, "File diunggah");
      setSelectedId(data.id); await load(); toast.success("File dan versi awal tersimpan");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Upload gagal"); }
    finally { setBusy(false); }
  }
  async function changeStatus(status: string) {
    if (!selected || task.id.startsWith("demo-task-")) return; setBusy(true);
    try {
      const { data, error } = await (supabase.from("task_deliverables" as any) as any).update({ status, updated_at: new Date().toISOString() }).eq("id", selected.id).select("*").single();
      if (error) throw error; await saveVersion(data as Deliverable, changeNote || `Status diubah menjadi ${status}`);
      if (status === "approved" || status === "revision") {
        const { error: reviewError } = await (supabase.from("task_reviews" as any) as any).insert({
          task_id: task.id, deliverable_id: selected.id,
          decision: status === "approved" ? "approved" : "revision_requested", note: reviewNote.trim() || null,
        });
        if (reviewError) throw reviewError;
      }
      await load(); setReviewNote(""); setChangeNote(""); toast.success("Status dan riwayat review tersimpan");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Gagal memperbarui status"); }
    finally { setBusy(false); }
  }
  async function sendComment(event: React.FormEvent) {
    event.preventDefault(); if (task.id.startsWith("demo-task-")) return; if (!commentDraft.trim()) return; setBusy(true);
    const { error } = await (supabase.from("task_comments" as any) as any).insert({ task_id: task.id, deliverable_id: selected?.id || null, comment: commentDraft.trim() });
    setBusy(false); if (error) { toast.error(error.message); return; } setCommentDraft(""); await load();
  }
  async function openFile(path: string) {
    const { data, error } = await supabase.storage.from("client-files").createSignedUrl(path, 300);
    if (error || !data?.signedUrl) { toast.error(error?.message || "File tidak dapat dibuka"); return; }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }
  const itemVersions = versions.filter((v) => v.deliverable_id === selected?.id);
  const itemReviews = reviews.filter((v) => v.deliverable_id === selected?.id);
  const itemComments = comments.filter((v) => v.deliverable_id === selected?.id || !v.deliverable_id);
  return (
    // Datar: komponen ini tampil di dalam kartu GraphicWorkspace, jadi tidak membuat kartu sendiri.
    <section className="min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{config.label} Workspace</p>
          <h3 className="mt-0.5 text-sm font-semibold text-foreground">{config.heading}</h3>
          <p className="mt-1 max-w-2xl text-xs text-muted-foreground">{config.description}</p>
        </div>
        <label className={cn("inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90", busy && "pointer-events-none opacity-60")}>
          <Upload className="size-3.5"/> Upload file
          <input type="file" className="hidden" disabled={busy} onChange={(e) => { void uploadFile(e.target.files?.[0]); e.currentTarget.value = ""; }}/>
        </label>
      </div>
      <div className="mt-4 grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(260px,0.75fr)] xl:gap-0 xl:divide-x xl:divide-border">
        <div className="min-w-0 space-y-5 xl:pr-5">
          {/* Form: area inset (tanpa border) */}
          <form onSubmit={createDeliverable} className="rounded-lg bg-muted/50 p-3">
            <h4 className="text-sm font-semibold text-foreground">{editingId ? "Edit deliverable · simpan sebagai versi baru" : "Tambah hasil pekerjaan"}</h4>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <input value={title} onChange={(e)=>setTitle(e.target.value)} required maxLength={180} placeholder="Nama deliverable" className={control}/>
              <select value={kind} onChange={(e)=>setKind(e.target.value)} className={control}><option value="document">Dokumen / Draft</option><option value="url">URL / Preview</option><option value="calendar">Calendar / Jadwal</option><option value="report">Laporan</option><option value="code">Code / Release</option><option value="dataset">Dataset</option><option value="other">Lainnya</option></select>
              <input value={url} onChange={(e)=>setUrl(e.target.value)} placeholder="URL preview (opsional)" className={cn(control, "sm:col-span-2")}/>
              <textarea value={description} onChange={(e)=>setDescription(e.target.value)} rows={2} placeholder="Deskripsi, tujuan, kanal, milestone, atau catatan..." className={cn(control, "sm:col-span-2")}/>
              <textarea value={content} onChange={(e)=>setContent(e.target.value)} rows={4} placeholder={`Isi ${config.examples[0]}, findings, KPI, changelog, script, atau detail hasil...`} className={cn(control, "sm:col-span-2")}/>
              {editingId && <input value={changeNote} onChange={(e)=>setChangeNote(e.target.value)} placeholder="Catatan perubahan versi..." className={cn(control, "sm:col-span-2")}/>}
            </div>
            <div className="mt-2 flex justify-end">
              <Button type="submit" size="sm" disabled={busy || !title.trim()} className="gap-1"><Plus className="size-3.5"/> {editingId ? "Simpan versi baru" : "Simpan deliverable"}</Button>
            </div>
          </form>

          {/* Daftar deliverable: baris dipisah garis, bukan kartu bergaris per item */}
          <div className="divide-y divide-border border-y border-border">
            {items.map((item)=>(
              <button
                key={item.id}
                type="button"
                onClick={()=>setSelectedId(item.id)}
                aria-current={selected?.id===item.id ? "true" : undefined}
                className={cn("block w-full px-2 py-3 text-left transition-colors hover:bg-subtle", selected?.id===item.id && "bg-secondary/60 hover:bg-secondary/60")}
              >
                <div className="flex items-center justify-between gap-2"><span className="text-sm font-medium text-foreground">{item.title}</span><Badge variant="muted" className="shrink-0">{item.status}</Badge></div>
                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.description || item.deliverable_type}</p>
              </button>
            ))}
            {!items.length && <div className="p-6 text-center text-sm text-muted-foreground">Belum ada deliverable. Tambahkan draft, URL, laporan, atau unggah file untuk memulai.</div>}
          </div>

          {selected && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-semibold text-foreground">{selected.title}</h4><span className="text-xs text-muted-foreground">{selected.deliverable_type} · {selected.status}</span></div>
              <Button type="button" size="sm" variant="outline" className="mt-2" onClick={()=>{setEditingId(selected.id);setTitle(selected.title);setKind(selected.deliverable_type);setDescription(selected.description || "");setContent(selected.content || "");setUrl(selected.url || "");setChangeNote("");}}>Edit deliverable</Button>
              {selected.description && <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{selected.description}</p>}
              {selected.content && <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-sm text-foreground">{selected.content}</pre>}
              {selected.url && <a href={selected.url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"><ExternalLink className="size-3.5"/> Buka preview</a>}
              {selected.file_path && <div className="mt-3 space-y-2">
                {filePreviewUrl && selected.mime_type?.startsWith("image/") && <img src={filePreviewUrl} alt={selected.file_name || selected.title} className="max-h-[420px] w-full rounded-lg bg-muted object-contain"/>}
                {filePreviewUrl && selected.mime_type === "application/pdf" && <iframe title={selected.file_name || selected.title} src={filePreviewUrl} className="h-[420px] w-full rounded-lg border border-border bg-white"/>}
                {filePreviewUrl && selected.mime_type?.startsWith("video/") && <video controls src={filePreviewUrl} className="max-h-[420px] w-full rounded-lg bg-black"/>}
                {filePreviewUrl && selected.mime_type?.startsWith("audio/") && <audio controls src={filePreviewUrl} className="w-full"/>}
                <button type="button" onClick={()=>void openFile(selected.file_path!)} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"><FileText className="size-3.5"/> Buka / unduh {selected.file_name || "file"}</button>
              </div>}
              <div className="mt-4 grid gap-2 sm:grid-cols-3">
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={()=>void changeStatus("in_review")}>Kirim review</Button>
                <Button type="button" size="sm" disabled={busy} onClick={()=>void changeStatus("approved")} className="bg-success text-brand-contrast hover:bg-success/90">Approve</Button>
                <Button type="button" size="sm" variant="outline" disabled={busy} onClick={()=>void changeStatus("revision")}>Minta revisi</Button>
              </div>
              <textarea value={reviewNote} onChange={(e)=>setReviewNote(e.target.value)} rows={2} placeholder="Catatan review / alasan revisi..." className={cn(control, "mt-2")}/>
            </div>
          )}
        </div>

        {/* Sisi kanan: tiga bagian datar dipisah garis (sebelumnya tiga kartu bergaris berisi kotak-kotak kecil) */}
        <aside className="min-w-0 divide-y divide-border xl:pl-5">
          <section className="pb-4">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground"><History className="size-4 text-muted-foreground"/> Version History</h4>
            <div className="mt-1 divide-y divide-border">{itemVersions.map(v=><div key={v.id} className="py-2"><div className="text-sm font-medium text-foreground">V{v.version_number} · {v.title}</div><div className="mt-0.5 text-xs text-muted-foreground">{new Date(v.created_at).toLocaleString("id-ID")}</div>{v.change_note && <p className="mt-1 text-xs text-muted-foreground">{v.change_note}</p>}</div>)}</div>
            {!itemVersions.length && <p className="mt-1 text-xs text-muted-foreground">Riwayat versi muncul setelah deliverable dibuat.</p>}
          </section>
          <section className="py-4">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground"><CheckCircle2 className="size-4 text-muted-foreground"/> Review History</h4>
            <div className="mt-1 divide-y divide-border">{itemReviews.map(r=><div key={r.id} className="py-2"><div className="text-sm font-medium text-foreground">{r.decision} <span className="text-xs font-normal text-muted-foreground">· {new Date(r.created_at).toLocaleString("id-ID")}</span></div>{r.note && <p className="mt-1 text-xs text-muted-foreground">{r.note}</p>}</div>)}</div>
            {!itemReviews.length && <p className="mt-1 text-xs text-muted-foreground">Belum ada keputusan review.</p>}
          </section>
          <section className="pt-4">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground"><MessageSquare className="size-4 text-muted-foreground"/> Komentar</h4>
            <div className="mt-1 max-h-52 divide-y divide-border overflow-y-auto">{itemComments.map(c=><div key={c.id} className="py-2"><p className="text-sm text-foreground">{c.comment}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(c.created_at).toLocaleString("id-ID")}</p></div>)}</div>
            {!itemComments.length && <p className="mt-1 text-xs text-muted-foreground">Belum ada komentar.</p>}
            <form onSubmit={sendComment} className="mt-2 flex gap-2">
              <input value={commentDraft} onChange={(e)=>setCommentDraft(e.target.value)} placeholder="Tulis komentar..." className={cn(control, "min-w-0 flex-1")}/>
              <Button type="submit" size="icon-sm" aria-label="Kirim komentar" disabled={busy || !commentDraft.trim()}><Send/></Button>
            </form>
          </section>
        </aside>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3 text-xs text-muted-foreground"><CalendarDays className="size-3.5"/> Contoh hasil: {config.examples.join(" · ")} <Link2 className="ml-auto size-3.5"/> Seluruh data terhubung ke task ini.</div>
    </section>
  );
}
