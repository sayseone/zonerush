'use client';

import { useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const MAX = 5 * 1024 * 1024;

/**
 * Client-side guard rail for image uploads: type + size are checked before the
 * request leaves the device. The server re-validates with magic bytes.
 */
export function ImagePicker({
  name,
  label,
  hint = 'JPG, PNG or WebP · max 5 MB',
  initialUrl,
  shape = 'circle',
  className,
}: {
  name: string;
  label: string;
  hint?: string;
  initialUrl?: string | null;
  shape?: 'circle' | 'square';
  className?: string;
}) {
  const [preview, setPreview] = useState<string | null>(initialUrl ?? null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setError(null);
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Only JPG, PNG or WebP images are allowed.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX) {
      setError('That image is larger than 5 MB.');
      e.target.value = '';
      return;
    }
    setPreview(URL.createObjectURL(file));
  }

  return (
    <div className={className}>
      <span className="zr-label">{label}</span>

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={cn(
            'group relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden border border-dashed border-white/15 bg-white/[0.03] transition hover:border-ember/50 hover:bg-ember/[0.06]',
            shape === 'circle' ? 'rounded-full' : 'rounded-2xl'
          )}
          aria-label={`Choose ${label}`}
        >
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImagePlus className="h-6 w-6 text-slate-500 transition group-hover:text-ember" />
          )}
        </button>

        <div className="min-w-0">
          <button type="button" onClick={() => inputRef.current?.click()} className="zr-btn-ghost px-3 py-1.5 text-[12.5px]">
            {preview ? 'Change image' : 'Upload image'}
          </button>
          {preview && (
            <button
              type="button"
              onClick={() => {
                setPreview(null);
                if (inputRef.current) inputRef.current.value = '';
              }}
              className="ml-2 inline-flex items-center gap-1 text-[12px] font-semibold text-slate-500 transition hover:text-rose-400"
            >
              <X className="h-3 w-3" /> Clear
            </button>
          )}
          <p className="mt-2 text-[11.5px] text-slate-500">{hint}</p>
          {error && <p className="mt-1 text-[11.5px] text-rose-400">{error}</p>}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        name={name}
        accept="image/jpeg,image/png,image/webp"
        onChange={onPick}
        className="sr-only"
      />
    </div>
  );
}
