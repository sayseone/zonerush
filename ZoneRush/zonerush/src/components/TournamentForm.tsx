'use client';

import { useState } from 'react';
import { Swords, Users } from 'lucide-react';
import { ImagePicker } from './ImagePicker';
import { SubmitButton } from './SubmitButton';
import { Field } from './ui';
import { MODES, MODE_ORDER, MAPS, type TournamentMode } from '@/lib/types';
import { cn } from '@/lib/utils';
import { createTournamentAction } from '@/app/actions/tournaments';

function defaultStart() {
  // next round hour, at least 1h out
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function TournamentForm() {
  const [mode, setMode] = useState<TournamentMode>('br_squad');
  const [slots, setSlots] = useState<number>(MODES.br_squad.slots[0]);
  const [startsAt, setStartsAt] = useState(defaultStart());
  const [fee, setFee] = useState(0);

  const meta = MODES[mode];

  function pickMode(next: TournamentMode) {
    setMode(next);
    setSlots(MODES[next].slots[0]);
  }

  const isoValue = (() => {
    const d = new Date(startsAt);
    return Number.isNaN(d.getTime()) ? '' : d.toISOString();
  })();

  return (
    <form action={createTournamentAction} className="space-y-6">
      {/* ------------------------------------------------------- mode --- */}
      <div>
        <span className="zr-label">Mode</span>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {MODE_ORDER.map((key) => {
            const m = MODES[key];
            const active = mode === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => pickMode(key)}
                className={cn(
                  'rounded-xl border p-3 text-left transition',
                  active
                    ? 'border-ember/50 bg-ember/[0.09] ring-2 ring-ember/25'
                    : 'border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.05]'
                )}
              >
                <span className={cn('text-[10px] font-bold uppercase tracking-[0.14em]', active ? 'text-ember' : 'text-slate-500')}>
                  {m.family}
                </span>
                <span className="mt-0.5 block text-[13.5px] font-bold text-white">{m.short}</span>
                <span className="mt-1 block text-[11px] text-slate-500">{m.slotsLabel}</span>
              </button>
            );
          })}
        </div>
        <input type="hidden" name="mode" value={mode} />
      </div>

      {/* ------------------------------------------------------- name --- */}
      <Field label="Tournament name" htmlFor="name" hint="e.g. Sunday Squad Rush · Week 12">
        <input
          id="name"
          name="name"
          required
          minLength={3}
          maxLength={70}
          placeholder="Sunday Squad Rush"
          className="zr-input"
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Map" htmlFor="map">
          <select id="map" name="map" required className="zr-input" defaultValue="Bermuda">
            {MAPS.map((m) => (
              <option key={m} value={m} className="bg-ink">
                {m}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Team slots" htmlFor="slots" hint={`${meta.label} allows ${meta.slotsLabel}`}>
          <select
            id="slots"
            name="team_slots"
            required
            className="zr-input"
            value={slots}
            onChange={(e) => setSlots(Number(e.target.value))}
          >
            {meta.slots.map((s) => (
              <option key={s} value={s} className="bg-ink">
                {s} {s === 1 ? 'player' : 'teams'} · {s * meta.teamSize} players max
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Date & time (IST)" htmlFor="starts_at_local" hint="At least 20 minutes from now.">
          <>
            <input
              id="starts_at_local"
              type="datetime-local"
              required
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              className="zr-input"
            />
            <input type="hidden" name="starts_at" value={isoValue} />
          </>
        </Field>

        <Field label="Entry fee (₹)" htmlFor="entry_fee" hint="Set 0 for a free tournament.">
          <input
            id="entry_fee"
            name="entry_fee"
            type="number"
            min={0}
            max={100000}
            step={1}
            value={fee}
            onChange={(e) => setFee(Number(e.target.value))}
            className="zr-input"
          />
        </Field>
      </div>

      {fee > 0 && (
        <div className="rounded-xl border border-ice/25 bg-ice/[0.06] p-4">
          <ImagePicker
            name="qr"
            label="Payment QR (shown to players)"
            hint="Upload your UPI QR · JPG, PNG or WebP · max 5 MB"
            shape="square"
          />
          <p className="mt-3 text-[11.5px] leading-relaxed text-slate-400">
            Players pay you directly, then submit a note. You approve each entry manually — nobody is added automatically.
          </p>
        </div>
      )}

      <Field label="Prize description" htmlFor="prize_description" hint="Shown prominently on the tournament page.">
        <textarea
          id="prize_description"
          name="prize_description"
          rows={2}
          maxLength={1000}
          placeholder="1st — ₹800 · 2nd — ₹400 · 3rd — ₹200"
          className="zr-input resize-none"
        />
      </Field>

      <Field label="Rules" htmlFor="rules" hint="One rule per line works best.">
        <textarea
          id="rules"
          name="rules"
          rows={5}
          maxLength={4000}
          placeholder={'No emulators or triggers.\nNo teaming with other squads.\nRoom ID drops 20 minutes before start.\nScreenshot your result.'}
          className="zr-input resize-none"
        />
      </Field>

      <div className="grid gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 sm:grid-cols-3">
        {[
          { icon: Users, label: 'Slot cap', value: `${slots} ${slots === 1 ? 'player' : 'teams'}` },
          { icon: Swords, label: 'Team size', value: `${meta.teamSize} player${meta.teamSize > 1 ? 's' : ''}` },
          { icon: Swords, label: 'Capacity', value: `${slots * meta.teamSize} players` },
        ].map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex items-center gap-2.5">
            <Icon className="h-4 w-4 text-slate-500" />
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-600">{label}</p>
              <p className="text-[12.5px] font-bold text-slate-200">{value}</p>
            </div>
          </div>
        ))}
      </div>

      <SubmitButton pendingLabel="Creating tournament…">Create tournament</SubmitButton>
    </form>
  );
}
