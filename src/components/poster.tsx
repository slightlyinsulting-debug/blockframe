import { supabaseUrl } from "@/lib/env";

export const posterUrl = (path: string, small = false) =>
  `${supabaseUrl}/storage/v1/object/public/posters/${path}${small ? "-sm" : ""}.webp`;

/** Posters are already sized and compressed on upload, so a plain image is all they need. */
export function Poster(props: {
  path: string;
  alt: string;
  /** How wide the poster appears, so the browser can pick the right file. */
  sizes: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={posterUrl(props.path)}
      srcSet={`${posterUrl(props.path, true)} 400w, ${posterUrl(props.path)} 1000w`}
      sizes={props.sizes}
      alt={props.alt}
      width={1000}
      height={1500}
      loading={props.priority ? "eager" : "lazy"}
      fetchPriority={props.priority ? "high" : "auto"}
      decoding="async"
      className={`bg-panel object-cover ${props.className ?? ""}`}
    />
  );
}
