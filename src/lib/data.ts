import "server-only";
import { cache } from "react";
import { isConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import type {
  AdminRating,
  DuplicatePair,
  MyRating,
  Page,
  Project,
  ProjectCard,
  Rating,
  Viewer,
  Visitor,
} from "@/lib/types";
import { searchKey } from "@/lib/validation";

export const PAGE_SIZE = 24;

const CARD = "id, slug, title, release_date, poster_path, average_rating, rating_count";
const FULL = `${CARD}, description, url, submitted_by, created_at`;

export const SORTS = {
  popular: "Popular",
  newest: "Newest",
  top: "Top rated",
} as const;
export type Sort = keyof typeof SORTS;
export const parseSort = (value: unknown): Sort =>
  typeof value === "string" && Object.hasOwn(SORTS, value) ? (value as Sort) : "popular";

export const parsePage = (value: unknown) =>
  Math.min(Math.max(Math.trunc(Number(value)) || 1, 1), 10_000);

export class DatabaseError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
type Failure = { code: string; message: string } | null;
function check(error: Failure) {
  if (error) throw new DatabaseError(error.code, error.message);
}
// Supabase reports this when someone asks for a page past the end.
const PAST_THE_END = "PGRST103";

/** The current visitor or admin, or null for someone who has only browsed. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  if (!isConfigured) return null;
  const supabase = await createClient();
  const { data: session } = await supabase.auth.getClaims();
  if (!session) return null;
  const { data } = await supabase.rpc("my_account").maybeSingle<Viewer>();
  return data;
});

export async function listProjects(options: {
  query?: string;
  /** "submitted" is for the admin list and shows the latest submissions first. */
  sort?: Sort | "submitted";
  page?: number;
}): Promise<Page<ProjectCard>> {
  const { query = "", sort = "popular", page = 1 } = options;
  const supabase = await createClient();
  let request = supabase.from("projects").select(CARD, { count: "exact" });

  if (query.trim()) {
    const key = searchKey(query);
    if (!key) return { items: [], total: 0 };
    request = request.like("title_key", `%${key}%`);
  }

  if (sort === "newest") {
    request = request.order("release_date", { ascending: false });
  } else if (sort === "top") {
    request = request
      .order("average_rating", { ascending: false, nullsFirst: false })
      .order("rating_count", { ascending: false });
  } else if (sort === "popular") {
    request = request.order("rating_count", { ascending: false });
  }

  const from = (page - 1) * PAGE_SIZE;
  const { data, count, error } = await request
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + PAGE_SIZE - 1);
  if (error?.code === PAST_THE_END) return { items: [], total: 0 };
  check(error);
  return { items: (data ?? []) as ProjectCard[], total: count ?? 0 };
}

export const getProject = cache(async (slug: string): Promise<Project | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("projects").select(FULL).eq("slug", slug).maybeSingle();
  check(error);
  return data as Project | null;
});

export async function getProjectById(id: string): Promise<Project | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("projects").select(FULL).eq("id", id).maybeSingle();
  check(error);
  return data as Project | null;
}

/** Where an old link should go after its project was merged into another. */
export async function getRedirectSlug(slug: string): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("slug_redirects")
    .select("projects!inner(slug)")
    .eq("slug", slug)
    .maybeSingle<{ projects: { slug: string } }>();
  return data?.projects.slug ?? null;
}

export async function getMyRating(projectId: string, userId: string): Promise<MyRating | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ratings")
    .select("score, name, review")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .maybeSingle();
  check(error);
  return data;
}

/** The name this visitor used last, so they don't have to type it every time. */
export async function getLastName(userId: string): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ratings")
    .select("name")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  check(error);
  return data?.name ?? "";
}

export const RATINGS_PAGE_SIZE = 20;

/** Everyone's ratings for a project, with written reviews first. */
export async function listRatings(projectId: string, page: number): Promise<Page<Rating>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("project_ratings", {
    p_project_id: projectId,
    p_limit: RATINGS_PAGE_SIZE,
    p_offset: (page - 1) * RATINGS_PAGE_SIZE,
  });
  check(error);
  const items = (data ?? []) as Rating[];
  return { items, total: items[0]?.total ?? 0 };
}

export type RatedProject = ProjectCard & { score: number };

export async function listRatedProjects(
  userId: string,
  options: { sort: "recent" | "highest"; page: number },
): Promise<Page<RatedProject>> {
  const supabase = await createClient();
  let request = supabase
    .from("ratings")
    .select(`score, projects!inner(${CARD})`, { count: "exact" })
    .eq("user_id", userId);
  if (options.sort === "highest") request = request.order("score", { ascending: false });
  const from = (options.page - 1) * PAGE_SIZE;
  const { data, count, error } = await request
    .order("updated_at", { ascending: false })
    .order("project_id")
    .range(from, from + PAGE_SIZE - 1);
  if (error?.code === PAST_THE_END) return { items: [], total: 0 };
  check(error);
  const rows = (data ?? []) as unknown as { score: number; projects: ProjectCard }[];
  return { items: rows.map((row) => ({ ...row.projects, score: row.score })), total: count ?? 0 };
}

export async function listSubmissions(userId: string): Promise<ProjectCard[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .select(CARD)
    .eq("submitted_by", userId)
    .order("created_at", { ascending: false })
    .limit(200);
  check(error);
  return (data ?? []) as ProjectCard[];
}

// The database refuses these for anyone who isn't an administrator.

export async function listVisitors(page: number): Promise<Page<Visitor>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_list_visitors", {
    p_limit: 50,
    p_offset: (page - 1) * 50,
  });
  check(error);
  const items = (data ?? []) as Visitor[];
  return { items, total: items[0]?.total ?? 0 };
}

export async function listLatestRatings(page: number): Promise<Page<AdminRating>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_list_ratings", {
    p_limit: 50,
    p_offset: (page - 1) * 50,
  });
  check(error);
  const items = (data ?? []) as AdminRating[];
  return { items, total: items[0]?.total ?? 0 };
}

export async function listPossibleDuplicates(): Promise<DuplicatePair[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_possible_duplicates");
  check(error);
  return (data ?? []) as DuplicatePair[];
}
