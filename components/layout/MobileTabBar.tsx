"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BellRing, BookmarkCheck, BookOpen, Compass, Scale } from "lucide-react";

const TABS = [
  { href: "/", label: "首页", icon: Compass },
  { href: "/policies", label: "政策库", icon: BookOpen },
  { href: "/compare", label: "对比", icon: Scale },
  { href: "/updates", label: "变动", icon: BellRing },
  { href: "/saved", label: "清单", icon: BookmarkCheck }
];

export function MobileTabBar() {
  const pathname = usePathname();

  if (pathname?.startsWith("/admin")) {
    return null;
  }

  return (
    <nav
      aria-label="移动端导航"
      className="fixed bottom-0 left-0 right-0 z-40 flex border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const active = tab.href === "/" ? pathname === "/" : pathname?.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold transition ${
              active ? "text-policy-red" : "text-sub"
            }`}
          >
            <Icon className="h-5 w-5" />
            <span>{tab.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
