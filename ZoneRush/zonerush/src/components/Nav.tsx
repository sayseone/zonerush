'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, Shield, Swords, UserRound } from 'lucide-react';

const ITEMS = [
  { href: '/tournaments', label: 'Tournaments', Icon: Swords },
  { href: '/guilds', label: 'Guilds', Icon: Shield },
  { href: '/notifications', label: 'Notifications', Icon: Bell },
  { href: '/profile', label: 'Profile', Icon: UserRound },
];

export function Nav({ unread }: { unread: number }) {
  const pathname = usePathname();

  return (
    <>
      <nav className="hidden flex-col gap-1 lg:flex">
        {ITEMS.map(({ href, label, Icon }) => {
          const active = pathname === href || pathname.startsWith(href + '/');
          return (
            <Link
              key={href}
              href={href}
              data-active={active}
              className="zr-sidebar-link"
            >
              <Icon className="h-[17px] w-[17px]" strokeWidth={1.7} />
              <span className="flex-1">{label}</span>
              {href === '/notifications' && unread > 0 && (
                <span className="rounded-md bg-[#c9ad78]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#e1c995]">{unread}</span>
              )}
            </Link>
          );
        })}
      </nav>

      <nav className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-4 border-t border-white/[0.09] bg-[#0d100e]/95 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 backdrop-blur-xl lg:hidden">
        {ITEMS.map(({ href, label, Icon }) => {
          const active = pathname === href || pathname.startsWith(href + '/');
          return (
            <Link
              key={href}
              href={href}
              className={`relative flex flex-col items-center gap-1.5 rounded-lg py-1.5 text-[9px] font-semibold tracking-wide transition ${active ? 'text-[#e1c995]' : 'text-[#777b70]'}`}
            >
              <span className="relative">
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.7} />
                {href === '/notifications' && unread > 0 && <span className="absolute -right-1 -top-1 h-1.5 w-1.5 rounded-full bg-[#c9ad78]" />}
              </span>
              {label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
