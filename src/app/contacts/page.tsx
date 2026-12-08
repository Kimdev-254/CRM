"use client";

import React, { useMemo, useState } from "react";
import { Building2, Pencil, Plus, Search, Trash2, User, X } from "lucide-react";
import { useWakiliStore } from "@/context/WakiliStoreContext";
import { useToast } from "@/components/ToastProvider";
import { Contact, ContactType } from "@/types/wakili";

export default function ContactsPage() {
  const { state, createContact, updateContact, deleteContact } =
    useWakiliStore();
  const { pushToast } = useToast();

  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<ContactType | "ALL">("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Contact | null>(null);

  const [form, setForm] = useState({
    name: "",
    type: "Individual" as ContactType,
    phone: "+2547",
    email: "",
    id_or_reg_no: "",
    kra_pin: "",
    referral_source: "",
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.contacts.filter((c) => {
      if (typeFilter !== "ALL" && c.type !== typeFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.kra_pin.toLowerCase().includes(q) ||
        c.id_or_reg_no.toLowerCase().includes(q)
      );
    });
  }, [state.contacts, query, typeFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: "",
      type: "Individual",
      phone: "+2547",
      email: "",
      id_or_reg_no: "",
      kra_pin: "",
      referral_source: "",
    });
    setModalOpen(true);
  };

  const openEdit = (contact: Contact) => {
    setEditing(contact);
    setForm({
      name: contact.name,
      type: contact.type,
      phone: contact.phone,
      email: contact.email,
      id_or_reg_no: contact.id_or_reg_no,
      kra_pin: contact.kra_pin,
      referral_source: contact.referral_source,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editing) {
      await updateContact(editing.id, form);
      pushToast({ kind: "success", title: "Client Contact Updated" });
    } else {
      await createContact(form);
      pushToast({ kind: "success", title: "New Client Added" });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-stone-border">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-gold">
            KYC & Client Register
          </p>
          <h1 className="font-serif text-3xl font-bold text-ink mt-1">
            Clients & Corporate Contacts
          </h1>
          <p className="text-sm text-ink-muted mt-1">
            Store National ID / Registration numbers, KRA PINs, WhatsApp numbers, and referral sources.
          </p>
        </div>

        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-forest text-parchment px-4 py-2.5 text-sm font-semibold hover:bg-forest-hover transition"
        >
          <Plus className="w-4 h-4" />
          Add Client Contact
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, phone, National ID / Reg No, or KRA PIN..."
            className="w-full rounded-lg border border-stone-border bg-paper pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as ContactType | "ALL")}
          className="rounded-lg border border-stone-border bg-paper px-3 py-2 text-sm"
        >
          <option value="ALL">All Types</option>
          <option value="Individual">Individual</option>
          <option value="Corporate">Corporate</option>
        </select>
      </div>

      <div className="rounded-xl border border-stone-border bg-paper overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-stone-border text-[11px] font-semibold uppercase tracking-wider text-ink-muted bg-parchment/70">
                <th className="py-3 px-5">Client Name</th>
                <th className="py-3 px-4">Phone / Email</th>
                <th className="py-3 px-4">ID / Reg No & KRA PIN</th>
                <th className="py-3 px-4">Referral Source</th>
                <th className="py-3 px-4 text-center">Matters</th>
                <th className="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-border text-sm">
              {filtered.map((contact) => {
                const matterCount = state.matters.filter(
                  (m) => m.client_id === contact.id
                ).length;

                return (
                  <tr key={contact.id} className="hover:bg-parchment/50">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-forest-tint text-forest flex items-center justify-center shrink-0">
                          {contact.type === "Corporate" ? (
                            <Building2 className="w-4 h-4" />
                          ) : (
                            <User className="w-4 h-4" />
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-ink">
                            {contact.name}
                          </p>
                          <span className="text-[11px] text-ink-muted">
                            {contact.type}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <p className="font-medium text-ink tabular-nums">
                        {contact.phone}
                      </p>
                      <p className="text-ink-muted">{contact.email || "—"}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono">
                      <p className="text-ink">{contact.id_or_reg_no || "—"}</p>
                      <p className="text-ink-muted">
                        PIN: {contact.kra_pin || "—"}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-ink-muted">
                      {contact.referral_source || "—"}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="px-2 py-0.5 rounded-full bg-linen text-xs font-bold tabular-nums">
                        {matterCount}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => openEdit(contact)}
                          className="p-1.5 rounded-lg border border-stone-border text-ink-muted hover:text-forest"
                          title="Edit contact"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={async () => {
                            const res = await deleteContact(contact.id);
                            if (!res.ok) {
                              pushToast({
                                kind: "error",
                                title: "Cannot Delete Contact",
                                description: res.error,
                              });
                            } else {
                              pushToast({
                                kind: "info",
                                title: "Contact Removed",
                              });
                            }
                          }}
                          className="p-1.5 rounded-lg border border-stone-border text-ink-muted hover:text-red-700"
                          title="Delete contact"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 backdrop-blur-sm p-4">
          <div className="bg-paper border border-stone-border rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-border bg-parchment">
              <h3 className="font-serif text-lg font-semibold text-ink">
                {editing ? "Edit Client Contact" : "New Client Contact"}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-ink-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-ink-muted mb-1">
                    Full / Company Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-muted mb-1">
                    Type
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) =>
                      setForm({ ...form, type: e.target.value as ContactType })
                    }
                    className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
                  >
                    <option value="Individual">Individual</option>
                    <option value="Corporate">Corporate</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-muted mb-1">
                    Phone / WhatsApp *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.phone}
                    onChange={(e) =>
                      setForm({ ...form, phone: e.target.value })
                    }
                    className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-muted mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) =>
                      setForm({ ...form, email: e.target.value })
                    }
                    className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-muted mb-1">
                    National ID / Co. Reg No
                  </label>
                  <input
                    type="text"
                    value={form.id_or_reg_no}
                    onChange={(e) =>
                      setForm({ ...form, id_or_reg_no: e.target.value })
                    }
                    className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink-muted mb-1">
                    KRA PIN
                  </label>
                  <input
                    type="text"
                    value={form.kra_pin}
                    onChange={(e) =>
                      setForm({ ...form, kra_pin: e.target.value })
                    }
                    className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm uppercase"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1">
                  Referral Source
                </label>
                <input
                  type="text"
                  value={form.referral_source}
                  onChange={(e) =>
                    setForm({ ...form, referral_source: e.target.value })
                  }
                  placeholder="e.g. LSK Directory, Partner Referral"
                  className="w-full rounded-lg border border-stone-border px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-stone-border text-sm text-ink-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-forest text-parchment text-sm font-semibold hover:bg-forest-hover"
                >
                  Save Contact
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
