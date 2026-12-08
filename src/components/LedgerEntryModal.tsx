"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ShieldCheck, X } from "lucide-react";
import { useWakiliStore } from "@/context/WakiliStoreContext";
import { useToast } from "@/components/ToastProvider";
import {
  computeMatterLedgerSummary,
  formatKES,
  validateLedgerEntry,
} from "@/lib/legal-utils";
import {
  LedgerAccountType,
  LedgerEntryType,
  PaymentMethod,
} from "@/types/wakili";

interface LedgerEntryModalProps {
  open: boolean;
  onClose: () => void;
  defaultMatterId?: string;
  defaultAccountType?: LedgerAccountType;
  defaultEntryType?: LedgerEntryType;
}

export function LedgerEntryModal({
  open,
  onClose,
  defaultMatterId,
  defaultAccountType = "OFFICE",
  defaultEntryType = "FEE_NOTE",
}: LedgerEntryModalProps) {
  const { state, addLedgerEntry } = useWakiliStore();
  const { pushToast } = useToast();

  const [matterId, setMatterId] = useState(
    defaultMatterId || state.matters[0]?.id || ""
  );
  const [accountType, setAccountType] =
    useState<LedgerAccountType>(defaultAccountType);
  const [entryType, setEntryType] = useState<LedgerEntryType>(defaultEntryType);
  const [amountKes, setAmountKes] = useState<string>("25000");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("MPESA");
  const [referenceCode, setReferenceCode] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      if (defaultMatterId) setMatterId(defaultMatterId);
      setAccountType(defaultAccountType);
      setEntryType(defaultEntryType);
    }
  }, [open, defaultMatterId, defaultAccountType, defaultEntryType]);

  const matterEntries = useMemo(
    () => state.ledgerEntries.filter((e) => e.matter_id === matterId),
    [state.ledgerEntries, matterId]
  );
  const summary = useMemo(
    () => computeMatterLedgerSummary(matterEntries),
    [matterEntries]
  );

  const parsedAmount = Number(amountKes) || 0;
  const liveValidation = useMemo(
    () =>
      validateLedgerEntry(
        {
          firm_id: state.firm.id,
          matter_id: matterId,
          account_type: accountType,
          entry_type: entryType,
          amount_kes: parsedAmount,
          payment_method: paymentMethod,
          reference_code: referenceCode,
          description,
        },
        matterEntries
      ),
    [
      state.firm.id,
      matterId,
      accountType,
      entryType,
      parsedAmount,
      paymentMethod,
      referenceCode,
      description,
      matterEntries,
    ]
  );

  if (!open) return null;

  const entryOptions: LedgerEntryType[] =
    accountType === "CLIENT_TRUST"
      ? ["DEPOSIT", "DISBURSEMENT", "PAYMENT"]
      : ["FEE_NOTE", "PAYMENT", "DISBURSEMENT"];

  const handleAccountSwitch = (nextAcct: LedgerAccountType) => {
    setAccountType(nextAcct);
    if (nextAcct === "CLIENT_TRUST" && entryType === "FEE_NOTE") {
      setEntryType("DEPOSIT");
    } else if (nextAcct === "OFFICE" && entryType === "DEPOSIT") {
      setEntryType("FEE_NOTE");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matterId) return;
    setSubmitting(true);
    try {
      const res = await addLedgerEntry({
        matter_id: matterId,
        account_type: accountType,
        entry_type: entryType,
        amount_kes: parsedAmount,
        payment_method: paymentMethod,
        reference_code:
          referenceCode.trim() ||
          `${paymentMethod}-${Math.floor(100000 + Math.random() * 900000)}`,
        description:
          description.trim() ||
          `${accountType === "CLIENT_TRUST" ? "Client Trust" : "Office"} ${entryType}`,
      });

      if (!res.ok) {
        pushToast({
          kind: "error",
          title: "LSK Ledger Rule Blocked Entry",
          description: res.error,
        });
        return;
      }

      pushToast({
        kind: "success",
        title: "Ledger Entry Recorded",
        description: `${formatKES(parsedAmount)} posted to ${
          accountType === "CLIENT_TRUST" ? "Client Trust" : "Office"
        } Account.`,
      });
      setReferenceCode("");
      setDescription("");
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 backdrop-blur-sm p-4">
      <div className="bg-paper border border-stone-border rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-border bg-parchment">
          <div>
            <h3 className="font-serif text-lg font-semibold text-ink">
              Post Dual Ledger Entry (KES)
            </h3>
            <p className="text-xs text-ink-muted">
              LSK-compliant separation of Firm Office & Client Trust accounts.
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
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
              Matter File
            </label>
            <select
              value={matterId}
              onChange={(e) => setMatterId(e.target.value)}
              className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm"
            >
              {state.matters.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.matter_ref} — {m.title}
                </option>
              ))}
            </select>
          </div>

          {/* Live Matter Balances Banner */}
          <div className="grid grid-cols-2 gap-3 rounded-lg bg-parchment border border-stone-border p-3 text-xs">
            <div>
              <span className="text-ink-muted block">
                Client Trust Available
              </span>
              <span className="text-sm font-bold text-forest tabular-nums">
                {formatKES(summary.trustBalance)}
              </span>
            </div>
            <div>
              <span className="text-ink-muted block">
                Unpaid Office Fee Notes
              </span>
              <span className="text-sm font-bold text-ink tabular-nums">
                {formatKES(summary.unpaidFees)}
              </span>
            </div>
          </div>

          {/* Account Type Switch */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
              Ledger Account
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleAccountSwitch("OFFICE")}
                className={`py-2 px-3 rounded-lg border text-sm font-semibold transition ${
                  accountType === "OFFICE"
                    ? "bg-ink text-parchment border-ink"
                    : "bg-paper text-ink-muted border-stone-border hover:border-ink"
                }`}
              >
                Office Account
              </button>
              <button
                type="button"
                onClick={() => handleAccountSwitch("CLIENT_TRUST")}
                className={`py-2 px-3 rounded-lg border text-sm font-semibold transition ${
                  accountType === "CLIENT_TRUST"
                    ? "bg-forest text-parchment border-forest"
                    : "bg-paper text-ink-muted border-stone-border hover:border-forest"
                }`}
              >
                Client Trust Account
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
                Entry Type
              </label>
              <select
                value={entryType}
                onChange={(e) =>
                  setEntryType(e.target.value as LedgerEntryType)
                }
                className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm"
              >
                {entryOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt.replace("_", " ")}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
                Amount (KES)
              </label>
              <input
                type="number"
                min={1}
                step="0.01"
                required
                value={amountKes}
                onChange={(e) => setAmountKes(e.target.value)}
                className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
                Payment Channel
              </label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as PaymentMethod)
                }
                className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm"
              >
                <option value="MPESA">M-Pesa Paybill / Till</option>
                <option value="EFT">EFT / RTGS Bank</option>
                <option value="CHEQUE">Cheque</option>
                <option value="CASH">Cash</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
                Reference Code
              </label>
              <input
                type="text"
                value={referenceCode}
                onChange={(e) => setReferenceCode(e.target.value)}
                placeholder="e.g. UC84K9P2L1 / FN-041"
                className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm uppercase"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1">
              Narration / Particulars
            </label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. eCitizen court filing fees / Instruction fee note"
              className="w-full rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm"
            />
          </div>

          {!liveValidation.valid ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs text-red-900">
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <span>{liveValidation.error}</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-forest">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>LSK Client Trust & Office Account rules satisfied.</span>
            </div>
          )}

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
              disabled={submitting || !liveValidation.valid}
              className="px-4 py-2 rounded-lg bg-forest text-parchment text-sm font-semibold hover:bg-forest-hover disabled:opacity-50"
            >
              Record Entry
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
