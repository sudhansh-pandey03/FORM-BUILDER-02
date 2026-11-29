import { db, eq, desc, and, inArray, sql, asc } from '@repo/database'
import { formSubmissionTable } from '@repo/database/models/form-submission'
import { formsTable } from '@repo/database/models/form'
import { formFieldsTable } from '@repo/database/models/form-field'
import { ServiceError } from '../errors'
import {
    type SubmitFormInputType, submitFormInput,
    type GetFormSubmissionsInputType, getFormSubmissionsInput,
    type ListAllSubmissionsInputType, listAllSubmissionsInput,
} from './model'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

class FormSubmissionService {

    /**
     * Validates answers against the form's current fields before saving:
     * every field must belong to the form, required fields must be answered,
     * and values must match the field type.
     */
    public async submitForm(payload: SubmitFormInputType) {
        const { formId, values } = await submitFormInput.parseAsync(payload)

        const [form] = await db.select({ id: formsTable.id }).from(formsTable).where(eq(formsTable.id, formId))
        if (!form) throw new ServiceError('NOT_FOUND', 'This form does not exist or has been removed')

        const fields = await db
            .select({
                id: formFieldsTable.id,
                label: formFieldsTable.label,
                type: formFieldsTable.type,
                isRequired: formFieldsTable.isRequired,
            })
            .from(formFieldsTable)
            .where(eq(formFieldsTable.formId, formId))

        if (fields.length === 0) throw new ServiceError('BAD_REQUEST', 'This form has no questions yet')

        const fieldsById = new Map(fields.map(f => [f.id, f]))
        const answers = new Map<string, string>()

        for (const { formFieldId, value } of values) {
            const field = fieldsById.get(formFieldId)
            if (!field) throw new ServiceError('BAD_REQUEST', 'The form has changed since you opened it. Please reload and try again.')
            if (answers.has(formFieldId)) throw new ServiceError('BAD_REQUEST', `"${field.label}" was answered more than once`)

            const trimmed = field.type === 'PASSWORD' ? value : value.trim()
            if (trimmed === '') continue

            if (field.type === 'EMAIL' && !EMAIL_PATTERN.test(trimmed)) {
                throw new ServiceError('BAD_REQUEST', `"${field.label}" must be a valid email address`)
            }
            if (field.type === 'NUMBER' && !Number.isFinite(Number(trimmed))) {
                throw new ServiceError('BAD_REQUEST', `"${field.label}" must be a number`)
            }
            if (field.type === 'YES_NO' && trimmed !== 'yes' && trimmed !== 'no') {
                throw new ServiceError('BAD_REQUEST', `"${field.label}" must be Yes or No`)
            }

            answers.set(formFieldId, trimmed)
        }

        const missing = fields.filter(f => f.isRequired && !answers.has(f.id))
        if (missing.length > 0) {
            throw new ServiceError('BAD_REQUEST', `Please answer: ${missing.map(f => f.label).join(', ')}`)
        }

        if (answers.size === 0) throw new ServiceError('BAD_REQUEST', 'Please answer at least one question')

        const result = await db
            .insert(formSubmissionTable)
            .values({
                formId,
                values: [...answers].map(([formFieldId, value]) => ({ formFieldId, value })),
            })
            .returning({ id: formSubmissionTable.id })

        if (!result || result.length === 0 || !result[0]?.id)
            throw new Error('Something went wrong while saving your submission')

        return { id: result[0].id }
    }

    public async getFormSubmissions(payload: GetFormSubmissionsInputType) {
        const { formId } = await getFormSubmissionsInput.parseAsync(payload)

        return await db
            .select({
                id: formSubmissionTable.id,
                values: formSubmissionTable.values,
                createdAt: formSubmissionTable.createdAt,
            })
            .from(formSubmissionTable)
            .where(eq(formSubmissionTable.formId, formId))
            .orderBy(desc(formSubmissionTable.createdAt))
    }

    /**
     * Every response to every form owned by `userId`, newest first, with each
     * answer resolved to its question label. Paginated with an offset cursor.
     */
    public async listAllSubmissions(payload: ListAllSubmissionsInputType & { userId: string }) {
        const { limit, cursor, formId, search } = await listAllSubmissionsInput.parseAsync(payload)
        const offset = cursor ?? 0

        const conditions = [eq(formsTable.createdBy, payload.userId)]
        if (formId) conditions.push(eq(formSubmissionTable.formId, formId))
        if (search) {
            const escaped = search.replace(/[\\%_]/g, (c) => `\\${c}`)
            // Match only answer values, not the JSON keys or field IDs.
            conditions.push(sql`exists (select 1 from json_array_elements(${formSubmissionTable.values}) as answer where answer->>'value' ilike ${`%${escaped}%`})`)
        }

        const rows = await db
            .select({
                id: formSubmissionTable.id,
                formId: formsTable.id,
                formTitle: formsTable.title,
                values: formSubmissionTable.values,
                createdAt: formSubmissionTable.createdAt,
            })
            .from(formSubmissionTable)
            .innerJoin(formsTable, eq(formsTable.id, formSubmissionTable.formId))
            .where(and(...conditions))
            .orderBy(desc(formSubmissionTable.createdAt), desc(formSubmissionTable.id))
            .limit(limit + 1)
            .offset(offset)

        const hasMore = rows.length > limit
        const page = hasMore ? rows.slice(0, limit) : rows

        // Resolve field labels for every form that appears on this page.
        const formIds = [...new Set(page.map(r => r.formId))]
        const fields = formIds.length === 0 ? [] : await db
            .select({
                id: formFieldsTable.id,
                formId: formFieldsTable.formId,
                label: formFieldsTable.label,
                type: formFieldsTable.type,
                index: formFieldsTable.index,
            })
            .from(formFieldsTable)
            .where(inArray(formFieldsTable.formId, formIds))
            .orderBy(asc(formFieldsTable.index))

        const items = page.map(row => {
            const answerById = new Map((row.values ?? []).map(v => [v.formFieldId, v.value]))
            const formFields = fields.filter(f => f.formId === row.formId)

            const answers = formFields.map(f => ({
                fieldId: f.id,
                label: f.label,
                type: f.type,
                value: answerById.get(f.id) ?? null,
            }))

            // Answers to questions that were later deleted are kept, just unlabeled.
            const knownIds = new Set(formFields.map(f => f.id))
            for (const [fieldId, value] of answerById) {
                if (!knownIds.has(fieldId)) answers.push({ fieldId, label: 'Deleted question', type: 'TEXT', value })
            }

            return {
                id: row.id,
                formId: row.formId,
                formTitle: row.formTitle,
                createdAt: row.createdAt,
                answers,
            }
        })

        return { items, nextCursor: hasMore ? offset + limit : null }
    }

}

export default FormSubmissionService
