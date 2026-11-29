import { formatDistanceToNow, format } from "date-fns";

export const FIELD_TYPES = ["TEXT", "NUMBER", "EMAIL", "YES_NO", "PASSWORD"] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  TEXT: "Short text",
  NUMBER: "Number",
  EMAIL: "Email",
  YES_NO: "Yes / No",
  PASSWORD: "Password",
};

/** Public link people open to fill in the form. */
export function getFormLink(formId: string) {
  if (typeof window === "undefined") return `/form/${formId}`;
  return `${window.location.origin}/form/${formId}`;
}

export function formatRelative(date: Date | string | null | undefined) {
  if (!date) return "—";
  return formatDistanceToNow(new Date(date), { addSuffix: true });
}

export function formatDateTime(date: Date | string | null | undefined) {
  if (!date) return "—";
  return format(new Date(date), "d MMM yyyy, h:mm a");
}

export function formatDate(date: Date | string | null | undefined) {
  if (!date) return "—";
  return format(new Date(date), "d MMM yyyy");
}

/** Human-readable answer: "yes"/"no" become "Yes"/"No". */
export function displayAnswer(type: string, value: string | null | undefined) {
  if (value === null || value === undefined || value === "") return null;
  if (type === "YES_NO") return value === "yes" ? "Yes" : value === "no" ? "No" : value;
  return value;
}

/** Builds a CSV file (Excel-friendly, with BOM) and triggers a download. */
export function downloadCsv(filename: string, header: string[], rows: (string | null | undefined)[][]) {
  const escape = (cell: string | null | undefined) => {
    let v = cell ?? "";
    // Stop spreadsheet apps from running answers like "=HYPERLINK(...)" as formulas.
    if (/^[=+\-@\t\r]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v)) v = `'${v}`;
    return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  };
  const csv = [header, ...rows].map((r) => r.map(escape).join(",")).join("\r\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("") || "?";
}
