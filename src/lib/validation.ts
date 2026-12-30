// Checks shared by the forms and the server. The database repeats the important
// ones, so changing a limit here usually means changing it in SQL as well.

export const LIMITS = {
  title: 120,
  descriptionMin: 20,
  description: 600,
  url: 500,
  posterBytes: 4 * 1024 * 1024,
  posterMinWidth: 300,
  posterMinHeight: 450,
} as const;

export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;
export const PASSWORD_MIN = 8;
export const POSTER_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const EARLIEST_RELEASE = "2009-05-01";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string =>
  typeof value === "string" && UUID.test(value);

/** Latest release date accepted: five years from today, as YYYY-MM-DD. */
export function latestRelease(now = new Date()): string {
  const date = new Date(Date.UTC(now.getUTCFullYear() + 5, now.getUTCMonth(), now.getUTCDate()));
  return date.toISOString().slice(0, 10);
}

/** Matches private.title_key() in the database, so "ender boy" finds "Ender-Boy". */
export function searchKey(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "")
    .slice(0, LIMITS.title);
}

/** Returns a clean web address, or null if it isn't a normal public link. */
export function parseProjectUrl(input: string): string | null {
  const text = input.trim();
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }
  const isWeb = url.protocol === "https:" || url.protocol === "http:";
  const isPublicName = /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/i.test(url.hostname);
  if (!isWeb || !isPublicName || url.username || url.password) return null;
  return url.href.length <= LIMITS.url ? url.href : null;
}

export type ProjectField = "title" | "description" | "release_date" | "url" | "poster";
export type ProjectInput = Record<Exclude<ProjectField, "poster">, string>;

export function validateProject(form: FormData): {
  values: ProjectInput;
  errors: Partial<Record<ProjectField, string>>;
} {
  const text = (name: string) => String(form.get(name) ?? "").trim();
  const errors: Partial<Record<ProjectField, string>> = {};

  const title = text("title").replace(/\s+/g, " ");
  if (!title) errors.title = "Enter the project's title.";
  else if (title.length > LIMITS.title) errors.title = `Keep the title under ${LIMITS.title} characters.`;

  const description = text("description").replace(/\r\n/g, "\n");
  if (description.length < LIMITS.descriptionMin) {
    errors.description = `Write at least ${LIMITS.descriptionMin} characters about the plot.`;
  } else if (description.length > LIMITS.description) {
    errors.description = `Keep the description under ${LIMITS.description} characters.`;
  }

  const release_date = text("release_date");
  const isDate = /^\d{4}-\d{2}-\d{2}$/.test(release_date) && !Number.isNaN(Date.parse(release_date));
  if (!isDate) errors.release_date = "Choose the release date.";
  else if (release_date < EARLIEST_RELEASE || release_date > latestRelease()) {
    errors.release_date = "Choose a date between May 2009 and five years from now.";
  }

  const url = parseProjectUrl(text("url"));
  if (!url) errors.url = "Enter the full link to the project, such as https://www.youtube.com/watch?v=…";

  return { values: { title, description, release_date, url: url ?? "" }, errors };
}

/** Only allows redirects to pages on this site. */
export function safePath(value: unknown, fallback = "/"): string {
  const path = Array.isArray(value) ? value[0] : value;
  return typeof path === "string" && /^\/(?![/\\])[^\s\\]*$/.test(path) ? path : fallback;
}
