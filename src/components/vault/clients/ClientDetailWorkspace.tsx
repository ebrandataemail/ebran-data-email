import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Activity,
  AlertTriangle,
  ArrowDownToDot,
  Bell,
  Briefcase,
  Calendar,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  ClipboardList,
  Clock,
  CloudUpload,
  Copy,
  Download,
  DownloadCloud,
  Eye,
  FileIcon,
  FileText,
  FileUp,
  FolderOpen,
  History,
  Inbox,
  ImagePlus,
  Info,
  Instagram,
  Kanban,
  KanbanSquare,
  Key,
  Layers,
  LayoutDashboard,
  LayoutTemplate,
  Link as LinkIcon,
  List,
  MessageSquareDashed,
  Paperclip,
  Plus,
  Save,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  User,
  UserCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ClientData } from "./ClientDialog";
import { aiClientField, aiClientProfileDraft, aiImportBrandSource } from "@/lib/clients/client-ai.functions";
import type { ClientAiField } from "@/lib/clients/client-ai-shared";

type DBRow = Record<string, any>;

export type WorkboardTask = {
  id: string;
  judul: string;
  clientProyek: string;
  ringkasan: string;
  spesifikasi: string;
  checklist: Array<{ text: string; note?: string; done: boolean }>;
  deadline: string;
  deadlineDisplay: string;
  prioritas: string;
  prioritasBadge: string;
  pic: string;
  perluKonfirmasi: string;
};

export function ClientDetailWorkspace({
  client,
  onBack,
  onSaveClient,
}: {
  client: ClientData & {
    id: string;
    brandProfile?: {
      primary_color?: string;
      secondary_color?: string;
      tone_of_voice?: string | null;
      company_overview?: string | null;
      pain_points?: string | null;
      agency_goals?: string | null;
      do_rules?: string | null;
      dont_rules?: string | null;
      important_notes?: string | null;
      vault_notes?: string | null;
      tags?: string[];
      service_priority?: string;
    } | null;
  };
  onBack: () => void;
  onSaveClient: (data: ClientData) => Promise<void>;
}) {
  const qc = useQueryClient();
  const generateClientField = useServerFn(aiClientField);
  const generateCompanyProfile = useServerFn(aiClientProfileDraft);
  const importBrandSource = useServerFn(aiImportBrandSource);
  const [activeTab, setActiveTab] = useState<"profile" | "timeline" | "assets" | "documents">(
    "profile",
  );

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Timeline Form State
  const [judul, setJudul] = useState("");
  const [clientProyek, setClientProyek] = useState(client.name);
  const [ringkasan, setRingkasan] = useState("");
  const [spesifikasi, setSpesifikasi] = useState("");
  const [checklist, setChecklist] = useState<Array<{ text: string; note?: string; done: boolean }>>([]);
  const [deadline, setDeadline] = useState("");
  const [prioritas, setPrioritas] = useState("Standard");
  const [pic, setPic] = useState("");
  const [konfirmasi, setKonfirmasi] = useState("");
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [ocrProcessingAssetId, setOcrProcessingAssetId] = useState<string | null>(null);
  const [logoUrl, setLogoUrl] = useState("");
  const [editingClientProfile, setEditingClientProfile] = useState(false);
  const [clientProfileForm, setClientProfileForm] = useState<ClientData>({ ...client });
  const [savingClientProfile, setSavingClientProfile] = useState(false);
  const [generatingCompanyProfile, setGeneratingCompanyProfile] = useState(false);
  const [pendingLogoPath, setPendingLogoPath] = useState<string | null>(null);
  const [importingBrandSourceId, setImportingBrandSourceId] = useState<string | null>(null);
  const [aiDraftGenerated, setAiDraftGenerated] = useState(false);
  const [aiDraftSaved, setAiDraftSaved] = useState(false);
  const [aiGenerationFailed, setAiGenerationFailed] = useState(false);
  const [aiDraftSaveFailed, setAiDraftSaveFailed] = useState(false);

  useEffect(() => {
    setClientProfileForm({ ...client });
  }, [client]);

  const uploadClientLogo = async (file?: File) => {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      toast.error("Logo harus PNG/JPG/WebP dengan ukuran maksimal 5 MB.");
      return;
    }
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error("Sesi login tidak ditemukan.");
      const safeName = file.name.replace(/[^\w.-]/g, "-");
      const path = auth.user.id + "/" + crypto.randomUUID() + "-" + safeName;
      const { error } = await supabase.storage.from("client-files").upload(path, file, { contentType: file.type, upsert: false });
      if (error) throw error;
      const { data: signed, error: signedError } = await supabase.storage.from("client-files").createSignedUrl(path, 3600);
      if (signedError) { await supabase.storage.from("client-files").remove([path]); throw signedError; }
      if (pendingLogoPath) await supabase.storage.from("client-files").remove([pendingLogoPath]);
      setPendingLogoPath(path);
      setClientProfileForm((current) => ({ ...current, logoPath: path }));
      setLogoUrl(signed.signedUrl);
      toast.success("Logo berhasil diunggah. Simpan profil untuk menerapkan perubahan.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal mengunggah logo.");
    }
  };

  const removeClientLogo = async () => {
    if (pendingLogoPath) {
      const { error } = await supabase.storage.from("client-files").remove([pendingLogoPath]);
      if (error) { toast.error("Gagal membatalkan upload logo sementara."); return; }
      setPendingLogoPath(null);
    }
    setClientProfileForm((current) => ({ ...current, logoPath: null }));
    setLogoUrl("");
  };

  const cancelClientProfileEdit = async () => {
    if (pendingLogoPath) {
      const { error } = await supabase.storage.from("client-files").remove([pendingLogoPath]);
      if (error) toast.error("Logo sementara belum berhasil dibersihkan dari penyimpanan.");
    }
    setPendingLogoPath(null);
    setClientProfileForm({ ...client });
    if (client.logoPath?.startsWith("http")) setLogoUrl(client.logoPath);    else if (client.logoPath) {      const { data } = await supabase.storage.from("client-files").createSignedUrl(client.logoPath, 3600);
      setLogoUrl(data?.signedUrl ?? "");
    } else setLogoUrl("");
    setEditingClientProfile(false);
  };

  // Profile AI Builder & Interactive State
  const [showAIPanel, setShowAIPanel] = useState(true);
  const [aiTab, setAITab] = useState<"upload" | "link" | "social" | "prompt">("upload");
  const [brandSourceUrl, setBrandSourceUrl] = useState("");
  const [brandSourceSocial, setBrandSourceSocial] = useState("");
  const [brandSourcePrompt, setBrandSourcePrompt] = useState("");
  const [brandSourceFile, setBrandSourceFile] = useState<File | null>(null);
  const [brandSourceKind, setBrandSourceKind] = useState<"brand_guideline" | "company_profile" | "brief_setup">("brand_guideline");
  const [editingBrandProfile, setEditingBrandProfile] = useState(false);
  const [brandProfileForm, setBrandProfileForm] = useState<DBRow>({});
  const [generatingBrandField, setGeneratingBrandField] = useState<ClientAiField | null>(null);

  // Digital Assets & Kredensial Form State
  const [masterEmail, setMasterEmail] = useState("");
  const [newAssetPlatform, setNewAssetPlatform] = useState("");
  const [newAssetUser, setNewAssetUser] = useState("");
  const [newAssetNote, setNewAssetNote] = useState("");

  const queryKey = useMemo(() => ["client-workspace-detail", client.id], [client.id]);

  useEffect(() => {
    let active = true;
    if (!client.logoPath) {
      setLogoUrl("");
      return () => { active = false; };
    }
    if (client.logoPath.startsWith("http")) {
      setLogoUrl(client.logoPath);
      return () => { active = false; };
    }
    void supabase.storage.from("client-files").createSignedUrl(client.logoPath, 3600)
      .then(({ data, error }) => {
        if (active) setLogoUrl(error ? "" : data?.signedUrl ?? "");
      });
    return () => { active = false; };
  }, [client.logoPath]);

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const [eventsRes, assetsRes, docsRes, tasksRes, brandProfileRes, brandAssetsRes, extractionsRes] = await Promise.all([
        supabase
          .from("client_timeline_events")
          .select("*")
          .eq("client_id", client.id)
          .order("occurred_at", { ascending: false }),
        supabase
          .from("client_digital_assets")
          .select("*")
          .eq("client_id", client.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("client_documents")
          .select("*")
          .eq("client_id", client.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("client_tasks")
          .select("*")
          .eq("client_id", client.id)
          .order("created_at", { ascending: false }),
        (supabase.from("client_brand_profiles" as any) as any)
          .select("*")
          .eq("client_id", client.id)
          .maybeSingle(),
        supabase.from("client_brand_assets").select("*").eq("client_id", client.id).order("created_at", { ascending: false }),
        (supabase.from("client_source_extractions" as any) as any).select("*").eq("client_id", client.id).order("created_at", { ascending: false }).limit(12),
      ]);

      const queryError = eventsRes.error || assetsRes.error || docsRes.error || tasksRes.error || brandProfileRes.error || brandAssetsRes.error || extractionsRes.error;
      if (queryError) throw new Error(queryError.message || "Gagal memuat workspace client.");

      const events: DBRow[] = eventsRes.data ?? [];
      const assets: DBRow[] = assetsRes.data ?? [];
      const docs: DBRow[] = docsRes.data ?? [];
      const tasks: DBRow[] = tasksRes.data ?? [];

      const { data: authData } = await supabase.auth.getUser();

      return {
        events,
        assets,
        docs,
        tasks,
        brandProfile: brandProfileRes.data ?? null,
        brandAssets: brandAssetsRes.data ?? [],
        extractions: extractionsRes.data ?? [],
        userId: authData.user?.id ?? "",
      };
    },
  });

  useEffect(() => {
    const tables = [
      "clients",
      "client_brand_profiles",
      "client_brand_assets",
      "client_source_extractions",
      "client_tasks",
      "client_documents",
      "client_digital_assets",
      "client_timeline_events",
      "client_design_versions",
      "client_design_comments",
      "client_design_reviews",
    ];
    let active = true;
    let channel = supabase.channel(`client-detail-live-${client.id}`);
    for (const table of tables) {
      channel = channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table, filter: `client_id=eq.${client.id}` },
        () => {
          if (active) {
            void qc.invalidateQueries({ queryKey });
            void qc.invalidateQueries({ queryKey: ["workspace", "projects-clients"] });
          }
        },
      );
    }
    channel.subscribe();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [client.id, qc, queryKey]);

  const dbData = query.data;
  const workflowExtractions: DBRow[] = dbData?.extractions ?? [];
  const workflowAssets: DBRow[] = dbData?.brandAssets ?? [];
  const getExtractionGroups = (extraction: DBRow) => {
    const missing = Array.isArray(extraction.quality_report?.missing_fields) ? extraction.quality_report.missing_fields : [];
    const normalized = extraction.normalized_data && typeof extraction.normalized_data === "object"
      ? Object.keys(extraction.normalized_data).filter((key) => !["lines", "text_length", "emails", "phones", "websites"].includes(key))
      : [];
    // Checklist must cover all normalized information groups, not only fields OCR marked as missing.
    return [...new Set([...normalized, ...missing.map((key: unknown) => String(key))])];
  };
  const allVerificationGroups = workflowExtractions.filter((extraction) => extraction.status === "completed").flatMap((extraction) => getExtractionGroups(extraction).map((key) => ({ extraction, key })));
  const allGroupsVerified = allVerificationGroups.length > 0 && allVerificationGroups.every(({ extraction, key }) => Array.isArray(extraction.verified_groups) && extraction.verified_groups.includes(key));
  const completedExtractions = workflowExtractions.filter((row) => row.status === "completed");
  const sourceImportAssets = workflowAssets.filter((asset) => asset.name === "Website / Brand URL" || asset.name === "Social Media Profile");
  const pendingFileAssets = workflowAssets.filter((asset) => asset.file_path && !workflowExtractions.some((row) => row.asset_id === asset.id && ["completed", "failed", "processing"].includes(row.status)));
  const processingSources = workflowExtractions.some((row) => row.status === "processing") || sourceImportAssets.some((asset) => asset.import_status === "processing");
  const failedSources = workflowExtractions.some((row) => row.status === "failed") || sourceImportAssets.some((asset) => asset.import_status === "failed");
  const fileAssets = workflowAssets.filter((asset) => Boolean(asset.file_path));
  const hasProcessableSources = fileAssets.length > 0 || sourceImportAssets.length > 0;
  const allFilesOcrDone = fileAssets.every((asset) => workflowExtractions.some((row) => row.asset_id === asset.id && row.status === "completed"));
  const allPublicImportsDone = sourceImportAssets.every((asset) => asset.import_status === "completed");
  const allContentSourcesProcessed = pendingFileAssets.length === 0 && allPublicImportsDone;
  const stageStatuses = query.isError
    ? (["Gagal", "Gagal", "Gagal", "Gagal", "Gagal", "Gagal", "Gagal"] as const)
    : query.isLoading
      ? (["Sedang diproses", "Sedang diproses", "Sedang diproses", "Sedang diproses", "Sedang diproses", "Sedang diproses", "Sedang diproses"] as const)
      : ([
          workflowAssets.length || (dbData?.docs?.length ?? 0) ? "Selesai" : "Belum dimulai",
          processingSources ? "Sedang diproses" : failedSources ? "Gagal" : !hasProcessableSources || allContentSourcesProcessed ? "Selesai" : "Perlu tindakan",
          processingSources ? "Sedang diproses" : failedSources ? "Gagal" : !hasProcessableSources || (allFilesOcrDone && allPublicImportsDone) ? "Selesai" : "Perlu tindakan",
          !fileAssets.length ? "Selesai" : completedExtractions.length === fileAssets.length && completedExtractions.every((row) => Boolean(row.reviewed_at)) ? "Selesai" : failedSources ? "Gagal" : processingSources ? "Sedang diproses" : "Perlu tindakan",
          allVerificationGroups.length ? (allGroupsVerified ? "Selesai" : "Perlu tindakan") : fileAssets.length && !allFilesOcrDone ? (failedSources ? "Gagal" : processingSources ? "Sedang diproses" : "Perlu tindakan") : "Selesai",
          aiGenerationFailed ? "Gagal" : generatingCompanyProfile ? "Sedang diproses" : aiDraftGenerated ? "Selesai" : "Belum dimulai",
          aiDraftSaved ? "Selesai" : aiDraftSaveFailed ? "Gagal" : aiDraftGenerated ? "Perlu tindakan" : "Belum dimulai",
        ] as const);
  const workflowProgress = Math.round((stageStatuses.filter((status) => status === "Selesai").length / 7) * 100);
  const workflowSteps = [
    ["Upload sumber", "PDF/media, URL, social, atau custom prompt"],
    ["Crawl & OCR", "Impor halaman publik dan ekstraksi dokumen"],
    ["Parsing & normalisasi", "Merapikan data hasil ekstraksi"],
    ["Review hasil", "Periksa hasil normalisasi dengan sumber asli"],
    ["Verifikasi informasi", `${allVerificationGroups.filter(({ extraction, key }) => Array.isArray(extraction.verified_groups) && extraction.verified_groups.includes(key)).length}/${allVerificationGroups.length} kelompok diverifikasi`],
    ["AI Generate", "Gabungkan data client, OCR, impor publik, prompt, dan dokumen"],
    ["Finalisasi profil", "Edit, simpan, atau buang draft AI"],
  ] as const;

  useEffect(() => {
    const profile = dbData?.brandProfile ?? {};
    setBrandProfileForm({
      primary_color: profile.primary_color || "#C9A75D",
      secondary_color: profile.secondary_color || "#003837",
      tone_of_voice: profile.tone_of_voice || "",
      company_overview: profile.company_overview || "",
      pain_points: profile.pain_points || "",
      agency_goals: profile.agency_goals || "",
      do_rules: profile.do_rules || "",
      dont_rules: profile.dont_rules || "",
      important_notes: profile.important_notes || "",
      vault_notes: profile.vault_notes || "",
      tags: Array.isArray(profile.tags) ? profile.tags.join(", ") : "",
      service_priority: profile.service_priority || "standard",
    });
  }, [dbData?.brandProfile, client.id]);

  // Initialize master email asset fields if present
  useEffect(() => {
    if (dbData?.assets) {
      const masterAsset = dbData.assets.find(
        (a) => a.asset_type === "email" || a.asset_name?.includes("Master Email"),
      );
      if (masterAsset) {
        setMasterEmail(masterAsset.username || "");
      }
    }
  }, [dbData]);

  // Filtered workboard tasks inside modal
  const filteredWorkboardTasks = useMemo<WorkboardTask[]>(() => {
    const q = searchQuery.toLowerCase().trim();
    return (dbData?.tasks ?? [])
      .map((task: DBRow) => {
        const priority = String(task.priority || "medium");
        const deadline = task.due_date ? `${task.due_date}T00:00` : "";
        return {
          id: task.id,
          judul: task.title,
          clientProyek: client.name,
          ringkasan: task.description || "",
          spesifikasi: "",
          checklist: [],
          deadline,
          deadlineDisplay: task.due_date
            ? new Date(`${task.due_date}T00:00:00`).toLocaleDateString("id-ID")
            : "Tanpa deadline",          prioritas: priority,          prioritasBadge: priority === "urgent" || priority === "high"
            ? "bg-rose-100 text-rose-700 border-rose-200"
            : "bg-slate-100 text-slate-700 border-slate-200",
          pic: task.assignee || "",
          perluKonfirmasi: "",
        };
      })
      .filter((task: WorkboardTask) =>
        !q || [task.judul, task.clientProyek, task.pic, task.id]
          .some((value) => value.toLowerCase().includes(q)),
      );
  }, [dbData?.tasks, searchQuery, client.name]);

  // Apply a Workboard Task to form
  const applyWorkboardTask = (task: WorkboardTask) => {
    setJudul(task.judul);
    setClientProyek(task.clientProyek);
    setRingkasan(task.ringkasan);
    setSpesifikasi(task.spesifikasi);
    setChecklist(JSON.parse(JSON.stringify(task.checklist || [])));
    if (task.deadline) setDeadline(task.deadline);
    if (task.prioritas) setPrioritas(task.prioritas);
    if (task.pic) setPic(task.pic);
    setKonfirmasi(task.perluKonfirmasi || "");

    setIsModalOpen(false);
    toast.success(`Format task "${task.judul}" berhasil diimpor ke form!`);
  };

  // Copy to clipboard helper
  const copyToClipboard = (text: string, labelName: string) => {
    navigator.clipboard.writeText(text).then(() => {
      toast.success(`Berhasil menyalin ${labelName} ke clipboard!`);
    });
  };

  // Toggle checklist item
  const toggleChecklistDone = (index: number) => {
    setChecklist((current) =>
      current.map((item, i) => (i === index ? { ...item, done: !item.done } : item)),
    );
  };

  const removeChecklistItem = (index: number) => {
    setChecklist((current) => current.filter((_, i) => i !== index));
  };

  const addChecklistItem = () => {
    const text = prompt("Masukkan poin instruksi revisi:");
    if (text && text.trim()) {
      const note = prompt("Sumber/referensi (opsional, contoh: WA 10:42 / Pin 3):") || "";
      setChecklist((current) => [...current, { text: text.trim(), note: note.trim(), done: false }]);
      toast.success("Poin checklist revisi ditambahkan.");
    }
  };

  const handleFileUpload = (files: FileList | null) => {
    if (!files) return;
    const newFiles = Array.from(files);
    const valid = newFiles.filter((f) => {
      if (f.size > 5 * 1024 * 1024) {
        toast.error(`File "${f.name}" melebihi batas maksimal 5MB!`);
        return false;
      }
      return true;
    });
    setAttachedFiles((prev) => [...prev, ...valid]);
  };

  const removeAttachedFile = (index: number) => {
    setAttachedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleGenerateCompanyProfile = async () => {
    if (aiDraftGenerated && !aiDraftSaved && !window.confirm("Regenerate akan mengganti isi draft yang belum disimpan. Lanjutkan?")) return;
    setAiDraftSaved(false);
    setAiGenerationFailed(false);
    setGeneratingCompanyProfile(true);
    try {
      const result = await generateCompanyProfile({
        data: {
          clientId: client.id,
          mode: "prompt",
          text: "Buat draf LENGKAP untuk seluruh kolom Brand Profile Tersimpan dan Informasi Profil Perusahaan berdasarkan semua data client, aktivitas kerja, website, serta sumber Brand Guideline, Company Profile, dan Brief Setup yang sudah tersimpan. Isi semua kolom yang dapat didukung fakta atau rekomendasi profesional. Jangan mengarang nama PIC, email, telepon, alamat, data legal, atau fakta perusahaan. Jangan mengubah status client dan jangan membuat logo baru. Prioritas layanan gunakan standard kecuali ada bukti kontrak/SLA prioritas atau enterprise. Pertahankan nama client yang sudah ada.",
        },
      });
      const profile = result.profile;
      setClientProfileForm((current) => ({
        ...current,
        name: current.name || profile.name,
        legalName: profile.legalName || current.legalName,
        industry: profile.industry || current.industry,
        website: profile.website || current.website,
        contactName: profile.contactName || current.contactName,
        contactEmail: profile.contactEmail || current.contactEmail,
        contactPhone: profile.contactPhone || current.contactPhone,
        address: profile.address || current.address,
        city: profile.city || current.city,
        description: profile.description || profile.overview || current.description,
        companyProfile: profile.companyProfile || current.companyProfile,
        scopeOfWork: profile.scopeOfWork || (profile.agencyGoals?.length
          ? profile.agencyGoals.map((item) => `• ${item}`).join("\n")
          : current.scopeOfWork),
        internalNotes: profile.internalNotes || current.internalNotes,
      }));
      setBrandProfileForm((current) => ({
        ...current,
        company_overview: profile.overview || current.company_overview,
        tone_of_voice: profile.toneOfVoice || current.tone_of_voice,
        pain_points: profile.painPoints?.length ? profile.painPoints.map((item) => `• ${item}`).join("\n") : current.pain_points,
        agency_goals: profile.agencyGoals?.length ? profile.agencyGoals.map((item) => `• ${item}`).join("\n") : current.agency_goals,
        do_rules: profile.dos?.length ? profile.dos.map((item) => `• ${item}`).join("\n") : current.do_rules,
        dont_rules: profile.donts?.length ? profile.donts.map((item) => `• ${item}`).join("\n") : current.dont_rules,
        important_notes: profile.importantNotes?.length ? profile.importantNotes.map((item) => `• ${item}`).join("\n") : current.important_notes,
        vault_notes: profile.vaultNotes || current.vault_notes,
        primary_color: profile.primaryColor || current.primary_color,
        secondary_color: profile.secondaryColor || current.secondary_color,
        tags: [...(profile.tags ?? []), ...(profile.fonts ?? []).map((font) => `Font: ${font}`)].join(", ") || current.tags,
        service_priority: profile.servicePriority || current.service_priority || "standard",
      }));
      setEditingClientProfile(true);
      setEditingBrandProfile(true);
      setAiDraftGenerated(true);
      setAiDraftSaved(false);
      if (result.warnings.length) result.warnings.forEach((warning) => toast.warning(warning));
      toast.success("Draf AI untuk seluruh kolom profil dan brand profile berhasil dibuat. Periksa lalu simpan kedua bagian.");
    } catch (error) {
      setAiGenerationFailed(true);
      toast.error(error instanceof Error ? error.message : "Gagal membuat seluruh profil dengan AI.");
    } finally {
      setGeneratingCompanyProfile(false);
    }
  };

  const handleImportBrandSource = async (asset: DBRow) => {
    setImportingBrandSourceId(String(asset.id));
    try {
      const result = await importBrandSource({ data: { clientId: client.id, assetId: String(asset.id) } });
      if (!result.success) throw new Error("Sumber belum berhasil diimpor.");
      await qc.invalidateQueries({ queryKey });
      toast.success(`Konten publik berhasil diimpor dari ${asset.name}.`);
    } catch (error) {
      await qc.invalidateQueries({ queryKey });
      toast.error(error instanceof Error ? error.message : "Gagal mengimpor URL/social.");
    } finally {
      setImportingBrandSourceId(null);
    }
  };

  const handleMarkExtractionReviewed = async (extraction: DBRow) => {
    const { error } = await (supabase.from("client_source_extractions" as any) as any)
      .update({ reviewed_at: new Date().toISOString() })
      .eq("id", extraction.id).eq("client_id", client.id);
    if (error) { toast.error("Status peninjauan OCR gagal disimpan."); return; }
    await qc.invalidateQueries({ queryKey });
    toast.success("Hasil normalisasi OCR ditandai sudah ditinjau.");
  };

  const handleToggleVerifiedGroup = async (extraction: DBRow, groupKey: string, checked: boolean) => {
    const current = Array.isArray(extraction.verified_groups) ? extraction.verified_groups.map(String) : [];
    const next = checked ? [...new Set([...current, groupKey])] : current.filter((key) => key !== groupKey);
    const { error } = await (supabase.from("client_source_extractions" as any) as any)
      .update({ verified_groups: next })
      .eq("id", extraction.id).eq("client_id", client.id);
    if (error) { toast.error("Checklist verifikasi gagal disimpan."); return; }
    await qc.invalidateQueries({ queryKey });
  };

  const handleSaveAiDraft = async () => {
    setAiDraftSaveFailed(false);
    setBusy(true);
    try {
      await onSaveClient(clientProfileForm);
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) throw new Error("Sesi login tidak ditemukan.");
      const payload = {
        user_id: authData.user.id, client_id: client.id,
        primary_color: String(brandProfileForm.primary_color || "#C9A75D"),
        secondary_color: String(brandProfileForm.secondary_color || "#003837"),
        tone_of_voice: String(brandProfileForm.tone_of_voice || "").trim() || null,
        company_overview: String(brandProfileForm.company_overview || "").trim() || null,
        pain_points: String(brandProfileForm.pain_points || "").trim() || null,
        agency_goals: String(brandProfileForm.agency_goals || "").trim() || null,
        do_rules: String(brandProfileForm.do_rules || "").trim() || null,
        dont_rules: String(brandProfileForm.dont_rules || "").trim() || null,
        important_notes: String(brandProfileForm.important_notes || "").trim() || null,
        vault_notes: String(brandProfileForm.vault_notes || "").trim() || null,
        tags: String(brandProfileForm.tags || "").split(",").map((tag) => tag.trim()).filter(Boolean),
        service_priority: ["standard", "priority", "enterprise"].includes(String(brandProfileForm.service_priority)) ? String(brandProfileForm.service_priority) : "standard",
      };
      const { error } = await (supabase.from("client_brand_profiles" as any) as any).upsert(payload, { onConflict: "client_id" });
      if (error) throw error;
      setAiDraftSaved(true);
      setAiDraftGenerated(true);
      setEditingClientProfile(false);
      setEditingBrandProfile(false);
      await qc.invalidateQueries({ queryKey });
      await qc.invalidateQueries({ queryKey: ["workspace", "projects-clients"] });
      toast.success("Profil client dan brand profile berhasil disimpan. Sumber OCR tetap tersimpan.");
    } catch (error) {
      setAiDraftSaveFailed(true);
      toast.error(error instanceof Error ? error.message : "Gagal menyimpan draft AI.");
    } finally {
      setBusy(false);
    }
  };

  const handleDiscardAiDraft = () => {
    if (!window.confirm("Buang draft AI yang belum disimpan? Profil client dan brand profile tersimpan tidak akan dihapus.")) return;
    setClientProfileForm({ ...client });
    const saved = dbData?.brandProfile ?? {};
    setBrandProfileForm({
      primary_color: saved.primary_color || "#C9A75D",
      secondary_color: saved.secondary_color || "#003837",
      tone_of_voice: saved.tone_of_voice || "",
      company_overview: saved.company_overview || "",
      pain_points: saved.pain_points || "",
      agency_goals: saved.agency_goals || "",
      do_rules: saved.do_rules || "",
      dont_rules: saved.dont_rules || "",
      important_notes: saved.important_notes || "",
      vault_notes: saved.vault_notes || "",
      tags: Array.isArray(saved.tags) ? saved.tags.join(", ") : "",
      service_priority: saved.service_priority || "standard",
    });
    setEditingClientProfile(false);
    setEditingBrandProfile(false);
    setAiDraftGenerated(false);
    setAiDraftSaved(false);
    setAiGenerationFailed(false);
    setAiDraftSaveFailed(false);
    toast.success("Draft AI dibuang. Profil tersimpan tetap aman.");
  };

  const handleGenerateBrandField = async (field: ClientAiField) => {
    setGeneratingBrandField(field);
    try {
      const result = await generateClientField({ data: { clientId: client.id, field } });
      const value = result.value ?? "";
      if (!value.trim()) {
        toast.info("AI belum menemukan sumber yang cukup untuk mengisi kolom ini.");
        return;
      }
      setBrandProfileForm((current) => ({ ...current, [field]: value }));
      toast.success("Draf AI sudah dimasukkan. Periksa dan edit sebelum menyimpan.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal membuat isi kolom dengan AI.");
    } finally {
      setGeneratingBrandField(null);
    }
  };

  const handleSaveBrandProfile = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) throw new Error("Sesi login tidak ditemukan.");
      const payload = {
        user_id: authData.user.id,
        client_id: client.id,
        primary_color: String(brandProfileForm.primary_color || "#C9A75D"),
        secondary_color: String(brandProfileForm.secondary_color || "#003837"),
        tone_of_voice: String(brandProfileForm.tone_of_voice || "").trim() || null,
        company_overview: String(brandProfileForm.company_overview || "").trim() || null,
        pain_points: String(brandProfileForm.pain_points || "").trim() || null,
        agency_goals: String(brandProfileForm.agency_goals || "").trim() || null,
        do_rules: String(brandProfileForm.do_rules || "").trim() || null,
        dont_rules: String(brandProfileForm.dont_rules || "").trim() || null,
        important_notes: String(brandProfileForm.important_notes || "").trim() || null,
        vault_notes: String(brandProfileForm.vault_notes || "").trim() || null,
        tags: String(brandProfileForm.tags || "").split(",").map((tag) => tag.trim()).filter(Boolean),
        service_priority: ["standard", "priority", "enterprise"].includes(String(brandProfileForm.service_priority))
          ? String(brandProfileForm.service_priority)
          : "standard",
      };
      const { error } = await (supabase.from("client_brand_profiles" as any) as any)
        .upsert(payload, { onConflict: "client_id" });
      if (error) throw error;
      setEditingBrandProfile(false);
      await qc.invalidateQueries({ queryKey });
      await qc.invalidateQueries({ queryKey: ["workspace", "projects-clients"] });
      toast.success("Brand profile berhasil diperbarui dan disinkronkan.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal memperbarui brand profile.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBrandSource = async () => {
    setBusy(true);
    let uploadedPath: string | null = null;
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) throw new Error("Sesi login tidak ditemukan.");
      const userId = authData.user.id;
      let payload: DBRow;
      if (aiTab === "upload") {
        if (!brandSourceFile) throw new Error("Pilih file brand guideline terlebih dahulu.");
        const safeName = brandSourceFile.name.replace(/[^\w.-]/g, "-");
        uploadedPath = userId + "/" + client.id + "/brand/" + crypto.randomUUID() + "-" + safeName;
        const upload = await supabase.storage.from("client-files").upload(uploadedPath, brandSourceFile, { contentType: brandSourceFile.type, upsert: false });
        if (upload.error) throw upload.error;
        payload = { user_id: userId, client_id: client.id, asset_type: "guideline", name: brandSourceFile.name, file_path: uploadedPath, notes: `source_kind=${brandSourceKind};mime_type=${brandSourceFile.type || "application/octet-stream"}` };
      } else if (aiTab === "link") {
        if (!brandSourceUrl.trim()) throw new Error("Masukkan URL sumber brand.");
        payload = { user_id: userId, client_id: client.id, asset_type: "other", name: "Website / Brand URL", value: brandSourceUrl.trim() };
      } else if (aiTab === "social") {
        if (!brandSourceSocial.trim()) throw new Error("Masukkan akun media sosial client.");
        payload = { user_id: userId, client_id: client.id, asset_type: "other", name: "Social Media Profile", value: brandSourceSocial.trim() };
      } else {
        if (!brandSourcePrompt.trim()) throw new Error("Masukkan instruksi profil terlebih dahulu.");
        payload = { user_id: userId, client_id: client.id, asset_type: "guideline", name: "Custom Profile Prompt", value: brandSourcePrompt.trim() };
      }
      const { error } = await supabase.from("client_brand_assets").insert(payload);
      if (error) throw error;
      await qc.invalidateQueries({ queryKey });
      setBrandSourceUrl(""); setBrandSourceSocial(""); setBrandSourcePrompt(""); setBrandSourceFile(null);
      toast.success("Sumber profil berhasil disimpan ke database.");
    } catch (error) {
      if (uploadedPath) await supabase.storage.from("client-files").remove([uploadedPath]);
      toast.error(error instanceof Error ? error.message : "Gagal menyimpan sumber profil.");
    } finally { setBusy(false); }
  };
  const handleProcessBrandSourceOcr = async (asset: DBRow) => {
    if (!asset.file_path) return;
    setOcrProcessingAssetId(String(asset.id));
    try {
      await (supabase.from("client_source_extractions" as any) as any)
        .update({ reviewed_at: null, verified_groups: [] })
        .eq("asset_id", asset.id).eq("client_id", client.id);
      const { data, error } = await supabase.functions.invoke("client-source-ocr", {
        body: { assetId: asset.id },
      });
      if (error) throw new Error(error.message || "Gagal menghubungi layanan OCR.");
      if (!data?.success) throw new Error(data?.error || "OCR gagal memproses dokumen.");
      await qc.invalidateQueries({ queryKey });
      const missing = Array.isArray(data.qualityReport?.missing_fields) ? data.qualityReport.missing_fields.length : 0;
      toast.success(`OCR selesai: ${data.pageCount ?? 0} halaman diproses. ${missing} kelompok informasi perlu dilengkapi atau diverifikasi.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal memproses sumber dengan OCR.space.");
    } finally {
      setOcrProcessingAssetId(null);
    }
  };
  const handleDeleteBrandSource = async (asset: DBRow) => {
    if (!window.confirm(`Hapus sumber ${asset.name} dari profil client?`)) return;
    setBusy(true);
    try {
      if (asset.file_path) {
        const { error: storageError } = await supabase.storage.from("client-files").remove([asset.file_path]);
        if (storageError) throw storageError;
      }
      const { error } = await supabase.from("client_brand_assets").delete().eq("id", asset.id);
      if (error) throw error;
      await qc.invalidateQueries({ queryKey });
      toast.success("Sumber profil berhasil dihapus.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal menghapus sumber profil.");
    } finally { setBusy(false); }
  };  const handleTimelineSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!judul.trim()) {
      toast.error("Harap isi judul brief / task.");
      return;
    }

    setBusy(true);
    try {
      const { data: authData } = await supabase.auth.getUser();
      const userId = authData?.user?.id;
      if (!userId) throw new Error("Sesi login tidak ditemukan. Silakan login kembali.");

      const uploadedPaths: string[] = [];
      for (const file of attachedFiles) {        if (userId) {
          const safeName = file.name.replace(/[^\w.-]/g, "-");
          const path = `${userId}/${client.id}/timeline/${crypto.randomUUID()}-${safeName}`;
          const { error } = await supabase.storage.from("client-files").upload(path, file);
          if (error) throw new Error(`Upload lampiran ${file.name} gagal: ${error.message}`);
          uploadedPaths.push(path);
        }
      }

      const { error } = await supabase.from("client_timeline_events").insert({
        client_id: client.id,
        user_id: userId,
        event_type: "task",
        title: judul.trim(),
        description: ringkasan.trim(),
        occurred_at: deadline ? new Date(deadline).toISOString() : new Date().toISOString(),
        metadata: {
          clientProyek,
          spesifikasi,
          checklist,
          prioritas,
          pic,
          konfirmasi,
          filePaths: uploadedPaths,
        },
      });

      if (error) {
        if (uploadedPaths.length) await supabase.storage.from("client-files").remove(uploadedPaths);
        throw error;
      }

      await qc.invalidateQueries({ queryKey });
      toast.success(`Brief "${judul}" berhasil ditambahkan ke Timeline!`);

      setJudul("");
      setRingkasan("");
      setSpesifikasi("");
      setChecklist([]);
      setKonfirmasi("");
      setAttachedFiles([]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan ke timeline.");
    } finally {
      setBusy(false);
    }
  };

  const resetForm = () => {
    setJudul("");
    setClientProyek(`${client.name} · Sub-proyek Utama`);
    setRingkasan("");
    setSpesifikasi("");
    setChecklist([]);
    setKonfirmasi("");
    setAttachedFiles([]);
    toast.error("Form telah dikosongkan.");
  };

  // Add new Custom Digital Asset directly into Supabase
  const handleAddDigitalAsset = async () => {
    if (!newAssetPlatform.trim() && !newAssetUser.trim()) {
      toast.error("Isi Platform atau Username aset digital.");
      return;
    }
    setBusy(true);
    try {
      const { data: authData } = await supabase.auth.getUser();
      const userId = authData?.user?.id;
      if (!userId) throw new Error("Sesi login tidak ditemukan. Silakan login kembali.");

      const { error } = await supabase.from("client_digital_assets").insert({
        client_id: client.id,
        user_id: userId,
        asset_name: newAssetPlatform.trim() || "Aset Digital Klien",
        asset_type: "other",
        platform: newAssetPlatform.trim() || null,
        username: newAssetUser.trim() || null,
        notes: newAssetNote.trim() || null,
      });

      if (error) throw error;

      await qc.invalidateQueries({ queryKey });
      setNewAssetPlatform("");
      setNewAssetUser("");
      setNewAssetNote("");
      toast.success("Aset digital baru berhasil ditambahkan!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menambahkan aset digital.");
    } finally {
      setBusy(false);
    }
  };

  // Delete Digital Asset from Supabase
  const handleDeleteDigitalAsset = async (assetId: string) => {
    if (!window.confirm("Hapus aset digital ini?")) return;
    try {
      const { error } = await supabase.from("client_digital_assets").delete().eq("id", assetId);
      if (error) throw error;
      await qc.invalidateQueries({ queryKey });
      toast.info("Aset digital berhasil dihapus.");
    } catch (err) {
      toast.error("Gagal menghapus aset digital.");
    }
  };

  // Upload document directly into Supabase
  const handleDocumentUpload = async (files: FileList | null) => {
    if (!files || !files.length) return;
    const file = files[0];
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Ukuran file terlalu besar (Maks. 10MB).");
      return;
    }

    setBusy(true);
    let uploadedPath: string | null = null;
    try {
      const { data: authData } = await supabase.auth.getUser();
      const userId = authData?.user?.id;
      if (!userId) throw new Error("Sesi login tidak ditemukan.");

      const safeName = file.name.replace(/[^\w.-]/g, "-");
      const path = `${userId}/${client.id}/documents/${crypto.randomUUID()}-${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from("client-files")
        .upload(path, file, { contentType: file.type });
      if (uploadError) throw uploadError;
      uploadedPath = path;

      const { error: dbError } = await supabase.from("client_documents").insert({
        client_id: client.id,
        user_id: userId,
        title: file.name,
        document_type: "other",
        file_path: path,
        file_name: file.name,
        mime_type: file.type || null,
        file_size: file.size,
      });
      if (dbError) throw dbError;
      uploadedPath = null;

      await qc.invalidateQueries({ queryKey });
      toast.success("Dokumen berhasil diunggah dan disimpan!");
    } catch (err) {
      if (uploadedPath) {
        const { error: cleanupError } = await supabase.storage.from("client-files").remove([uploadedPath]);
        if (cleanupError) {
          console.error("Gagal membersihkan file dokumen yatim:", cleanupError);
        }
      }
      toast.error(err instanceof Error ? err.message : "Gagal mengunggah dokumen.");
    } finally {
      setBusy(false);
    }
  };

  // Delete document from Supabase
  const handleDeleteDocument = async (docId: string, filePath: string) => {
    if (!window.confirm("Hapus dokumen ini?")) return;
    try {
      await supabase.storage.from("client-files").remove([filePath]);      const { error } = await supabase.from("client_documents").delete().eq("id", docId);
      if (error) throw error;
      await qc.invalidateQueries({ queryKey });
      toast.info("Dokumen berhasil dihapus.");
    } catch (err) {
      toast.error("Gagal menghapus dokumen.");
    }
  };

  const openSignedFile = async (filePath: string) => {
    try {
      const { data, error } = await supabase.storage
        .from("client-files")
        .createSignedUrl(filePath, 3600);      if (error || !data?.signedUrl) throw error || new Error("File tidak ditemukan.");
      window.open(data.signedUrl, "_blank");
    } catch (err) {
      toast.error("Gagal membuka file.");
    }
  };

  return (
    <div className="min-h-screen w-full min-w-0 bg-canvas text-foreground">
      {/* Modal Impor dari Workboard */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/60 p-4 backdrop-blur-xs">
          <div className="max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto rounded-lg border border-border bg-background shadow-soft transition-all">
            {/* Modal Header */}
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 bg-primary px-4 py-4 text-primary-foreground sm:px-6">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex size-8 items-center justify-center rounded-lg border border-border/30 bg-primary/20 text-primary">
                  <KanbanSquare className="size-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold tracking-tight">
                    Impor Task dari /workboard
                  </h3>
                  <p className="text-xs text-primary/80">
                    Pilih task aktif untuk di-sinkronisasikan ke form agenda &amp; timeline klien
                  </p>
                </div>
              </div>
              <Button variant="ghost"
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg p-1 text-muted-foreground transition hover:bg-card/10 hover:text-primary-foreground"
              >
                <X className="size-4" />
              </Button>
            </div>

            {/* Search & Filter Bar */}
            <div className="flex flex-col items-center justify-between gap-3 border-b border-border bg-muted/50 p-4 text-xs sm:flex-row">
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3 top-2.5 size-3.5 text-muted-foreground" />
                <Input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari task atau penanggung jawab..."
                  className="w-full rounded-lg border border-border bg-card py-1.5 pl-9 pr-3 text-xs text-foreground placeholder-slate-400 focus:border-border focus:outline-none"
                />
              </div>
              <span className="min-w-0 break-all self-end text-xs text-muted-foreground sm:self-center">
                Tersambung ke repositori:{" "}
                <strong className="font-semibold text-primary">
                  /workboard/{client.name.toLowerCase().replace(/\s+/g, "-")}
                </strong>
              </span>
            </div>

            {/* List of Workboard Tasks */}
            <div className="max-h-[380px] space-y-3 overflow-y-auto p-4 sm:p-5">
              {filteredWorkboardTasks.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">
                  <Inbox className="mx-auto mb-2 size-8 text-muted-foreground" />
                  <p className="text-xs">Tidak ditemukan task workboard yang cocok.</p>
                </div>
              ) : (
                filteredWorkboardTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex flex-col items-start justify-between gap-3 rounded-xl border border-border bg-card p-4 transition hover:border-border hover:shadow-soft sm:flex-row sm:items-center"
                  >
                    <div className="flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-muted-foreground">
                          #{task.id}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-xs font-bold ${task.prioritasBadge}`}
                        >
                          {task.prioritas}
                        </span>
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock className="size-3 text-muted-foreground" /> {task.deadlineDisplay}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-foreground sm:text-sm">{task.judul}</h4>
                      <p className="text-xs font-semibold text-primary">
                        {task.clientProyek}
                      </p>
                      <p className="line-clamp-2 text-xs text-muted-foreground">{task.ringkasan}</p>
                      <div className="flex items-center gap-2 pt-1">
                        <span className="flex size-5 items-center justify-center rounded-full bg-foreground text-xs font-bold text-primary-foreground">
                          {task.pic}
                        </span>
                        <span className="text-xs font-medium text-muted-foreground">
                          PIC: {task.pic}
                        </span>
                        {task.perluKonfirmasi && (
                          <span className="max-w-xs truncate rounded bg-muted/50 px-2 py-0.5 text-xs font-medium text-muted-foreground">
                            ⚠️ {task.perluKonfirmasi}
                          </span>
                        )}
                      </div>
                    </div>
                    <Button variant="ghost"
                      type="button"
                      onClick={() => applyWorkboardTask(task)}
                      className="flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-primary/10 px-3.5 py-2 text-xs font-bold text-primary transition hover:bg-primary hover:text-primary-foreground"
                    >
                      <Download className="size-3.5" />
                      <span>Terapkan ke Form</span>
                    </Button>
                  </div>
                ))
              )}
            </div>

            {/* Modal Footer */}
            <div className="grid gap-3 border-t border-border bg-subtle px-4 py-3 text-xs sm:grid-cols-[minmax(0,1fr)_auto] sm:px-6">
              <p className="text-xs text-muted-foreground">
                Tip: Mengimpor task otomatis mengisi judul, assignee, deadline, dan deskripsi.
              </p>
              <Button variant="ghost"
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg border border-border px-4 py-1.5 font-semibold text-muted-foreground hover:bg-card transition"
              >
                Tutup
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Main Unified Container */}
      <div className="w-full min-w-0 space-y-4">
        {/* Main Workspace Area */}
        <main className="min-w-0 space-y-4">
          {/* 1. Client Profile Header Card */}
          <section className="relative overflow-hidden rounded-lg border border-border bg-card p-4 shadow-soft">
            <div className="pointer-events-none absolute right-0 top-0 h-full w-64 bg-gradient-to-l from-muted/50 to-transparent opacity-50"></div>

            <div className="relative z-10 flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div className="flex min-w-0 items-start gap-3">
                <Button variant="ghost"
                  type="button"
                  onClick={onBack}
                  className="mt-1.5 rounded border border-border p-1 text-muted-foreground transition hover:bg-muted/50"
                  title="Back to Companies"
                >
                  <ChevronLeft className="size-4" />
                </Button>

                <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                  <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-card p-1 shadow-soft">
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt={client.name}
                        className="size-full rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center rounded-full bg-gradient-to-br from-primary to-primary text-center font-serif text-xs font-bold leading-none text-primary-foreground">
                        {client.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div>                    <div className="flex flex-wrap items-center gap-2.5">
                      <h1 className="text-xl font-bold tracking-tight text-foreground">
                        {client.name}
                      </h1>
                      <span className="inline-flex items-center space-x-1 rounded border border-border bg-muted/50 px-2 py-0.5 text-xs font-medium text-muted-foreground">
                        <span className="size-1.5 rounded-full bg-primary"></span>
                        <span className="capitalize">{client.clientStatus || "Active Partner"}</span>
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      {client.legalName || client.name} · {client.industry || "Travel Umrah & Haji"}
                    </p>
                  </div>                </div>
              </div>
            </div>

            {/* Sub-Navigation Tabs */}
            <div className="relative z-10 mt-5 flex items-center justify-between overflow-x-auto border-t border-border pt-3 text-xs">
              <div className="flex items-center space-x-5" id="tab-nav-container">
                <Button variant="ghost"
                  type="button"
                  onClick={() => setActiveTab("profile")}
                  className={`flex items-center space-x-1.5 pb-1 whitespace-nowrap transition-all ${ activeTab === "profile" ? "border-b-2 border-primary font-bold text-primary" : "border-b-2 border-transparent text-muted-foreground hover:text-foreground" }`}
                >
                  <LayoutTemplate className="size-4 text-primary" />
                  <span>Profile Client</span>
                </Button>
                <Button variant="ghost"
                  type="button"
                  onClick={() => setActiveTab("timeline")}
                  className={`flex items-center space-x-1.5 pb-1 whitespace-nowrap transition-all ${ activeTab === "timeline" ? "border-b-2 border-primary font-bold text-primary" : "border-b-2 border-transparent text-muted-foreground hover:text-foreground" }`}
                >
                  <Activity className="size-3.5" />
                  <span>Timeline / Agenda</span>
                </Button>
                <Button variant="ghost"
                  type="button"
                  onClick={() => setActiveTab("assets")}
                  className={`flex items-center space-x-1.5 pb-1 whitespace-nowrap transition-all ${ activeTab === "assets" ? "border-b-2 border-primary font-bold text-primary" : "border-b-2 border-transparent text-muted-foreground hover:text-foreground" }`}
                >
                  <ShieldCheck className="size-3.5" />
                  <span>Daftar Aset Digital &amp; Kredensial</span>
                </Button>
                <Button variant="ghost"
                  type="button"
                  onClick={() => setActiveTab("documents")}
                  className={`flex items-center space-x-1.5 pb-1 whitespace-nowrap transition-all ${ activeTab === "documents" ? "border-b-2 border-primary font-bold text-primary" : "border-b-2 border-transparent text-muted-foreground hover:text-foreground" }`}
                >
                  <FileText className="size-3.5" />
                  <span>Dokumen Pendukung</span>
                </Button>
              </div>
            </div>
          </section>

          {/* TAB CONTENT: PROFILE CLIENT */}

              <section className="mb-6 rounded-xl border border-border bg-card p-5 shadow-soft">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-foreground">Progres AI Profile Builder</h2>
                    <p className="text-xs text-muted-foreground">Persentase dihitung dari 7 tahap yang benar-benar selesai.</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-bold tabular-nums text-primary">{workflowProgress}%</p>
                    <p className="text-xs text-muted-foreground">{stageStatuses.filter((status) => status === "Selesai").length} dari 7 tahap selesai</p>
                  </div>
                </div>
                <div className="mb-4 h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${workflowProgress}%` }} />
                </div>
                <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
                  {workflowSteps.map(([title, description], index) => {
                    const status = stageStatuses[index];
                    const statusClass = status === "Selesai" ? "text-emerald-700 bg-emerald-50" : status === "Gagal" ? "text-destructive bg-destructive/10" : status === "Sedang diproses" ? "text-blue-700 bg-blue-50" : status === "Perlu tindakan" ? "text-amber-700 bg-amber-50" : "text-muted-foreground bg-muted";
                    return (
                      <div key={title} className="rounded-lg border border-border p-3">
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-foreground">{index + 1}. {title}</span>
                          <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${statusClass}`}>{status}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">{description}</p>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                  <Button type="button" size="sm" onClick={() => void handleGenerateCompanyProfile()} disabled={generatingCompanyProfile}>
                    <Sparkles className="mr-1.5 size-3.5" />{generatingCompanyProfile ? "Generating..." : aiDraftGenerated ? "Regenerate" : "AI Generate"}
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => { setAiDraftSaved(false); setEditingClientProfile(true); setEditingBrandProfile(true); }} disabled={!aiDraftGenerated}>Edit</Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => void handleSaveAiDraft()} disabled={!aiDraftGenerated || aiDraftSaved || busy}>Simpan Draft</Button>
                  <Button type="button" size="sm" variant="ghost" onClick={handleDiscardAiDraft} disabled={!aiDraftGenerated || aiDraftSaved}>Buang Draft AI</Button>
                  {aiDraftSaved && <span className="text-xs font-medium text-emerald-700">Draft sudah disimpan ke profil client.</span>}
                </div>
                {completedExtractions.map((extraction) => {
                  const groups = getExtractionGroups(extraction);
                  const verified = Array.isArray(extraction.verified_groups) ? extraction.verified_groups : [];
                  return (
                    <div key={extraction.id} className="mt-4 rounded-lg border border-border bg-muted/20 p-3">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-foreground">Review OCR: {extraction.file_name || "Dokumen sumber"}</p>
                          <p className="text-xs text-muted-foreground">{extraction.reviewed_at ? `Ditinjau ${new Date(extraction.reviewed_at).toLocaleString("id-ID")}` : "Hasil normalisasi belum ditinjau"}</p>
                        </div>
                        <Button type="button" size="sm" variant="outline" onClick={() => void handleMarkExtractionReviewed(extraction)} disabled={Boolean(extraction.reviewed_at)}>Tandai sudah ditinjau</Button>
                      </div>
                      {groups.length > 0 ? (
                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                          {groups.map((key) => (
                            <label key={key} className="flex items-start gap-2 rounded-md bg-background p-2 text-xs">
                              <input type="checkbox" checked={verified.includes(key)} onChange={(event) => void handleToggleVerifiedGroup(extraction, key, event.target.checked)} className="mt-0.5" />
                              <span><span className="font-medium text-foreground">{key.replaceAll("_", " ")}</span><span className="block text-muted-foreground">Sudah diperiksa</span></span>
                            </label>
                          ))}
                        </div>
                      ) : <p className="text-xs text-muted-foreground">Tidak ada kelompok informasi terstruktur dari OCR untuk diverifikasi.</p>}
                    </div>
                  );
                })}
              </section>

              {/* ✨ AI PROFILE BUILDER WIDGET ✨ */}
              <div className="relative mb-6 overflow-hidden rounded-xl border border-border bg-muted/50 shadow-soft">
                <div className="pointer-events-none absolute right-0 top-0 p-8 opacity-20">
                  <div className="size-32 rounded-full bg-primary/10 blur-3xl"></div>
                </div>

                <div className="relative z-10 flex items-center justify-between border-b border-border px-5 py-4">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-soft">
                      <Sparkles className="size-4" />
                    </div>
                    <div>
                      <h2 className="mb-1 text-sm font-bold leading-none text-foreground">
                        Upload Brand Guideline / Company Profile / Brief Setup
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        File disimpan privat di Supabase Storage, metadata tersinkron ke database, dan sumber dapat digunakan backend AI.
                      </p>
                    </div>
                  </div>
                  <Button variant="ghost"
                    type="button"
                    onClick={() => setShowAIPanel(!showAIPanel)}
                    className="flex items-center gap-1.5 rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/10"
                  >
                    {showAIPanel ? (
                      <>
                        <ChevronUp className="size-3.5" /> Sembunyikan
                      </>
                    ) : (
                      <>
                        <ChevronDown className="size-3.5" /> Tampilkan Sumber Profil
                      </>
                    )}
                  </Button>
                </div>

                {showAIPanel && (
                  <div className="relative z-10 block p-5">
                    <div className="mb-5 flex flex-wrap gap-2">
                      <Button variant="ghost"
                        type="button"
                        onClick={() => setAITab("upload")}
                        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition ${ aiTab === "upload" ? "bg-primary font-semibold text-primary-foreground" : "border border-border bg-card font-medium text-muted-foreground hover:bg-muted/50" }`}
                      >
                        <FileUp className="size-3.5" /> Upload File
                      </Button>
                      <Button variant="ghost"
                        type="button"
                        onClick={() => setAITab("link")}
                        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition ${ aiTab === "link" ? "bg-primary font-semibold text-primary-foreground" : "border border-border bg-card font-medium text-muted-foreground hover:bg-muted/50" }`}
                      >
                        <LinkIcon className="size-3.5" /> Link / URL
                      </Button>
                      <Button variant="ghost"
                        type="button"
                        onClick={() => setAITab("social")}
                        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition ${ aiTab === "social" ? "bg-primary font-semibold text-primary-foreground" : "border border-border bg-card font-medium text-muted-foreground hover:bg-muted/50" }`}
                      >
                        <Instagram className="size-3.5" /> Social Media
                      </Button>
                      <Button variant="ghost"
                        type="button"
                        onClick={() => setAITab("prompt")}
                        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition ${ aiTab === "prompt" ? "bg-primary font-semibold text-primary-foreground" : "border border-border bg-card font-medium text-muted-foreground hover:bg-muted/50" }`}
                      >
                        <MessageSquareDashed className="size-3.5" /> Custom Prompt
                      </Button>
                    </div>

                    {/* Content Section */}
                    {aiTab === "upload" && (
                      <>
                      <div className="mb-4 space-y-2">
                        <label className="text-xs font-semibold text-foreground">Jenis dokumen</label>
                        <select value={brandSourceKind} onChange={(event) => setBrandSourceKind(event.target.value as typeof brandSourceKind)} className="h-10 w-full rounded-lg border border-input bg-card px-3 text-xs text-foreground sm:max-w-sm">
                          <option value="brand_guideline">Brand Guideline</option>
                          <option value="company_profile">Company Profile</option>
                          <option value="brief_setup">Brief Setup</option>
                        </select>
                      </div>
                      <div
                        onClick={() => document.getElementById("ai-file-input")?.click()}
                        className="group flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-border bg-card p-6 text-center cursor-pointer transition-colors hover:bg-primary/10"
                      >
                        <div className="mb-3 flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary transition-transform group-hover:scale-110">
                          <CloudUpload className="size-5" />
                        </div>
                        <h3 className="mb-1 text-xs font-bold text-foreground">
                          Upload Brand Guideline / Company Profile / Brief
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          PDF, DOC, DOCX, XLS, XLSX, PNG, JPG, WEBP · Maks. 20 MB.
                        </p>
                        <Input
                          type="file"
                          id="ai-file-input"
                          accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.webp"
                          className="hidden"
                          onChange={(e) => setBrandSourceFile(e.target.files?.[0] ?? null)}
                        />
                        {brandSourceFile && (
                          <p className="mt-2 text-xs font-medium text-primary">
                            File dipilih: {brandSourceFile.name} · {(brandSourceFile.size / (1024 * 1024)).toFixed(2)} MB
                          </p>
                        )}
                      </div>
                      </>
                    )}

                    {aiTab === "link" && (
                      <div className="space-y-2">
                        <label className="text-xs font-semibold text-foreground">
                          Masukkan URL Website atau Landing Page Klien:
                        </label>
                        <Input
                          type="url"
                          value={brandSourceUrl}
                          onChange={(e) => setBrandSourceUrl(e.target.value)}
                          placeholder="https://example.com"
                          className="w-full rounded-lg border border-border bg-card p-2.5 text-xs text-foreground focus:border-border focus:outline-none"
                        />
                      </div>
                    )}

                    {aiTab === "social" && (
                      <div className="space-y-2">
                        <label className="text-xs font-semibold text-foreground">
                          URL profil/post publik atau username Instagram Klien:
                        </label>
                        <Input
                          type="text"
                          value={brandSourceSocial}
                          onChange={(e) => setBrandSourceSocial(e.target.value)}
                          placeholder="@username atau https://instagram.com/p/..."
                          className="w-full rounded-lg border border-border bg-card p-2.5 text-xs text-foreground focus:border-border focus:outline-none"
                        />
                      </div>
                    )}

                    {aiTab === "prompt" && (
                      <div className="space-y-2">
                        <label className="text-xs font-semibold text-foreground">
                          Instruksi Khusus Profil Brand:
                        </label>
                        <Textarea
                          rows={2}
                          value={brandSourcePrompt}
                          onChange={(e) => setBrandSourcePrompt(e.target.value)}
                          placeholder="Instruksi khusus tentang profil, tone, dan batasan brand..."                          className="w-full rounded-lg border border-border bg-card p-2.5 text-xs text-foreground focus:border-border focus:outline-none"
                        />
                      </div>
                    )}

                    <div className="mt-5 flex justify-end">
                      <Button variant="ghost"
                        type="button"
                        onClick={() => void handleSaveBrandSource()}
                        disabled={busy}
                        className="flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground shadow-soft transition-all hover:shadow-soft disabled:opacity-50"
                      >
                        <Save className="size-4" />
                        {busy ? "Menyimpan..." : "Simpan Sumber Profil"}
                      </Button>
                    </div>
                    <div className="mt-6 border-t border-border pt-4">
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-foreground">Sumber Profil Tersimpan</h3>
                        <span className="text-xs text-muted-foreground">{dbData?.brandAssets?.length ?? 0} sumber</span>
                      </div>
                      {!dbData?.brandAssets?.length ? (
                        <p className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">Belum ada dokumen profil yang tersimpan.</p>
                      ) : (
                        <div className="space-y-2">
                          {dbData.brandAssets.map((asset: DBRow) => {
                            const kind = String(asset.notes ?? "").match(/source_kind=(brand_guideline|company_profile|brief_setup)/)?.[1] ?? "brand_guideline";
                            const label = kind === "company_profile" ? "Company Profile" : kind === "brief_setup" ? "Brief Setup" : "Brand Guideline";
                            const extraction = (dbData?.extractions ?? []).find((row: DBRow) => row.asset_id === asset.id);
                            const normalized = extraction?.normalized_data && typeof extraction.normalized_data === "object" ? extraction.normalized_data : null;
                            return (
                              <div key={asset.id} className="space-y-2 rounded-lg border border-border bg-card p-3">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                  <div className="flex min-w-0 items-center gap-2">
                                    <FileText className="size-4 shrink-0 text-primary" />
                                    <div className="min-w-0">
                                      <p className="truncate text-xs font-semibold text-foreground">{asset.name}</p>
                                      <p className="text-xs text-muted-foreground">{label} · {new Date(asset.created_at).toLocaleString("id-ID")}</p>
                                      {extraction && <p className="text-xs text-muted-foreground">OCR: {extraction.status} · {extraction.page_count ?? 0} halaman · {extraction.reviewed_at ? "Sudah ditinjau" : "Menunggu review"}</p>}
                                      {(asset.name === "Website / Brand URL" || asset.name === "Social Media Profile") && <p className="text-xs text-muted-foreground">Impor: {asset.import_status || "not_started"}{asset.imported_at ? ` · ${new Date(asset.imported_at).toLocaleString("id-ID")}` : ""}{asset.import_error ? ` · ${asset.import_error}` : ""}</p>}
                                    </div>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-1">
                                    {asset.file_path && <Button type="button" variant="outline" size="sm" onClick={() => void openSignedFile(asset.file_path)}><Download className="mr-1 size-3.5" /> Buka</Button>}
                                    {asset.file_path && <Button type="button" variant="outline" size="sm" onClick={() => void handleProcessBrandSourceOcr(asset)} disabled={ocrProcessingAssetId === String(asset.id)}><Sparkles className="mr-1 size-3.5" />{ocrProcessingAssetId === String(asset.id) ? "Memproses..." : "Proses OCR"}</Button>}
                                    {(asset.name === "Website / Brand URL" || asset.name === "Social Media Profile") && <Button type="button" variant="outline" size="sm" onClick={() => void handleImportBrandSource(asset)} disabled={importingBrandSourceId === String(asset.id)}>{importingBrandSourceId === String(asset.id) ? "Mengimpor..." : asset.import_status === "completed" ? "Impor ulang" : "Crawl / Impor"}</Button>}
                                    <Button type="button" variant="ghost" size="sm" onClick={() => void handleDeleteBrandSource(asset)} disabled={busy}><Trash2 className="size-3.5 text-destructive" /></Button>
                                  </div>
                                </div>
                                {normalized && (
                                  <details className="rounded-md border border-border bg-muted/30 p-2">
                                    <summary className="cursor-pointer text-xs font-semibold text-foreground">Lihat hasil normalisasi OCR</summary>
                                    <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                                      {Object.entries(normalized).filter(([key, value]) => key !== "lines" && value !== null && value !== "" && !(Array.isArray(value) && value.length === 0)).map(([key, value]) => (
                                        <div key={key} className="min-w-0">
                                          <dt className="text-xs text-muted-foreground">{key.replaceAll("_", " ")}</dt>
                                          <dd className="break-words text-xs text-foreground">{Array.isArray(value) ? value.join(", ") : String(value)}</dd>
                                        </div>
                                      ))}
                                    </dl>
                                    {extraction.quality_report?.missing_fields?.length > 0 && <p className="mt-2 text-xs text-amber-700">Perlu diverifikasi: {extraction.quality_report.missing_fields.join(", ")}</p>}
                                  </details>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
          {activeTab === "profile" && (
            <div className="space-y-5 animate-fade-in">
              <section className="rounded-xl border border-border bg-card p-5 shadow-soft">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-foreground">Informasi Profil Perusahaan</h2>
                    <p className="mt-1 text-xs text-muted-foreground">Identitas, kontak, dan informasi kerja client</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => void handleGenerateCompanyProfile()} disabled={generatingCompanyProfile || savingClientProfile}>
                      <Sparkles className="mr-1.5 size-4" />
                      {generatingCompanyProfile ? "Membuat Draf..." : "Buat Otomatis dengan AI"}
                    </Button>
                  {!editingClientProfile && (
                    <Button type="button" variant="outline" size="sm" onClick={() => setEditingClientProfile(true)}>
                      Edit Profil
                    </Button>
                  )}
                  </div>
                </div>
                {editingClientProfile ? (
                  <form
                    className="space-y-4"
                    onSubmit={async (event) => {
                      event.preventDefault();
                      setSavingClientProfile(true);
                      try {
                        await onSaveClient(clientProfileForm);
                        if (client.logoPath && client.logoPath !== clientProfileForm.logoPath && !client.logoPath.startsWith("http")) {
                          const { error } = await supabase.storage.from("client-files").remove([client.logoPath]);
                          if (error) toast.error("Profil tersimpan, tetapi logo lama belum berhasil dibersihkan.");
                        }
                        setPendingLogoPath(null);
                        setEditingClientProfile(false);
                      } catch {
                        // Keep the inline form open when saving fails.
                      } finally {
                        setSavingClientProfile(false);
                      }
                    }}
                  >
                    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-muted/30 p-4">
                      <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-background">
                        {logoUrl ? (
                          <img src={logoUrl} alt="Logo client" className="size-full object-contain" />
                        ) : (
                          <span className="text-lg font-semibold text-muted-foreground">{(clientProfileForm.name || client.name).slice(0, 2).toUpperCase()}</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-sm font-semibold text-foreground">Foto Profil / Logo Client</p>
                        <p className="text-xs text-muted-foreground">PNG, JPG, atau WebP. Maksimal 5 MB.</p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-muted">
                            <ImagePlus className="size-4" />
                            {clientProfileForm.logoPath ? "Replace Logo" : "Upload Logo"}
                            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={savingClientProfile} onChange={(event) => { void uploadClientLogo(event.target.files?.[0]); event.currentTarget.value = ""; }} />
                          </label>
                          {clientProfileForm.logoPath && (
                            <Button type="button" size="sm" variant="outline" onClick={() => void removeClientLogo()} disabled={savingClientProfile}>
                              <Trash2 className="mr-1.5 size-3.5" /> Remove
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {([
                        ["name", "Nama Client", "text"],
                        ["legalName", "Nama Legal Perusahaan", "text"],
                        ["industry", "Industri", "text"],
                        ["website", "Website", "url"],
                        ["contactName", "Nama PIC", "text"],
                        ["contactEmail", "Email PIC", "email"],
                        ["contactPhone", "WhatsApp / Telepon", "text"],
                        ["city", "Kota", "text"],
                      ] as const).map(([key, label, type]) => (
                        <label key={key} className="space-y-1.5 text-xs font-medium text-muted-foreground">
                          {label}
                          <Input
                            type={type}
                            value={String(clientProfileForm[key] ?? "")}
                            onChange={(event) => setClientProfileForm((current) => ({ ...current, [key]: event.target.value }))}
                            required={key === "name"}
                          />
                        </label>
                      ))}
                    </div>
                    <label className="block space-y-1.5 text-xs font-medium text-muted-foreground">
                      Alamat Kantor
                      <Textarea value={clientProfileForm.address ?? ""} onChange={(event) => setClientProfileForm((current) => ({ ...current, address: event.target.value }))} rows={2} />
                    </label>
                    <label className="block space-y-1.5 text-xs font-medium text-muted-foreground">
                      Deskripsi Singkat
                      <Textarea value={clientProfileForm.description ?? ""} onChange={(event) => setClientProfileForm((current) => ({ ...current, description: event.target.value }))} rows={3} />
                    </label>
                    <label className="block space-y-1.5 text-xs font-medium text-muted-foreground">
                      Company Profile
                      <Textarea value={clientProfileForm.companyProfile ?? ""} onChange={(event) => setClientProfileForm((current) => ({ ...current, companyProfile: event.target.value }))} rows={5} />
                    </label>
                    <label className="block space-y-1.5 text-xs font-medium text-muted-foreground">
                      Scope of Work
                      <Textarea value={clientProfileForm.scopeOfWork ?? ""} onChange={(event) => setClientProfileForm((current) => ({ ...current, scopeOfWork: event.target.value }))} rows={4} />
                    </label>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
                        Status Client
                        <select value={clientProfileForm.clientStatus ?? "active"} onChange={(event) => setClientProfileForm((current) => ({ ...current, clientStatus: event.target.value }))} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground">
                          <option value="prospect">Prospek</option>
                          <option value="active">Aktif</option>
                          <option value="on-hold">On Hold</option>
                          <option value="completed">Selesai</option>
                          <option value="inactive">Tidak Aktif</option>
                        </select>
                      </label>
                      <label className="space-y-1.5 text-xs font-medium text-muted-foreground">
                        Catatan Internal
                        <Textarea value={clientProfileForm.internalNotes ?? ""} onChange={(event) => setClientProfileForm((current) => ({ ...current, internalNotes: event.target.value }))} rows={2} />
                      </label>
                    </div>
                    <div className="flex justify-end gap-2 border-t border-border pt-3">
                      <Button type="button" variant="outline" onClick={() => void cancelClientProfileEdit()} disabled={savingClientProfile}>Batal</Button>
                      <Button type="submit" disabled={savingClientProfile}>{savingClientProfile ? "Menyimpan..." : "Simpan Profil"}</Button>
                    </div>
                  </form>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {([
                      ["Nama Client", client.name],
                      ["Nama Legal", client.legalName],
                      ["Industri", client.industry],
                      ["Website", client.website],
                      ["Nama PIC", client.contactName],
                      ["Email PIC", client.contactEmail],
                      ["Telepon", client.contactPhone],
                      ["Kota", client.city],
                      ["Alamat", client.address],
                      ["Deskripsi", client.description],
                      ["Company Profile", client.companyProfile],
                      ["Scope of Work", client.scopeOfWork],
                      ["Status", client.clientStatus],
                    ] as const).filter(([, value]) => value).map(([label, value]) => (
                      <div key={label} className="min-w-0 rounded-lg bg-muted/50 p-3">
                        <h3 className="mb-1 text-xs font-bold text-muted-foreground">{label}</h3>
                        <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-foreground">{value}</p>
                      </div>
                    ))}
                  </div>                )}
              </section>

              <section className="rounded-xl border border-border bg-card p-5 shadow-soft">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-foreground">Brand Profile Tersimpan</h2>
                    <Button variant="ghost" type="button" onClick={() => setEditingBrandProfile((value) => !value)} className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted/50">
                      {editingBrandProfile ? "Tutup Edit" : "Edit Profile"}
                    </Button>
                    <span className="rounded-full bg-muted/50 px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                      Prioritas {dbData?.brandProfile?.service_priority || "standard"}
                    </span>
                  </div>
                  <div className="mb-4 flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5"><i className="size-4 rounded border" style={{ backgroundColor: dbData?.brandProfile?.primary_color || "#C9A75D" }} /> Warna utama</span>
                    <span className="flex items-center gap-1.5"><i className="size-4 rounded border" style={{ backgroundColor: dbData?.brandProfile?.secondary_color || "#003837" }} /> Warna sekunder</span>
                    {dbData?.brandProfile?.tags?.map((tag: string) => <span key={tag} className="rounded-full bg-primary/10 px-2 py-1 text-primary">{tag}</span>)}
                  </div>
                  {editingBrandProfile ? (                    <form onSubmit={handleSaveBrandProfile} className="grid gap-3 sm:grid-cols-2">
                      {([
                        ["company_overview", "Overview"], ["tone_of_voice", "Tone of Voice"],
                        ["pain_points", "Pain Points"], ["agency_goals", "Agency Goals"],
                        ["do_rules", "DOs"], ["dont_rules", "DONTs"],
                        ["important_notes", "Catatan Penting"], ["vault_notes", "Catatan Vault"],
                      ] as const).map(([key, label]) => (
                        <label key={key} className="space-y-1 text-xs font-semibold text-muted-foreground">
                          <span className="flex items-center justify-between gap-2">
                            {label}
                            <Button variant="ghost" type="button" onClick={() => void handleGenerateBrandField(key)} disabled={generatingBrandField !== null} className="inline-flex items-center gap-1 rounded-lg border border-border bg-primary/10 px-2 py-1 text-xs font-semibold normal-case text-primary hover:bg-primary/10 disabled:opacity-50">
                              <Sparkles className="size-3" />{generatingBrandField === key ? "Generating..." : "Generate AI"}
                            </Button>
                          </span>
                          <Textarea rows={3} value={String(brandProfileForm[key] || "")} onChange={(event) => setBrandProfileForm((current) => ({ ...current, [key]: event.target.value }))} className="w-full rounded-lg border border-border bg-card p-2 text-xs font-normal normal-case text-foreground" />
                        </label>
                      ))}
                      <label className="space-y-1 text-xs font-semibold text-muted-foreground">
                        <span className="flex items-center justify-between gap-2">Warna Utama
                          <Button variant="ghost" type="button" onClick={() => void handleGenerateBrandField("primary_color")} disabled={generatingBrandField !== null} className="inline-flex items-center gap-1 rounded-lg border border-border bg-primary/10 px-2 py-1 text-xs font-semibold normal-case text-primary hover:bg-primary/10 disabled:opacity-50"><Sparkles className="size-3" />{generatingBrandField === "primary_color" ? "Generating..." : "Generate AI"}</Button>
                        </span>
                        <Input type="color" value={String(brandProfileForm.primary_color || "#C9A75D")} onChange={(event) => setBrandProfileForm((current) => ({ ...current, primary_color: event.target.value }))} className="h-9 w-full rounded border border-border" />
                      </label>
                      <label className="space-y-1 text-xs font-semibold text-muted-foreground">
                        <span className="flex items-center justify-between gap-2">Warna Sekunder
                          <Button variant="ghost" type="button" onClick={() => void handleGenerateBrandField("secondary_color")} disabled={generatingBrandField !== null} className="inline-flex items-center gap-1 rounded-lg border border-border bg-primary/10 px-2 py-1 text-xs font-semibold normal-case text-primary hover:bg-primary/10 disabled:opacity-50"><Sparkles className="size-3" />{generatingBrandField === "secondary_color" ? "Generating..." : "Generate AI"}</Button>
                        </span>
                        <Input type="color" value={String(brandProfileForm.secondary_color || "#003837")} onChange={(event) => setBrandProfileForm((current) => ({ ...current, secondary_color: event.target.value }))} className="h-9 w-full rounded border border-border" />
                      </label>
                      <label className="space-y-1 text-xs font-semibold text-muted-foreground">
                        <span className="flex items-center justify-between gap-2">Tags (pisahkan koma)
                          <Button variant="ghost" type="button" onClick={() => void handleGenerateBrandField("tags")} disabled={generatingBrandField !== null} className="inline-flex items-center gap-1 rounded-lg border border-border bg-primary/10 px-2 py-1 text-xs font-semibold normal-case text-primary hover:bg-primary/10 disabled:opacity-50"><Sparkles className="size-3" />{generatingBrandField === "tags" ? "Generating..." : "Generate AI"}</Button>
                        </span>
                        <Input value={String(brandProfileForm.tags || "")} onChange={(event) => setBrandProfileForm((current) => ({ ...current, tags: event.target.value }))} className="w-full rounded-lg border border-border bg-card p-2 text-xs font-normal normal-case text-foreground" />
                      </label>
                      <label className="space-y-1 text-xs font-semibold text-muted-foreground">
                        Prioritas Layanan
                        <select value={String(brandProfileForm.service_priority || "standard")} onChange={(event) => setBrandProfileForm((current) => ({ ...current, service_priority: event.target.value }))} className="w-full rounded-lg border border-border bg-card p-2 text-xs font-normal normal-case text-foreground">
                          <option value="standard">Standard</option>
                          <option value="priority">Priority</option>
                          <option value="enterprise">Enterprise</option>
                        </select>
                      </label>
                      <div className="flex items-end justify-end gap-2 sm:col-span-2">
                        <Button variant="ghost" type="button" onClick={() => setEditingBrandProfile(false)} className="rounded-lg border border-border px-3 py-2 text-xs text-muted-foreground">Batal</Button>
                        <Button variant="ghost" type="submit" disabled={busy} className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50">{busy ? "Menyimpan..." : "Simpan Profile"}</Button>
                      </div>
                    </form>
                  ) : dbData?.brandProfile ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {[
                        ["Overview", dbData.brandProfile.company_overview],
                        ["Tone of Voice", dbData.brandProfile.tone_of_voice],
                        ["Pain Points", dbData.brandProfile.pain_points],
                        ["Agency Goals", dbData.brandProfile.agency_goals],
                        ["DOs", dbData.brandProfile.do_rules],
                        ["DONTs", dbData.brandProfile.dont_rules],
                        ["Catatan Penting", dbData.brandProfile.important_notes],
                        ["Catatan Vault", dbData.brandProfile.vault_notes],
                      ].filter((item) => item[1]).map(([label, value]) => (
                        <div key={label} className="rounded-lg bg-muted/50 p-3">
                          <h3 className="mb-1 text-xs font-bold tracking-wide text-muted-foreground">{label}</h3>
                          <p className="whitespace-pre-wrap text-xs leading-relaxed text-foreground">{value}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">Belum ada brand profile. Klik Edit Profile untuk membuatnya.</p>
                  )}
                </section>



              <section className="rounded-xl border border-border bg-card p-5 shadow-soft">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-foreground">Sumber Profil Tersimpan</h2>
                  <span className="text-xs text-muted-foreground">{dbData?.brandAssets?.length ?? 0} sumber</span>
                </div>
                {dbData?.brandAssets?.length ? (
                  <div className="space-y-2">
                    {dbData.brandAssets.map((source: DBRow) => (
                      <div key={source.id} className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-border bg-muted/50 p-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-foreground">{source.name}</p>
                          <p className="mt-1 break-all text-xs text-muted-foreground">{source.value || (source.file_path ? "File privat tersimpan di client-files" : source.notes || "Metadata tersimpan")}</p>
                        </div>
                        <span className="rounded-full bg-card px-2 py-1 text-xs font-semibold text-muted-foreground">{source.asset_type}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">Belum ada sumber profil. Tambahkan URL, akun sosial, prompt, atau file guideline melalui panel di atas.</p>
                )}
              </section>
            </div>
          )}

          {/* TAB CONTENT: TIMELINE / AGENDA */}
          {activeTab === "timeline" && (
            <div className="mt-2 grid grid-cols-1 gap-5 items-start lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-8">
                <div className="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
                  <div className="flex flex-col justify-between gap-3 border-b border-border bg-muted/50 px-5 py-4 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-2.5">
                      <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-primary/10 text-primary">
                        <ClipboardList className="size-4" />
                      </div>
                      <div>
                        <h2 className="mb-1 text-sm font-bold leading-none text-foreground">
                          Tambah Aktivitas / Agenda Baru
                        </h2>
                        <p className="text-xs text-muted-foreground">
                          Format sinkron dengan struktur Brief &amp; Task dari halaman /workboard.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button variant="ghost"
                        type="button"
                        onClick={() => setIsModalOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition hover:border-border hover:bg-primary/10"
                      >
                        <DownloadCloud className="size-3.5 text-primary" />
                        <span>Impor dari /workboard</span>
                        <span className="ml-1 rounded-full bg-primary px-1.5 py-0.5 text-xs font-bold text-primary-foreground">
                          4 Tersedia
                        </span>
                      </Button>
                    </div>
                  </div>

                  <form id="form-timeline" onSubmit={handleTimelineSubmit} className="space-y-5 p-5 sm:p-6">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-foreground">
                        Judul <span className="text-destructive">*</span>
                      </label>
                      <Input
                        id="brief-judul"
                        type="text"
                        value={judul}
                        onChange={(e) => setJudul(e.target.value)}
                        placeholder="Cth: Revisi Desain Spanduk Air Zam Zam — V3"
                        className="w-full rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm font-bold text-foreground placeholder-slate-400 transition focus:border-border focus:outline-none focus:ring-1 focus:ring-emerald-500"
                        required
                      />
                    </div>

                    <div>
                      <label className="mb-1 flex items-center justify-between text-xs font-semibold text-foreground">
                        <span>Client / Proyek</span>
                        <span className="text-xs font-normal text-muted-foreground">
                          Nama Perusahaan · Sub-proyek / Kampanye
                        </span>
                      </label>
                      <div className="relative">
                        <Briefcase className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
                        <Input
                          id="brief-client-proyek"
                          type="text"
                          value={clientProyek}
                          onChange={(e) => setClientProyek(e.target.value)}                          placeholder="Cth: PT. Maju Mundur Bersama · Spanduk Keberangkatan Umrah"
                          className="w-full rounded-lg border border-border bg-card py-2 pl-9 pr-3 text-xs font-medium text-foreground placeholder-slate-400 transition focus:border-border focus:outline-none focus:ring-1 focus:ring-emerald-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-foreground">
                        Ringkasan
                      </label>
                      <Textarea
                        id="brief-ringkasan"
                        rows={2}
                        value={ringkasan}
                        onChange={(e) => setRingkasan(e.target.value)}
                        placeholder="Client meminta perbaikan pada preview: ukuran logo dan kontras font..."
                        className="w-full resize-y rounded-lg border border-border bg-card px-3.5 py-2.5 text-xs leading-relaxed text-foreground placeholder-slate-400 transition focus:border-border focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />                    </div>

                    <div>
                      <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-foreground">
                        <Layers className="size-3.5 text-muted-foreground" /> Spesifikasi Teknis
                      </label>
                      <Input
                        id="brief-spesifikasi"
                        type="text"
                        value={spesifikasi}
                        onChange={(e) => setSpesifikasi(e.target.value)}
                        placeholder="Cth: Landscape 3m × 1m · Flexi 340gsm · mata ayam 4 sudut"
                        className="w-full rounded-lg border border-border bg-card px-3.5 py-2 text-xs font-medium text-foreground placeholder-slate-400 transition focus:border-border focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>

                    <div className="space-y-3 rounded-xl border border-border bg-muted/50/70 p-4">
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                          <CheckSquare className="size-4 text-primary" /> Checklist Revisi
                        </label>
                        <Button variant="ghost"
                          type="button"
                          onClick={addChecklistItem}
                          className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:text-primary hover:underline"
                        >
                          <Plus className="size-3" /> Tambah Item Checklist
                        </Button>
                      </div>

                      <div id="checklist-container" className="space-y-2">
                        {checklist.length === 0 ? (
                          <p className="py-1 text-xs italic text-muted-foreground">
                            Belum ada item checklist revisi.
                          </p>
                        ) : (
                          checklist.map((item, idx) => (
                            <div
                              key={idx}
                              className="group flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-2 transition hover:border-border"
                            >
                              <label className="flex flex-1 select-none cursor-pointer items-center gap-2.5">
                                <Input
                                  type="checkbox"
                                  checked={item.done}
                                  onChange={() => toggleChecklistDone(idx)}
                                  className="size-4 rounded border-border text-primary focus:ring-emerald-500"
                                />
                                <span
                                  className={`text-xs ${ item.done ? "font-normal text-muted-foreground line-through" : "font-medium text-foreground" }`}
                                >
                                  {item.text}
                                </span>
                              </label>
                              <div className="flex shrink-0 items-center gap-2">
                                {item.note && (
                                  <span className="rounded bg-muted/50 px-2 py-0.5 font-mono text-xs text-muted-foreground">
                                    ({item.note})
                                  </span>
                                )}
                                <Button variant="ghost"
                                  type="button"
                                  onClick={() => removeChecklistItem(idx)}
                                  className="rounded p-1 text-muted-foreground transition hover:text-destructive"
                                  title="Hapus item"
                                >
                                  <X className="size-3.5" />
                                </Button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
                      <div className="md:col-span-5">
                        <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-foreground">
                          <Calendar className="size-3.5 text-muted-foreground" /> Deadline{" "}
                          <span className="text-destructive">*</span>
                        </label>
                        <Input
                          id="brief-deadline"
                          type="datetime-local"
                          value={deadline}
                          onChange={(e) => setDeadline(e.target.value)}
                          className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground transition focus:border-border focus:outline-none"
                          required
                        />
                      </div>

                      <div className="md:col-span-4">
                        <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-foreground">
                          <Tag className="size-3.5 text-muted-foreground" /> Prioritas
                        </label>
                        <select
                          id="brief-prioritas"
                          value={prioritas}
                          onChange={(e) => setPrioritas(e.target.value)}
                          className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground transition focus:border-border focus:outline-none"
                        >
                          <option value="Enterprise">Enterprise</option>
                          <option value="Client Marah">Client Marah</option>
                          <option value="Client Nanyain!">Client Nanyain!</option>
                          <option value="Nyaris Deadline">Nyaris Deadline</option>
                          <option value="Masih Aman">Masih Aman</option>
                          <option value="Low">Low</option>
                        </select>
                      </div>

                      <div className="md:col-span-3">
                        <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-foreground">
                          <UserCheck className="size-3.5 text-muted-foreground" /> PIC
                        </label>
                        <select
                          id="brief-pic"
                          value={pic}
                          onChange={(e) => setPic(e.target.value)}
                          className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs font-bold text-foreground transition focus:border-border focus:outline-none"
                        >
                          <option value="DS">DS (Dimas)</option>
                          <option value="AM">AM (Ammar)</option>
                          <option value="FM">FM (Fatimah)</option>
                          <option value="BF">BF (Budi F.)</option>
                        </select>
                      </div>
                    </div>

                    <div className="rounded-xl border border-border/90 bg-muted/50/90 p-3.5 transition">
                      <div className="mb-1.5 flex items-center justify-between">
                        <label className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                          <AlertTriangle className="size-4 text-muted-foreground" /> Perlu konfirmasi
                        </label>
                        <span className="rounded-full bg-muted/50/80 px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                          Catatan Kritis
                        </span>
                      </div>
                      <Input
                        id="brief-konfirmasi"
                        type="text"
                        value={konfirmasi}
                        onChange={(e) => setKonfirmasi(e.target.value)}
                        placeholder="Cth: ukuran logo yang diinginkan client belum disebut."
                        className="w-full rounded-lg border border-border bg-card/90 px-3 py-1.5 text-xs font-medium text-muted-foreground placeholder-amber-400 focus:border-border focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-foreground">
                        <Paperclip className="size-3.5 text-muted-foreground" /> Lampiran File (MOM, Preview Desain, Referensi)
                      </label>
                      <div
                        onClick={() => document.getElementById("timeline-upload-input")?.click()}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          handleFileUpload(e.dataTransfer.files);
                        }}
                        className="group flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border bg-muted/50 p-5 text-center transition cursor-pointer hover:border-border hover:bg-primary/10/50"
                      >
                        <div className="mb-2 flex size-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-all group-hover:scale-105 group-hover:text-primary">
                          <Upload className="size-4" />
                        </div>                        <h3 className="mb-0.5 text-xs font-semibold text-foreground">
                          Pilih atau seret berkas ke sini
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          PDF, JPG, PNG, AI, PSD, ZIP (Maksimal 5MB per file)
                        </p>
                        <Input
                          type="file"
                          id="timeline-upload-input"
                          multiple
                          className="hidden"
                          onChange={(e) => handleFileUpload(e.target.files)}
                        />
                      </div>

                      {attachedFiles.length > 0 && (
                        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">                          {attachedFiles.map((file, index) => {
                            const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
                            return (
                              <div
                                key={index}
                                className="flex items-center justify-between rounded-lg border border-border bg-card p-2.5 transition hover:border-border"
                              >
                                <div className="flex items-center gap-2.5 overflow-hidden">
                                  <div className="shrink-0 rounded bg-primary/10 p-1.5 text-primary">
                                    <FileIcon className="size-4" />
                                  </div>
                                  <div className="truncate">
                                    <p
                                      className="max-w-[150px] truncate text-xs font-semibold text-foreground sm:max-w-[170px]"
                                      title={file.name}
                                    >
                                      {file.name}
                                    </p>
                                    <p className="text-xs font-medium text-muted-foreground">
                                      {sizeMB} MB
                                    </p>
                                  </div>
                                </div>
                                <Button variant="ghost"
                                  type="button"
                                  onClick={() => removeAttachedFile(index)}
                                  className="rounded p-1.5 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                                  title="Hapus File"
                                >
                                  <Trash2 className="size-3.5" />
                                </Button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
                      <Button variant="ghost"
                        type="button"
                        onClick={resetForm}
                        disabled={busy}
                        className="rounded-lg border border-border bg-card px-4 py-2 text-xs font-semibold text-muted-foreground transition hover:bg-muted/50 hover:text-foreground"
                      >
                        Batalkan
                      </Button>
                      <Button variant="ghost"
                        type="submit"
                        disabled={busy}
                        className="flex items-center gap-1.5 rounded-lg border border-border bg-primary px-5 py-2 text-xs font-bold text-primary-foreground transition hover:bg-primary active:scale-95 disabled:opacity-50"
                      >
                        <Send className="size-3.5" />
                        <span>{busy ? "Menyimpan..." : "Simpan ke Timeline"}</span>
                      </Button>
                    </div>
                  </form>
                </div>
              </div>

              <div className="space-y-4 lg:col-span-4">
                <div className="rounded-xl border border-border bg-card p-4 shadow-soft sm:p-5">
                  <div className="mb-3 flex items-center justify-between border-b border-border pb-2.5">
                    <h3 className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                      <Kanban className="size-4 text-primary" /> Task Workboard Siap Impor
                    </h3>
                    <Button variant="ghost"
                      type="button"
                      onClick={() => setIsModalOpen(true)}
                      className="text-xs font-semibold text-primary transition hover:text-primary"
                    >
                      Lihat Semua
                    </Button>
                  </div>

                  <div className="space-y-2.5">
                    {filteredWorkboardTasks.length === 0 ? (
                      <p className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">Belum ada task tersimpan untuk client ini.</p>
                    ) : filteredWorkboardTasks.slice(0, 3).map((task) => (
                      <div
                        key={task.id}
                        className="rounded-lg border border-border bg-muted/50 p-2.5 transition hover:border-border hover:bg-card"
                      >
                        <div className="mb-1 flex items-center justify-between text-xs">
                          <span className="font-mono font-semibold text-muted-foreground">{task.id}</span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-xs font-bold ${task.prioritasBadge}`}
                          >
                            {task.prioritas}
                          </span>
                        </div>
                        <p className="mb-1 line-clamp-1 text-xs font-bold leading-tight text-foreground">
                          {task.judul}
                        </p>
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <User className="size-3 text-muted-foreground" /> PIC: <strong>{task.pic}</strong>
                          </span>
                          <Button variant="ghost"
                            type="button"
                            onClick={() => applyWorkboardTask(task)}
                            className="flex items-center gap-1 text-xs font-bold text-primary hover:text-primary hover:underline"
                          >
                            <ArrowDownToDot className="size-3" /> Terapkan
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-5 shadow-soft">
                  <h2 className="mb-4 flex items-center justify-between border-b border-border pb-3 text-xs font-bold text-foreground">
                    <span className="flex items-center gap-1.5">
                      <History className="size-4 text-primary" /> Agenda Mendatang
                    </span>
                    <span className="rounded-full bg-muted/50 px-2 py-0.5 text-xs font-bold text-primary">
                      Bulan Ini
                    </span>
                  </h2>

                  <div className="space-y-4">
                    {dbData?.events && dbData.events.length > 0 ? (
                      dbData.events.map((ev: DBRow) => (
                        <div key={ev.id} className="group relative flex gap-3">
                          <div className="z-10 flex size-6 shrink-0 items-center justify-center rounded-full border-2 border-white bg-primary/10 text-xs font-bold text-primary shadow-soft">
                            {ev.metadata?.pic || "DS"}
                          </div>
                          <div className="flex-1 rounded-lg border border-border bg-primary/10/60 p-2.5">
                            <div className="mb-0.5 flex items-center justify-between">
                              <span className="rounded bg-muted/50 px-1.5 py-0.5 text-xs font-bold text-primary">
                                {ev.metadata?.prioritas || "Normal"}
                              </span>
                              <span className="font-mono text-xs text-muted-foreground">
                                PIC: {ev.metadata?.pic || "DS"}
                              </span>
                            </div>
                            <h4 className="text-xs font-bold leading-tight text-foreground">
                              {ev.title}
                            </h4>
                            <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                              {ev.description}
                            </p>
                            <div className="mt-2 inline-flex items-center gap-1 rounded border border-border bg-card px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                              <Clock className="size-3 text-muted-foreground" />{" "}
                              {new Date(ev.occurred_at).toLocaleString("id-ID", {
                                dateStyle: "medium",
                                timeStyle: "short",
                              })}
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">Belum ada agenda atau aktivitas tersimpan.</p>
                    )}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-muted/50/80 p-4 shadow-soft">
                  <h4 className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-primary">
                    <Info className="size-4 text-primary" /> Integrasi /workboard &amp; Timeline
                  </h4>
                  <p className="text-xs leading-relaxed text-primary">
                    Task yang diimpor dari <span className="font-semibold text-primary">/workboard</span>{" "}                    otomatis tersinkronisasi. Estimasi tenggat, penanggung jawab (assignee), dan deskripsi task
                    langsung dihubungkan tanpa perlu mengetik ulang.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB CONTENT: DAFTAR ASET DIGITAL & KREDENSIAL */}
          {activeTab === "assets" && (
            <div className="space-y-5 animate-fade-in">
              <div className="rounded-xl border border-border bg-card p-5 shadow-soft">
                <h2 className="mb-2 flex items-center gap-2 border-b border-border pb-3 text-sm font-bold text-foreground">
                  <ShieldCheck className="size-4 text-destructive" />
                  Daftar Aset Digital &amp; Kredensial Klien
                </h2>                <p className="mb-5 text-xs leading-relaxed text-muted-foreground">
                  Simpan metadata aset digital seperti platform, URL, dan username. Password serta secret 2FA dinonaktifkan sampai Secure Vault terenkripsi tersedia.
                </p>

                <div className="space-y-5">
                  {/* A. Akun Pusat (Master Email) */}
                  <div className="rounded-lg border border-border bg-muted/50 p-4">
                    <h3 className="mb-3 flex items-center gap-1.5 text-xs font-bold text-foreground">
                      <Key className="size-3.5 text-muted-foreground" /> Akun Utama Klien (Master Email)
                    </h3>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-foreground">
                          Email Utama / Username
                        </label>
                        <Input
                          type="text"
                          value={masterEmail}
                          onChange={(e) => setMasterEmail(e.target.value)}
                          placeholder="admin@domainklien.com"
                          className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground shadow-soft focus:border-border focus:outline-none"
                        />
                      </div>
                      <div className="rounded-lg border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
                        Password, recovery code, dan secret 2FA belum dapat disimpan dengan aman. Fitur kredensial rahasia dinonaktifkan sampai Secure Vault terenkripsi tersedia.
                      </div>
                    </div>
                  </div>

                  {/* B. Custom Accounts Repeater / Existing Assets */}
                  <div>
                    <h3 className="mb-2.5 text-xs font-bold text-foreground">
                      Daftar Akun Lainnya (Medsos, Web, API, dll)
                    </h3>

                    {/* Existing Digital Assets from Supabase */}
                    <div className="space-y-3 mb-4">
                      {dbData?.assets && dbData.assets.length > 0 ? (
                        dbData.assets.map((asset: DBRow) => (
                          <div
                            key={asset.id}
                            className="flex flex-col md:flex-row gap-3 items-start md:items-center justify-between p-3 bg-card border border-border rounded-lg shadow-soft hover:border-border transition"
                          >
                            <div className="space-y-0.5 min-w-0 flex-1">
                              <p className="text-xs font-bold text-foreground">{asset.asset_name}</p>
                              <p className="text-xs text-muted-foreground">
                                {asset.platform || asset.asset_type} · Username:{" "}
                                <strong className="text-foreground">{asset.username || "—"}</strong>
                              </p>
                              {asset.notes && (
                                <p className="text-xs text-muted-foreground bg-muted/50 p-1.5 rounded border border-border">
                                  {asset.notes}
                                </p>
                              )}
                            </div>
                            <Button variant="ghost"
                              type="button"
                              onClick={() => handleDeleteDigitalAsset(asset.id)}
                              className="text-muted-foreground hover:text-destructive p-1.5 rounded border border-border bg-card transition shrink-0"
                              title="Hapus Aset"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-muted-foreground italic py-2">
                          Belum ada aset digital tersimpan di database.
                        </p>
                      )}
                    </div>

                    {/* Input Form for New Asset */}
                    <div className="p-3.5 bg-muted/50 border border-border rounded-xl space-y-3">
                      <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                        <Plus className="size-3.5 text-destructive" /> Tambah Kredensial Baru
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-muted-foreground mb-1">
                            Platform / URL
                          </label>
                          <Input
                            type="text"
                            value={newAssetPlatform}
                            onChange={(e) => setNewAssetPlatform(e.target.value)}
                            placeholder="Instagram / WP Admin"
                            className="w-full px-2.5 py-1.5 bg-card border border-border rounded text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-muted-foreground mb-1">
                            Username / ID
                          </label>
                          <Input
                            type="text"
                            value={newAssetUser}
                            onChange={(e) => setNewAssetUser(e.target.value)}
                            placeholder="@username"
                            className="w-full px-2.5 py-1.5 bg-card border border-border rounded text-xs"
                          />
                        </div>
                        <div className="flex items-center rounded border border-border bg-muted/50 px-2.5 py-1.5 text-xs text-muted-foreground">
                          Secret tidak disimpan sebelum Secure Vault tersedia.
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-muted-foreground mb-1">
                            Catatan / Akses
                          </label>
                          <Input
                            type="text"
                            value={newAssetNote}
                            onChange={(e) => setNewAssetNote(e.target.value)}
                            placeholder="Role Admin"
                            className="w-full px-2.5 py-1.5 bg-card border border-border rounded text-xs"
                          />
                        </div>
                      </div>
                      <Button variant="ghost"
                        type="button"
                        onClick={handleAddDigitalAsset}
                        disabled={busy}
                        className="text-xs font-bold text-primary-foreground bg-destructive hover:bg-destructive px-4 py-2 rounded-lg transition shadow-soft flex items-center gap-1.5"
                      >
                        <Plus className="size-3.5" /> Simpan Aset Digital Ke Database
                      </Button>
                    </div>
                  </div>

                  {/* C. Catatan Keamanan / Vault Note */}
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground">
                      Catatan Penting Keamanan &amp; Integrasi
                    </label>
                    <Textarea
                      rows={2}
                      value={String(brandProfileForm.vault_notes || "")}
                      onChange={(e) => setBrandProfileForm((current) => ({ ...current, vault_notes: e.target.value }))}
                      placeholder="Catatan instruksi khusus terkait login, prosedur OTP, peringatan masa aktif (expired date) hosting/domain, atau struktur parent-child account..."
                      className="w-full resize-none rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground shadow-soft focus:border-border focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB CONTENT: DOKUMEN PENDUKUNG */}
          {activeTab === "documents" && (
            <div className="space-y-5 animate-fade-in">
              <div className="rounded-xl border border-border bg-card p-5 shadow-soft">
                <h2 className="mb-4 flex items-center gap-2 border-b border-border pb-3 text-sm font-bold text-foreground">
                  <FolderOpen className="size-4 text-muted-foreground" />
                  Dokumen Pendukung Klien
                </h2>

                {/* Dropzone Area */}
                <div
                  onClick={() => document.getElementById("tab-doc-file-input")?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDocumentUpload(e.dataTransfer.files);
                  }}                  className="group flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted/50 p-6 text-center transition-colors hover:border-border hover:bg-muted/50 cursor-pointer"
                >
                  <div className="mb-3 flex size-10 items-center justify-center rounded-full border border-border bg-card text-primary shadow-soft transition-transform group-hover:scale-110">
                    <CloudUpload className="size-5" />
                  </div>
                  <h3 className="mb-1 text-xs font-bold text-foreground">
                    Klik untuk unggah atau seret &amp; lepas
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    NPWP, Kontrak, Guideline (PDF, DOCX, JPG - Maks 10MB)
                  </p>
                  <Input
                    type="file"
                    id="tab-doc-file-input"
                    className="hidden"                    onChange={(e) => handleDocumentUpload(e.target.files)}
                  />
                </div>

                {/* List Preview File yang Diunggah dari Database */}
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {dbData?.docs && dbData.docs.length > 0 ? (
                    dbData.docs.map((d: DBRow) => {
                      const sizeMB = (d.file_size / (1024 * 1024)).toFixed(2);
                      return (
                        <div
                          key={d.id}
                          className="flex items-center justify-between rounded-lg border border-border bg-muted/50 p-2.5 transition hover:bg-muted/50"
                        >
                          <div className="flex items-center gap-3 overflow-hidden">
                            <div className="rounded border border-border bg-card p-2 text-muted-foreground shadow-soft">
                              <FileText className="size-4 text-primary" />
                            </div>
                            <div className="truncate">
                              <p className="w-40 truncate text-xs font-bold text-foreground sm:w-48">
                                {d.title || d.file_name}
                              </p>
                              <p className="text-xs font-medium text-muted-foreground">
                                {sizeMB} MB · {new Date(d.created_at).toLocaleDateString("id-ID")}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <Button variant="ghost"
                              type="button"
                              onClick={() => openSignedFile(d.file_path)}
                              className="rounded border border-border bg-card p-1.5 text-muted-foreground transition hover:border-border hover:text-primary"
                              title="Buka Dokumen"
                            >
                              <Eye className="size-3.5" />
                            </Button>
                            <Button variant="ghost"
                              type="button"
                              onClick={() => handleDeleteDocument(d.id, d.file_path)}
                              className="rounded border border-border bg-card p-1.5 text-muted-foreground transition hover:border-border hover:text-destructive"
                              title="Hapus Dokumen"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="col-span-full py-6 text-center text-xs text-muted-foreground italic">
                      Belum ada dokumen tersimpan untuk klien ini.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}