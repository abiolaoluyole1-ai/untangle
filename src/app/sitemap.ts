import type { MetadataRoute } from "next";
import { latestPublic } from "@/lib/db";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://iblox-repoatlas.vercel.app";
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const maps = await latestPublic(40).catch(() => []);
  return [
    { url: SITE, changeFrequency: "weekly", priority: 1 },
    ...maps.map((m) => ({ url: `${SITE}/m/${m.id}`, lastModified: m.created_at, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
