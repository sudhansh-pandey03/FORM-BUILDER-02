import { db, eq, max, asc, desc, and, gt, lt } from '@repo/database'
import { formFieldsTable } from '@repo/database/models/form-field'
import {
    type CreateFieldInputType, createFieldInput,
    type UpdateFieldInputType, updateFieldInput,
    type DeleteFieldInputType, deleteFieldInput,
    type GetFieldsInputType, getFieldsInput,
    type MoveFieldInputType, moveFieldInput,
} from './model'
import { ServiceError } from '../errors'

export function toLabelKey(label: string): string {
    return label
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
}

class FormFieldService {

    /** Returns the ID of the form a field belongs to, or throws NOT_FOUND. */
    public async getFormIdOfField(fieldId: string) {
        const rows = await db
            .select({ formId: formFieldsTable.formId })
            .from(formFieldsTable)
            .where(eq(formFieldsTable.id, fieldId))

        const formId = rows[0]?.formId
        if (!formId) throw new ServiceError('NOT_FOUND', 'Field not found')
        return formId
    }

    private async getNextIndex(formId: string): Promise<string> {
        const result = await db
            .select({ maxIndex: max(formFieldsTable.index) })
            .from(formFieldsTable)
            .where(eq(formFieldsTable.formId, formId))

        const current = result[0]?.maxIndex
        const next = current ? parseFloat(current) + 1 : 1
        return next.toFixed(2)
    }

    public async createField(payload: CreateFieldInputType) {
        const { label, type, formId, description, placeholder, isRequired } =
            await createFieldInput.parseAsync(payload)

        const labelKey = toLabelKey(label)
        const index = await this.getNextIndex(formId)

        const result = await db
            .insert(formFieldsTable)
            .values({ label, labelKey, type, formId, description, placeholder, isRequired, index })
            .returning({ id: formFieldsTable.id })

        if (!result || result.length === 0 || !result[0]?.id)
            throw new Error(`Something went wrong while creating the field`)

        return { id: result[0].id, labelKey, index }
    }

    public async updateField(payload: UpdateFieldInputType) {
        const { fieldId, ...updates } = await updateFieldInput.parseAsync(payload)

        const patch: Partial<typeof formFieldsTable.$inferInsert> = {}
        if (updates.label !== undefined) patch.label = updates.label
        if (updates.type !== undefined) patch.type = updates.type
        if ('description' in updates) patch.description = updates.description ?? null
        if ('placeholder' in updates) patch.placeholder = updates.placeholder ?? null
        if (updates.isRequired !== undefined) patch.isRequired = updates.isRequired

        if (Object.keys(patch).length === 0) throw new ServiceError('BAD_REQUEST', 'No fields provided to update')

        const result = await db
            .update(formFieldsTable)
            .set(patch)
            .where(eq(formFieldsTable.id, fieldId))
            .returning({ id: formFieldsTable.id })

        if (!result || result.length === 0) throw new ServiceError('NOT_FOUND', 'Field not found')

        return { id: result[0]!.id }
    }

    public async getFields(payload: GetFieldsInputType) {
        const { formId } = await getFieldsInput.parseAsync(payload)

        return db
            .select({
                id: formFieldsTable.id,
                label: formFieldsTable.label,
                labelKey: formFieldsTable.labelKey,
                type: formFieldsTable.type,
                description: formFieldsTable.description,
                placeholder: formFieldsTable.placeholder,
                isRequired: formFieldsTable.isRequired,
                index: formFieldsTable.index,
            })
            .from(formFieldsTable)
            .where(eq(formFieldsTable.formId, formId))
            .orderBy(asc(formFieldsTable.index))
    }

    public async deleteField(payload: DeleteFieldInputType) {
        const { fieldId } = await deleteFieldInput.parseAsync(payload)

        const result = await db
            .delete(formFieldsTable)
            .where(eq(formFieldsTable.id, fieldId))
            .returning({ id: formFieldsTable.id })

        if (!result || result.length === 0) throw new ServiceError('NOT_FOUND', 'Field not found')

        return { id: result[0]!.id }
    }

    /** Swaps a field with its neighbour above or below to reorder the form. */
    public async moveField(payload: MoveFieldInputType) {
        const { fieldId, direction } = await moveFieldInput.parseAsync(payload)

        return db.transaction(async (tx) => {
            const [current] = await tx
                .select({ id: formFieldsTable.id, formId: formFieldsTable.formId, index: formFieldsTable.index })
                .from(formFieldsTable)
                .where(eq(formFieldsTable.id, fieldId))

            if (!current || !current.formId) throw new ServiceError('NOT_FOUND', 'Field not found')

            const [neighbour] = await tx
                .select({ id: formFieldsTable.id, index: formFieldsTable.index })
                .from(formFieldsTable)
                .where(and(
                    eq(formFieldsTable.formId, current.formId),
                    direction === 'up' ? lt(formFieldsTable.index, current.index) : gt(formFieldsTable.index, current.index),
                ))
                .orderBy(direction === 'up' ? desc(formFieldsTable.index) : asc(formFieldsTable.index))
                .limit(1)

            // Already first / last — nothing to do.
            if (!neighbour) return { id: current.id }

            // (form_id, index) is unique, so park one row on a temporary index while swapping.
            await tx.update(formFieldsTable).set({ index: '-1' }).where(eq(formFieldsTable.id, current.id))
            await tx.update(formFieldsTable).set({ index: current.index }).where(eq(formFieldsTable.id, neighbour.id))
            await tx.update(formFieldsTable).set({ index: neighbour.index }).where(eq(formFieldsTable.id, current.id))

            return { id: current.id }
        })
    }

}

export default FormFieldService
