export const releaseYear = (date: string) => date.slice(0, 4);

export const formatDate = (date: string) =>
  new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" }).format(new Date(date));

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;

/** Turns a stored score (1 to 10) into stars (0.5 to 5). */
export const toStars = (score: number) => score / 2;

export const starLabel = (stars: number) =>
  stars === 0.5 ? "half a star" : stars === 1 ? "1 star" : `${stars} stars`;

export const linkHost = (url: string) => new URL(url).hostname.replace(/^www\./, "");
