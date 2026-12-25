"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { INDEX_PORTAL_URL } from "@/lib/constants";

interface AuthUser {
  id: string;
  email: string;
  nickname: string;
  isAdmin: boolean;
}

export function AuthStatusChip() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;

    async function syncAndLoad() {
      // 1. 若从 Index 跨域跳转带有 hash session，先同步到本站服务端 cookie，再清 hash
      if (typeof window !== "undefined" && window.location.hash.includes("access_token=")) {
        const params = new URLSearchParams(window.location.hash.slice(1));
        const accessToken = params.get("access_token");
        const refreshToken = params.get("refresh_token");
        if (accessToken && refreshToken) {
          try {
            await fetch("/auth/session", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({
                access_token: accessToken,
                refresh_token: refreshToken,
                next: window.location.pathname + window.location.search
              })
            });
          } catch {
            // Ignore failed bridge silently
          } finally {
            window.history.replaceState(null, "", window.location.pathname + window.location.search);
          }
        }
      }

      // 2. 查询当前登录态
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (res.ok) {
          const payload = (await res.json()) as { user: AuthUser | null };
          if (active) setUser(payload.user ?? null);
        }
      } catch {
        // Ignore network errors
      } finally {
        if (active) setReady(true);
      }
    }

    syncAndLoad();
    return () => {
      active = false;
    };
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/me", { method: "DELETE" }).catch(() => {});
    setUser(null);
    window.location.reload();
  }

  const loginHref =
    typeof window !== "undefined"
      ? `${INDEX_PORTAL_URL}/auth?next=${encodeURIComponent(window.location.href)}`
      : `${INDEX_PORTAL_URL}/auth`;

  if (!ready) {
    return <div className="h-9 w-20 animate-pulse rounded-full bg-line/60" aria-hidden="true" />;
  }

  if (!user) {
    return (
      <a
        href={loginHref}
        className="focus-ring inline-flex items-center rounded-full bg-ink px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-policy-green"
      >
        登录
      </a>
    );
  }

  const initial = (user.nickname || user.email || "U")[0].toUpperCase();

  return (
    <div className="flex items-center gap-2">
      {user.isAdmin ? (
        <Link
          href="/admin"
          className="focus-ring hidden rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-sub transition hover:border-policy-green hover:text-policy-green sm:inline-flex"
        >
          后台
        </Link>
      ) : null}
      <Link
        href="/saved"
        className="focus-ring inline-flex items-center gap-1.5 rounded-full border border-line bg-white py-1 pl-1 pr-3 text-xs font-semibold text-ink transition hover:border-policy-green"
        title={user.email}
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-policy-green text-[11px] font-bold text-white">
          {initial}
        </span>
        <span className="max-w-[76px] truncate">{user.nickname}</span>
      </Link>
      <button
        type="button"
        onClick={handleLogout}
        className="focus-ring rounded-full px-2 py-1 text-xs font-medium text-sub transition hover:bg-white hover:text-ink"
      >
        退出
      </button>
    </div>
  );
}
