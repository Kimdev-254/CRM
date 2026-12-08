import {
  Contact,
  CourtDiaryEntry,
  DiaryEventType,
  Firm,
  FirmUser,
  LedgerEntry,
  Matter,
  MatterLedgerSummary,
  MatterStage,
  PracticeArea,
} from "@/types/wakili";

export const MATTER_STAGES: MatterStage[] = [
  "Intake",
  "Pleadings",
  "Pre-Trial",
  "Hearing",
  "Judgment",
  "Closed",
];

export const PRACTICE_AREAS: PracticeArea[] = [
  "Litigation",
  "Conveyancing",
  "Commercial",
  "Family",
  "Employment",
];

export const DIARY_EVENT_TYPES: DiaryEventType[] = [
  "Mention",
  "Hearing",
  "Ruling/Judgment",
  "Filing Deadline",
  "Bring-Up (B/U)",
];

export function formatKES(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(safe);
}

export function getNairobiDateString(dateInput: string | Date): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(date);
}

export function formatNairobiDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-KE", {
    timeZone: "Africa/Nairobi",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatNairobiDate(isoOrYmd: string): string {
  const date =
    isoOrYmd.length === 10
      ? new Date(`${isoOrYmd}T09:00:00+03:00`)
      : new Date(isoOrYmd);
  if (Number.isNaN(date.getTime())) return isoOrYmd;
  return new Intl.DateTimeFormat("en-KE", {
    timeZone: "Africa/Nairobi",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

/**
 * Automatically computes the Bring-Up (B/U) date 3 days prior to any scheduled
 * court appearance (Mentions, Hearings, Rulings, Filing Deadlines).
 */
export function computeBringUpDate(
  eventDateIso: string,
  eventType: DiaryEventType
): string {
  const nairobiDay = getNairobiDateString(eventDateIso);
  if (eventType === "Bring-Up (B/U)") {
    return nairobiDay;
  }
  const [y, m, d] = nairobiDay.split("-").map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  utcDate.setUTCDate(utcDate.getUTCDate() - 3);
  return utcDate.toISOString().slice(0, 10);
}

export function computeMatterLedgerSummary(
  entries: LedgerEntry[]
): MatterLedgerSummary {
  let trustDeposits = 0;
  let trustDisbursements = 0;
  let officeFeeNotes = 0;
  let officePayments = 0;
  let officeDisbursements = 0;

  for (const entry of entries) {
    const amt = Number(entry.amount_kes) || 0;
    if (entry.account_type === "CLIENT_TRUST") {
      if (entry.entry_type === "DEPOSIT") {
        trustDeposits += amt;
      } else if (
        entry.entry_type === "DISBURSEMENT" ||
        entry.entry_type === "PAYMENT"
      ) {
        trustDisbursements += amt;
      }
    } else if (entry.account_type === "OFFICE") {
      if (entry.entry_type === "FEE_NOTE") {
        officeFeeNotes += amt;
      } else if (entry.entry_type === "PAYMENT") {
        officePayments += amt;
      } else if (entry.entry_type === "DISBURSEMENT") {
        officeDisbursements += amt;
      }
    }
  }

  return {
    trustDeposits,
    trustDisbursements,
    trustBalance: Math.max(0, trustDeposits - trustDisbursements),
    officeFeeNotes,
    officePayments,
    officeDisbursements,
    unpaidFees: Math.max(0, officeFeeNotes - officePayments),
  };
}

/**
 * Hard LSK Dual Ledger Rule:
 * Disbursements paid from CLIENT_TRUST cannot exceed that matter's available
 * Client Trust balance.
 */
export function validateLedgerEntry(
  candidate: Omit<LedgerEntry, "id" | "created_at">,
  matterEntries: LedgerEntry[]
): { valid: true } | { valid: false; error: string } {
  if (!Number.isFinite(candidate.amount_kes) || candidate.amount_kes <= 0) {
    return { valid: false, error: "Amount must be greater than KES 0." };
  }

  if (
    candidate.account_type === "CLIENT_TRUST" &&
    candidate.entry_type === "DISBURSEMENT"
  ) {
    const summary = computeMatterLedgerSummary(matterEntries);
    if (candidate.amount_kes > summary.trustBalance) {
      return {
        valid: false,
        error: `LSK Client Trust Guard: Disbursement of ${formatKES(
          candidate.amount_kes
        )} exceeds this matter's available Client Trust balance of ${formatKES(
          summary.trustBalance
        )}. Log a Client Trust Deposit first or pay from the Office Account.`,
      };
    }
  }

  return { valid: true };
}

export function generateWhatsAppUpdate(params: {
  firm: Firm;
  matter: Matter;
  client?: Contact;
  advocate?: FirmUser;
  diaryEntries: CourtDiaryEntry[];
  ledgerSummary: MatterLedgerSummary;
}): string {
  const { firm, matter, client, advocate, diaryEntries, ledgerSummary } = params;

  const sorted = [...diaryEntries].sort(
    (a, b) =>
      new Date(a.event_date).getTime() - new Date(b.event_date).getTime()
  );

  const now = Date.now();
  const upcoming = sorted.find(
    (d) =>
      d.status === "Scheduled" &&
      d.event_type !== "Bring-Up (B/U)" &&
      new Date(d.event_date).getTime() >= now - 12 * 3600 * 1000
  );

  const lastCompleted = [...sorted]
    .reverse()
    .find((d) => d.status === "Completed" || d.status === "Adjourned");

  const clientGreeting = client ? client.name : "Client";
  const lastOutcomeText = lastCompleted?.outcome_notes
    ? lastCompleted.outcome_notes
    : matter.notes || "File is actively progressing per instructions.";

  const nextDateText = upcoming
    ? `${upcoming.event_type} on ${formatNairobiDateTime(upcoming.event_date)}${
        upcoming.courtroom_or_link ? ` (${upcoming.courtroom_or_link})` : ""
      }`
    : "Awaiting confirmation of the next court / registry date";

  const feeLines: string[] = [];
  if (ledgerSummary.unpaidFees > 0) {
    feeLines.push(
      `Pending Fee Note Balance: ${formatKES(ledgerSummary.unpaidFees)}`
    );
  }
  if (ledgerSummary.trustBalance > 0) {
    feeLines.push(
      `Client Trust Retainer Held: ${formatKES(ledgerSummary.trustBalance)}`
    );
  }
  if (feeLines.length === 0) {
    feeLines.push("Account Status: Up to date (no pending balance).");
  }

  const lines = [
    `Dear ${clientGreeting},`,
    ``,
    `*MATTER UPDATE — ${matter.matter_ref}*`,
    `Matter: ${matter.title}`,
    matter.case_number
      ? `Case / File No: ${matter.case_number} (${matter.court_station})`
      : `Station / Registry: ${matter.court_station || "Pending Assignment"}`,
    `Current Stage: *${matter.stage}*`,
    ``,
    `*Latest Update / Court Outcome:*`,
    lastOutcomeText,
    ``,
    `*Next Scheduled Date:*`,
    nextDateText,
    ``,
    `*Accounts Summary:*`,
    ...feeLines,
    ``,
    `Please reply here or call ${
      advocate?.phone || "+254 722 341 890"
    } if you need any clarification.`,
    ``,
    `Warm regards,`,
    `${advocate?.full_name || "Advocate on Record"}`,
    `${firm.name}`,
  ];

  return lines.join("\n");
}

export function extractVirtualLink(text: string): string | null {
  const match = text.match(/https?:\/\/[^\s]+/i);
  return match ? match[0] : null;
}

export function generateMatterRef(
  practiceArea: PracticeArea,
  existingMatters: Matter[]
): string {
  const codeMap: Record<PracticeArea, string> = {
    Litigation: "LIT",
    Conveyancing: "CON",
    Commercial: "COM",
    Family: "FAM",
    Employment: "EMP",
  };
  const year = new Date().getFullYear();
  const nextNum = String(existingMatters.length + 1).padStart(3, "0");
  return `MOA/${codeMap[practiceArea]}/${year}/${nextNum}`;
}
