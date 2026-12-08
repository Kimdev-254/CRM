"use client";

import React, { useEffect, useState } from "react";
import { CalendarPlus, CheckCircle2, X } from "lucide-react";
import { useWakiliStore } from "@/context/WakiliStoreContext";
import { useToast } from "@/components/ToastProvider";
import {
  computeBringUpDate,
  DIARY_EVENT_TYPES,
  formatNairobiDate,
  MATTER_STAGES,
} from "@/lib/legal-utils";
import {
  CourtDiaryEntry,
  DiaryEventType,
  DiaryStatus,
  MatterStage,
} from "@/types/wakili";

interface LogOutcomeModalProps {
  entry: CourtDiaryEntry | null;
  onClose: () => void;
}

export function LogOutcomeModal({ entry, onClose }: LogOutcomeModalProps) {
  const { state, logCourtOutcome } = useWakiliStore();
  const { pushToast } = useToast();

  const matter = entry
    ? state.matters.find((m) => m.id === entry.matter_id)
    : undefined;

  const [status, setStatus] = useState<DiaryStatus>("Completed");
  const [outcomeNotes, setOutcomeNotes] = useState("");
  const [advanceStage, setAdvanceStage] = useState<MatterStage | "">("");
  const [scheduleNext, setScheduleNext] = useState(true);
  const [nextType, setNextType] = useState<DiaryEventType>("Mention");
  const [nextDate, setNextDate] = useState(() => {
    const d = new Date(Date.now() + 21 * 24 * 3600 * 1000);
    return `${d.toISOString().slice(0, 10)}T09:00`;
  });
  const [nextCourtroom, setNextCourtroom] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (entry && matter) {
      setStatus("Completed");
      setOutcomeNotes(entry.outcome_notes || "");
      setAdvanceStage(matter.stage);
      setNextCourtroom(entry.courtroom_or_link || "");
      setScheduleNext(true);
    }
  }, [entry, matter]);

  if (!entry || !matter) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await logCourtOutcome({
        diaryId: entry.id,
        status,
        outcome_notes: outcomeNotes.trim(),
        next_stage:
          advanceStage && advanceStage !== matter.stage
            ? advanceStage
            : undefined,
        next_appearance:
          scheduleNext && nextDate
            ? {
                event_type: nextType,
                event_date: nextDate,
                courtroom_or_link: nextCourtroom,
              }
            : undefined,
      });

      pushToast({
        kind: "success",
        title: "Court Outcome Logged",
        description: scheduleNext
          ? `Next ${nextType} scheduled with auto B/U on ${formatNairobiDate(
              computeBringUpDate(nextDate, nextType)
            )}.`
          : `Outcome saved for ${matter.matter_ref}.`,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 backdrop-blur-sm p-4">
      <div className="bg-paper border border-stone-border rounded-xl shadow-2xl w-full max-w-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-border bg-parchment">
          <div>
            <h3 className="font-serif text-lg font-semibold text-ink">
              Log Court Outcome & Next Date
            </h3>
            <p className="text-xs text-ink-muted">
              {matter.matter_ref} — {matter.case_number || matter.title}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-ink-muted hover:text-ink hover:bg-linen"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
                Appearance Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as DiaryStatus)}
                className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm focus:outline-none focus:border-forest"
              >
                <option value="Completed">Completed</option>
                <option value="Adjourned">Adjourned</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
                Update Matter Stage
              </label>
              <select
                value={advanceStage}
                onChange={(e) => setAdvanceStage(e.target.value as MatterStage)}
                className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm focus:outline-none focus:border-forest"
              >
                {MATTER_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
              Coram / Court Outcome & Directions *
            </label>
            <textarea
              required
              rows={3}
              value={outcomeNotes}
              onChange={(e) => setOutcomeNotes(e.target.value)}
              placeholder="e.g. Coram: Hon. Justice Mabeya. PW1 testified and stood down. Defence to cross-examine on next date."
              className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm focus:outline-none focus:border-forest"
            />
          </div>

          <div className="rounded-xl border border-stone-border bg-parchment/80 p-4 space-y-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={scheduleNext}
                onChange={(e) => setScheduleNext(e.target.checked)}
                className="rounded border-stone-border text-forest focus:ring-forest"
              />
              <CalendarPlus className="w-4 h-4 text-forest" />
              <span className="text-sm font-semibold text-ink">
                Schedule Next Court Date (Auto-creates B/U 3 days prior)
              </span>
            </label>

            {scheduleNext ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">
                    Event Type
                  </label>
                  <select
                    value={nextType}
                    onChange={(e) =>
                      setNextType(e.target.value as DiaryEventType)
                    }
                    className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm"
                  >
                    {DIARY_EVENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">
                    Next Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    value={nextDate}
                    onChange={(e) => setNextDate(e.target.value)}
                    className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-ink-muted mb-1">
                    Courtroom / Judiciary Meet Link
                  </label>
                  <input
                    type="text"
                    value={nextCourtroom}
                    onChange={(e) => setNextCourtroom(e.target.value)}
                    placeholder="Courtroom or virtual link"
                    className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm"
                  />
                </div>
                <p className="sm:col-span-2 text-xs text-gold font-medium">
                  Auto Bring-Up (B/U) reminder will be set for{" "}
                  {formatNairobiDate(computeBringUpDate(nextDate, nextType))}.
                </p>
              </div>
            ) : null}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-stone-border text-sm font-medium text-ink-muted hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-forest text-parchment text-sm font-semibold hover:bg-forest-hover"
            >
              <CheckCircle2 className="w-4 h-4" />
              Save Court Outcome
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
