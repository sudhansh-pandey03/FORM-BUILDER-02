import { pgTable, uuid, text, varchar, timestamp, pgEnum, index } from "drizzle-orm/pg-core";
import { usersTable } from "./user";
import { formsTable } from "./form";

export const aiFormJobStatusEnum = pgEnum("ai_form_job_status", ["QUEUED", "RUNNING", "COMPLETED", "FAILED"]);

/**
 * One "create a form with AI" request. The Inngest workflow moves it
 * QUEUED → RUNNING → COMPLETED (with formId) or FAILED (with error),
 * and the web app polls it to know when to open the new form.
 */
export const aiFormJobsTable = pgTable("ai_form_jobs", {
    id: uuid("id").primaryKey().defaultRandom(),

    userId: uuid("user_id").references(() => usersTable.id, { onDelete: "cascade" }).notNull(),

    prompt: text("prompt").notNull(),

    // Theme the generated form is created with.
    theme: varchar("theme", { length: 40 }).default("default").notNull(),

    status: aiFormJobStatusEnum("status").default("QUEUED").notNull(),

    formId: uuid("form_id").references(() => formsTable.id, { onDelete: "set null" }),

    error: text("error"),

    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").$onUpdate(() => new Date()),
}, (table) => [
    index("ai_form_jobs_user_created_idx").on(table.userId, table.createdAt),
]);

export type SelectAiFormJob = typeof aiFormJobsTable.$inferSelect;
