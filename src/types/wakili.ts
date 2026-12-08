export type UserRole =
  | "Managing Partner"
  | "Associate"
  | "Pupil"
  | "Clerk"
  | "Accountant";

export type ContactType = "Individual" | "Corporate";

export type PracticeArea =
  | "Litigation"
  | "Conveyancing"
  | "Commercial"
  | "Family"
  | "Employment";

export type MatterStage =
  | "Intake"
  | "Pleadings"
  | "Pre-Trial"
  | "Hearing"
  | "Judgment"
  | "Closed";

export type DiaryEventType =
  | "Mention"
  | "Hearing"
  | "Ruling/Judgment"
  | "Filing Deadline"
  | "Bring-Up (B/U)";

export type DiaryStatus = "Scheduled" | "Completed" | "Adjourned" | "Cancelled";

export type LedgerAccountType = "OFFICE" | "CLIENT_TRUST";
export type LedgerEntryType = "DEPOSIT" | "FEE_NOTE" | "DISBURSEMENT" | "PAYMENT";
export type PaymentMethod = "MPESA" | "EFT" | "CHEQUE" | "CASH";

export type DocumentCategory =
  | "Pleading"
  | "Correspondence"
  | "Court Order"
  | "Receipt";

export interface Firm {
  id: string;
  name: string;
  physical_address: string;
  kra_pin: string;
  lsk_practice_no: string;
  created_at?: string;
}

export interface FirmUser {
  id: string;
  firm_id: string;
  full_name: string;
  role: UserRole;
  phone: string;
  email?: string;
  lsk_admission_no?: string;
}

export interface Contact {
  id: string;
  firm_id: string;
  name: string;
  type: ContactType;
  phone: string;
  email: string;
  id_or_reg_no: string;
  kra_pin: string;
  referral_source: string;
  created_at?: string;
}

export interface Matter {
  id: string;
  firm_id: string;
  client_id: string;
  matter_ref: string;
  title: string;
  case_number: string;
  court_station: string;
  practice_area: PracticeArea;
  stage: MatterStage;
  opposing_party: string;
  opposing_counsel: string;
  assigned_advocate_id: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface CourtDiaryEntry {
  id: string;
  firm_id: string;
  matter_id: string;
  event_type: DiaryEventType;
  event_date: string;
  courtroom_or_link: string;
  outcome_notes: string;
  bring_up_date: string; // YYYY-MM-DD
  bring_up_done: boolean;
  status: DiaryStatus;
  created_at?: string;
}

export interface LedgerEntry {
  id: string;
  firm_id: string;
  matter_id: string;
  account_type: LedgerAccountType;
  entry_type: LedgerEntryType;
  amount_kes: number;
  payment_method: PaymentMethod;
  reference_code: string;
  description: string;
  created_at: string;
}

export interface MatterDocument {
  id: string;
  firm_id: string;
  matter_id: string;
  title: string;
  category: DocumentCategory;
  file_url: string;
  storage_path?: string;
  file_size?: number;
  uploaded_at: string;
}

export interface MatterLedgerSummary {
  trustDeposits: number;
  trustDisbursements: number;
  trustBalance: number;
  officeFeeNotes: number;
  officePayments: number;
  officeDisbursements: number;
  unpaidFees: number;
}

export interface ParsedPleadingResult {
  title: string;
  case_number: string;
  court_station: string;
  practice_area: PracticeArea;
  client_name: string;
  opposing_party: string;
  opposing_counsel: string;
  next_court_date: string; // ISO or YYYY-MM-DDTHH:mm
  event_type: DiaryEventType;
  courtroom_or_link: string;
  document_type: string;
  confidence: "high" | "medium" | "low";
  extracted_text_preview: string;
  parser_source: "ai" | "kenyan-legal-heuristics";
}

export interface WakiliStoreState {
  firm: Firm;
  users: FirmUser[];
  contacts: Contact[];
  matters: Matter[];
  courtDiary: CourtDiaryEntry[];
  ledgerEntries: LedgerEntry[];
  documents: MatterDocument[];
}
