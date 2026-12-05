import {
    pgTable,
    uuid,
    varchar,
    timestamp,
    boolean,
    text,
} from "drizzle-orm/pg-core";
import { usersTable } from "./user";



export const formsTable = pgTable("forms", {
    id: uuid("id").primaryKey().defaultRandom(),

    title: varchar('title', { length: 55 }).notNull(),
    description: varchar('description', { length: 300 }),

    // Look of the public form; one of FORM_THEME_IDS in @repo/services/form/themes.
    // Plain text rather than a pg enum so new themes don't need a migration.
    theme: varchar('theme', { length: 40 }).default('default').notNull(),

    createdBy: uuid('created_by').references(() => usersTable.id),

    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").$onUpdate(() => new Date()),
})
