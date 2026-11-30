/**
 * Turns a model reply into a form draft that is always valid for this app.
 * Open models don't always follow the requested shape exactly, so this is lenient
 * about the input (code fences, synonyms for types, overlong text) and strict about the output.
 */

export type DraftFieldType = "TEXT" | "NUMBER" | "EMAIL" | "YES_NO";

export interface FormDraft {
  title: string;
  description: string | null;
  fields: {
    label: string;
    type: DraftFieldType;
    isRequired: boolean;
    description: string | null;
    placeholder: string | null;
  }[];
}

export const LIMITS = {
  title: 55,
  description: 300,
  label: 100,
  helpText: 500,
  placeholder: 200,
  maxFields: 15,
} as const;

export class DraftParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DraftParseError";
  }
}

/** Pulls the JSON object out of a reply that may be wrapped in prose or ``` fences. */
export function extractJsonObject(reply: string): unknown {
  // Reasoning models may "think out loud" first; drop that so stray braces in it don't confuse us.
  const text = reply.replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/^[\s\S]*<\/think>/i, "").trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1] ?? text;

  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end <= start) throw new DraftParseError("the reply did not contain a JSON object");

  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    throw new DraftParseError("the JSON in the reply was not valid");
  }
}

function asText(value: unknown, max: number): string {
  if (typeof value !== "string" && typeof value !== "number") return "";
  const s = String(value).replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  // Cut at a word boundary where possible so labels don't end mid-word.
  const cut = s.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim();
}

function asBool(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") return ["true", "yes", "required", "1"].includes(value.trim().toLowerCase());
  return value === 1;
}

/** Maps whatever type name the model used onto the four types we allow. Never returns PASSWORD. */
export function normaliseType(value: unknown): DraftFieldType {
  const t = typeof value === "string" ? value.trim().toUpperCase().replace(/[\s/-]+/g, "_") : "";
  if (["EMAIL", "E_MAIL", "EMAIL_ADDRESS"].includes(t)) return "EMAIL";
  if (["NUMBER", "NUMERIC", "INTEGER", "INT", "FLOAT", "DECIMAL", "RATING", "SCALE", "AGE", "QUANTITY"].includes(t)) return "NUMBER";
  if (["YES_NO", "YESNO", "BOOLEAN", "BOOL", "CHECKBOX", "TOGGLE", "Y_N"].includes(t)) return "YES_NO";
  return "TEXT";
}

export function sanitizeDraft(raw: unknown): FormDraft {
  if (!raw || typeof raw !== "object") throw new DraftParseError("the reply was not a JSON object");
  const obj = raw as Record<string, unknown>;

  const title = asText(obj.title, LIMITS.title);
  if (!title) throw new DraftParseError('"title" was missing or empty');

  const rawFields = Array.isArray(obj.fields) ? obj.fields : Array.isArray(obj.questions) ? obj.questions : null;
  if (!rawFields) throw new DraftParseError('"fields" was missing or not a list');

  const seen = new Set<string>();
  const fields: FormDraft["fields"] = [];

  for (const item of rawFields) {
    if (!item || typeof item !== "object") continue;
    const f = item as Record<string, unknown>;

    const label = asText(f.label ?? f.question ?? f.name, LIMITS.label);
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue; // drop duplicate questions
    seen.add(key);

    const type = normaliseType(f.type);
    fields.push({
      label,
      type,
      isRequired: asBool(f.isRequired ?? f.required),
      description: asText(f.description ?? f.helpText, LIMITS.helpText) || null,
      placeholder: type === "YES_NO" ? null : asText(f.placeholder, LIMITS.placeholder) || null,
    });

    if (fields.length >= LIMITS.maxFields) break;
  }

  if (fields.length === 0) throw new DraftParseError("the form had no usable questions");

  return {
    title,
    description: asText(obj.description, LIMITS.description) || null,
    fields,
  };
}

export function parseDraft(reply: string): FormDraft {
  return sanitizeDraft(extractJsonObject(reply));
}
