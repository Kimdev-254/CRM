"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Gavel,
  Landmark,
  MessageCircle,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  Video,
} from "lucide-react";
import { useWakiliStore } from "@/context/WakiliStoreContext";
import { useToast } from "@/components/ToastProvider";
import {
  computeBringUpDate,
  computeMatterLedgerSummary,
  DIARY_EVENT_TYPES,
  extractVirtualLink,
  formatKES,
  formatNairobiDate,
  formatNairobiDateTime,
  generateWhatsAppUpdate,
  MATTER_STAGES,
  PRACTICE_AREAS,
} from "@/lib/legal-utils";
import { LogOutcomeModal } from "@/components/LogOutcomeModal";
import { LedgerEntryModal } from "@/components/LedgerEntryModal";
import {
  CourtDiaryEntry,
  DiaryEventType,
  DocumentCategory,
  MatterStage,
  PracticeArea,
} from "@/types/wakili";

type WorkspaceTab = "overview" | "diary" | "ledger" | "documents";

export default function MatterWorkspacePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const matterId = params.id;

  const {
    state,
    updateMatter,
    updateMatterStage,
    deleteMatter,
    addDiaryEntry,
    toggleBringUpDone,
    deleteDiaryEntry,
    deleteLedgerEntry,
    addDocument,
    deleteDocument,
  } = useWakiliStore();
  const { pushToast } = useToast();

  const matter = state.matters.find((m) => m.id === matterId);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("overview");
  const [outcomeEntry, setOutcomeEntry] = useState<CourtDiaryEntry | null>(
    null
  );
  const [ledgerModal, setLedgerModal] = useState<{
    open: boolean;
    accountType?: "OFFICE" | "CLIENT_TRUST";
    entryType?: "DEPOSIT" | "FEE_NOTE" | "DISBURSEMENT" | "PAYMENT";
  }>({ open: false });
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Editable overview form state
  const [editForm, setEditForm] = useState(() => ({
    title: matter?.title || "",
    case_number: matter?.case_number || "",
    court_station: matter?.court_station || "",
    practice_area: (matter?.practice_area || "Litigation") as PracticeArea,
    opposing_party: matter?.opposing_party || "",
    opposing_counsel: matter?.opposing_counsel || "",
    assigned_advocate_id: matter?.assigned_advocate_id || "",
    notes: matter?.notes || "",
  }));

  // Quick Add Court Date state
  const [newDiaryType, setNewDiaryType] = useState<DiaryEventType>("Mention");
  const [newDiaryDate, setNewDiaryDate] = useState(() => {
    const d = new Date(Date.now() + 7 * 24 * 3600 * 1000);
    return `${d.toISOString().slice(0, 10)}T09:00`;
  });
  const [newDiaryLocation, setNewDiaryLocation] = useState("");
  const [newDiaryNotes, setNewDiaryNotes] = useState("");

  // Quick Add Document state
  const [docTitle, setDocTitle] = useState("");
  const [docCategory, setDocCategory] = useState<DocumentCategory>("Pleading");
  const [docFile, setDocFile] = useState<File | null>(null);

  const client = useMemo(
    () => state.contacts.find((c) => c.id === matter?.client_id),
    [state.contacts, matter]
  );

  const advocate = useMemo(
    () => state.users.find((u) => u.id === matter?.assigned_advocate_id),
    [state.users, matter]
  );

  const matterDiary = useMemo(
    () =>
      state.courtDiary
        .filter((d) => d.matter_id === matterId)
        .sort(
          (a, b) =>
            new Date(a.event_date).getTime() - new Date(b.event_date).getTime()
        ),
    [state.courtDiary, matterId]
  );

  const matterLedger = useMemo(
    () =>
      state.ledgerEntries
        .filter((e) => e.matter_id === matterId)
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        ),
    [state.ledgerEntries, matterId]
  );

  const ledgerSummary = useMemo(
    () => computeMatterLedgerSummary(matterLedger),
    [matterLedger]
  );

  const matterDocuments = useMemo(
    () => state.documents.filter((d) => d.matter_id === matterId),
    [state.documents, matterId]
  );

  const whatsappText = useMemo(() => {
    if (!matter) return "";
    return generateWhatsAppUpdate({
      firm: state.firm,
      matter,
      client,
      advocate,
      diaryEntries: matterDiary,
      ledgerSummary,
    });
  }, [state.firm, matter, client, advocate, matterDiary, ledgerSummary]);

  if (!matter) {
    return (
      <div className="rounded-xl border border-stone-border bg-paper p-10 text-center space-y-3">
        <h1 className="font-serif text-2xl font-bold">Matter File Not Found</h1>
        <p className="text-sm text-ink-muted">
          This file may have been removed or the link is invalid.
        </p>
        <Link
          href="/matters"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-forest text-parchment text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Matters Pipeline
        </Link>
      </div>
    );
  }

  const handleCopyWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(whatsappText);
      pushToast({
        kind: "success",
        title: "WhatsApp Update Copied",
        description: `Ready to paste to ${client?.name || "client"} (${
          client?.phone || "WhatsApp"
        }).`,
      });
    } catch {
      pushToast({
        kind: "error",
        title: "Clipboard Unavailable",
        description: "Copy the preview text manually.",
      });
    }
  };

  const handleSaveOverview = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateMatter(matter.id, editForm);
    pushToast({
      kind: "success",
      title: "Matter Dossier Saved",
      description: `${matter.matter_ref} details updated.`,
    });
  };

  const handleDownloadFeeNotePdf = async () => {
    setDownloadingPdf(true);
    try {
      const res = await fetch("/api/fee-note-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firm: state.firm,
          matter,
          client,
          entries: matterLedger,
          includeVat: true,
        }),
      });
      if (!res.ok) throw new Error("Failed to generate PDF");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Fee-Note-${matter.matter_ref.replace(
        /[^a-zA-Z0-9_-]/g,
        "-"
      )}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      pushToast({
        kind: "success",
        title: "Fee Note & Disbursement PDF Downloaded",
      });
    } catch {
      pushToast({
        kind: "error",
        title: "PDF Generation Failed",
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleAddDiary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDiaryDate) return;
    await addDiaryEntry({
      matter_id: matter.id,
      event_type: newDiaryType,
      event_date: newDiaryDate,
      courtroom_or_link:
        newDiaryLocation.trim() || matter.court_station || "Chambers / Court",
      outcome_notes: newDiaryNotes.trim(),
      status: "Scheduled",
    });
    pushToast({
      kind: "success",
      title: `${newDiaryType} Scheduled`,
      description: `Auto Bring-Up (B/U) created for ${formatNairobiDate(
        computeBringUpDate(newDiaryDate, newDiaryType)
      )}.`,
    });
    setNewDiaryLocation("");
    setNewDiaryNotes("");
  };

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    const title =
      docTitle.trim() ||
      docFile?.name.replace(/\.pdf$/i, "") ||
      "Uploaded Court Document";
    const fileUrl = docFile
      ? URL.createObjectURL(docFile)
      : "/api/sample-pdf?type=plaint";

    await addDocument({
      matter_id: matter.id,
      title,
      category: docCategory,
      file_url: fileUrl,
      file_size: docFile?.size || 124000,
      file: docFile || undefined,
    });
    pushToast({
      kind: "success",
      title: "Document Filed in Matter",
      description: title,
    });
    setDocTitle("");
    setDocFile(null);
  };

  const cleanPhoneForWa = (client?.phone || "").replace(/[^0-9]/g, "");

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Link
          href="/matters"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-forest"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Matters Pipeline
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleCopyWhatsApp}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-forest text-parchment text-xs font-semibold hover:bg-forest-hover transition"
          >
            <MessageCircle className="w-4 h-4" />
            Copy WhatsApp Update
          </button>
          <button
            onClick={handleDownloadFeeNotePdf}
            disabled={downloadingPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-stone-border bg-paper text-xs font-semibold hover:border-ink transition"
          >
            <Download className="w-3.5 h-3.5" />
            {downloadingPdf ? "Generating..." : "Fee Note PDF"}
          </button>
          <button
            onClick={async () => {
              await deleteMatter(matter.id);
              pushToast({
                kind: "info",
                title: `Deleted ${matter.matter_ref}`,
              });
              router.push("/matters");
            }}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-red-200 text-red-800 text-xs font-medium hover:bg-red-50"
            title="Delete Matter"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Dossier Header Card */}
      <div className="rounded-xl border border-stone-border bg-paper p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono font-bold text-forest bg-forest-tint px-2.5 py-0.5 rounded">
                {matter.matter_ref}
              </span>
              <span className="font-mono text-ink-muted">
                {matter.case_number || "Case No. Pending"}
              </span>
              <span className="px-2 py-0.5 rounded bg-linen text-ink font-semibold">
                {matter.practice_area}
              </span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-ink">
              {matter.title}
            </h1>
            <p className="text-sm text-ink-muted">
              {matter.court_station} · Client:{" "}
              <span className="font-semibold text-ink">
                {client?.name || "—"}
              </span>{" "}
              · Advocate:{" "}
              <span className="font-semibold text-ink">
                {advocate?.full_name || "Unassigned"}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0 bg-parchment border border-stone-border rounded-xl px-4 py-3 text-xs tabular-nums">
            <div>
              <span className="text-ink-muted block">Client Trust Held</span>
              <span className="text-base font-bold text-forest">
                {formatKES(ledgerSummary.trustBalance)}
              </span>
            </div>
            <div className="h-8 w-px bg-stone-border" />
            <div>
              <span className="text-ink-muted block">Unpaid Office Fees</span>
              <span className="text-base font-bold text-red-900">
                {formatKES(ledgerSummary.unpaidFees)}
              </span>
            </div>
          </div>
        </div>

        {/* Interactive Stage Stepper */}
        <div className="pt-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-2">
            Matter Stage (Click to update)
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
            {MATTER_STAGES.map((st) => {
              const active = matter.stage === st;
              return (
                <button
                  key={st}
                  onClick={async () => {
                    await updateMatterStage(matter.id, st as MatterStage);
                    pushToast({
                      kind: "success",
                      title: `Stage set to ${st}`,
                    });
                  }}
                  className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition ${
                    active
                      ? "bg-forest text-parchment border-forest"
                      : "bg-parchment text-ink-muted border-stone-border hover:border-forest hover:text-ink"
                  }`}
                >
                  {st}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Workspace Tabs */}
      <div className="flex overflow-x-auto border-b border-stone-border gap-1">
        {(
          [
            { id: "overview", label: "Overview & WhatsApp", icon: MessageCircle },
            {
              id: "diary",
              label: `Court Diary (${matterDiary.length})`,
              icon: CalendarDays,
            },
            {
              id: "ledger",
              label: `Dual Ledger (${matterLedger.length})`,
              icon: Landmark,
            },
            {
              id: "documents",
              label: `Documents (${matterDocuments.length})`,
              icon: FileText,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isCurrent = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 whitespace-nowrap transition ${
                isCurrent
                  ? "border-forest text-forest"
                  : "border-transparent text-ink-muted hover:text-ink"
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW & WHATSAPP CLIENT UPDATE */}
      {activeTab === "overview" ? (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <form
            onSubmit={handleSaveOverview}
            className="lg:col-span-3 rounded-xl border border-stone-border bg-paper p-5 space-y-4"
          >
            <h2 className="font-serif text-lg font-semibold text-ink">
              Matter Instructions & Parties
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1">
                  Matter Title
                </label>
                <input
                  type="text"
                  value={editForm.title}
                  onChange={(e) =>
                    setEditForm({ ...editForm, title: e.target.value })
                  }
                  className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1">
                  Case Number
                </label>
                <input
                  type="text"
                  value={editForm.case_number}
                  onChange={(e) =>
                    setEditForm({ ...editForm, case_number: e.target.value })
                  }
                  className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1">
                  Court Station / Registry
                </label>
                <input
                  type="text"
                  value={editForm.court_station}
                  onChange={(e) =>
                    setEditForm({ ...editForm, court_station: e.target.value })
                  }
                  className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1">
                  Practice Area
                </label>
                <select
                  value={editForm.practice_area}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      practice_area: e.target.value as PracticeArea,
                    })
                  }
                  className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
                >
                  {PRACTICE_AREAS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1">
                  Assigned Advocate
                </label>
                <select
                  value={editForm.assigned_advocate_id}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      assigned_advocate_id: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
                >
                  {state.users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name} ({u.role})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1">
                  Opposing Party
                </label>
                <input
                  type="text"
                  value={editForm.opposing_party}
                  onChange={(e) =>
                    setEditForm({ ...editForm, opposing_party: e.target.value })
                  }
                  className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1">
                  Opposing Advocate
                </label>
                <input
                  type="text"
                  value={editForm.opposing_counsel}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      opposing_counsel: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1">
                  File Notes & Strategy
                </label>
                <textarea
                  rows={3}
                  value={editForm.notes}
                  onChange={(e) =>
                    setEditForm({ ...editForm, notes: e.target.value })
                  }
                  className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-ink text-parchment text-sm font-semibold hover:bg-forest transition"
              >
                <Save className="w-4 h-4" />
                Save File Details
              </button>
            </div>
          </form>

          {/* One-Click WhatsApp Client Update Generator */}
          <div className="lg:col-span-2 rounded-xl border border-forest/30 bg-forest-tint/35 p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MessageCircle className="w-5 h-5 text-forest" />
                  <h2 className="font-serif text-lg font-semibold text-ink">
                    WhatsApp Client Update
                  </h2>
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-forest bg-paper px-2 py-0.5 rounded border border-forest/20">
                  1-Click Ready
                </span>
              </div>
              <p className="text-xs text-ink-muted">
                Auto-composed from current stage, latest court outcome, next appearance, and KES ledger balance.
              </p>

              <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed bg-paper border border-stone-border rounded-xl p-4 text-ink max-h-80 overflow-y-auto">
                {whatsappText}
              </pre>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleCopyWhatsApp}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-forest text-parchment text-xs font-semibold hover:bg-forest-hover transition"
              >
                <Copy className="w-4 h-4" />
                Copy WhatsApp Update
              </button>
              {cleanPhoneForWa ? (
                <a
                  href={`https://wa.me/${cleanPhoneForWa}?text=${encodeURIComponent(
                    whatsappText
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-forest bg-paper text-forest text-xs font-semibold hover:bg-forest hover:text-parchment transition"
                >
                  Open WhatsApp
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 2: COURT DIARY */}
      {activeTab === "diary" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-xl border border-stone-border bg-paper overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-border bg-parchment/70 flex items-center justify-between">
              <h2 className="font-serif text-lg font-semibold text-ink">
                Scheduled Appearances & Court History
              </h2>
              <span className="text-xs text-ink-muted">
                Auto B/U set 3 days prior
              </span>
            </div>

            {matterDiary.length === 0 ? (
              <div className="p-8 text-center text-sm text-ink-muted">
                No court dates or deadlines logged for this matter yet.
              </div>
            ) : (
              <div className="divide-y divide-stone-border">
                {matterDiary.map((entry) => {
                  const link = extractVirtualLink(entry.courtroom_or_link);
                  return (
                    <div
                      key={entry.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase bg-ink text-parchment">
                            {entry.event_type}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                              entry.status === "Completed"
                                ? "bg-forest-tint text-forest"
                                : entry.status === "Adjourned"
                                ? "bg-gold-tint text-gold"
                                : "bg-linen text-ink"
                            }`}
                          >
                            {entry.status}
                          </span>
                          <span className="text-xs font-semibold text-ink tabular-nums">
                            {formatNairobiDateTime(entry.event_date)}
                          </span>
                        </div>

                        <p className="text-xs text-ink-muted">
                          {entry.courtroom_or_link}
                          {link ? (
                            <a
                              href={link}
                              target="_blank"
                              rel="noreferrer"
                              className="ml-2 text-forest font-semibold inline-flex items-center gap-0.5 hover:underline"
                            >
                              <Video className="w-3 h-3" /> Virtual Link
                            </a>
                          ) : null}
                        </p>

                        {entry.outcome_notes ? (
                          <p className="text-xs text-ink">
                            {entry.outcome_notes}
                          </p>
                        ) : null}

                        <div className="flex items-center gap-3 pt-1">
                          <button
                            onClick={() => toggleBringUpDone(entry.id)}
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                              entry.bring_up_done
                                ? "text-forest"
                                : "text-gold hover:underline"
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            B/U {formatNairobiDate(entry.bring_up_date)} (
                            {entry.bring_up_done ? "Ready" : "Pending"})
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => setOutcomeEntry(entry)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-forest text-parchment text-xs font-semibold hover:bg-forest-hover"
                        >
                          <Gavel className="w-3.5 h-3.5" />
                          Log Outcome
                        </button>
                        <button
                          onClick={() => deleteDiaryEntry(entry.id)}
                          className="p-1.5 rounded-lg border border-stone-border text-ink-muted hover:text-red-700"
                          title="Remove entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <form
            onSubmit={handleAddDiary}
            className="rounded-xl border border-stone-border bg-paper p-5 space-y-3 h-fit"
          >
            <h3 className="font-serif text-base font-semibold text-ink">
              + Schedule Appearance / B/U
            </h3>
            <div>
              <label className="block text-xs font-semibold text-ink-muted mb-1">
                Event Type
              </label>
              <select
                value={newDiaryType}
                onChange={(e) =>
                  setNewDiaryType(e.target.value as DiaryEventType)
                }
                className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
              >
                {DIARY_EVENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-muted mb-1">
                Date & Time (EAT)
              </label>
              <input
                type="datetime-local"
                required
                value={newDiaryDate}
                onChange={(e) => setNewDiaryDate(e.target.value)}
                className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm tabular-nums"
              />
              <p className="text-[11px] text-gold font-medium mt-1">
                Auto B/U (-3 days):{" "}
                {formatNairobiDate(
                  computeBringUpDate(newDiaryDate, newDiaryType)
                )}
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-muted mb-1">
                Courtroom / Virtual Link
              </label>
              <input
                type="text"
                value={newDiaryLocation}
                onChange={(e) => setNewDiaryLocation(e.target.value)}
                placeholder="Court 4 / meet.judiciary.go.ke/..."
                className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-muted mb-1">
                Notes / Brief Instructions
              </label>
              <textarea
                rows={2}
                value={newDiaryNotes}
                onChange={(e) => setNewDiaryNotes(e.target.value)}
                placeholder="Witnesses or submissions due..."
                className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 rounded-lg bg-forest text-parchment text-sm font-semibold hover:bg-forest-hover"
            >
              Add to Court Diary
            </button>
          </form>
        </div>
      ) : null}

      {/* TAB 3: DUAL LEDGER */}
      {activeTab === "ledger" ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Office Account Card */}
            <div className="rounded-xl border border-stone-border bg-paper p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-lg font-semibold text-ink">
                  Firm Office Account
                </h3>
                <button
                  onClick={() =>
                    setLedgerModal({
                      open: true,
                      accountType: "OFFICE",
                      entryType: "FEE_NOTE",
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-ink text-parchment text-xs font-semibold hover:bg-forest"
                >
                  <Plus className="w-3.5 h-3.5" /> Fee Note / Payment
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 text-xs tabular-nums">
                <div className="rounded-lg bg-parchment p-3">
                  <span className="text-ink-muted block">Billed Fees</span>
                  <span className="text-sm font-bold text-ink">
                    {formatKES(ledgerSummary.officeFeeNotes)}
                  </span>
                </div>
                <div className="rounded-lg bg-parchment p-3">
                  <span className="text-ink-muted block">Paid</span>
                  <span className="text-sm font-bold text-forest">
                    {formatKES(ledgerSummary.officePayments)}
                  </span>
                </div>
                <div className="rounded-lg bg-red-50 p-3">
                  <span className="text-red-800 block">Unpaid Due</span>
                  <span className="text-sm font-bold text-red-900">
                    {formatKES(ledgerSummary.unpaidFees)}
                  </span>
                </div>
              </div>
            </div>

            {/* Client Trust Account Card */}
            <div className="rounded-xl border border-forest/30 bg-forest-tint/35 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-forest" />
                  <h3 className="font-serif text-lg font-semibold text-ink">
                    Client Trust Account (LSK)
                  </h3>
                </div>
                <button
                  onClick={() =>
                    setLedgerModal({
                      open: true,
                      accountType: "CLIENT_TRUST",
                      entryType: "DEPOSIT",
                    })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-forest text-parchment text-xs font-semibold hover:bg-forest-hover"
                >
                  <Plus className="w-3.5 h-3.5" /> Trust Deposit / Disb.
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 text-xs tabular-nums">
                <div className="rounded-lg bg-paper p-3">
                  <span className="text-ink-muted block">Deposits</span>
                  <span className="text-sm font-bold text-ink">
                    {formatKES(ledgerSummary.trustDeposits)}
                  </span>
                </div>
                <div className="rounded-lg bg-paper p-3">
                  <span className="text-ink-muted block">Disbursed</span>
                  <span className="text-sm font-bold text-ink">
                    {formatKES(ledgerSummary.trustDisbursements)}
                  </span>
                </div>
                <div className="rounded-lg bg-forest text-parchment p-3">
                  <span className="opacity-80 block">Available Trust</span>
                  <span className="text-sm font-bold">
                    {formatKES(ledgerSummary.trustBalance)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-stone-border bg-paper overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-stone-border bg-parchment/70">
              <h3 className="font-serif text-base font-semibold text-ink">
                Matter Ledger Transactions
              </h3>
              <button
                onClick={handleDownloadFeeNotePdf}
                disabled={downloadingPdf}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest hover:underline"
              >
                <Download className="w-3.5 h-3.5" />
                Export Fee Note + Disbursement PDF
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-stone-border text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Account</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Particulars & Ref</th>
                    <th className="py-3 px-4 text-right">Amount (KES)</th>
                    <th className="py-3 px-4 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-border text-sm">
                  {matterLedger.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-8 text-center text-ink-muted"
                      >
                        No ledger transactions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    matterLedger.map((entry) => (
                      <tr key={entry.id} className="hover:bg-parchment/50">
                        <td className="py-3 px-4 text-xs text-ink-muted tabular-nums">
                          {formatNairobiDate(entry.created_at)}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                              entry.account_type === "CLIENT_TRUST"
                                ? "bg-forest-tint text-forest"
                                : "bg-linen text-ink"
                            }`}
                          >
                            {entry.account_type === "CLIENT_TRUST"
                              ? "CLIENT TRUST"
                              : "OFFICE"}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs font-semibold">
                          {entry.entry_type}
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-xs font-medium text-ink">
                            {entry.description}
                          </p>
                          <p className="text-[11px] text-ink-muted font-mono">
                            {entry.payment_method} · {entry.reference_code}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-right font-semibold tabular-nums">
                          {formatKES(entry.amount_kes, true)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => deleteLedgerEntry(entry.id)}
                            className="p-1 text-ink-muted hover:text-red-700"
                            title="Delete entry"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 4: DOCUMENTS */}
      {activeTab === "documents" ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-xl border border-stone-border bg-paper overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-border bg-parchment/70">
              <h2 className="font-serif text-lg font-semibold text-ink">
                Filed Pleadings, Orders & Receipts
              </h2>
            </div>
            {matterDocuments.length === 0 ? (
              <div className="p-8 text-center text-sm text-ink-muted">
                No documents uploaded to this matter yet.
              </div>
            ) : (
              <div className="divide-y divide-stone-border">
                {matterDocuments.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <FileText className="w-5 h-5 text-forest shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink truncate">
                          {doc.title}
                        </p>
                        <p className="text-xs text-ink-muted">
                          {doc.category} · Uploaded{" "}
                          {formatNairobiDate(doc.uploaded_at)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={doc.file_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-stone-border text-xs font-semibold hover:border-forest hover:text-forest"
                      >
                        View <ExternalLink className="w-3 h-3" />
                      </a>
                      <button
                        onClick={() => deleteDocument(doc.id)}
                        className="p-1.5 rounded-lg border border-stone-border text-ink-muted hover:text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={handleUploadDocument}
            className="rounded-xl border border-stone-border bg-paper p-5 space-y-3 h-fit"
          >
            <h3 className="font-serif text-base font-semibold text-ink">
              + Upload Matter Document
            </h3>
            <div>
              <label className="block text-xs font-semibold text-ink-muted mb-1">
                Document Title
              </label>
              <input
                type="text"
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="e.g. Defence & Counterclaim"
                className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-muted mb-1">
                Category
              </label>
              <select
                value={docCategory}
                onChange={(e) =>
                  setDocCategory(e.target.value as DocumentCategory)
                }
                className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
              >
                <option value="Pleading">Pleading</option>
                <option value="Court Order">Court Order</option>
                <option value="Correspondence">Correspondence</option>
                <option value="Receipt">Receipt</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-muted mb-1">
                PDF / File Attachment
              </label>
              <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-stone-border bg-parchment px-3 py-4 text-xs font-medium text-ink-muted cursor-pointer hover:border-forest">
                <Upload className="w-4 h-4 text-forest" />
                <span>{docFile ? docFile.name : "Select PDF file..."}</span>
                <input
                  type="file"
                  accept=".pdf,application/pdf,image/*"
                  className="hidden"
                  onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
            <button
              type="submit"
              className="w-full py-2 rounded-lg bg-forest text-parchment text-sm font-semibold hover:bg-forest-hover"
            >
              File Document
            </button>
          </form>
        </div>
      ) : null}

      <LogOutcomeModal
        entry={outcomeEntry}
        onClose={() => setOutcomeEntry(null)}
      />
      <LedgerEntryModal
        open={ledgerModal.open}
        onClose={() => setLedgerModal({ open: false })}
        defaultMatterId={matter.id}
        defaultAccountType={ledgerModal.accountType}
        defaultEntryType={ledgerModal.entryType}
      />
    </div>
  );
}
