"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ADMIN_NAVIGATION } from "@/types/admin";

export function AdminNavigation({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname();
  return (
    <nav className={mobile ? "admin-mobile-links" : "admin-desktop-links"} aria-label="Admin navigation">
      {ADMIN_NAVIGATION.map((item) => {
        const active = item.href === "/admin"
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={active ? "is-active" : undefined}
            onClick={mobile ? (event) => {
              const menu = event.currentTarget.closest("details");
              if (menu) menu.open = false;
            } : undefined}
          >
            <span aria-hidden="true">{item.icon}</span>{item.label}
          </Link>
        );
      })}
    </nav>
  );
}
