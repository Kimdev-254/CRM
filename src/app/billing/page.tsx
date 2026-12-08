"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Download,
  Landmark,
  Plus,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { useWakiliStore } from "@/context/WakiliStoreContext";
import { useToast } from "@/components/ToastProvider";
import {
  computeMatterLedgerSummary,
  formatKES,
  formatNairobiDate,
} from "@/lib/legal-utils";
import { LedgerEntryModal } from "@/components/LedgerEntryModal";
import { Matter } from "@/types/wakili";

export default function BillingTrustLedgerPage() {
  const { state } = useWakiliStore();
  const { pushToast } = useToast();

  const [modalState, setModalState] = useState<{
    open: boolean;
    matterId?: string;
    accountType?: "OFFICE" | "CLIENT_TRUST";
    entryType?: "DEPOSIT" | "FEE_NOTE" | "DISBURSEMENT" | "PAYMENT";
  }>({ open: false });

  const [generatingForId, setGeneratingForId] = useState<string | null>(null);

  const matterBreakdowns = useMemo(() => {
    return state.matters.map((matter) => {
      const entries = state.ledgerEntries.filter(
        (e) => e.matter_id === matter.id
      );
      const summary = computeMatterLedgerSummary(entries);
      const client = state.contacts.find((c) => c.id === matter.client_id);
      return { matter, client, entries, summary };
    });
  }, [state.matters, state.ledgerEntries, state.contacts]);

  const totals = useMemo(() => {
    return matterBreakdowns.reduce(
      (acc, row) => ({
        officeBilled: acc.officeBilled + row.summary.officeFeeNotes,
        officeCollected: acc.officeCollected + row.summary.officePayments,
        unpaidFees: acc.unpaidFees + row.summary.unpaidFees,
        trustHeld: acc.trustHeld + row.summary.trustBalance,
      }),
      { officeBilled: 0, officeCollected: 0, unpaidFees: 0, trustHeld: 0 }
    );
  }, [matterBreakdowns]);

  const handleDownloadPdf = async (matter: Matter) => {
    setGeneratingForId(matter.id);
    try {
      const client = state.contacts.find((c) => c.id === matter.client_id);
      const entries = state.ledgerEntries.filter(
        (e) => e.matter_id === matter.id
      );
      const res = await fetch("/api/fee-note-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firm: state.firm,
          matter,
          client,
          entries,
          includeVat: true,
        }),
      });
      if (!res.ok) throw new Error("Failed");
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
        title: `Fee Note PDF Ready (${matter.matter_ref})`,
      });
    } catch {
      pushToast({ kind: "error", title: "Could not export Fee Note PDF" });
    } finally {
      setGeneratingForId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-stone-border">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
            LSK Advocates Accounts Rules
          </p>
          <h1 className="font-serif text-3xl font-bold text-ink mt-1">
            Billing & Client Trust Dual Ledger
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Strict segregation of Firm Office Fees vs. Client Trust Accounts in KES. Trust disbursements are hard-capped at each client&apos;s balance.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() =>
              setModalState({
                open: true,
                accountType: "OFFICE",
                entryType: "FEE_NOTE",
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-ink text-parchment px-4 py-2.5 text-sm font-semibold hover:bg-forest transition"
          >
            <Plus className="w-4 h-4" />
            1-Click Fee Note
          </button>
          <button
            onClick={() =>
              setModalState({
                open: true,
                accountType: "CLIENT_TRUST",
                entryType: "DEPOSIT",
              })
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-forest text-parchment px-4 py-2.5 text-sm font-semibold hover:bg-forest-hover transition"
          >
            <Landmark className="w-4 h-4" />
            Log Trust Deposit / Disb.
          </button>
        </div>
      </div>

      {/* Split Summary: Office Revenue vs Client Trust */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-stone-border bg-paper p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wallet className="w-5 h-5 text-ink" />
              <h2 className="font-serif text-xl font-semibold text-ink">
                Firm Office Account
              </h2>
            </div>
            <span className="text-xs font-semibold text-ink-muted">
              Fee Notes & Retainers
            </span>
          </div>
          <div className="grid grid-cols-3 gap-3 tabular-nums">
            <div className="rounded-lg bg-parchment p-3.5 border border-stone-border">
              <span className="text-xs text-ink-muted block">Total Billed</span>
              <span className="text-lg font-bold text-ink">
                {formatKES(totals.officeBilled)}
              </span>
            </div>
            <div className="rounded-lg bg-parchment p-3.5 border border-stone-border">
              <span className="text-xs text-ink-muted block">Collected</span>
              <span className="text-lg font-bold text-forest">
                {formatKES(totals.officeCollected)}
              </span>
            </div>
            <div className="rounded-lg bg-red-50 p-3.5 border border-red-200">
              <span className="text-xs text-red-800 block">Unpaid Fees</span>
              <span className="text-lg font-bold text-red-900">
                {formatKES(totals.unpaidFees)}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-forest/30 bg-forest-tint/40 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-forest" />
              <h2 className="font-serif text-xl font-semibold text-ink">
                Client Trust Account
              </h2>
            </div>
            <span className="text-xs font-semibold text-forest">
              Zero-Overdraft Guard Active
            </span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-paper p-4 border border-forest/20">
            <div>
              <span className="text-xs text-ink-muted block">
                Aggregate Segregated Trust Held
              </span>
              <span className="font-serif text-2xl sm:text-3xl font-bold text-forest tabular-nums">
                {formatKES(totals.trustHeld)}
              </span>
            </div>
            <button
              onClick={() =>
                setModalState({
                  open: true,
                  accountType: "CLIENT_TRUST",
                  entryType: "DISBURSEMENT",
                })
              }
              className="px-3.5 py-2 rounded-lg border border-forest text-forest text-xs font-semibold hover:bg-forest hover:text-parchment transition"
            >
              Pay Trust Disbursement
            </button>
          </div>
        </div>
      </div>

      {/* Per-Matter Dual Ledger Table */}
      <div className="rounded-xl border border-stone-border bg-paper overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-border bg-parchment/70">
          <h2 className="font-serif text-lg font-semibold text-ink">
            Matter-by-Matter Account Standing
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-stone-border text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                <th className="py-3 px-5">Matter & Client</th>
                <th className="py-3 px-4 text-right">Office Billed</th>
                <th className="py-3 px-4 text-right">Unpaid Fees</th>
                <th className="py-3 px-4 text-right">Trust Balance</th>
                <th className="py-3 px-5 text-right">Quick Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-border text-sm">
              {matterBreakdowns.map(({ matter, client, summary }) => (
                <tr key={matter.id} className="hover:bg-parchment/50">
                  <td className="py-3.5 px-5">
                    <Link
                      href={`/matters/${matter.id}`}
                      className="font-semibold text-ink hover:text-forest block"
                    >
                      {matter.title}
                    </Link>
                    <span className="text-xs text-ink-muted">
                      <span className="font-mono">{matter.matter_ref}</span> ·{" "}
                      {client?.name || "Client"}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right tabular-nums text-ink-muted">
                    {formatKES(summary.officeFeeNotes)}
                  </td>
                  <td className="py-3.5 px-4 text-right tabular-nums font-semibold text-red-900">
                    {formatKES(summary.unpaidFees)}
                  </td>
                  <td className="py-3.5 px-4 text-right tabular-nums font-bold text-forest">
                    {formatKES(summary.trustBalance)}
                  </td>
                  <td className="py-3.5 px-5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        onClick={() =>
                          setModalState({
                            open: true,
                            matterId: matter.id,
                            accountType: "OFFICE",
                            entryType: "FEE_NOTE",
                          })
                        }
                        className="px-2.5 py-1 rounded border border-stone-border text-xs font-semibold hover:border-ink"
                      >
                        + Fee Note
                      </button>
                      <button
                        onClick={() =>
                          setModalState({
                            open: true,
                            matterId: matter.id,
                            accountType: "OFFICE",
                            entryType: "PAYMENT",
                          })
                        }
                        className="px-2.5 py-1 rounded border border-stone-border text-xs font-semibold hover:border-forest hover:text-forest"
                      >
                        + Payment
                      </button>
                      <button
                        onClick={() => handleDownloadPdf(matter)}
                        disabled={generatingForId === matter.id}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-forest text-parchment text-xs font-semibold hover:bg-forest-hover"
                      >
                        <Download className="w-3 h-3" />
                        PDF
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="rounded-xl border border-stone-border bg-paper overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-border bg-parchment/70">
          <h2 className="font-serif text-lg font-semibold text-ink">
            Recent Ledger Journal (M-Pesa / EFT / Cheque)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-stone-border text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                <th className="py-2.5 px-5">Date</th>
                <th className="py-2.5 px-4">Matter</th>
                <th className="py-2.5 px-4">Account & Type</th>
                <th className="py-2.5 px-4">Channel & Ref</th>
                <th className="py-2.5 px-5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-border text-xs">
              {state.ledgerEntries.slice(0, 15).map((entry) => {
                const matter = state.matters.find(
                  (m) => m.id === entry.matter_id
                );
                return (
                  <tr key={entry.id} className="hover:bg-parchment/50">
                    <td className="py-3 px-5 text-ink-muted tabular-nums">
                      {formatNairobiDate(entry.created_at)}
                    </td>
                    <td className="py-3 px-4 font-medium text-ink">
                      {matter?.matter_ref || "—"}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded font-bold mr-1.5 ${
                          entry.account_type === "CLIENT_TRUST"
                            ? "bg-forest-tint text-forest"
                            : "bg-linen text-ink"
                        }`}
                      >
                        {entry.account_type === "CLIENT_TRUST"
                          ? "TRUST"
                          : "OFFICE"}
                      </span>
                      <span className="font-semibold">{entry.entry_type}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono text-ink-muted">
                        {entry.payment_method} · {entry.reference_code}
                      </span>
                      <span className="block text-ink">{entry.description}</span>
                    </td>
                    <td className="py-3 px-5 text-right font-bold tabular-nums">
                      {formatKES(entry.amount_kes, true)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <LedgerEntryModal
        open={modalState.open}
        onClose={() => setModalState({ open: false })}
        defaultMatterId={modalState.matterId}
        defaultAccountType={modalState.accountType}
        defaultEntryType={modalState.entryType}
      />
    </div>
  );
}
