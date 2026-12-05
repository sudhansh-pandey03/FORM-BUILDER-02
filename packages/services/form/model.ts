import { z } from 'zod'
import { FORM_THEME_IDS } from './themes'

export const formThemeSchema = z.enum(FORM_THEME_IDS).describe('Look of the public form')

export const createFormInput = z.object({
    title: z.string().trim().min(1, 'Title is required').max(55).describe('Title of the form'),
    description: z.string().max(300).optional().describe('Description of the form'),
    createdBy: z.string().uuid().describe('UUID of the user creating the form'),
    theme: formThemeSchema.optional(),
})

export type CreateFormInputType = z.infer<typeof createFormInput>

export const listFormsByUserIdInput = z.object({
    userId: z.string().uuid().describe('UUID of the user'),
})

export type ListFormsByUserIdInputType = z.infer<typeof listFormsByUserIdInput>

export const getFormByIdInput = z.object({
    formId: z.string().uuid().describe('UUID of the form'),
})

export type GetFormByIdInputType = z.infer<typeof getFormByIdInput>

export const updateFormInput = z.object({
    formId: z.string().uuid().describe('UUID of the form'),
    title: z.string().trim().min(1, 'Title is required').max(55).optional(),
    description: z.string().max(300).nullable().optional(),
    theme: formThemeSchema.optional(),
})

export type UpdateFormInputType = z.infer<typeof updateFormInput>

export const deleteFormInput = z.object({
    formId: z.string().uuid().describe('UUID of the form'),
})

export type DeleteFormInputType = z.infer<typeof deleteFormInput>

export const createFormWithFieldsInput = z.object({
    title: z.string().trim().min(1, 'Title is required').max(55),
    description: z.string().max(300).optional(),
    createdBy: z.string().uuid(),
    theme: formThemeSchema.optional(),
    fields: z.array(z.object({
        label: z.string().trim().min(1).max(100),
        type: z.enum(['TEXT', 'NUMBER', 'EMAIL', 'YES_NO', 'PASSWORD']),
        isRequired: z.boolean(),
        description: z.string().max(500).nullable().optional(),
        placeholder: z.string().max(200).nullable().optional(),
    })).max(50),
})

export type CreateFormWithFieldsInputType = z.infer<typeof createFormWithFieldsInput>
