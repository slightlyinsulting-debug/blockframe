"use client";

import { useSyncExternalStore } from "react";
import { formatDate } from "@/lib/format";

const never = () => () => {};

/** A moment in time, shown as the date on the visitor's own clock. */
export function LocalDate({ value }: { value: string }) {
  const text = useSyncExternalStore(
    never,
    () => new Intl.DateTimeFormat("en-US", { dateStyle: "long" }).format(new Date(value)),
    () => formatDate(value),
  );
  return <time dateTime={value}>{text}</time>;
}
