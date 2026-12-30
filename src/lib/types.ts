export type Viewer = { id: string; username: string; role: "member" | "admin"; suspended: boolean };

export type ProjectCard = {
  id: string;
  slug: string;
  title: string;
  release_date: string;
  poster_path: string;
  average_rating: number | null;
  rating_count: number;
};

export type Project = ProjectCard & {
  description: string;
  url: string;
  submitted_by: string | null;
  created_at: string;
};

export type Page<T> = { items: T[]; total: number };

export type AdminUser = {
  id: string;
  username: string;
  email: string;
  role: Viewer["role"];
  suspended: boolean;
  created_at: string;
  project_count: number;
  rating_count: number;
  total: number;
};

export type DuplicatePair = {
  a_id: string;
  a_title: string;
  a_slug: string;
  b_id: string;
  b_title: string;
  b_slug: string;
};

/** What a server action reports back when it doesn't redirect. */
export type ActionResult = { error?: string };
