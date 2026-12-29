import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { AuthStatusChip } from "@/components/layout/AuthStatusChip";
import { INDEX_PORTAL_URL, SITE_NAME } from "@/lib/constants";

const navItems = [
  { href: "/", label: "首页" },
  { href: "/policies", label: "政策库" },
  { href: "/compare", label: "跨国对比" },
  { href: "/updates", label: "变动雷达" },
  { href: "/saved", label: "我的清单" }
];

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <a
            href={INDEX_PORTAL_URL}
            className="focus-ring inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-sub shadow-card transition hover:border-policy-green hover:text-policy-green"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">返回导航页</span>
            <span className="sm:hidden">导航</span>
          </a>

          <Link href="/" className="focus-ring flex min-w-0 items-center gap-2 rounded-xl">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-policy-green text-white shadow-card">
              <Compass className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-base font-extrabold tracking-tight text-ink">
                {SITE_NAME}
              </span>
              <span className="hidden text-[11px] text-sub sm:block">
                各国政府官方文件 · AI 每日中文同步
              </span>
            </span>
          </Link>
        </div>

        <nav className="hidden items-center gap-1 md:flex" aria-label="主导航">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="focus-ring rounded-full px-3 py-1.5 text-sm font-semibold text-sub transition hover:bg-white hover:text-ink"
            >
              {item.label}
            </Link>
          ))}
          <a
            href={`${INDEX_PORTAL_URL}/talent-exchange`}
            className="focus-ring rounded-full px-3 py-1.5 text-sm font-semibold text-sub transition hover:bg-white hover:text-ink"
          >
            欧洲岗位
          </a>
        </nav>

        <div className="shrink-0">
          <AuthStatusChip />
        </div>
      </div>
    </header>
  );
}
