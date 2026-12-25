import Link from "next/link";
import { INDEX_PORTAL_URL, LEGAL_DISCLAIMER, SITE_NAME } from "@/lib/constants";

export function Footer() {
  return (
    <footer className="mt-10 border-t border-line bg-white/80 pb-20 md:pb-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-7 sm:px-5 md:flex-row md:items-start md:justify-between">
        <div className="max-w-2xl">
          <p className="text-sm font-bold text-ink">{SITE_NAME} · 德语罐头</p>
          <p className="mt-1.5 text-xs leading-6 text-sub">{LEGAL_DISCLAIMER}</p>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold text-sub">
          <Link className="hover:text-ink" href="/policies">
            政策库
          </Link>
          <Link className="hover:text-ink" href="/compare">
            跨国对比
          </Link>
          <Link className="hover:text-ink" href="/updates">
            变动雷达
          </Link>
          <Link className="hover:text-ink" href="/saved">
            我的清单
          </Link>
          <Link className="hover:text-ink" href="/about">
            来源与规则
          </Link>
          <a className="hover:text-ink" href={INDEX_PORTAL_URL}>
            返回德语罐头
          </a>
        </div>
      </div>
    </footer>
  );
}
