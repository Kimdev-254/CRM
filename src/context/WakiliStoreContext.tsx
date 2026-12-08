"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  computeBringUpDate,
  generateMatterRef,
  validateLedgerEntry,
} from "@/lib/legal-utils";
import { createInitialSeedState } from "@/lib/seed-data";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  Contact,
  CourtDiaryEntry,
  DiaryEventType,
  DiaryStatus,
  DocumentCategory,
  Firm,
  FirmUser,
  LedgerEntry,
  Matter,
  MatterDocument,
  MatterStage,
  PracticeArea,
  UserRole,
  WakiliStoreState,
} from "@/types/wakili";

const STORAGE_KEY = "wakiligo_crm_state_v1";

function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export interface CreateMatterInput {
  client_id?: string;
  new_client_name?: string;
  new_client_type?: "Individual" | "Corporate";
  new_client_phone?: string;
  new_client_email?: string;
  title: string;
  case_number: string;
  court_station: string;
  practice_area: PracticeArea;
  stage?: MatterStage;
  opposing_party: string;
  opposing_counsel: string;
  assigned_advocate_id: string;
  notes?: string;
  initial_diary?: {
    event_type: DiaryEventType;
    event_date: string;
    courtroom_or_link: string;
    outcome_notes?: string;
  };
  initial_document?: {
    title: string;
    category: DocumentCategory;
    file_url: string;
    file_size?: number;
  };
}

export interface LogOutcomeInput {
  diaryId: string;
  status: DiaryStatus;
  outcome_notes: string;
  next_stage?: MatterStage;
  next_appearance?: {
    event_type: DiaryEventType;
    event_date: string;
    courtroom_or_link: string;
    notes?: string;
  };
}

interface WakiliContextValue {
  state: WakiliStoreState;
  loading: boolean;
  mode: "demo" | "supabase";
  supabaseConfigured: boolean;
  supabaseUserEmail: string | null;
  // Contacts
  createContact: (
    input: Omit<Contact, "id" | "firm_id" | "created_at">
  ) => Promise<Contact>;
  updateContact: (id: string, patch: Partial<Contact>) => Promise<void>;
  deleteContact: (id: string) => Promise<{ ok: boolean; error?: string }>;
  // Matters
  createMatter: (input: CreateMatterInput) => Promise<Matter>;
  updateMatter: (id: string, patch: Partial<Matter>) => Promise<void>;
  updateMatterStage: (id: string, stage: MatterStage) => Promise<void>;
  deleteMatter: (id: string) => Promise<void>;
  // Court Diary & Bring-Up Engine
  addDiaryEntry: (
    input: Omit<
      CourtDiaryEntry,
      "id" | "firm_id" | "bring_up_date" | "bring_up_done" | "created_at"
    >
  ) => Promise<CourtDiaryEntry>;
  updateDiaryEntry: (
    id: string,
    patch: Partial<CourtDiaryEntry>
  ) => Promise<void>;
  toggleBringUpDone: (id: string) => Promise<void>;
  logCourtOutcome: (input: LogOutcomeInput) => Promise<void>;
  deleteDiaryEntry: (id: string) => Promise<void>;
  // Dual Ledger (with LSK Client Trust Balance Guard)
  addLedgerEntry: (
    input: Omit<LedgerEntry, "id" | "firm_id" | "created_at">
  ) => Promise<{ ok: true; entry: LedgerEntry } | { ok: false; error: string }>;
  deleteLedgerEntry: (id: string) => Promise<void>;
  // Documents
  addDocument: (
    input: Omit<MatterDocument, "id" | "firm_id" | "uploaded_at"> & {
      file?: File;
    }
  ) => Promise<MatterDocument>;
  deleteDocument: (id: string) => Promise<void>;
  // Firm & Team
  updateFirm: (patch: Partial<Firm>) => Promise<void>;
  addTeamMember: (input: {
    full_name: string;
    role: UserRole;
    phone: string;
    email?: string;
    lsk_admission_no?: string;
  }) => Promise<FirmUser>;
  deleteTeamMember: (id: string) => Promise<void>;
  // Reset / Refresh
  resetDemoData: () => void;
  refreshFromSupabase: () => Promise<void>;
}

const WakiliStoreContext = createContext<WakiliContextValue | null>(null);

export function WakiliStoreProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [state, setState] = useState<WakiliStoreState>(() =>
    createInitialSeedState()
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [mode, setMode] = useState<"demo" | "supabase">("demo");
  const [supabaseUserEmail, setSupabaseUserEmail] = useState<string | null>(
    null
  );
  const supabaseConfigured = isSupabaseConfigured();

  const persistLocal = useCallback((next: WakiliStoreState) => {
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      }
    } catch {
      // Ignore quota errors in private browsing
    }
  }, []);

  const refreshFromSupabase = useCallback(async () => {
    if (!supabaseConfigured) return;
    try {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setMode("demo");
        setSupabaseUserEmail(null);
        return;
      }

      setSupabaseUserEmail(user.email || null);

      const { data: profile } = await supabase
        .from("users")
        .select("*")
        .or(`auth_user_id.eq.${user.id},id.eq.${user.id}`)
        .limit(1)
        .maybeSingle();

      if (!profile?.firm_id) {
        setMode("demo");
        return;
      }

      const firmId = profile.firm_id as string;
      const [
        firmRes,
        usersRes,
        contactsRes,
        mattersRes,
        diaryRes,
        ledgerRes,
        docsRes,
      ] = await Promise.all([
        supabase.from("firms").select("*").eq("id", firmId).single(),
        supabase.from("users").select("*").eq("firm_id", firmId),
        supabase.from("contacts").select("*").eq("firm_id", firmId),
        supabase
          .from("matters")
          .select("*")
          .eq("firm_id", firmId)
          .order("updated_at", { ascending: false }),
        supabase
          .from("court_diary")
          .select("*")
          .eq("firm_id", firmId)
          .order("event_date", { ascending: true }),
        supabase
          .from("ledger_entries")
          .select("*")
          .eq("firm_id", firmId)
          .order("created_at", { ascending: false }),
        supabase
          .from("documents")
          .select("*")
          .eq("firm_id", firmId)
          .order("uploaded_at", { ascending: false }),
      ]);

      if (firmRes.data) {
        setState({
          firm: firmRes.data as Firm,
          users: (usersRes.data || []) as FirmUser[],
          contacts: (contactsRes.data || []) as Contact[],
          matters: (mattersRes.data || []) as Matter[],
          courtDiary: (diaryRes.data || []) as CourtDiaryEntry[],
          ledgerEntries: ((ledgerRes.data || []) as LedgerEntry[]).map((e) => ({
            ...e,
            amount_kes: Number(e.amount_kes),
          })),
          documents: (docsRes.data || []) as MatterDocument[],
        });
        setMode("supabase");
      }
    } catch {
      setMode("demo");
    }
  }, [supabaseConfigured]);

  useEffect(() => {
    let active = true;
    async function init() {
      if (supabaseConfigured) {
        await refreshFromSupabase();
      }
      if (active && typeof window !== "undefined") {
        // If not switched to Supabase, load from localStorage
        setMode((currentMode) => {
          if (currentMode === "demo") {
            const raw = window.localStorage.getItem(STORAGE_KEY);
            if (raw) {
              try {
                const parsed = JSON.parse(raw) as WakiliStoreState;
                if (parsed?.firm && Array.isArray(parsed.matters)) {
                  setState(parsed);
                }
              } catch {
                // Keep seed state
              }
            }
          }
          return currentMode;
        });
        setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [supabaseConfigured, refreshFromSupabase]);

  const updateLocal = useCallback(
    (updater: (prev: WakiliStoreState) => WakiliStoreState) => {
      setState((prev) => {
        const next = updater(prev);
        persistLocal(next);
        return next;
      });
    },
    [persistLocal]
  );

  const createContact = useCallback(
    async (input: Omit<Contact, "id" | "firm_id" | "created_at">) => {
      const created: Contact = {
        ...input,
        id: newId(),
        firm_id: state.firm.id,
        created_at: new Date().toISOString(),
      };
      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        const { data, error } = await supabase
          .from("contacts")
          .insert({
            firm_id: state.firm.id,
            name: created.name,
            type: created.type,
            phone: created.phone,
            email: created.email,
            id_or_reg_no: created.id_or_reg_no,
            kra_pin: created.kra_pin,
            referral_source: created.referral_source,
          })
          .select()
          .single();
        if (error) throw new Error(error.message);
        const row = data as Contact;
        setState((prev) => ({ ...prev, contacts: [row, ...prev.contacts] }));
        return row;
      }
      updateLocal((prev) => ({
        ...prev,
        contacts: [created, ...prev.contacts],
      }));
      return created;
    },
    [mode, state.firm.id, updateLocal]
  );

  const updateContact = useCallback(
    async (id: string, patch: Partial<Contact>) => {
      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        const { error } = await supabase
          .from("contacts")
          .update(patch)
          .eq("id", id);
        if (error) throw new Error(error.message);
      }
      updateLocal((prev) => ({
        ...prev,
        contacts: prev.contacts.map((c) =>
          c.id === id ? { ...c, ...patch } : c
        ),
      }));
    },
    [mode, updateLocal]
  );

  const deleteContact = useCallback(
    async (id: string): Promise<{ ok: boolean; error?: string }> => {
      const linked = state.matters.some((m) => m.client_id === id);
      if (linked) {
        return {
          ok: false,
          error:
            "Cannot delete contact while active or archived matters are linked to them.",
        };
      }
      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        const { error } = await supabase.from("contacts").delete().eq("id", id);
        if (error) return { ok: false, error: error.message };
      }
      updateLocal((prev) => ({
        ...prev,
        contacts: prev.contacts.filter((c) => c.id !== id),
      }));
      return { ok: true };
    },
    [mode, state.matters, updateLocal]
  );

  const createMatter = useCallback(
    async (input: CreateMatterInput): Promise<Matter> => {
      let clientId = input.client_id;
      let createdContact: Contact | null = null;

      if (!clientId && input.new_client_name) {
        createdContact = await createContact({
          name: input.new_client_name.trim(),
          type: input.new_client_type || "Individual",
          phone: input.new_client_phone || "",
          email: input.new_client_email || "",
          id_or_reg_no: "",
          kra_pin: "",
          referral_source: "AI Pleading Intake",
        });
        clientId = createdContact.id;
      }

      if (!clientId) {
        clientId = state.contacts[0]?.id || newId();
      }

      const now = new Date().toISOString();
      const matterRef = generateMatterRef(input.practice_area, state.matters);
      const matter: Matter = {
        id: newId(),
        firm_id: state.firm.id,
        client_id: clientId,
        matter_ref: matterRef,
        title: input.title.trim(),
        case_number: input.case_number.trim(),
        court_station: input.court_station.trim(),
        practice_area: input.practice_area,
        stage: input.stage || "Intake",
        opposing_party: input.opposing_party.trim(),
        opposing_counsel: input.opposing_counsel.trim(),
        assigned_advocate_id:
          input.assigned_advocate_id || state.users[0]?.id || "",
        notes: input.notes?.trim() || "",
        created_at: now,
        updated_at: now,
      };

      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        const { data, error } = await supabase
          .from("matters")
          .insert({
            firm_id: state.firm.id,
            client_id: matter.client_id,
            matter_ref: matter.matter_ref,
            title: matter.title,
            case_number: matter.case_number,
            court_station: matter.court_station,
            practice_area: matter.practice_area,
            stage: matter.stage,
            opposing_party: matter.opposing_party,
            opposing_counsel: matter.opposing_counsel,
            assigned_advocate_id: matter.assigned_advocate_id || null,
            notes: matter.notes,
          })
          .select()
          .single();
        if (error) throw new Error(error.message);
        const savedMatter = data as Matter;

        let savedDiary: CourtDiaryEntry | null = null;
        if (input.initial_diary?.event_date) {
          const { data: dData } = await supabase
            .from("court_diary")
            .insert({
              firm_id: state.firm.id,
              matter_id: savedMatter.id,
              event_type: input.initial_diary.event_type,
              event_date: new Date(input.initial_diary.event_date).toISOString(),
              courtroom_or_link: input.initial_diary.courtroom_or_link,
              outcome_notes:
                input.initial_diary.outcome_notes ||
                "Auto-scheduled from pleading intake.",
              status: "Scheduled",
            })
            .select()
            .single();
          if (dData) savedDiary = dData as CourtDiaryEntry;
        }

        let savedDoc: MatterDocument | null = null;
        if (input.initial_document) {
          const { data: docData } = await supabase
            .from("documents")
            .insert({
              firm_id: state.firm.id,
              matter_id: savedMatter.id,
              title: input.initial_document.title,
              category: input.initial_document.category,
              file_url: input.initial_document.file_url,
              file_size: input.initial_document.file_size || 0,
            })
            .select()
            .single();
          if (docData) savedDoc = docData as MatterDocument;
        }

        setState((prev) => ({
          ...prev,
          matters: [savedMatter, ...prev.matters],
          courtDiary: savedDiary
            ? [savedDiary, ...prev.courtDiary]
            : prev.courtDiary,
          documents: savedDoc ? [savedDoc, ...prev.documents] : prev.documents,
        }));
        return savedMatter;
      }

      const initialDiaryEntry: CourtDiaryEntry | null = input.initial_diary
        ?.event_date
        ? {
            id: newId(),
            firm_id: state.firm.id,
            matter_id: matter.id,
            event_type: input.initial_diary.event_type,
            event_date: input.initial_diary.event_date.includes("+")
              ? input.initial_diary.event_date
              : `${input.initial_diary.event_date}:00+03:00`.replace(
                  ":00:00+03:00",
                  ":00+03:00"
                ),
            courtroom_or_link: input.initial_diary.courtroom_or_link,
            outcome_notes:
              input.initial_diary.outcome_notes ||
              "Auto-scheduled from pleading intake.",
            bring_up_date: computeBringUpDate(
              input.initial_diary.event_date,
              input.initial_diary.event_type
            ),
            bring_up_done: false,
            status: "Scheduled",
          }
        : null;

      const initialDoc: MatterDocument | null = input.initial_document
        ? {
            id: newId(),
            firm_id: state.firm.id,
            matter_id: matter.id,
            title: input.initial_document.title,
            category: input.initial_document.category,
            file_url: input.initial_document.file_url,
            file_size: input.initial_document.file_size || 0,
            uploaded_at: now,
          }
        : null;

      updateLocal((prev) => ({
        ...prev,
        matters: [matter, ...prev.matters],
        courtDiary: initialDiaryEntry
          ? [initialDiaryEntry, ...prev.courtDiary]
          : prev.courtDiary,
        documents: initialDoc ? [initialDoc, ...prev.documents] : prev.documents,
      }));

      return matter;
    },
    [createContact, mode, state.contacts, state.firm.id, state.matters, state.users, updateLocal]
  );

  const updateMatter = useCallback(
    async (id: string, patch: Partial<Matter>) => {
      const updatedAt = new Date().toISOString();
      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        const { error } = await supabase
          .from("matters")
          .update({ ...patch, updated_at: updatedAt })
          .eq("id", id);
        if (error) throw new Error(error.message);
      }
      updateLocal((prev) => ({
        ...prev,
        matters: prev.matters.map((m) =>
          m.id === id ? { ...m, ...patch, updated_at: updatedAt } : m
        ),
      }));
    },
    [mode, updateLocal]
  );

  const updateMatterStage = useCallback(
    async (id: string, stage: MatterStage) => {
      await updateMatter(id, { stage });
    },
    [updateMatter]
  );

  const deleteMatter = useCallback(
    async (id: string) => {
      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        const { error } = await supabase.from("matters").delete().eq("id", id);
        if (error) throw new Error(error.message);
      }
      updateLocal((prev) => ({
        ...prev,
        matters: prev.matters.filter((m) => m.id !== id),
        courtDiary: prev.courtDiary.filter((d) => d.matter_id !== id),
        ledgerEntries: prev.ledgerEntries.filter((l) => l.matter_id !== id),
        documents: prev.documents.filter((doc) => doc.matter_id !== id),
      }));
    },
    [mode, updateLocal]
  );

  const addDiaryEntry = useCallback(
    async (
      input: Omit<
        CourtDiaryEntry,
        "id" | "firm_id" | "bring_up_date" | "bring_up_done" | "created_at"
      >
    ): Promise<CourtDiaryEntry> => {
      const bringUpDate = computeBringUpDate(input.event_date, input.event_type);
      const entry: CourtDiaryEntry = {
        ...input,
        id: newId(),
        firm_id: state.firm.id,
        bring_up_date: bringUpDate,
        bring_up_done: false,
        created_at: new Date().toISOString(),
      };

      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        const { data, error } = await supabase
          .from("court_diary")
          .insert({
            firm_id: state.firm.id,
            matter_id: entry.matter_id,
            event_type: entry.event_type,
            event_date: new Date(entry.event_date).toISOString(),
            courtroom_or_link: entry.courtroom_or_link,
            outcome_notes: entry.outcome_notes,
            status: entry.status,
          })
          .select()
          .single();
        if (error) throw new Error(error.message);
        const saved = data as CourtDiaryEntry;
        setState((prev) => ({
          ...prev,
          courtDiary: [...prev.courtDiary, saved],
        }));
        return saved;
      }

      updateLocal((prev) => ({
        ...prev,
        courtDiary: [...prev.courtDiary, entry],
      }));
      return entry;
    },
    [mode, state.firm.id, updateLocal]
  );

  const updateDiaryEntry = useCallback(
    async (id: string, patch: Partial<CourtDiaryEntry>) => {
      const existing = state.courtDiary.find((d) => d.id === id);
      const nextDate = patch.event_date ?? existing?.event_date;
      const nextType = patch.event_type ?? existing?.event_type;
      const recomputedBu =
        nextDate && nextType
          ? computeBringUpDate(nextDate, nextType)
          : patch.bring_up_date;

      const finalPatch: Partial<CourtDiaryEntry> = {
        ...patch,
        ...(recomputedBu ? { bring_up_date: recomputedBu } : {}),
      };

      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        const { error } = await supabase
          .from("court_diary")
          .update(finalPatch)
          .eq("id", id);
        if (error) throw new Error(error.message);
      }

      updateLocal((prev) => ({
        ...prev,
        courtDiary: prev.courtDiary.map((d) =>
          d.id === id ? { ...d, ...finalPatch } : d
        ),
      }));
    },
    [mode, state.courtDiary, updateLocal]
  );

  const toggleBringUpDone = useCallback(
    async (id: string) => {
      const target = state.courtDiary.find((d) => d.id === id);
      if (!target) return;
      await updateDiaryEntry(id, { bring_up_done: !target.bring_up_done });
    },
    [state.courtDiary, updateDiaryEntry]
  );

  const logCourtOutcome = useCallback(
    async (input: LogOutcomeInput) => {
      const target = state.courtDiary.find((d) => d.id === input.diaryId);
      if (!target) return;

      await updateDiaryEntry(input.diaryId, {
        status: input.status,
        outcome_notes: input.outcome_notes,
        bring_up_done: true,
      });

      if (input.next_stage) {
        await updateMatterStage(target.matter_id, input.next_stage);
      }

      if (input.next_appearance?.event_date) {
        await addDiaryEntry({
          matter_id: target.matter_id,
          event_type: input.next_appearance.event_type,
          event_date: input.next_appearance.event_date,
          courtroom_or_link: input.next_appearance.courtroom_or_link,
          outcome_notes:
            input.next_appearance.notes ||
            `Follow-up from ${target.event_type}`,
          status: "Scheduled",
        });
      }
    },
    [addDiaryEntry, state.courtDiary, updateDiaryEntry, updateMatterStage]
  );

  const deleteDiaryEntry = useCallback(
    async (id: string) => {
      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        const { error } = await supabase
          .from("court_diary")
          .delete()
          .eq("id", id);
        if (error) throw new Error(error.message);
      }
      updateLocal((prev) => ({
        ...prev,
        courtDiary: prev.courtDiary.filter((d) => d.id !== id),
      }));
    },
    [mode, updateLocal]
  );

  const addLedgerEntry = useCallback(
    async (
      input: Omit<LedgerEntry, "id" | "firm_id" | "created_at">
    ): Promise<
      { ok: true; entry: LedgerEntry } | { ok: false; error: string }
    > => {
      const matterEntries = state.ledgerEntries.filter(
        (e) => e.matter_id === input.matter_id
      );
      const validation = validateLedgerEntry(
        { ...input, firm_id: state.firm.id },
        matterEntries
      );
      if (!validation.valid) {
        return { ok: false, error: validation.error };
      }

      const entry: LedgerEntry = {
        ...input,
        id: newId(),
        firm_id: state.firm.id,
        created_at: new Date().toISOString(),
      };

      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        const { data, error } = await supabase
          .from("ledger_entries")
          .insert({
            firm_id: state.firm.id,
            matter_id: entry.matter_id,
            account_type: entry.account_type,
            entry_type: entry.entry_type,
            amount_kes: entry.amount_kes,
            payment_method: entry.payment_method,
            reference_code: entry.reference_code,
            description: entry.description,
          })
          .select()
          .single();
        if (error) {
          return { ok: false, error: error.message };
        }
        const saved = {
          ...(data as LedgerEntry),
          amount_kes: Number((data as LedgerEntry).amount_kes),
        };
        setState((prev) => ({
          ...prev,
          ledgerEntries: [saved, ...prev.ledgerEntries],
        }));
        return { ok: true, entry: saved };
      }

      updateLocal((prev) => ({
        ...prev,
        ledgerEntries: [entry, ...prev.ledgerEntries],
      }));
      return { ok: true, entry };
    },
    [mode, state.firm.id, state.ledgerEntries, updateLocal]
  );

  const deleteLedgerEntry = useCallback(
    async (id: string) => {
      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        const { error } = await supabase
          .from("ledger_entries")
          .delete()
          .eq("id", id);
        if (error) throw new Error(error.message);
      }
      updateLocal((prev) => ({
        ...prev,
        ledgerEntries: prev.ledgerEntries.filter((l) => l.id !== id),
      }));
    },
    [mode, updateLocal]
  );

  const addDocument = useCallback(
    async (
      input: Omit<MatterDocument, "id" | "firm_id" | "uploaded_at"> & {
        file?: File;
      }
    ): Promise<MatterDocument> => {
      let fileUrl = input.file_url;
      let storagePath = "";

      if (mode === "supabase" && input.file) {
        const supabase = createSupabaseBrowserClient();
        const path = `${state.firm.id}/${input.matter_id}/${Date.now()}-${
          input.file.name
        }`;
        const { error: uploadErr } = await supabase.storage
          .from("matter-documents")
          .upload(path, input.file);
        if (!uploadErr) {
          storagePath = path;
          const { data: signed } = await supabase.storage
            .from("matter-documents")
            .createSignedUrl(path, 3600);
          if (signed?.signedUrl) {
            fileUrl = signed.signedUrl;
          }
        }
      }

      const doc: MatterDocument = {
        id: newId(),
        firm_id: state.firm.id,
        matter_id: input.matter_id,
        title: input.title,
        category: input.category,
        file_url: fileUrl,
        storage_path: storagePath,
        file_size: input.file_size || input.file?.size || 0,
        uploaded_at: new Date().toISOString(),
      };

      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        const { data, error } = await supabase
          .from("documents")
          .insert({
            firm_id: state.firm.id,
            matter_id: doc.matter_id,
            title: doc.title,
            category: doc.category,
            file_url: doc.file_url,
            storage_path: doc.storage_path || "",
            file_size: doc.file_size || 0,
          })
          .select()
          .single();
        if (error) throw new Error(error.message);
        const saved = data as MatterDocument;
        setState((prev) => ({ ...prev, documents: [saved, ...prev.documents] }));
        return saved;
      }

      updateLocal((prev) => ({
        ...prev,
        documents: [doc, ...prev.documents],
      }));
      return doc;
    },
    [mode, state.firm.id, updateLocal]
  );

  const deleteDocument = useCallback(
    async (id: string) => {
      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        const target = state.documents.find((d) => d.id === id);
        if (target?.storage_path) {
          await supabase.storage
            .from("matter-documents")
            .remove([target.storage_path]);
        }
        await supabase.from("documents").delete().eq("id", id);
      }
      updateLocal((prev) => ({
        ...prev,
        documents: prev.documents.filter((d) => d.id !== id),
      }));
    },
    [mode, state.documents, updateLocal]
  );

  const updateFirm = useCallback(
    async (patch: Partial<Firm>) => {
      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        const { error } = await supabase
          .from("firms")
          .update(patch)
          .eq("id", state.firm.id);
        if (error) throw new Error(error.message);
      }
      updateLocal((prev) => ({
        ...prev,
        firm: { ...prev.firm, ...patch },
      }));
    },
    [mode, state.firm.id, updateLocal]
  );

  const addTeamMember = useCallback(
    async (input: {
      full_name: string;
      role: UserRole;
      phone: string;
      email?: string;
      lsk_admission_no?: string;
    }): Promise<FirmUser> => {
      const user: FirmUser = {
        id: newId(),
        firm_id: state.firm.id,
        full_name: input.full_name,
        role: input.role,
        phone: input.phone,
        email: input.email || "",
        lsk_admission_no: input.lsk_admission_no || "",
      };
      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        const { data, error } = await supabase
          .from("users")
          .insert({
            firm_id: state.firm.id,
            full_name: user.full_name,
            role: user.role,
            phone: user.phone,
            email: user.email,
            lsk_admission_no: user.lsk_admission_no,
          })
          .select()
          .single();
        if (error) throw new Error(error.message);
        const saved = data as FirmUser;
        setState((prev) => ({ ...prev, users: [...prev.users, saved] }));
        return saved;
      }
      updateLocal((prev) => ({
        ...prev,
        users: [...prev.users, user],
      }));
      return user;
    },
    [mode, state.firm.id, updateLocal]
  );

  const deleteTeamMember = useCallback(
    async (id: string) => {
      if (mode === "supabase") {
        const supabase = createSupabaseBrowserClient();
        await supabase.from("users").delete().eq("id", id);
      }
      updateLocal((prev) => ({
        ...prev,
        users: prev.users.filter((u) => u.id !== id),
      }));
    },
    [mode, updateLocal]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createInitialSeedState();
    setState(fresh);
    persistLocal(fresh);
  }, [persistLocal]);

  const value = useMemo<WakiliContextValue>(
    () => ({
      state,
      loading,
      mode,
      supabaseConfigured,
      supabaseUserEmail,
      createContact,
      updateContact,
      deleteContact,
      createMatter,
      updateMatter,
      updateMatterStage,
      deleteMatter,
      addDiaryEntry,
      updateDiaryEntry,
      toggleBringUpDone,
      logCourtOutcome,
      deleteDiaryEntry,
      addLedgerEntry,
      deleteLedgerEntry,
      addDocument,
      deleteDocument,
      updateFirm,
      addTeamMember,
      deleteTeamMember,
      resetDemoData,
      refreshFromSupabase,
    }),
    [
      state,
      loading,
      mode,
      supabaseConfigured,
      supabaseUserEmail,
      createContact,
      updateContact,
      deleteContact,
      createMatter,
      updateMatter,
      updateMatterStage,
      deleteMatter,
      addDiaryEntry,
      updateDiaryEntry,
      toggleBringUpDone,
      logCourtOutcome,
      deleteDiaryEntry,
      addLedgerEntry,
      deleteLedgerEntry,
      addDocument,
      deleteDocument,
      updateFirm,
      addTeamMember,
      deleteTeamMember,
      resetDemoData,
      refreshFromSupabase,
    ]
  );

  return (
    <WakiliStoreContext.Provider value={value}>
      {children}
    </WakiliStoreContext.Provider>
  );
}

export function useWakiliStore() {
  const ctx = useContext(WakiliStoreContext);
  if (!ctx) {
    throw new Error("useWakiliStore must be used inside WakiliStoreProvider");
  }
  return ctx;
}
