"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Briefcase,
  CalendarDays,
  Landmark,
  Users,
  Settings,
  Sparkles,
  Scale,
  Menu,
  X,
  Database,
} from "lucide-react";
import { useWakiliStore } from "@/context/WakiliStoreContext";
import { PdfIntakeModal } from "@/components/PdfIntakeModal";

const NAV_ITEMS = [
  { href: "/", label: "Command Desk", icon: LayoutDashboard },
  { href: "/matters", label: "Matters Pipeline", icon: Briefcase },
  { href: "/diary", label: "Court Diary & B/U", icon: CalendarDays },
  { href: "/billing", label: "Dual Ledger & Billing", icon: Landmark },
  { href: "/contacts", label: "Clients & Contacts", icon: Users },
  { href: "/settings", label: "Chambers & Auth", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { state, mode, supabaseUserEmail } = useWakiliStore();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [intakeOpen, setIntakeOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-parchment text-ink">
      {/* Desktop Editorial Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-stone-border bg-paper">
        <div className="px-5 py-5 border-b border-stone-border">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-lg bg-forest text-parchment flex items-center justify-center shadow-sm">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <span className="font-serif text-xl font-bold tracking-tight text-ink block leading-none">
                WakiliGO
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gold">
                Kenyan Legal CRM
              </span>
            </div>
          </Link>
        </div>

        <div className="p-4">
          <button
            onClick={() => setIntakeOpen(true)}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-forest text-parchment px-3.5 py-2.5 text-sm font-semibold hover:bg-forest-hover transition shadow-sm"
          >
            <Sparkles className="w-4 h-4 text-gold-bright" />
            + New Matter from PDF
          </button>
        </div>

        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                  active
                    ? "bg-forest-tint text-forest font-semibold border border-forest/15"
                    : "text-ink-muted hover:text-ink hover:bg-linen/70"
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${
                    active ? "text-forest" : "text-ink-muted"
                  }`}
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Firm Status Footer */}
        <div className="p-4 border-t border-stone-border bg-parchment/70 space-y-2">
          <div className="text-xs">
            <p className="font-semibold text-ink truncate">{state.firm.name}</p>
            <p className="text-ink-muted text-[11px] tabular-nums">
              {state.firm.lsk_practice_no}
            </p>
          </div>
          <Link
            href="/settings"
            className="flex items-center gap-2 text-[11px] px-2.5 py-1.5 rounded-md border border-stone-border bg-paper text-ink-muted hover:text-ink"
          >
            <Database className="w-3.5 h-3.5 text-forest" />
            <span className="truncate">
              {mode === "supabase"
                ? `Supabase: ${supabaseUserEmail || "Connected"}`
                : "Local Sandbox (Seeded)"}
            </span>
          </Link>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-paper border-b border-stone-border">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-forest text-parchment flex items-center justify-center">
            <Scale className="w-4 h-4" />
          </div>
          <div>
            <span className="font-serif text-lg font-bold leading-none block">
              WakiliGO
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-gold">
              Advocates Desk
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIntakeOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-forest text-parchment px-3 py-1.5 text-xs font-semibold"
          >
            <Sparkles className="w-3.5 h-3.5 text-gold-bright" />
            PDF Intake
          </button>
          <button
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
            className="p-2 rounded-lg border border-stone-border text-ink"
            aria-label="Toggle navigation"
          >
            {mobileNavOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </header>

      {/* Mobile Nav Drawer */}
      {mobileNavOpen ? (
        <div className="lg:hidden fixed inset-0 z-40 bg-ink/40 pt-14">
          <nav className="bg-paper border-b border-stone-border p-4 space-y-1 shadow-xl">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileNavOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                    active
                      ? "bg-forest-tint text-forest font-semibold"
                      : "text-ink-muted hover:bg-linen"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      ) : null}

      {/* Main Content Area */}
      <main className="flex-1 lg:pl-64 min-w-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </div>
      </main>

      <PdfIntakeModal open={intakeOpen} onClose={() => setIntakeOpen(false)} />
    </div>
  );
}
