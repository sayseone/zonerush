'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { logoutAction } from '@/app/actions/auth';

const ITEMS = [
  { href: '/tournaments', label: 'Tournaments' },
  { href: '/guilds', label: 'Guilds' },
  { href: '/notifications', label: 'Alerts' },
  { href: '/profile', label: 'Profile' },
];

export function Nav({ unread }: { unread: number }) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-wrap items-center gap-x-5 gap-y-1 pb-3 text-[13px]">
      {ITEMS.map(({ href, label }) => {
        const active = pathname === href || pathname.startsWith(href + '/');
        return (
          <Link
            key={href}
            href={href}
            className={active ? 'text-neutral-900' : 'text-neutral-500 hover:text-neutral-900'}
          >
            {label}
            {href === '/notifications' && unread > 0 ? ` (${unread})` : ''}
          </Link>
        );
      })}

      <form action={logoutAction} className="ml-auto">
        <button className="text-[13px] text-neutral-500 hover:text-neutral-900">Sign out</button>
      </form>
    </nav>
  );
}
