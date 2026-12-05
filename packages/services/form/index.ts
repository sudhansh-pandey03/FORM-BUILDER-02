import { db, eq, asc, desc, and, count, gte, max, sql } from '@repo/database'
import { formsTable } from '@repo/database/models/form'
import { formFieldsTable } from '@repo/database/models/form-field'
import { formSubmissionTable } from '@repo/database/models/form-submission'
import { ServiceError } from '../errors'
import { toLabelKey } from '../form-field'
import {
    type CreateFormInputType, createFormInput,
    type ListFormsByUserIdInputType, listFormsByUserIdInput,
    type GetFormByIdInputType, getFormByIdInput,
    type UpdateFormInputType, updateFormInput,
    type DeleteFormInputType, deleteFormInput,
    type CreateFormWithFieldsInputType, createFormWithFieldsInput,
} from './model'
import { FORM_THEME_IDS, DEFAULT_FORM_THEME, type FormThemeId } from './themes'

/** A theme id read from the database; unknown values (e.g. a removed theme) fall back to the default. */
export function toFormThemeId(value: string | null | undefined): FormThemeId {
    return (FORM_THEME_IDS as readonly string[]).includes(value ?? '') ? (value as FormThemeId) : DEFAULT_FORM_THEME
}

class FormService {

    /**
     * Throws NOT_FOUND unless `formId` exists and belongs to `userId`.
     * NOT_FOUND (rather than FORBIDDEN) avoids confirming that someone else's form exists.
     */
    public async assertFormOwner(formId: string, userId: string) {
        const rows = await db
            .select({ id: formsTable.id })
            .from(formsTable)
            .where(and(eq(formsTable.id, formId), eq(formsTable.createdBy, userId)))

        if (rows.length === 0) throw new ServiceError('NOT_FOUND', 'Form not found')
    }

    public async createForm(payload: CreateFormInputType) {
        const { title, description, createdBy, theme } = await createFormInput.parseAsync(payload)

        const result = await db.insert(formsTable).values({ title, description, createdBy, theme }).returning({
            id: formsTable.id,
        })

        if (!result || result.length === 0 || !result[0]?.id) throw new Error(`Something went wrong while creating the form`)

        return { id: result[0].id }
    }

    /**
     * Creates a form and all of its questions in one transaction, so a form is never
     * left half-created. Used by AI generation; inputs are validated by the same rules
     * as manually created forms.
     */
    public async createFormWithFields(payload: CreateFormWithFieldsInputType) {
        const { title, description, createdBy, theme, fields } = await createFormWithFieldsInput.parseAsync(payload)

        return db.transaction(async (tx) => {
            const [form] = await tx.insert(formsTable).values({ title, description, createdBy, theme }).returning({ id: formsTable.id })
            if (!form) throw new Error('Something went wrong while creating the form')

            if (fields.length > 0) {
                await tx.insert(formFieldsTable).values(fields.map((field, i) => ({
                    formId: form.id,
                    label: field.label,
                    labelKey: toLabelKey(field.label),
                    type: field.type,
                    description: field.description ?? null,
                    placeholder: field.placeholder ?? null,
                    isRequired: field.isRequired,
                    index: (i + 1).toFixed(2),
                })))
            }

            return { id: form.id }
        })
    }

    public async updateForm(payload: UpdateFormInputType) {
        const { formId, title, description, theme } = await updateFormInput.parseAsync(payload)

        const patch: Partial<typeof formsTable.$inferInsert> = {}
        if (title !== undefined) patch.title = title
        if (description !== undefined) patch.description = description || null
        if (theme !== undefined) patch.theme = theme

        if (Object.keys(patch).length === 0) throw new ServiceError('BAD_REQUEST', 'Nothing to update')

        await db.update(formsTable).set(patch).where(eq(formsTable.id, formId))
        return { id: formId }
    }

    /** Deletes a form together with its fields and submissions. */
    public async deleteForm(payload: DeleteFormInputType) {
        const { formId } = await deleteFormInput.parseAsync(payload)

        await db.transaction(async (tx) => {
            await tx.delete(formSubmissionTable).where(eq(formSubmissionTable.formId, formId))
            await tx.delete(formFieldsTable).where(eq(formFieldsTable.formId, formId))
            await tx.delete(formsTable).where(eq(formsTable.id, formId))
        })

        return { id: formId }
    }

    public async listFormsByUserId(payload: ListFormsByUserIdInputType) {
        const { userId } = await listFormsByUserIdInput.parseAsync(payload)

        const forms = await db.select({
            id: formsTable.id,
            title: formsTable.title,
            description: formsTable.description,
            theme: formsTable.theme,
            createdAt: formsTable.createdAt,
            updatedAt: formsTable.updatedAt,
            responseCount: count(formSubmissionTable.id),
            lastResponseAt: max(formSubmissionTable.createdAt),
        })
            .from(formsTable)
            .leftJoin(formSubmissionTable, eq(formSubmissionTable.formId, formsTable.id))
            .where(eq(formsTable.createdBy, userId))
            .groupBy(formsTable.id)
            .orderBy(desc(formsTable.createdAt))

        return forms.map(f => ({ ...f, theme: toFormThemeId(f.theme) }))
    }

    public async getFormById(payload: GetFormByIdInputType) {
        const { formId } = await getFormByIdInput.parseAsync(payload)

        const rows = await db
            .select({
                id: formsTable.id,
                title: formsTable.title,
                description: formsTable.description,
                theme: formsTable.theme,
                createdAt: formsTable.createdAt,
                updatedAt: formsTable.updatedAt,
                field: {
                    id: formFieldsTable.id,
                    label: formFieldsTable.label,
                    labelKey: formFieldsTable.labelKey,
                    type: formFieldsTable.type,
                    description: formFieldsTable.description,
                    placeholder: formFieldsTable.placeholder,
                    isRequired: formFieldsTable.isRequired,
                    index: formFieldsTable.index,
                },
            })
            .from(formsTable)
            .leftJoin(formFieldsTable, eq(formFieldsTable.formId, formsTable.id))
            .where(eq(formsTable.id, formId))
            .orderBy(asc(formFieldsTable.index))

        if (rows.length === 0) return null

        const { id, title, description, theme, createdAt, updatedAt } = rows[0]!
        // A form with no fields yields one row whose `field` is null — drop it.
        const fields = rows.flatMap(r => (r.field && r.field.id ? [r.field] : []))

        return { id, title, description, theme: toFormThemeId(theme), createdAt, updatedAt, fields }
    }

    /** Headline numbers plus a per-day response series for the dashboard. */
    public async getDashboardStats(payload: { userId: string; days?: number }) {
        const { userId } = payload
        const days = Math.min(Math.max(payload.days ?? 30, 1), 365)

        const since = new Date()
        since.setHours(0, 0, 0, 0)
        since.setDate(since.getDate() - (days - 1))

        const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)

        const ownedForm = eq(formsTable.createdBy, userId)

        const [formCountRow] = await db.select({ value: count() }).from(formsTable).where(ownedForm)

        const [responseTotals] = await db
            .select({
                total: count(formSubmissionTable.id),
                lastWeek: sql<number>`count(*) filter (where ${formSubmissionTable.createdAt} >= ${weekAgo})`.mapWith(Number),
                latest: max(formSubmissionTable.createdAt),
            })
            .from(formSubmissionTable)
            .innerJoin(formsTable, eq(formsTable.id, formSubmissionTable.formId))
            .where(ownedForm)

        const day = sql<string>`to_char(date_trunc('day', ${formSubmissionTable.createdAt}), 'YYYY-MM-DD')`
        const perDay = await db
            .select({ date: day, count: count() })
            .from(formSubmissionTable)
            .innerJoin(formsTable, eq(formsTable.id, formSubmissionTable.formId))
            .where(and(ownedForm, gte(formSubmissionTable.createdAt, since)))
            .groupBy(day)

        // Fill gaps so the chart has one point per day.
        const byDate = new Map(perDay.map(r => [r.date, r.count]))
        const series: { date: string; count: number }[] = []
        for (let i = 0; i < days; i++) {
            const d = new Date(since)
            d.setDate(since.getDate() + i)
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
            series.push({ date: key, count: byDate.get(key) ?? 0 })
        }

        return {
            formCount: formCountRow?.value ?? 0,
            responseCount: responseTotals?.total ?? 0,
            responsesLastWeek: responseTotals?.lastWeek ?? 0,
            latestResponseAt: responseTotals?.latest ?? null,
            series,
        }
    }

}

export default FormService
