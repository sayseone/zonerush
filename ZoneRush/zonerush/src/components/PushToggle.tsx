'use client';

import { useEffect, useState } from 'react';
import { BellRing, BellOff, Loader2 } from 'lucide-react';

type State = 'loading' | 'unsupported' | 'denied' | 'off' | 'on' | 'busy';

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; ++i) out[i] = raw.charCodeAt(i);
  return out;
}

export function PushToggle({ vapidPublicKey }: { vapidPublicKey: string }) {
  const [state, setState] = useState<State>('loading');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function inspect() {
      if (typeof window === 'undefined') return;
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        if (!cancelled) setState('unsupported');
        return;
      }
      if (Notification.permission === 'denied') {
        if (!cancelled) setState('denied');
        return;
      }
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        const sub = await reg?.pushManager.getSubscription();
        if (!cancelled) setState(sub ? 'on' : 'off');
      } catch {
        if (!cancelled) setState('off');
      }
    }

    inspect();
    return () => {
      cancelled = true;
    };
  }, []);

  async function enable() {
    setError(null);
    setState('busy');
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setState('denied');
        return;
      }

      const reg =
        (await navigator.serviceWorker.getRegistration()) ??
        (await navigator.serviceWorker.register('/sw.js', { scope: '/' }));

      await navigator.serviceWorker.ready;

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });

      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sub.toJSON()),
      });

      if (!res.ok) throw new Error(await res.text());
      setState('on');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not enable notifications');
      setState('off');
    }
  }

  async function disable() {
    setState('busy');
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch('/api/push/subscribe', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setState('off');
    } catch {
      setState('on');
    }
  }

  const label =
    state === 'on' ? 'Notifications on' : state === 'denied' ? 'Blocked in browser' : 'Enable notifications';

  return (
    <div>
      <button
        type="button"
        onClick={state === 'on' ? disable : enable}
        disabled={state === 'loading' || state === 'busy' || state === 'unsupported' || state === 'denied'}
        className={
          state === 'on'
            ? 'zr-btn-ghost w-full justify-start text-volt'
            : 'zr-btn-primary w-full'
        }
      >
        {state === 'busy' || state === 'loading' ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : state === 'on' ? (
          <BellRing className="h-4 w-4" />
        ) : (
          <BellOff className="h-4 w-4" />
        )}
        {state === 'loading' ? 'Checking…' : label}
      </button>

      {state === 'unsupported' && (
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          This browser doesn&apos;t support web push. On iOS, add ZoneRush to your Home Screen first, then enable
          notifications.
        </p>
      )}
      {state === 'denied' && (
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          Notifications are blocked for this site. Re-enable them in your browser&apos;s site settings.
        </p>
      )}
      {error && <p className="mt-2 text-[11px] text-rose-400">{error}</p>}
    </div>
  );
}
