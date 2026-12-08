"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  Sparkles,
  Upload,
  X,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Scale,
} from "lucide-react";
import { useWakiliStore } from "@/context/WakiliStoreContext";
import { useToast } from "@/components/ToastProvider";
import {
  computeBringUpDate,
  DIARY_EVENT_TYPES,
  formatNairobiDate,
  PRACTICE_AREAS,
} from "@/lib/legal-utils";
import {
  DiaryEventType,
  ParsedPleadingResult,
  PracticeArea,
} from "@/types/wakili";

interface PdfIntakeModalProps {
  open: boolean;
  onClose: () => void;
  defaultMode?: "pdf" | "manual";
}

const SAMPLE_DOCUMENTS: Array<{
  label: string;
  fileName: string;
  sampleUrl: string;
  text: string;
}> = [
  {
    label: "Milimani Commercial Plaint",
    fileName: "Milimani-Commercial-Plaint-HCCOMM-E589-2026.pdf",
    sampleUrl: "/api/sample-pdf?type=plaint",
    text: `REPUBLIC OF KENYA
IN THE HIGH COURT OF KENYA AT NAIROBI
MILIMANI COMMERCIAL AND TAX DIVISION
CIVIL SUIT NO. HCCOMM/E589/2026
BETWEEN
KILIMANI FRESH PRODUCE EXPORTS LTD PLAINTIFF
AND
MOMBASA COLD CHAIN LOGISTICS LTD DEFENDANT
PLAINT (FAST TRACK)
Claim for breach of Cold Storage Services Agreement valued at KES 8,450,000.
Next Mention Date: 19th December 2026 at 9:00 AM
Courtroom 6 / https://meet.judiciary.go.ke/milimani-comm-6
Opposing Counsel: Ochieng & Associates Advocates`,
  },
  {
    label: "eCitizen ELRC Receipt",
    fileName: "eCitizen-Filing-Receipt-ELRC-E245-2026.pdf",
    sampleUrl: "/api/sample-pdf?type=ecitizen",
    text: `JUDICIARY OF KENYA - ECITIZEN CTS FILING RECEIPT
RECEIPT NO: ECIT-2026-992104
COURT STATION: EMPLOYMENT AND LABOUR RELATIONS COURT AT NAIROBI
CASE NUMBER: ELRC/E245/2026
DOCUMENT TYPE: MEMORANDUM OF CLAIM
BETWEEN
MERCY AKINYI OJWANG CLAIMANT
AND
NAIROBI METRO HOSPITALITY GROUP LTD RESPONDENT
NEXT MENTION DATE: 22nd December 2026
Courtroom 3 / https://meet.judiciary.go.ke/elrc-3
Opposing Counsel: Daly & Inamdar Advocates`,
  },
  {
    label: "Kiambu ELC Petition",
    fileName: "Kiambu-ELC-Petition-E034-2026.pdf",
    sampleUrl: "/api/sample-pdf?type=petition",
    text: `REPUBLIC OF KENYA
IN THE ENVIRONMENT AND LAND COURT AT KIAMBU
PETITION NO. ELCPET/E034/2026
BETWEEN
THIKA ROAD RESIDENTS WELFARE ASSOCIATION PETITIONER
AND
COUNTY GOVERNMENT OF KIAMBU RESPONDENT
CONSTITUTIONAL PETITION & NOTICE OF MOTION
Subject: Unlawful revocation of public utility parcel L.R. Kiambu/Mun/1904
HEARING DATE: 18th December 2026
Courtroom 2, Kiambu Law Courts
Opposing Advocate: County Attorney Chambers, Kiambu`,
  },
];

export function PdfIntakeModal({
  open,
  onClose,
  defaultMode = "pdf",
}: PdfIntakeModalProps) {
  const router = useRouter();
  const { state, createMatter } = useWakiliStore();
  const { pushToast } = useToast();

  const [extracting, setExtracting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [parsedMeta, setParsedMeta] = useState<ParsedPleadingResult | null>(
    null
  );
  const [uploadedFileName, setUploadedFileName] = useState<string>("");
  const [uploadedFileUrl, setUploadedFileUrl] = useState<string>("");
  const [uploadedFileSize, setUploadedFileSize] = useState<number>(0);

  // Form fields
  const [title, setTitle] = useState("");
  const [caseNumber, setCaseNumber] = useState("");
  const [courtStation, setCourtStation] = useState("Milimani Commercial & Tax Division");
  const [practiceArea, setPracticeArea] = useState<PracticeArea>("Litigation");
  const [clientMode, setClientMode] = useState<"new" | "existing">("new");
  const [existingClientId, setExistingClientId] = useState(
    state.contacts[0]?.id || ""
  );
  const [newClientName, setNewClientName] = useState("");
  const [newClientType, setNewClientType] = useState<"Individual" | "Corporate">(
    "Corporate"
  );
  const [newClientPhone, setNewClientPhone] = useState("+2547");
  const [opposingParty, setOpposingParty] = useState("");
  const [opposingCounsel, setOpposingCounsel] = useState("");
  const [assignedAdvocateId, setAssignedAdvocateId] = useState(
    state.users[0]?.id || ""
  );
  const [nextCourtDate, setNextCourtDate] = useState(() => {
    const d = new Date(Date.now() + 10 * 24 * 3600 * 1000);
    return `${d.toISOString().slice(0, 10)}T09:00`;
  });
  const [eventType, setEventType] = useState<DiaryEventType>("Mention");
  const [courtroomOrLink, setCourtroomOrLink] = useState("");
  const [notes, setNotes] = useState("");

  if (!open) return null;

  const applyParsedResult = (
    data: ParsedPleadingResult,
    fileName: string,
    fileUrl: string,
    fileSize: number
  ) => {
    setParsedMeta(data);
    setUploadedFileName(fileName);
    setUploadedFileUrl(fileUrl);
    setUploadedFileSize(fileSize);

    setTitle(data.title);
    setCaseNumber(data.case_number);
    setCourtStation(data.court_station);
    setPracticeArea(data.practice_area);

    const matchedContact = state.contacts.find((c) =>
      c.name.toLowerCase().includes(data.client_name.toLowerCase())
    );
    if (matchedContact) {
      setClientMode("existing");
      setExistingClientId(matchedContact.id);
    } else {
      setClientMode("new");
      setNewClientName(data.client_name);
      setNewClientType(
        /LTD|LIMITED|ASSOCIATION|BANK|SACCO|GROUP|CORP/i.test(data.client_name)
          ? "Corporate"
          : "Individual"
      );
    }

    setOpposingParty(data.opposing_party);
    setOpposingCounsel(data.opposing_counsel);
    setNextCourtDate(data.next_court_date);
    setEventType(data.event_type);
    setCourtroomOrLink(data.courtroom_or_link);
    setNotes(
      `Intake extracted from ${data.document_type} (${fileName}). Verify parties and statutory timelines.`
    );
  };

  const handleFileUpload = async (file: File) => {
    setExtracting(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/parse-pleading", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || "Failed to parse PDF");
      }
      const localUrl = URL.createObjectURL(file);
      applyParsedResult(json as ParsedPleadingResult, file.name, localUrl, file.size);
      pushToast({
        kind: "success",
        title: "Pleading Extracted",
        description: `Pre-filled fields from ${file.name}. Review and confirm to open the file.`,
      });
    } catch (err) {
      pushToast({
        kind: "error",
        title: "Extraction Failed",
        description:
          err instanceof Error ? err.message : "Could not read PDF file.",
      });
    } finally {
      setExtracting(false);
    }
  };

  const handleSampleParse = async (sample: (typeof SAMPLE_DOCUMENTS)[number]) => {
    setExtracting(true);
    try {
      const res = await fetch("/api/parse-pleading", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: sample.text,
          fileName: sample.fileName,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Sample extraction failed");
      applyParsedResult(
        json as ParsedPleadingResult,
        sample.fileName,
        sample.sampleUrl,
        142000
      );
      pushToast({
        kind: "success",
        title: "Sample Pleading Parsed",
        description: `Zero-typing fields populated from ${sample.label}.`,
      });
    } catch (err) {
      pushToast({
        kind: "error",
        title: "Extraction Failed",
        description: err instanceof Error ? err.message : "Failed to parse.",
      });
    } finally {
      setExtracting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      pushToast({
        kind: "error",
        title: "Matter Title Required",
        description: "Please enter or extract a Matter Title.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const created = await createMatter({
        client_id: clientMode === "existing" ? existingClientId : undefined,
        new_client_name: clientMode === "new" ? newClientName : undefined,
        new_client_type: clientMode === "new" ? newClientType : undefined,
        new_client_phone: clientMode === "new" ? newClientPhone : undefined,
        title,
        case_number: caseNumber,
        court_station: courtStation,
        practice_area: practiceArea,
        stage: "Intake",
        opposing_party: opposingParty,
        opposing_counsel: opposingCounsel,
        assigned_advocate_id: assignedAdvocateId,
        notes,
        initial_diary: nextCourtDate
          ? {
              event_type: eventType,
              event_date: nextCourtDate,
              courtroom_or_link: courtroomOrLink,
              outcome_notes: "Initial appearance scheduled at matter intake.",
            }
          : undefined,
        initial_document: uploadedFileName
          ? {
              title: uploadedFileName.replace(/\.pdf$/i, ""),
              category:
                parsedMeta?.document_type === "eCitizen Filing Receipt"
                  ? "Receipt"
                  : "Pleading",
              file_url: uploadedFileUrl || "/api/sample-pdf?type=plaint",
              file_size: uploadedFileSize,
            }
          : undefined,
      });

      pushToast({
        kind: "success",
        title: `Matter Opened: ${created.matter_ref}`,
        description: nextCourtDate
          ? `Court date & 3-day Bring-Up (${formatNairobiDate(
              computeBringUpDate(nextCourtDate, eventType)
            )}) auto-scheduled.`
          : "Matter added to your pipeline.",
      });
      onClose();
      router.push(`/matters/${created.id}`);
    } catch (err) {
      pushToast({
        kind: "error",
        title: "Could Not Open Matter",
        description: err instanceof Error ? err.message : "Unknown error.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const previewBringUp = nextCourtDate
    ? formatNairobiDate(computeBringUpDate(nextCourtDate, eventType))
    : "—";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto">
      <div className="bg-paper border border-stone-border rounded-xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-border bg-parchment">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-forest text-parchment flex items-center justify-center">
              {defaultMode === "pdf" ? (
                <Sparkles className="w-4 h-4" />
              ) : (
                <Scale className="w-4 h-4" />
              )}
            </div>
            <div>
              <h2 className="font-serif text-lg font-semibold text-ink">
                AI Pleading-to-Matter Auto-Intake
              </h2>
              <p className="text-xs text-ink-muted">
                Drop a Plaint, Petition, Charge Sheet, or eCitizen Filing Receipt for zero-typing setup.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-ink-muted hover:text-ink hover:bg-linen"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
          {/* Upload Zone */}
          <div className="rounded-xl border border-dashed border-forest/40 bg-forest-tint/40 p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Upload className="w-5 h-5 text-forest shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Upload PDF Pleading or eCitizen Receipt
                  </p>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Extracts Case Number, Court Station, Parties, Opposing Counsel & Next Court Date.
                  </p>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-forest text-parchment text-xs font-semibold cursor-pointer hover:bg-forest-hover transition shrink-0">
                {extracting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Extracting...
                  </>
                ) : (
                  <>
                    <FileText className="w-3.5 h-3.5" />
                    Choose PDF File
                  </>
                )}
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileUpload(file);
                  }}
                />
              </label>
            </div>

            {/* Instant Kenyan sample buttons */}
            <div className="mt-3 pt-3 border-t border-stone-border/70 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Or test with sample Kenyan PDF:
              </span>
              {SAMPLE_DOCUMENTS.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  disabled={extracting}
                  onClick={() => handleSampleParse(sample)}
                  className="text-xs px-2.5 py-1 rounded-md border border-stone-border bg-paper hover:border-forest hover:text-forest transition font-medium"
                >
                  {sample.label}
                </button>
              ))}
            </div>

            {parsedMeta ? (
              <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-paper border border-forest/25 px-3 py-2 text-xs">
                <div className="flex items-center gap-2 text-forest font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    Extracted <strong>{parsedMeta.document_type}</strong> (
                    {parsedMeta.confidence} confidence via{" "}
                    {parsedMeta.parser_source === "ai"
                      ? "Gemini AI"
                      : "Kenyan Legal Parser"}
                    )
                  </span>
                </div>
                <span className="text-ink-muted truncate max-w-[200px]">
                  {uploadedFileName}
                </span>
              </div>
            ) : null}
          </div>

          {/* Extracted / Editable Matter Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1">
                Matter Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Kilimani Fresh Produce Ltd v. Mombasa Cold Chain Ltd"
                className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm focus:outline-none focus:border-forest"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1">
                Case / File Number
              </label>
              <input
                type="text"
                value={caseNumber}
                onChange={(e) => setCaseNumber(e.target.value)}
                placeholder="e.g. HCCOMM/E589/2026"
                className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-forest"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1">
                Court Station / Registry
              </label>
              <input
                type="text"
                value={courtStation}
                onChange={(e) => setCourtStation(e.target.value)}
                placeholder="e.g. Milimani Commercial & Tax Division"
                className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm focus:outline-none focus:border-forest"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1">
                Practice Area
              </label>
              <select
                value={practiceArea}
                onChange={(e) => setPracticeArea(e.target.value as PracticeArea)}
                className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm focus:outline-none focus:border-forest"
              >
                {PRACTICE_AREAS.map((area) => (
                  <option key={area} value={area}>
                    {area}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1">
                Assigned Advocate
              </label>
              <select
                value={assignedAdvocateId}
                onChange={(e) => setAssignedAdvocateId(e.target.value)}
                className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm focus:outline-none focus:border-forest"
              >
                {state.users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name} ({u.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Client Selection / Quick Creation */}
          <div className="rounded-xl border border-stone-border bg-parchment/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Client (Our Instructions)
              </span>
              <div className="flex rounded-md border border-stone-border bg-paper p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setClientMode("new")}
                  className={`px-2.5 py-1 rounded ${
                    clientMode === "new"
                      ? "bg-forest text-parchment font-semibold"
                      : "text-ink-muted"
                  }`}
                >
                  New Client
                </button>
                <button
                  type="button"
                  onClick={() => setClientMode("existing")}
                  className={`px-2.5 py-1 rounded ${
                    clientMode === "existing"
                      ? "bg-forest text-parchment font-semibold"
                      : "text-ink-muted"
                  }`}
                >
                  Existing Contact
                </button>
              </div>
            </div>

            {clientMode === "existing" ? (
              <select
                value={existingClientId}
                onChange={(e) => setExistingClientId(e.target.value)}
                className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm focus:outline-none focus:border-forest"
              >
                {state.contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.type} — {c.phone})
                  </option>
                ))}
              </select>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required={clientMode === "new"}
                  value={newClientName}
                  onChange={(e) => setNewClientName(e.target.value)}
                  placeholder="Client Full / Company Name"
                  className="sm:col-span-2 rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm focus:outline-none focus:border-forest"
                />
                <select
                  value={newClientType}
                  onChange={(e) =>
                    setNewClientType(
                      e.target.value as "Individual" | "Corporate"
                    )
                  }
                  className="rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm focus:outline-none focus:border-forest"
                >
                  <option value="Corporate">Corporate</option>
                  <option value="Individual">Individual</option>
                </select>
                <input
                  type="text"
                  value={newClientPhone}
                  onChange={(e) => setNewClientPhone(e.target.value)}
                  placeholder="WhatsApp / Phone (+2547...)"
                  className="sm:col-span-3 rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm focus:outline-none focus:border-forest"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1">
                  Opposing Party
                </label>
                <input
                  type="text"
                  value={opposingParty}
                  onChange={(e) => setOpposingParty(e.target.value)}
                  placeholder="Defendant / Respondent"
                  className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm focus:outline-none focus:border-forest"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wider mb-1">
                  Opposing Advocate
                </label>
                <input
                  type="text"
                  value={opposingCounsel}
                  onChange={(e) => setOpposingCounsel(e.target.value)}
                  placeholder="e.g. Kilonzo & Mutei Advocates"
                  className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm focus:outline-none focus:border-forest"
                />
              </div>
            </div>
          </div>

          {/* Next Court Date + Auto Bring-Up Preview */}
          <div className="rounded-xl border border-gold/40 bg-gold-tint/50 p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                <CalendarClock className="w-4 h-4 text-gold" />
                Next Court Appearance & Auto Bring-Up (B/U)
              </div>
              <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-paper border border-gold/40 text-gold">
                Auto B/U (-3 days): {previewBringUp}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1">
                  Appearance Type
                </label>
                <select
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value as DiaryEventType)}
                  className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm focus:outline-none focus:border-forest"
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
                  value={nextCourtDate}
                  onChange={(e) => setNextCourtDate(e.target.value)}
                  className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm tabular-nums focus:outline-none focus:border-forest"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1">
                  Courtroom / Virtual Link
                </label>
                <input
                  type="text"
                  value={courtroomOrLink}
                  onChange={(e) => setCourtroomOrLink(e.target.value)}
                  placeholder="Court 4 / meet.judiciary.go.ke/..."
                  className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm focus:outline-none focus:border-forest"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-stone-border">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-stone-border text-sm font-medium text-ink-muted hover:text-ink hover:bg-linen"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-forest text-parchment text-sm font-semibold hover:bg-forest-hover transition disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              Open Matter & Schedule B/U
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
