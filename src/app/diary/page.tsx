"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  BellRing,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  Gavel,
  Plus,
  Video,
  X,
} from "lucide-react";
import { useWakiliStore } from "@/context/WakiliStoreContext";
import { useToast } from "@/components/ToastProvider";
import {
  computeBringUpDate,
  DIARY_EVENT_TYPES,
  extractVirtualLink,
  formatNairobiDate,
  formatNairobiDateTime,
  getNairobiDateString,
} from "@/lib/legal-utils";
import { LogOutcomeModal } from "@/components/LogOutcomeModal";
import { CourtDiaryEntry, DiaryEventType } from "@/types/wakili";

type CategoryTab = "ALL" | DiaryEventType;
type HorizonFilter = "today" | "week" | "upcoming" | "completed";

export default function CourtDiaryPage() {
  const { state, addDiaryEntry, toggleBringUpDone } = useWakiliStore();
  const { pushToast } = useToast();

  const [category, setCategory] = useState<CategoryTab>("ALL");
  const [horizon, setHorizon] = useState<HorizonFilter>("upcoming");
  const [outcomeEntry, setOutcomeEntry] = useState<CourtDiaryEntry | null>(
    null
  );
  const [createOpen, setCreateOpen] = useState(false);

  // New appearance state
  const [matterId, setMatterId] = useState(state.matters[0]?.id || "");
  const [eventType, setEventType] = useState<DiaryEventType>("Mention");
  const [eventDate, setEventDate] = useState(() => {
    const d = new Date(Date.now() + 5 * 24 * 3600 * 1000);
    return `${d.toISOString().slice(0, 10)}T09:00`;
  });
  const [courtroom, setCourtroom] = useState("");
  const [notes, setNotes] = useState("");

  const todayYmd = useMemo(() => getNairobiDateString(new Date()), []);
  const weekEndYmd = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return getNairobiDateString(d);
  }, []);

  const entries = useMemo(() => {
    return state.courtDiary
      .filter((item) => {
        if (category === "Bring-Up (B/U)") {
          // Bring-Up view shows explicit B/U rows AND all scheduled appearances with upcoming B/U dates
          if (item.status !== "Scheduled") return false;
        } else if (category !== "ALL" && item.event_type !== category) {
          return false;
        }

        const day =
          category === "Bring-Up (B/U)"
            ? item.bring_up_date
            : getNairobiDateString(item.event_date);

        if (horizon === "completed") {
          return item.status === "Completed" || item.status === "Adjourned";
        }
        if (item.status !== "Scheduled") return false;
        if (horizon === "today") return day === todayYmd;
        if (horizon === "week") return day >= todayYmd && day <= weekEndYmd;
        return true;
      })
      .sort((a, b) => {
        const keyA =
          category === "Bring-Up (B/U)" ? a.bring_up_date : a.event_date;
        const keyB =
          category === "Bring-Up (B/U)" ? b.bring_up_date : b.event_date;
        return keyA.localeCompare(keyB);
      });
  }, [state.courtDiary, category, horizon, todayYmd, weekEndYmd]);

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matterId || !eventDate) return;
    await addDiaryEntry({
      matter_id: matterId,
      event_type: eventType,
      event_date: eventDate,
      courtroom_or_link: courtroom.trim() || "Milimani Law Courts",
      outcome_notes: notes.trim(),
      status: "Scheduled",
    });
    pushToast({
      kind: "success",
      title: `${eventType} Added to Cause List`,
      description: `Auto Bring-Up (B/U) set for ${formatNairobiDate(
        computeBringUpDate(eventDate, eventType)
      )}.`,
    });
    setCourtroom("");
    setNotes("");
    setCreateOpen(false);
  };

  const tabs: Array<{ id: CategoryTab; label: string }> = [
    { id: "ALL", label: "All Entries" },
    { id: "Mention", label: "Mentions" },
    { id: "Hearing", label: "Hearings" },
    { id: "Ruling/Judgment", label: "Rulings / Judgments" },
    { id: "Filing Deadline", label: "Filing Deadlines" },
    { id: "Bring-Up (B/U)", label: "Bring-Up (B/U) Dates" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-stone-border">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
            Cause List & Bring-Up Engine
          </p>
          <h1 className="font-serif text-3xl font-bold text-ink mt-1">
            Court Diary & B/U Agenda
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Every scheduled court appearance automatically triggers a Bring-Up (B/U) reminder 3 days prior.
          </p>
        </div>

        <button
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-forest text-parchment px-4 py-2.5 text-sm font-semibold hover:bg-forest-hover transition"
        >
          <Plus className="w-4 h-4" />
          Schedule Appearance
        </button>
      </div>

      {/* Category & Horizon Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setCategory(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                category === tab.id
                  ? "bg-forest text-parchment border-forest"
                  : "bg-paper text-ink-muted border-stone-border hover:border-ink hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex rounded-lg border border-stone-border bg-paper p-0.5 w-fit">
          {(
            [
              { id: "today", label: "Today" },
              { id: "week", label: "7 Days" },
              { id: "upcoming", label: "All Active" },
              { id: "completed", label: "History" },
            ] as const
          ).map((h) => (
            <button
              key={h.id}
              onClick={() => setHorizon(h.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                horizon === h.id
                  ? "bg-ink text-parchment"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {h.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chronological Agenda */}
      <div className="rounded-xl border border-stone-border bg-paper overflow-hidden">
        {entries.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <CalendarDays className="w-8 h-8 text-ink-muted mx-auto opacity-60" />
            <p className="text-sm font-semibold text-ink">
              No diary entries in this filter
            </p>
            <p className="text-xs text-ink-muted">
              Switch timeframe or schedule a new court appearance.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-stone-border">
            {entries.map((entry) => {
              const matter = state.matters.find(
                (m) => m.id === entry.matter_id
              );
              const advocate = state.users.find(
                (u) => u.id === matter?.assigned_advocate_id
              );
              const virtualUrl = extractVirtualLink(entry.courtroom_or_link);

              return (
                <div
                  key={entry.id}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-parchment/50 transition"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                          entry.event_type === "Hearing"
                            ? "bg-red-900 text-parchment"
                            : entry.event_type === "Ruling/Judgment"
                            ? "bg-gold text-paper"
                            : "bg-forest text-parchment"
                        }`}
                      >
                        {entry.event_type}
                      </span>

                      <span className="text-xs font-bold text-ink tabular-nums">
                        {formatNairobiDateTime(entry.event_date)}
                      </span>

                      <button
                        onClick={async () => {
                          await toggleBringUpDone(entry.id);
                          pushToast({
                            kind: "success",
                            title: entry.bring_up_done
                              ? "Bring-Up Reopened"
                              : "Bring-Up Marked Done",
                          });
                        }}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${
                          entry.bring_up_done
                            ? "border-forest/30 bg-forest-tint text-forest"
                            : "border-gold/40 bg-gold-tint text-gold"
                        }`}
                      >
                        {entry.bring_up_done ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <BellRing className="w-3 h-3" />
                        )}
                        B/U: {formatNairobiDate(entry.bring_up_date)} (
                        {entry.bring_up_done ? "Done" : "Pending"})
                      </button>
                    </div>

                    <div className="flex flex-wrap items-baseline gap-2">
                      <Link
                        href={matter ? `/matters/${matter.id}` : "/matters"}
                        className="font-serif text-lg font-semibold text-ink hover:text-forest"
                      >
                        {matter?.title || "Matter"}
                      </Link>
                      {matter?.case_number ? (
                        <span className="text-xs font-mono text-ink-muted">
                          [{matter.case_number}]
                        </span>
                      ) : null}
                    </div>

                    <p className="text-xs text-ink-muted">
                      <strong>Station:</strong>{" "}
                      {matter?.court_station || "—"} ·{" "}
                      <strong>Location:</strong> {entry.courtroom_or_link} ·{" "}
                      <strong>Advocate:</strong>{" "}
                      <span className="text-ink font-medium">
                        {advocate?.full_name || "Unassigned"}
                      </span>
                    </p>

                    {entry.outcome_notes ? (
                      <p className="text-xs text-ink bg-parchment px-3 py-1.5 rounded border border-stone-border/70">
                        {entry.outcome_notes}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                    {virtualUrl ? (
                      <a
                        href={virtualUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-forest/30 bg-forest-tint text-forest text-xs font-semibold hover:bg-forest hover:text-parchment transition"
                      >
                        <Video className="w-3.5 h-3.5" />
                        Virtual Court
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : null}
                    <button
                      onClick={() => setOutcomeEntry(entry)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-ink text-parchment text-xs font-semibold hover:bg-forest transition"
                    >
                      <Gavel className="w-3.5 h-3.5" />
                      Log Outcome & Next Date
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Schedule Appearance Modal */}
      {createOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 backdrop-blur-sm p-4">
          <div className="bg-paper border border-stone-border rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-border bg-parchment">
              <h3 className="font-serif text-lg font-semibold text-ink">
                Schedule Court Date / Deadline
              </h3>
              <button
                onClick={() => setCreateOpen(false)}
                className="p-1.5 rounded-md text-ink-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSchedule} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
                  Matter File
                </label>
                <select
                  value={matterId}
                  onChange={(e) => setMatterId(e.target.value)}
                  className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
                >
                  {state.matters.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.matter_ref} — {m.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
                    Category
                  </label>
                  <select
                    value={eventType}
                    onChange={(e) =>
                      setEventType(e.target.value as DiaryEventType)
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
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
                    Date & Time (EAT)
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>
              <p className="text-xs text-gold font-semibold">
                Auto Bring-Up (B/U) reminder will be created for{" "}
                {formatNairobiDate(computeBringUpDate(eventDate, eventType))}.
              </p>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
                  Courtroom / Virtual Court Link
                </label>
                <input
                  type="text"
                  value={courtroom}
                  onChange={(e) => setCourtroom(e.target.value)}
                  placeholder="Court 4 / https://meet.judiciary.go.ke/..."
                  className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
                  Prep Notes / Directions
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-lg border border-stone-border text-sm font-medium text-ink-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-forest text-parchment text-sm font-semibold hover:bg-forest-hover"
                >
                  Save to Diary
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <LogOutcomeModal
        entry={outcomeEntry}
        onClose={() => setOutcomeEntry(null)}
      />
    </div>
  );
}
