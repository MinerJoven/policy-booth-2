import type { MetadataRoute } from "next";
import { CATEGORIES, COUNTRIES } from "@/lib/constants";
import { listPolicySlugsForSitemap } from "@/lib/data-v2";
import { getSiteUrl } from "@/lib/site-url";
import { encodeSegment } from "@/lib/utils";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl();
  const policies = await listPolicySlugsForSitemap(1000);

  const staticPaths = ["", "/policies", "/compare", "/updates", "/saved", "/search", "/about"].map(
    (path) => ({
      url: `${baseUrl}${path}`,
      lastModified: new Date()
    })
  );

  const countryPaths = COUNTRIES.map((c) => ({
    url: `${baseUrl}/policies?country=${c.code}`,
    lastModified: new Date()
  }));

  const categoryPaths = CATEGORIES.map((c) => ({
    url: `${baseUrl}/categories/${encodeSegment(c.value)}`,
    lastModified: new Date()
  }));

  const policyPaths = policies.map((p) => ({
    url: `${baseUrl}/policies/${p.slug}`,
    lastModified: new Date(p.updatedAt)
  }));

  return [...staticPaths, ...countryPaths, ...categoryPaths, ...policyPaths];
}
