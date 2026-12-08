"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Kanban,
  List,
  Search,
  Sparkles,
  CalendarClock,
  ArrowRight,
  ChevronRight,
} from "lucide-react";
import { useWakiliStore } from "@/context/WakiliStoreContext";
import { useToast } from "@/components/ToastProvider";
import {
  computeMatterLedgerSummary,
  formatKES,
  formatNairobiDate,
  MATTER_STAGES,
  PRACTICE_AREAS,
} from "@/lib/legal-utils";
import { PdfIntakeModal } from "@/components/PdfIntakeModal";
import { MatterStage, PracticeArea } from "@/types/wakili";

export default function MattersPipelinePage() {
  const { state, updateMatterStage } = useWakiliStore();
  const { pushToast } = useToast();

  const [viewMode, setViewMode] = useState<"kanban" | "list">("kanban");
  const [searchQuery, setSearchQuery] = useState("");
  const [areaFilter, setAreaFilter] = useState<PracticeArea | "ALL">("ALL");
  const [stageFilter, setStageFilter] = useState<MatterStage | "ALL">("ALL");
  const [intakeOpen, setIntakeOpen] = useState(false);

  const filteredMatters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.matters.filter((m) => {
      if (areaFilter !== "ALL" && m.practice_area !== areaFilter) return false;
      if (stageFilter !== "ALL" && m.stage !== stageFilter) return false;
      if (!q) return true;
      const client = state.contacts.find((c) => c.id === m.client_id);
      return (
        m.title.toLowerCase().includes(q) ||
        m.matter_ref.toLowerCase().includes(q) ||
        m.case_number.toLowerCase().includes(q) ||
        m.court_station.toLowerCase().includes(q) ||
        (client?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [state.matters, state.contacts, searchQuery, areaFilter, stageFilter]);

  const getNextCourt = (matterId: string) => {
    return state.courtDiary
      .filter((d) => d.matter_id === matterId && d.status === "Scheduled")
      .sort(
        (a, b) =>
          new Date(a.event_date).getTime() - new Date(b.event_date).getTime()
      )[0];
  };

  const handleStageAdvance = async (
    matterId: string,
    currentStage: MatterStage
  ) => {
    const idx = MATTER_STAGES.indexOf(currentStage);
    if (idx < 0 || idx >= MATTER_STAGES.length - 1) return;
    const next = MATTER_STAGES[idx + 1];
    await updateMatterStage(matterId, next);
    pushToast({
      kind: "success",
      title: `Stage Updated to ${next}`,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-stone-border">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
            Practice Pipeline
          </p>
          <h1 className="font-serif text-3xl font-bold text-ink mt-1">
            Matters & Case Files
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Track Litigation, Conveyancing, Commercial, Family, and Employment files from Intake to Judgment.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex rounded-lg border border-stone-border bg-paper p-0.5">
            <button
              onClick={() => setViewMode("kanban")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                viewMode === "kanban"
                  ? "bg-forest text-parchment"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <Kanban className="w-3.5 h-3.5" />
              Stage Tracker
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                viewMode === "list"
                  ? "bg-forest text-parchment"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              <List className="w-3.5 h-3.5" />
              List View
            </button>
          </div>

          <button
            onClick={() => setIntakeOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-forest text-parchment px-4 py-2 text-sm font-semibold hover:bg-forest-hover transition"
          >
            <Sparkles className="w-4 h-4 text-gold-bright" />
            + New Matter from PDF
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by case number (e.g. HCCOMM), client, title, or station..."
            className="w-full rounded-lg border border-stone-border bg-paper pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-forest"
          />
        </div>

        <select
          value={areaFilter}
          onChange={(e) =>
            setAreaFilter(e.target.value as PracticeArea | "ALL")
          }
          className="rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm"
        >
          <option value="ALL">All Practice Areas</option>
          {PRACTICE_AREAS.map((area) => (
            <option key={area} value={area}>
              {area}
            </option>
          ))}
        </select>

        <select
          value={stageFilter}
          onChange={(e) =>
            setStageFilter(e.target.value as MatterStage | "ALL")
          }
          className="rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm"
        >
          <option value="ALL">All Stages</option>
          {MATTER_STAGES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {/* Kanban Stage Tracker */}
      {viewMode === "kanban" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {MATTER_STAGES.filter(
            (st) => stageFilter === "ALL" || st === stageFilter
          ).map((stage) => {
            const stageMatters = filteredMatters.filter(
              (m) => m.stage === stage
            );
            return (
              <div
                key={stage}
                className="rounded-xl border border-stone-border bg-parchment/70 flex flex-col"
              >
                <div className="flex items-center justify-between px-4 py-3 border-b border-stone-border bg-paper rounded-t-xl">
                  <h2 className="font-serif text-base font-semibold text-ink">
                    {stage}
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-linen text-ink tabular-nums">
                    {stageMatters.length}
                  </span>
                </div>

                <div className="p-3 space-y-3 flex-1">
                  {stageMatters.length === 0 ? (
                    <p className="text-xs text-ink-muted text-center py-6">
                      No matters in {stage}.
                    </p>
                  ) : (
                    stageMatters.map((matter) => {
                      const client = state.contacts.find(
                        (c) => c.id === matter.client_id
                      );
                      const advocate = state.users.find(
                        (u) => u.id === matter.assigned_advocate_id
                      );
                      const nextEvent = getNextCourt(matter.id);
                      const ledgerSummary = computeMatterLedgerSummary(
                        state.ledgerEntries.filter(
                          (e) => e.matter_id === matter.id
                        )
                      );

                      return (
                        <div
                          key={matter.id}
                          className="rounded-lg border border-stone-border bg-paper p-3.5 space-y-2.5 hover:border-forest/50 transition shadow-sm"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-mono font-semibold text-forest">
                              {matter.matter_ref}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-linen text-ink font-medium">
                              {matter.practice_area}
                            </span>
                          </div>

                          <Link
                            href={`/matters/${matter.id}`}
                            className="font-serif text-sm font-semibold text-ink hover:text-forest block leading-snug"
                          >
                            {matter.title}
                          </Link>

                          <div className="text-xs text-ink-muted space-y-0.5">
                            <p className="truncate">
                              <strong>Client:</strong> {client?.name || "—"}
                            </p>
                            <p className="truncate font-mono text-[11px]">
                              {matter.case_number || "Pending Number"} ·{" "}
                              {matter.court_station}
                            </p>
                            <p className="truncate">
                              <strong>Advocate:</strong>{" "}
                              {advocate?.full_name || "Unassigned"}
                            </p>
                          </div>

                          {nextEvent ? (
                            <div className="flex items-center gap-1.5 text-[11px] text-gold font-semibold bg-gold-tint/70 px-2.5 py-1 rounded">
                              <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">
                                {nextEvent.event_type}:{" "}
                                {formatNairobiDate(nextEvent.event_date)}
                              </span>
                            </div>
                          ) : null}

                          <div className="flex items-center justify-between pt-2 border-t border-stone-border text-[11px]">
                            <div className="flex items-center gap-2 tabular-nums">
                              <span className="text-forest font-semibold">
                                Trust: {formatKES(ledgerSummary.trustBalance)}
                              </span>
                              {ledgerSummary.unpaidFees > 0 ? (
                                <span className="text-red-800 font-semibold">
                                  Due: {formatKES(ledgerSummary.unpaidFees)}
                                </span>
                              ) : null}
                            </div>

                            <div className="flex items-center gap-1.5">
                              {stage !== "Closed" ? (
                                <button
                                  onClick={() =>
                                    handleStageAdvance(matter.id, matter.stage)
                                  }
                                  title="Advance to next stage"
                                  className="px-2 py-1 rounded border border-stone-border hover:border-forest hover:text-forest font-medium inline-flex items-center gap-0.5"
                                >
                                  Next <ChevronRight className="w-3 h-3" />
                                </button>
                              ) : null}
                              <Link
                                href={`/matters/${matter.id}`}
                                className="px-2 py-1 rounded bg-ink text-parchment font-medium hover:bg-forest"
                              >
                                Open
                              </Link>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Dense Table View */
        <div className="rounded-xl border border-stone-border bg-paper overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-stone-border text-[11px] font-semibold uppercase tracking-wider text-ink-muted bg-parchment/70">
                  <th className="py-3 px-4">Matter Ref / Case No</th>
                  <th className="py-3 px-4">Title & Station</th>
                  <th className="py-3 px-4">Area & Stage</th>
                  <th className="py-3 px-4">Advocate</th>
                  <th className="py-3 px-4 text-right">Trust / Unpaid</th>
                  <th className="py-3 px-4 text-right">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-border text-sm">
                {filteredMatters.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-10 text-center text-ink-muted"
                    >
                      No matters match your filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredMatters.map((matter) => {
                    const advocate = state.users.find(
                      (u) => u.id === matter.assigned_advocate_id
                    );
                    const summary = computeMatterLedgerSummary(
                      state.ledgerEntries.filter(
                        (e) => e.matter_id === matter.id
                      )
                    );
                    return (
                      <tr key={matter.id} className="hover:bg-parchment/50">
                        <td className="py-3.5 px-4 font-mono text-xs">
                          <span className="font-semibold text-forest block">
                            {matter.matter_ref}
                          </span>
                          <span className="text-ink-muted">
                            {matter.case_number}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <Link
                            href={`/matters/${matter.id}`}
                            className="font-semibold text-ink hover:text-forest block"
                          >
                            {matter.title}
                          </Link>
                          <span className="text-xs text-ink-muted">
                            {matter.court_station}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="text-xs font-medium text-ink block">
                            {matter.practice_area}
                          </span>
                          <span className="inline-block mt-0.5 px-2 py-0.5 rounded bg-forest-tint text-forest text-[11px] font-semibold">
                            {matter.stage}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-ink-muted">
                          {advocate?.full_name || "Unassigned"}
                        </td>
                        <td className="py-3.5 px-4 text-right text-xs tabular-nums">
                          <span className="block font-semibold text-forest">
                            {formatKES(summary.trustBalance)}
                          </span>
                          <span className="block text-red-900">
                            Due: {formatKES(summary.unpaidFees)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <Link
                            href={`/matters/${matter.id}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-ink text-parchment text-xs font-semibold hover:bg-forest"
                          >
                            Workspace <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <PdfIntakeModal open={intakeOpen} onClose={() => setIntakeOpen(false)} />
    </div>
  );
}
