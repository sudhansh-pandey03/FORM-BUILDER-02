import { z } from 'zod'
import { FORM_THEME_IDS } from '@repo/services/form/themes'

const formThemeEnum = z.enum(FORM_THEME_IDS).describe('Look of the public form')

export const createFormInputModel = z.object({
    title: z.string().trim().min(1, 'Title is required').max(55).describe('Title of the form'),
    description: z.string().max(300).optional().describe('Description of the form'),
    theme: formThemeEnum.optional(),
})

export const createFormOutputModel = z.object({
    id: z.string().describe('ID of the created form'),
})

export const listFormsOutputModel = z.array(
    z.object({
        id: z.string().describe('ID of the form'),
        title: z.string().describe('Title of the form'),
        description: z.string().nullable().optional().describe('Description of the form'),
        theme: formThemeEnum,
        createdAt: z.date().nullable().describe('Creation timestamp'),
        updatedAt: z.date().nullable().describe('Last updated timestamp'),
        responseCount: z.number().describe('Number of responses received'),
        lastResponseAt: z.date().nullable().describe('When the latest response arrived'),
    })
)

export const updateFormInputModel = z.object({
    formId: z.string().uuid().describe('UUID of the form'),
    title: z.string().trim().min(1, 'Title is required').max(55).optional(),
    description: z.string().max(300).nullable().optional(),
    theme: formThemeEnum.optional(),
})

export const updateFormOutputModel = z.object({
    id: z.string(),
})

export const deleteFormInputModel = z.object({
    formId: z.string().uuid().describe('UUID of the form to delete'),
})

export const deleteFormOutputModel = z.object({
    id: z.string(),
})

// Form Field models
const fieldTypeEnum = z.enum(['TEXT', 'NUMBER', 'EMAIL', 'YES_NO', 'PASSWORD'])

const formFieldObject = z.object({
    id: z.string().describe('ID of the field'),
    label: z.string().describe('Display label'),
    labelKey: z.string().describe('Immutable slug key'),
    type: fieldTypeEnum,
    description: z.string().nullable().optional(),
    placeholder: z.string().nullable().optional(),
    isRequired: z.boolean(),
    index: z.string().describe('Fractional index for ordering'),
})

export const createFieldInputModel = z.object({
    formId: z.string().uuid().describe('UUID of the form'),
    label: z.string().trim().min(1, 'Label is required').max(100).describe('Display label for the field'),
    type: fieldTypeEnum.describe('Type of the field'),
    description: z.string().optional(),
    placeholder: z.string().optional(),
    isRequired: z.boolean().optional().default(false),
})

export const createFieldOutputModel = z.object({
    id: z.string(),
    labelKey: z.string(),
    index: z.string(),
})

export const updateFieldInputModel = z.object({
    fieldId: z.string().uuid().describe('UUID of the field to update'),
    label: z.string().trim().min(1, 'Label is required').max(100).optional(),
    type: fieldTypeEnum.optional(),
    description: z.string().nullable().optional(),
    placeholder: z.string().nullable().optional(),
    isRequired: z.boolean().optional(),
})

export const updateFieldOutputModel = z.object({
    id: z.string(),
})

export const deleteFieldInputModel = z.object({
    fieldId: z.string().uuid().describe('UUID of the field to delete'),
})

export const deleteFieldOutputModel = z.object({
    id: z.string(),
})

export const getFieldsInputModel = z.object({
    formId: z.string().uuid().describe('UUID of the form'),
})

export const getFieldsOutputModel = z.array(formFieldObject)

export const getFormInputModel = z.object({
    formId: z.string().uuid().describe('UUID of the form'),
})

export const getFormOutputModel = z.object({
    id: z.string(),
    title: z.string(),
    description: z.string().nullable().optional(),
    theme: formThemeEnum,
    createdAt: z.date().nullable(),
    updatedAt: z.date().nullable(),
    fields: z.array(formFieldObject),
}).nullable()

export const submitFormInputModel = z.object({
    formId: z.string().uuid().describe('UUID of the form being submitted'),
    values: z.array(z.object({
        formFieldId: z.string().uuid().describe('UUID of the form field'),
        value: z.string().max(5000, 'Answers must be at most 5000 characters').describe('Answer value for this field'),
    })).max(200),
})

export const submitFormOutputModel = z.object({
    id: z.string().describe('ID of the created submission'),
})

export const getFormSubmissionsInputModel = z.object({
    formId: z.string().uuid().describe('UUID of the form'),
})

export const getFormSubmissionsOutputModel = z.array(
    z.object({
        id: z.string(),
        createdAt: z.date().nullable(),
        values: z.array(z.object({
            formFieldId: z.string(),
            value: z.string(),
        })).nullable(),
    })
)

export const moveFieldInputModel = z.object({
    fieldId: z.string().uuid().describe('UUID of the field to move'),
    direction: z.enum(['up', 'down']),
})

export const moveFieldOutputModel = z.object({
    id: z.string(),
})

export const listAllSubmissionsInputModel = z.object({
    limit: z.number().int().min(1).max(100).default(20),
    cursor: z.number().int().min(0).nullish().describe('Offset returned as nextCursor by the previous page'),
    formId: z.string().uuid().optional().describe('Only show responses for this form'),
    search: z.string().max(200).optional().describe('Text to look for inside answers'),
})

export const listAllSubmissionsOutputModel = z.object({
    items: z.array(z.object({
        id: z.string(),
        formId: z.string(),
        formTitle: z.string(),
        createdAt: z.date().nullable(),
        answers: z.array(z.object({
            fieldId: z.string(),
            label: z.string(),
            type: fieldTypeEnum,
            value: z.string().nullable(),
        })),
    })),
    nextCursor: z.number().nullable(),
})

export const getDashboardStatsInputModel = z.object({
    days: z.number().int().min(1).max(365).default(30),
})

export const getDashboardStatsOutputModel = z.object({
    formCount: z.number(),
    responseCount: z.number(),
    responsesLastWeek: z.number(),
    latestResponseAt: z.date().nullable(),
    series: z.array(z.object({ date: z.string(), count: z.number() })),
})

export const generateWithAiInputModel = z.object({
    prompt: z.string().trim()
        .min(5, 'Describe the form you want in a few words')
        .max(1000, 'Keep the description under 1000 characters')
        .describe('What the form is for, in plain language'),
    theme: formThemeEnum.optional().describe('Theme the generated form starts with'),
})

export const generateWithAiOutputModel = z.object({
    jobId: z.string().describe('Poll getAiFormJob with this id'),
})

export const getAiFormJobInputModel = z.object({
    jobId: z.string().uuid(),
})

export const getAiFormJobOutputModel = z.object({
    id: z.string(),
    status: z.enum(['QUEUED', 'RUNNING', 'COMPLETED', 'FAILED']),
    formId: z.string().nullable(),
    error: z.string().nullable(),
})
