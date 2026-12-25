"use client";

export interface LocalBookmarkEntry {
  policyId: string;
  slug?: string;
  titleZh?: string;
  countryCode?: string;
  checkedRequirements: number[];
  note: string;
  updatedAt: string;
}

const STORAGE_KEY = "dyg.euPolicy.bookmarks.v1";
let authChecked = false;
let isLoggedIn = false;

async function checkLoggedIn(): Promise<boolean> {
  if (authChecked) return isLoggedIn;
  try {
    const res = await fetch("/api/auth/me", { cache: "no-store" });
    if (res.ok) {
      const payload = (await res.json()) as { user?: unknown };
      isLoggedIn = Boolean(payload?.user);
    }
  } catch {
    isLoggedIn = false;
  } finally {
    authChecked = true;
  }
  return isLoggedIn;
}

export function readLocalBookmarks(): Record<string, LocalBookmarkEntry> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function writeLocalBookmarks(map: Record<string, LocalBookmarkEntry>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    window.dispatchEvent(new CustomEvent("dyg-bookmarks-changed"));
  } catch {
    // Ignore storage quota errors
  }
}

export async function toggleBookmarkClient(meta: {
  policyId: string;
  slug: string;
  titleZh: string;
  countryCode: string;
}): Promise<boolean> {
  const map = readLocalBookmarks();
  const exists = Boolean(map[meta.policyId]);
  if (exists) {
    delete map[meta.policyId];
  } else {
    map[meta.policyId] = {
      policyId: meta.policyId,
      slug: meta.slug,
      titleZh: meta.titleZh,
      countryCode: meta.countryCode,
      checkedRequirements: [],
      note: "",
      updatedAt: new Date().toISOString()
    };
  }
  writeLocalBookmarks(map);

  // 仅已登录用户才同步云端，避免访客产生 401 网络报错
  try {
    if (await checkLoggedIn()) {
      if (exists) {
        await fetch(`/api/bookmarks?policy_id=${encodeURIComponent(meta.policyId)}`, {
          method: "DELETE"
        });
      } else {
        await fetch("/api/bookmarks", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            policy_id: meta.policyId,
            checked_requirements: [],
            note: ""
          })
        });
      }
    }
  } catch {
    // Guest or offline fallback
  }

  return !exists;
}

export async function saveChecklistClient(params: {
  policyId: string;
  slug: string;
  titleZh: string;
  countryCode: string;
  checkedRequirements: number[];
  note: string;
}) {
  const map = readLocalBookmarks();
  map[params.policyId] = {
    policyId: params.policyId,
    slug: params.slug,
    titleZh: params.titleZh,
    countryCode: params.countryCode,
    checkedRequirements: params.checkedRequirements,
    note: params.note,
    updatedAt: new Date().toISOString()
  };
  writeLocalBookmarks(map);

  try {
    if (await checkLoggedIn()) {
      await fetch("/api/bookmarks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          policy_id: params.policyId,
          checked_requirements: params.checkedRequirements,
          note: params.note
        })
      });
    }
  } catch {
    // Guest fallback
  }
}
