import { createClient } from "@supabase/supabase-js";
import type { MetadataRoute } from "next";
import { isConfigured, siteUrl, supabaseKey, supabaseUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const home = { url: base };
  if (!isConfigured) return [home];
  const { data } = await createClient(supabaseUrl, supabaseKey)
    .from("projects")
    .select("slug, updated_at")
    .order("created_at", { ascending: false })
    .limit(1000);
  return [home, ...(data ?? []).map((row) => ({ url: `${base}/project/${row.slug}`, lastModified: row.updated_at }))];
}
