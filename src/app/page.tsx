"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  BellRing,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  Gavel,
  Landmark,
  Plus,
  Sparkles,
  Video,
  ArrowRight,
  RotateCcw,
} from "lucide-react";
import { useWakiliStore } from "@/context/WakiliStoreContext";
import { useToast } from "@/components/ToastProvider";
import {
  computeMatterLedgerSummary,
  extractVirtualLink,
  formatKES,
  formatNairobiDate,
  formatNairobiDateTime,
  getNairobiDateString,
} from "@/lib/legal-utils";
import { PdfIntakeModal } from "@/components/PdfIntakeModal";
import { LogOutcomeModal } from "@/components/LogOutcomeModal";
import { LedgerEntryModal } from "@/components/LedgerEntryModal";
import { CourtDiaryEntry } from "@/types/wakili";

export default function CommandDashboardPage() {
  const { state, loading, toggleBringUpDone, resetDemoData } = useWakiliStore();
  const { pushToast } = useToast();

  const [intakeOpen, setIntakeOpen] = useState(false);
  const [outcomeEntry, setOutcomeEntry] = useState<CourtDiaryEntry | null>(
    null
  );
  const [ledgerModal, setLedgerModal] = useState<{
    open: boolean;
    matterId?: string;
    accountType?: "OFFICE" | "CLIENT_TRUST";
    entryType?: "PAYMENT" | "FEE_NOTE" | "DEPOSIT" | "DISBURSEMENT";
  }>({ open: false });

  const todayYmd = useMemo(() => getNairobiDateString(new Date()), []);

  const todaysCauseList = useMemo(() => {
    return state.courtDiary
      .filter(
        (d) =>
          getNairobiDateString(d.event_date) === todayYmd &&
          d.status === "Scheduled"
      )
      .sort(
        (a, b) =>
          new Date(a.event_date).getTime() - new Date(b.event_date).getTime()
      );
  }, [state.courtDiary, todayYmd]);

  const upcomingBringUps = useMemo(() => {
    const horizon = new Date();
    horizon.setDate(horizon.getDate() + 5);
    const horizonYmd = getNairobiDateString(horizon);

    return state.courtDiary
      .filter(
        (d) =>
          d.status === "Scheduled" &&
          !d.bring_up_done &&
          d.bring_up_date <= horizonYmd
      )
      .sort((a, b) => a.bring_up_date.localeCompare(b.bring_up_date));
  }, [state.courtDiary]);

  const financialStats = useMemo(() => {
    let totalUnpaidFees = 0;
    let totalTrustHeld = 0;
    const unpaidMatters: Array<{
      matterId: string;
      matterRef: string;
      title: string;
      clientName: string;
      unpaidFees: number;
      trustBalance: number;
    }> = [];

    for (const matter of state.matters) {
      const entries = state.ledgerEntries.filter(
        (e) => e.matter_id === matter.id
      );
      const summary = computeMatterLedgerSummary(entries);
      totalUnpaidFees += summary.unpaidFees;
      totalTrustHeld += summary.trustBalance;

      if (summary.unpaidFees > 0) {
        const client = state.contacts.find((c) => c.id === matter.client_id);
        unpaidMatters.push({
          matterId: matter.id,
          matterRef: matter.matter_ref,
          title: matter.title,
          clientName: client?.name || "Client",
          unpaidFees: summary.unpaidFees,
          trustBalance: summary.trustBalance,
        });
      }
    }

    return {
      totalUnpaidFees,
      totalTrustHeld,
      unpaidMatters: unpaidMatters.sort((a, b) => b.unpaidFees - a.unpaidFees),
    };
  }, [state.matters, state.ledgerEntries, state.contacts]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-20 rounded-xl bg-linen" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-linen" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-stone-border">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
            Chambers Command Desk · {formatNairobiDate(todayYmd)}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-ink mt-1 tracking-tight">
            {state.firm.name}
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Cause list, 3-day Bring-Up (B/U) alerts, and LSK Dual Ledger overview.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setIntakeOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-forest text-parchment px-4 py-2.5 text-sm font-semibold hover:bg-forest-hover transition shadow-sm"
          >
            <Sparkles className="w-4 h-4 text-gold-bright" />
            + New Matter from PDF
          </button>
          <button
            onClick={() =>
              setLedgerModal({
                open: true,
                accountType: "OFFICE",
                entryType: "FEE_NOTE",
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-border bg-paper px-3.5 py-2.5 text-sm font-semibold text-ink hover:border-ink transition"
          >
            <Plus className="w-4 h-4" />
            Fee Note / Trust
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-stone-border bg-paper p-5">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Today&apos;s Cause List
            </span>
            <Gavel className="w-4 h-4 text-forest" />
          </div>
          <p className="font-serif text-3xl font-bold text-ink mt-2 tabular-nums">
            {todaysCauseList.length}
          </p>
          <p className="text-xs text-ink-muted mt-1">
            Scheduled court / registry appearances today
          </p>
        </div>

        <div className="rounded-xl border border-stone-border bg-paper p-5">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Bring-Up (B/U) Alerts
            </span>
            <BellRing className="w-4 h-4 text-gold" />
          </div>
          <p className="font-serif text-3xl font-bold text-ink mt-2 tabular-nums">
            {upcomingBringUps.length}
          </p>
          <p className="text-xs text-ink-muted mt-1">
            Files due for 3-day pre-court review
          </p>
        </div>

        <div className="rounded-xl border border-stone-border bg-paper p-5">
          <div className="flex items-center justify-between text-ink-muted">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Unpaid Fee Notes
            </span>
            <Briefcase className="w-4 h-4 text-ink" />
          </div>
          <p className="font-serif text-2xl sm:text-3xl font-bold text-ink mt-2 tabular-nums">
            {formatKES(financialStats.totalUnpaidFees)}
          </p>
          <p className="text-xs text-ink-muted mt-1">
            Across {financialStats.unpaidMatters.length} active client files
          </p>
        </div>

        <div className="rounded-xl border border-forest/25 bg-forest-tint/45 p-5">
          <div className="flex items-center justify-between text-forest">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Client Trust Held
            </span>
            <Landmark className="w-4 h-4 text-forest" />
          </div>
          <p className="font-serif text-2xl sm:text-3xl font-bold text-forest mt-2 tabular-nums">
            {formatKES(financialStats.totalTrustHeld)}
          </p>
          <p className="text-xs text-forest/80 mt-1">
            Segregated LSK Client Trust Trust balance
          </p>
        </div>
      </div>

      {/* Main Split: Cause List + Bring-Up Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Court Cause List */}
        <section className="lg:col-span-2 rounded-xl border border-stone-border bg-paper overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-stone-border bg-parchment/70">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-forest" />
              <h2 className="font-serif text-lg font-semibold text-ink">
                Today&apos;s Court Cause List
              </h2>
            </div>
            <Link
              href="/diary"
              className="text-xs font-semibold text-forest hover:underline inline-flex items-center gap-1"
            >
              Full Diary <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {todaysCauseList.length === 0 ? (
            <div className="p-8 text-center text-sm text-ink-muted">
              No court appearances scheduled for today. Check upcoming entries in{" "}
              <Link href="/diary" className="text-forest font-semibold underline">
                Court Diary
              </Link>
              .
            </div>
          ) : (
            <div className="divide-y divide-stone-border">
              {todaysCauseList.map((entry) => {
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
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-parchment/50 transition"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider bg-forest text-parchment">
                          {entry.event_type}
                        </span>
                        <span className="text-xs font-semibold text-gold tabular-nums">
                          {formatNairobiDateTime(entry.event_date)}
                        </span>
                        {matter ? (
                          <span className="text-xs font-mono text-ink-muted">
                            {matter.case_number}
                          </span>
                        ) : null}
                      </div>

                      <Link
                        href={matter ? `/matters/${matter.id}` : "/matters"}
                        className="font-serif text-base font-semibold text-ink hover:text-forest block"
                      >
                        {matter?.title || "Matter File"}
                      </Link>

                      <p className="text-xs text-ink-muted">
                        {matter?.court_station} ·{" "}
                        <span className="font-medium text-ink">
                          {advocate?.full_name || "Unassigned"}
                        </span>
                      </p>

                      {entry.outcome_notes ? (
                        <p className="text-xs text-ink-muted italic">
                          &ldquo;{entry.outcome_notes}&rdquo;
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap sm:flex-col items-stretch sm:items-end gap-2 shrink-0">
                      <button
                        onClick={() => setOutcomeEntry(entry)}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-ink text-parchment text-xs font-semibold hover:bg-forest transition"
                      >
                        <Gavel className="w-3.5 h-3.5" />
                        Log Outcome & Next Date
                      </button>
                      {virtualUrl ? (
                        <a
                          href={virtualUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-forest/30 bg-forest-tint text-forest text-xs font-semibold hover:bg-forest hover:text-parchment transition"
                        >
                          <Video className="w-3.5 h-3.5" />
                          Join Virtual Court
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Upcoming Bring-Up (B/U) Alerts */}
        <section className="rounded-xl border border-stone-border bg-paper overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-stone-border bg-gold-tint/60">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-gold" />
              <h2 className="font-serif text-lg font-semibold text-ink">
                Bring-Up (B/U) Queue
              </h2>
            </div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-gold">
              3 Days Prior
            </span>
          </div>

          {upcomingBringUps.length === 0 ? (
            <div className="p-6 text-center text-sm text-ink-muted">
              All upcoming Bring-Up file reviews are completed.
            </div>
          ) : (
            <div className="divide-y divide-stone-border flex-1">
              {upcomingBringUps.map((entry) => {
                const matter = state.matters.find(
                  (m) => m.id === entry.matter_id
                );
                const overdue = entry.bring_up_date <= todayYmd;

                return (
                  <div key={entry.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded ${
                          overdue
                            ? "bg-red-100 text-red-900"
                            : "bg-gold-tint text-gold"
                        }`}
                      >
                        B/U: {formatNairobiDate(entry.bring_up_date)}
                      </span>
                      <button
                        onClick={async () => {
                          await toggleBringUpDone(entry.id);
                          pushToast({
                            kind: "success",
                            title: "Bring-Up Marked Ready",
                            description: `${
                              matter?.matter_ref || "File"
                            } prepared for ${entry.event_type}.`,
                          });
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-forest hover:underline"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Mark Ready
                      </button>
                    </div>
                    <Link
                      href={matter ? `/matters/${matter.id}` : "/diary"}
                      className="text-sm font-semibold text-ink hover:text-forest block"
                    >
                      {matter?.title || "Matter"}
                    </Link>
                    <p className="text-xs text-ink-muted">
                      For <strong>{entry.event_type}</strong> on{" "}
                      {formatNairobiDate(entry.event_date)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Unpaid Fee Notes & Dual Ledger Snapshot */}
      <section className="rounded-xl border border-stone-border bg-paper overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-4 border-b border-stone-border bg-parchment/70">
          <div>
            <h2 className="font-serif text-lg font-semibold text-ink">
              Unpaid Fee Notes & Matter Trust Standing (KES)
            </h2>
            <p className="text-xs text-ink-muted">
              Outstanding Office Fee Notes alongside segregated Client Trust balances.
            </p>
          </div>
          <Link
            href="/billing"
            className="text-xs font-semibold text-forest hover:underline inline-flex items-center gap-1"
          >
            Open Billing & Trust Ledger <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-stone-border text-[11px] font-semibold uppercase tracking-wider text-ink-muted bg-parchment/40">
                <th className="py-3 px-5">Matter Ref & Title</th>
                <th className="py-3 px-4">Client</th>
                <th className="py-3 px-4 text-right">Unpaid Office Fees</th>
                <th className="py-3 px-4 text-right">Client Trust Held</th>
                <th className="py-3 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-border text-sm">
              {financialStats.unpaidMatters.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 text-center text-ink-muted text-sm"
                  >
                    No unpaid Fee Notes outstanding.
                  </td>
                </tr>
              ) : (
                financialStats.unpaidMatters.map((row) => (
                  <tr key={row.matterId} className="hover:bg-parchment/50">
                    <td className="py-3.5 px-5">
                      <Link
                        href={`/matters/${row.matterId}`}
                        className="font-semibold text-ink hover:text-forest block"
                      >
                        {row.title}
                      </Link>
                      <span className="text-xs font-mono text-ink-muted">
                        {row.matterRef}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-ink-muted">
                      {row.clientName}
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-red-900 tabular-nums">
                      {formatKES(row.unpaidFees)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-forest tabular-nums">
                      {formatKES(row.trustBalance)}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        onClick={() =>
                          setLedgerModal({
                            open: true,
                            matterId: row.matterId,
                            accountType: "OFFICE",
                            entryType: "PAYMENT",
                          })
                        }
                        className="px-3 py-1.5 rounded-lg border border-stone-border bg-paper text-xs font-semibold hover:border-forest hover:text-forest transition"
                      >
                        Log Payment
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Subtle Sandbox Footer Action */}
      <div className="flex items-center justify-between text-xs text-ink-muted pt-2">
        <span>
          WakiliGO CRM · Advocates Act (Cap 16) Dual-Account Compliant
        </span>
        <button
          onClick={() => {
            resetDemoData();
            pushToast({
              kind: "info",
              title: "Seeded Kenyan Legal Data Restored",
              description: "Demo workspace reset to initial sample files.",
            });
          }}
          className="inline-flex items-center gap-1 hover:text-ink underline"
        >
          <RotateCcw className="w-3 h-3" />
          Reset Sample Data
        </button>
      </div>

      <PdfIntakeModal open={intakeOpen} onClose={() => setIntakeOpen(false)} />
      <LogOutcomeModal
        entry={outcomeEntry}
        onClose={() => setOutcomeEntry(null)}
      />
      <LedgerEntryModal
        open={ledgerModal.open}
        onClose={() => setLedgerModal({ open: false })}
        defaultMatterId={ledgerModal.matterId}
        defaultAccountType={ledgerModal.accountType}
        defaultEntryType={ledgerModal.entryType}
      />
    </div>
  );
}
