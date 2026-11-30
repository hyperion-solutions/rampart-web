"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Header nav link. The current section is white with a brass pixel bar under it
 * (like a selected OSRS tab) and is announced with `aria-current`.
 */
export function NavLink({ href, label }: { href: string; label: string }) {
  const pathname = usePathname();
  const current = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={`relative px-1.5 py-1 font-pixel text-pixel text-shadow-pixel hover:text-limestone sm:px-2 ${
        current
          ? "text-limestone after:absolute after:inset-x-1.5 after:-bottom-1 after:h-1 after:bg-brass after:shadow-[2px_2px_0_0_black] sm:after:inset-x-2"
          : "text-brass"
      }`}
    >
      {label}
    </Link>
  );
}
