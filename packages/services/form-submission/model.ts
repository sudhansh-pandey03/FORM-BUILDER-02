import { z } from 'zod'

export const MAX_ANSWER_LENGTH = 5000

export const submitFormInput = z.object({
    formId: z.string().uuid().describe('UUID of the form being submitted'),
    values: z.array(z.object({
        formFieldId: z.string().uuid().describe('UUID of the form field'),
        value: z.string().max(MAX_ANSWER_LENGTH, `Answers must be at most ${MAX_ANSWER_LENGTH} characters`).describe('Answer value for this field'),
    })).max(200),
})

export type SubmitFormInputType = z.infer<typeof submitFormInput>

export const getFormSubmissionsInput = z.object({
    formId: z.string().uuid().describe('UUID of the form'),
})

export type GetFormSubmissionsInputType = z.infer<typeof getFormSubmissionsInput>

export const listAllSubmissionsInput = z.object({
    limit: z.number().int().min(1).max(100).default(20),
    cursor: z.number().int().min(0).nullish(),
    formId: z.string().uuid().optional(),
    search: z.string().trim().max(200).optional().transform(s => s || undefined),
})

export type ListAllSubmissionsInputType = z.input<typeof listAllSubmissionsInput>
