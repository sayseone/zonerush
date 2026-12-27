import { z } from 'zod';
import { MODES, type TournamentMode } from './types';

/* ---------------------------------------------------------------- auth ---- */

export const emailSchema = z
  .string()
  .trim()
  .min(3)
  .max(254)
  .email('Enter a valid email address');

export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(72, 'Password is too long')
  .regex(/[a-z]/, 'Add a lowercase letter')
  .regex(/[A-Z]/, 'Add an uppercase letter')
  .regex(/[0-9]/, 'Add a number');

export const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password').max(72),
});

/* ------------------------------------------------------------- profile ---- */

export const displayNameSchema = z
  .string()
  .trim()
  .min(2, 'At least 2 characters')
  .max(24, 'At most 24 characters')
  .regex(/^[A-Za-z][A-Za-z ]*$/, 'Letters and spaces only');

export const inGameNameSchema = z
  .string()
  .trim()
  .min(3, 'At least 3 characters')
  .max(20, 'At most 20 characters')
  .regex(/^[A-Za-z0-9_.\[\]-]+$/, 'Letters, numbers, . _ [ ] - only');

export const gameUidSchema = z
  .string()
  .trim()
  .regex(/^[0-9]{6,15}$/, 'Free Fire UID must be 6–15 digits');

export const profileSchema = z.object({
  name: displayNameSchema,
  in_game_name: inGameNameSchema,
  game_uid: gameUidSchema,
  bio: z.string().trim().max(160).optional().or(z.literal('')),
});

/* ------------------------------------------------------------ tournament -- */

export const tournamentSlots = (mode: TournamentMode) => MODES[mode].slots;

export const tournamentSchema = z
  .object({
    name: z.string().trim().min(3, 'At least 3 characters').max(70, 'At most 70 characters'),
    mode: z.enum(['br_solo', 'br_duo', 'br_squad', 'cs_4v4']),
    map: z.string().trim().min(2).max(40),
    starts_at: z.string().min(10, 'Pick a date and time'),
    team_slots: z.coerce.number().int(),
    entry_fee: z.coerce.number().int().min(0).max(100000),
    rules: z.string().trim().max(4000).optional().or(z.literal('')),
    prize_description: z.string().trim().max(1000).optional().or(z.literal('')),
  })
  .superRefine((val, ctx) => {
    if (!MODES[val.mode].slots.includes(val.team_slots)) {
      ctx.addIssue({
        code: 'custom',
        path: ['team_slots'],
        message: `${MODES[val.mode].label} allows ${MODES[val.mode].slotsLabel}`,
      });
    }
    const start = new Date(val.starts_at);
    if (Number.isNaN(start.getTime())) {
      ctx.addIssue({ code: 'custom', path: ['starts_at'], message: 'Invalid date and time' });
      return;
    }
    // Room details unlock 20 min before start, so the start must be in the future
    if (start.getTime() < Date.now() + 20 * 60 * 1000) {
      ctx.addIssue({
        code: 'custom',
        path: ['starts_at'],
        message: 'Start time must be at least 20 minutes from now',
      });
    }
    if (start.getTime() > Date.now() + 1000 * 60 * 60 * 24 * 120) {
      ctx.addIssue({ code: 'custom', path: ['starts_at'], message: 'Too far in the future' });
    }
  });

export const roomSchema = z.object({
  room_id: z.string().trim().min(1, 'Room ID is required').max(40),
  room_password: z.string().trim().min(1, 'Room password is required').max(40),
});

export const teamNameSchema = z
  .string()
  .trim()
  .min(2, 'At least 2 characters')
  .max(30, 'At most 30 characters')
  .regex(/^[A-Za-z0-9][A-Za-z0-9 _.&'-]*$/, 'Letters, numbers, spaces and . & \' - only');

/* ----------------------------------------------------------------- guild -- */

export const guildSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'At least 3 characters')
    .max(30, 'At most 30 characters')
    .regex(/^[A-Za-z0-9][A-Za-z0-9 _.-]*$/, 'Letters, numbers, spaces, . _ - only'),
  tag: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{2,5}$/, '2–5 letters or numbers'),
  description: z.string().trim().max(300).optional().or(z.literal('')),
});

/* ---------------------------------------------------------------- uploads -- */

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export function validate<T>(schema: z.ZodType<T>, input: unknown): ValidationResult<T> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { ok: false, error: first?.message ?? 'Invalid input' };
  }
  return { ok: true, data: parsed.data };
}

/** Verify magic bytes — never trust the client-supplied mime type alone. */
export function sniffImage(buf: Uint8Array): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  )
    return 'image/png';
  const ascii = String.fromCharCode(...buf.slice(0, 12));
  if (ascii.startsWith('RIFF') && ascii.slice(8, 12) === 'WEBP') return 'image/webp';
  return null;
}
