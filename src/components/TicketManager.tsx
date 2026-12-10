import {useState} from 'react';
import {Plus, Trash2} from 'lucide-react';
import {ApiError, apiFetch} from '../lib/api';
import type {EventRecord, TicketCategory} from '../types';

interface TicketManagerProps {
  event: EventRecord;
  initialCategories: TicketCategory[];
  onSaved: (categories: TicketCategory[], updatedEvent: EventRecord) => void;
}

export function TicketManager({event, initialCategories, onSaved}: TicketManagerProps) {
  const [categories, setCategories] = useState<TicketCategory[]>(initialCategories);
  const [maxCapacity, setMaxCapacity] = useState(event.maxCapacity);
  const [registrationStart, setRegistrationStart] = useState(event.registrationStart);
  const [registrationEnd, setRegistrationEnd] = useState(event.registrationEnd);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const categorySum = categories.reduce((sum, c) => sum + Math.max(0, Number(c.quantity) || 0), 0);

  function addCategory() {
    setCategories((prev) => [
      ...prev,
      {
        id: `tkt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        eventId: event.id,
        name: 'VIP / Guest Pass',
        description: 'Complimentary priority pass.',
        quantity: 25,
        registeredCount: 0,
        sortOrder: prev.length,
      },
    ]);
  }

  function updateCategory(id: string, patch: Partial<TicketCategory>) {
    setCategories((prev) => prev.map((c) => (c.id === id ? {...c, ...patch} : c)));
  }

  async function saveTickets() {
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const res = await apiFetch<{ticketCategories: TicketCategory[]; event: EventRecord}>(
        `/api/events/${event.id}/tickets`,
        {
          method: 'PUT',
          body: JSON.stringify({
            categories,
            maxCapacity,
            registrationStart,
            registrationEnd,
          }),
        }
      );
      setCategories(res.ticketCategories);
      onSaved(res.ticketCategories, res.event);
      setNotice('Ticket categories and registration window saved.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save ticket categories.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white px-6 py-4 shadow-xs">
        <div>
          <h2 className="font-display text-base font-bold text-[#0B1528]">
            Free Ticket Categories &amp; Capacity Limits
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            All passes are free. Registration stops automatically when category seats, max capacity, or end date is reached.
          </p>
        </div>

        <div className="flex w-full sm:w-auto flex-col sm:flex-row sm:items-center gap-3">
          {notice && <span className="text-xs font-semibold text-emerald-700">{notice}</span>}
          {error && <span className="text-xs font-semibold text-red-600">{error}</span>}
          <button
            type="button"
            onClick={saveTickets}
            disabled={saving}
            className="w-full sm:w-auto rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1E40AF] shadow-xs disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Ticket Settings'}
          </button>
        </div>
      </div>

      {/* Overall Capacity & Window */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs sm:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700">Max Overall Event Capacity</label>
          <input
            type="number"
            min={1}
            value={maxCapacity}
            onChange={(e) => setMaxCapacity(Number(e.target.value))}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 font-mono text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
          />
          <p className="mt-1.5 font-mono text-[11px] text-slate-500 tabular-nums">
            Sum of tiers: {categorySum} seats
          </p>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Registration Start Date</label>
          <input
            type="datetime-local"
            value={registrationStart}
            onChange={(e) => setRegistrationStart(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Registration End Date</label>
          <input
            type="datetime-local"
            value={registrationEnd}
            onChange={(e) => setRegistrationEnd(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Categories List */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-[#0B1528]">Ticket Tiers</h3>
          <button
            type="button"
            onClick={addCategory}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-[#0B1528] hover:bg-slate-100 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Add Ticket Category
          </button>
        </div>

        <div className="space-y-3">
          {categories.map((cat) => {
            const pct = cat.quantity > 0 ? Math.min(100, Math.round((cat.registeredCount / cat.quantity) * 100)) : 0;
            return (
              <div key={cat.id} className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-semibold text-slate-500">Category Name *</label>
                    <input
                      type="text"
                      value={cat.name}
                      onChange={(e) => updateCategory(cat.id, {name: e.target.value})}
                      placeholder="e.g. Student Pass"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium focus:border-[#1D4ED8] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-semibold text-slate-500">Description</label>
                    <input
                      type="text"
                      value={cat.description}
                      onChange={(e) => updateCategory(cat.id, {description: e.target.value})}
                      placeholder="Who is this pass for?"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-500">Seat Limit</label>
                    <input
                      type="number"
                      min={Math.max(1, cat.registeredCount)}
                      value={cat.quantity}
                      onChange={(e) => updateCategory(cat.id, {quantity: Number(e.target.value)})}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm focus:border-[#1D4ED8] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 sm:col-span-2">
                    <span className="font-mono text-xs text-slate-600 tabular-nums">
                      {cat.registeredCount}/{cat.quantity}
                    </span>
                    <button
                      type="button"
                      disabled={categories.length <= 1 || cat.registeredCount > 0}
                      onClick={() => setCategories((prev) => prev.filter((c) => c.id !== cat.id))}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 cursor-pointer"
                      title={cat.registeredCount > 0 ? 'Cannot remove category with active registrations' : 'Remove category'}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div className="h-full rounded-full bg-[#1D4ED8]" style={{width: `${pct}%`}} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
