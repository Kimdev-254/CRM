"use client";

import React, { useState } from "react";
import {
  Building,
  Database,
  LogOut,
  Plus,
  Save,
  Shield,
  Trash2,
  UserPlus,
} from "lucide-react";
import { useWakiliStore } from "@/context/WakiliStoreContext";
import { useToast } from "@/components/ToastProvider";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { UserRole } from "@/types/wakili";

const ROLES: UserRole[] = [
  "Managing Partner",
  "Associate",
  "Pupil",
  "Clerk",
  "Accountant",
];

export default function ChambersSettingsPage() {
  const {
    state,
    mode,
    supabaseConfigured,
    supabaseUserEmail,
    updateFirm,
    addTeamMember,
    deleteTeamMember,
    refreshFromSupabase,
  } = useWakiliStore();
  const { pushToast } = useToast();

  const [firmForm, setFirmForm] = useState({
    name: state.firm.name,
    physical_address: state.firm.physical_address,
    kra_pin: state.firm.kra_pin,
    lsk_practice_no: state.firm.lsk_practice_no,
  });

  const [memberForm, setMemberForm] = useState({
    full_name: "",
    role: "Associate" as UserRole,
    phone: "+2547",
    email: "",
    lsk_admission_no: "",
  });

  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  const handleSaveFirm = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateFirm(firmForm);
    pushToast({
      kind: "success",
      title: "Chambers Profile Updated",
      description: "Letterhead & Fee Note PDF headers updated.",
    });
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memberForm.full_name.trim()) return;
    await addTeamMember(memberForm);
    pushToast({
      kind: "success",
      title: "Team Member Added",
      description: `${memberForm.full_name} (${memberForm.role})`,
    });
    setMemberForm({
      full_name: "",
      role: "Associate",
      phone: "+2547",
      email: "",
      lsk_admission_no: "",
    });
  };

  const handleSupabaseSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabaseConfigured) return;
    setAuthBusy(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: authEmail,
        password: authPassword,
      });
      if (error) throw error;
      await refreshFromSupabase();
      pushToast({
        kind: "success",
        title: "Signed in to Supabase Chambers",
      });
    } catch (err) {
      pushToast({
        kind: "error",
        title: "Sign In Failed",
        description: err instanceof Error ? err.message : "Check credentials.",
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabaseConfigured) return;
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    await refreshFromSupabase();
    pushToast({ kind: "info", title: "Signed out (Switched to Local Sandbox)" });
  };

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-stone-border">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
          Firm Configuration & RLS
        </p>
        <h1 className="font-serif text-3xl font-bold text-ink mt-1">
          Chambers Profile, Advocates & Supabase Auth
        </h1>
        <p className="text-sm text-ink-muted mt-1">
          Manage LSK firm letterhead details, advocates/clerks roster, and firm-scoped Postgres RLS connection.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Firm Profile */}
        <form
          onSubmit={handleSaveFirm}
          className="rounded-xl border border-stone-border bg-paper p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Building className="w-5 h-5 text-forest" />
            <h2 className="font-serif text-lg font-semibold text-ink">
              Law Firm Details (Fee Note Letterhead)
            </h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-muted mb-1">
              Firm Name
            </label>
            <input
              type="text"
              required
              value={firmForm.name}
              onChange={(e) =>
                setFirmForm({ ...firmForm, name: e.target.value })
              }
              className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink-muted mb-1">
              Chambers Physical Address
            </label>
            <input
              type="text"
              value={firmForm.physical_address}
              onChange={(e) =>
                setFirmForm({ ...firmForm, physical_address: e.target.value })
              }
              className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-ink-muted mb-1">
                KRA PIN
              </label>
              <input
                type="text"
                value={firmForm.kra_pin}
                onChange={(e) =>
                  setFirmForm({ ...firmForm, kra_pin: e.target.value })
                }
                className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm uppercase"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-muted mb-1">
                LSK Practice No
              </label>
              <input
                type="text"
                value={firmForm.lsk_practice_no}
                onChange={(e) =>
                  setFirmForm({ ...firmForm, lsk_practice_no: e.target.value })
                }
                className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-forest text-parchment text-sm font-semibold hover:bg-forest-hover"
            >
              <Save className="w-4 h-4" />
              Save Firm Profile
            </button>
          </div>
        </form>

        {/* Supabase Auth & RLS Card */}
        <div className="rounded-xl border border-stone-border bg-paper p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-forest" />
              <h2 className="font-serif text-lg font-semibold text-ink">
                Supabase Postgres + Auth + Storage
              </h2>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                mode === "supabase"
                  ? "bg-forest-tint text-forest"
                  : "bg-gold-tint text-gold"
              }`}
            >
              {mode === "supabase" ? "Live Connected" : "Local Sandbox Mode"}
            </span>
          </div>

          {!supabaseConfigured ? (
            <div className="rounded-lg bg-parchment border border-stone-border p-4 text-xs space-y-2 text-ink-muted">
              <p className="font-semibold text-ink">
                Running in Instant Seeded Demo Mode
              </p>
              <p>
                To connect live Supabase Postgres with firm-scoped RLS and Storage:
              </p>
              <ol className="list-decimal pl-4 space-y-1">
                <li>
                  Run <code className="font-mono text-ink">supabase/migrations/0001_initial_schema.sql</code> and{" "}
                  <code className="font-mono text-ink">supabase/seed.sql</code> in your Supabase SQL Editor.
                </li>
                <li>
                  Set <code className="font-mono text-ink">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                  <code className="font-mono text-ink">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in{" "}
                  <code className="font-mono text-ink">.env.local</code>.
                </li>
              </ol>
            </div>
          ) : mode === "supabase" ? (
            <div className="space-y-3 text-sm">
              <p className="text-ink-muted">
                Authenticated as{" "}
                <strong className="text-ink">{supabaseUserEmail}</strong>. All queries are scoped by{" "}
                <code className="font-mono text-xs">firm_id</code> RLS.
              </p>
              <button
                onClick={handleSignOut}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-stone-border text-xs font-semibold hover:border-red-400 hover:text-red-800"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          ) : (
            <form onSubmit={handleSupabaseSignIn} className="space-y-3">
              <p className="text-xs text-ink-muted">
                Supabase environment variables detected. Sign in with your firm advocate account:
              </p>
              <input
                type="email"
                required
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                placeholder="advocate@firm.co.ke"
                className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
              />
              <input
                type="password"
                required
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="Password"
                className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={authBusy}
                className="px-4 py-2 rounded-lg bg-forest text-parchment text-sm font-semibold"
              >
                {authBusy ? "Signing in..." : "Sign In to Chambers"}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Team Roster */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl border border-stone-border bg-paper overflow-hidden">
          <div className="px-5 py-4 border-b border-stone-border bg-parchment/70 flex items-center gap-2">
            <Shield className="w-4 h-4 text-forest" />
            <h2 className="font-serif text-lg font-semibold text-ink">
              Advocates, Pupils, Clerks & Accounts Team
            </h2>
          </div>

          <div className="divide-y divide-stone-border">
            {state.users.map((u) => (
              <div
                key={u.id}
                className="p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-ink">
                    {u.full_name}
                  </p>
                  <p className="text-xs text-ink-muted">
                    <span className="font-semibold text-forest">{u.role}</span>{" "}
                    · {u.phone}
                    {u.lsk_admission_no ? ` · LSK ${u.lsk_admission_no}` : ""}
                  </p>
                </div>
                {state.users.length > 1 ? (
                  <button
                    onClick={() => deleteTeamMember(u.id)}
                    className="p-1.5 rounded-lg border border-stone-border text-ink-muted hover:text-red-700"
                    title="Remove team member"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleAddMember}
          className="rounded-xl border border-stone-border bg-paper p-5 space-y-3 h-fit"
        >
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-forest" />
            <h3 className="font-serif text-base font-semibold text-ink">
              Add Chambers Member
            </h3>
          </div>
          <input
            type="text"
            required
            value={memberForm.full_name}
            onChange={(e) =>
              setMemberForm({ ...memberForm, full_name: e.target.value })
            }
            placeholder="Full Name (e.g. Faith Muthoni)"
            className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
          />
          <select
            value={memberForm.role}
            onChange={(e) =>
              setMemberForm({
                ...memberForm,
                role: e.target.value as UserRole,
              })
            }
            className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            value={memberForm.phone}
            onChange={(e) =>
              setMemberForm({ ...memberForm, phone: e.target.value })
            }
            placeholder="Phone (+2547...)"
            className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={memberForm.lsk_admission_no}
            onChange={(e) =>
              setMemberForm({
                ...memberForm,
                lsk_admission_no: e.target.value,
              })
            }
            placeholder="LSK Adm No (e.g. P.105/...)"
            className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-forest text-parchment text-sm font-semibold hover:bg-forest-hover"
          >
            <Plus className="w-4 h-4" />
            Add to Chambers
          </button>
        </form>
      </div>
    </div>
  );
}
