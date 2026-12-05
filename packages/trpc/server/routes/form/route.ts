import { z } from "zod";
import { authenticatedProcedure, publicProcedure, router } from "../../trpc";
import { generatePath } from "../../utils/path-generator";
import { formService, formFieldService, formSubmissionService } from "../../services";
import { ServiceError } from "@repo/services/errors";
import { inngest, aiFormGenerateRequested } from "@repo/ai/inngest";
import { aiFormJobService } from "@repo/ai/jobs";
import { isAiFormGenerationEnabled } from "@repo/ai/form-generator";
import {
    createFormInputModel, createFormOutputModel, listFormsOutputModel,
    updateFormInputModel, updateFormOutputModel,
    deleteFormInputModel, deleteFormOutputModel,
    createFieldInputModel, createFieldOutputModel,
    updateFieldInputModel, updateFieldOutputModel,
    deleteFieldInputModel, deleteFieldOutputModel,
    moveFieldInputModel, moveFieldOutputModel,
    getFieldsInputModel, getFieldsOutputModel,
    getFormInputModel, getFormOutputModel,
    submitFormInputModel, submitFormOutputModel,
    getFormSubmissionsInputModel, getFormSubmissionsOutputModel,
    listAllSubmissionsInputModel, listAllSubmissionsOutputModel,
    getDashboardStatsInputModel, getDashboardStatsOutputModel,
    generateWithAiInputModel, generateWithAiOutputModel,
    getAiFormJobInputModel, getAiFormJobOutputModel,
} from "./model";

/** Per-user cap on AI generations, counted from the jobs table so it holds across servers/restarts. */
const AI_GENERATIONS_PER_HOUR = 10

const TAGS = ["Form"];
const getPath = generatePath("/form");

/** Throws NOT_FOUND unless the field's form belongs to the user. */
async function assertFieldOwner(fieldId: string, userId: string) {
    const formId = await formFieldService.getFormIdOfField(fieldId)
    await formService.assertFormOwner(formId, userId)
}

export const formRouter = router({
    createForm: authenticatedProcedure.meta({
        openapi: {
            method: 'POST',
            path: getPath('/createForm'),
            tags: TAGS,
            protect: true
        }
    })
        .input(createFormInputModel)
        .output(createFormOutputModel)
        .mutation(async ({ input, ctx }) => {
            const { title, description, theme } = input

            const { id } = await formService.createForm({
                title,
                description,
                theme,
                createdBy: ctx.user.id,
            })

            return { id }
        }),

    listForms: authenticatedProcedure.meta({
        openapi: {
            method: 'POST',
            path: getPath('/listForms'),
            tags: TAGS,
            protect: true,
        }
    })
        .input(z.undefined())
        .output(listFormsOutputModel)
        .query(async ({ ctx }) => {
            return formService.listFormsByUserId({ userId: ctx.user.id })
        }),

    updateForm: authenticatedProcedure.meta({
        openapi: {
            method: 'POST',
            path: getPath('/updateForm'),
            tags: TAGS,
            protect: true,
        }
    })
        .input(updateFormInputModel)
        .output(updateFormOutputModel)
        .mutation(async ({ input, ctx }) => {
            await formService.assertFormOwner(input.formId, ctx.user.id)
            return formService.updateForm(input)
        }),

    deleteForm: authenticatedProcedure.meta({
        openapi: {
            method: 'POST',
            path: getPath('/deleteForm'),
            tags: TAGS,
            protect: true,
        }
    })
        .input(deleteFormInputModel)
        .output(deleteFormOutputModel)
        .mutation(async ({ input, ctx }) => {
            await formService.assertFormOwner(input.formId, ctx.user.id)
            return formService.deleteForm(input)
        }),

    getFields: authenticatedProcedure.meta({
        openapi: {
            method: 'POST',
            path: getPath('/getFields'),
            tags: TAGS,
            protect: true,
        }
    })
        .input(getFieldsInputModel)
        .output(getFieldsOutputModel)
        .query(async ({ input, ctx }) => {
            await formService.assertFormOwner(input.formId, ctx.user.id)
            return formFieldService.getFields({ formId: input.formId })
        }),

    createField: authenticatedProcedure.meta({
        openapi: {
            method: 'POST',
            path: getPath('/createField'),
            tags: TAGS,
            protect: true,
        }
    })
        .input(createFieldInputModel)
        .output(createFieldOutputModel)
        .mutation(async ({ input, ctx }) => {
            await formService.assertFormOwner(input.formId, ctx.user.id)
            return formFieldService.createField(input)
        }),

    updateField: authenticatedProcedure.meta({
        openapi: {
            method: 'POST',
            path: getPath('/updateField'),
            tags: TAGS,
            protect: true,
        }
    })
        .input(updateFieldInputModel)
        .output(updateFieldOutputModel)
        .mutation(async ({ input, ctx }) => {
            await assertFieldOwner(input.fieldId, ctx.user.id)
            return formFieldService.updateField(input)
        }),

    deleteField: authenticatedProcedure.meta({
        openapi: {
            method: 'POST',
            path: getPath('/deleteField'),
            tags: TAGS,
            protect: true,
        }
    })
        .input(deleteFieldInputModel)
        .output(deleteFieldOutputModel)
        .mutation(async ({ input, ctx }) => {
            await assertFieldOwner(input.fieldId, ctx.user.id)
            return formFieldService.deleteField(input)
        }),

    moveField: authenticatedProcedure.meta({
        openapi: {
            method: 'POST',
            path: getPath('/moveField'),
            tags: TAGS,
            protect: true,
        }
    })
        .input(moveFieldInputModel)
        .output(moveFieldOutputModel)
        .mutation(async ({ input, ctx }) => {
            await assertFieldOwner(input.fieldId, ctx.user.id)
            return formFieldService.moveField(input)
        }),

    // Public: anyone with the link can load the form to fill it in.
    getForm: publicProcedure.meta({
        openapi: {
            method: 'GET',
            path: getPath('/getForm'),
            tags: TAGS,
        }
    })
        .input(getFormInputModel)
        .output(getFormOutputModel)
        .query(async ({ input }) => {
            return formService.getFormById({ formId: input.formId })
        }),

    // Public: anyone with the link can submit a response. Answers are validated server-side.
    submitForm: publicProcedure.meta({
        openapi: {
            method: 'POST',
            path: getPath('/submitForm'),
            tags: TAGS,
        }
    })
        .input(submitFormInputModel)
        .output(submitFormOutputModel)
        .mutation(async ({ input }) => {
            return formSubmissionService.submitForm(input)
        }),

    getFormSubmissions: authenticatedProcedure.meta({
        openapi: {
            method: 'GET',
            path: getPath('/getFormSubmissions'),
            tags: TAGS,
            protect: true,
        }
    })
        .input(getFormSubmissionsInputModel)
        .output(getFormSubmissionsOutputModel)
        .query(async ({ input, ctx }) => {
            await formService.assertFormOwner(input.formId, ctx.user.id)
            return formSubmissionService.getFormSubmissions({ formId: input.formId })
        }),

    // Every response across all of the user's forms (the "Responses" inbox).
    listAllSubmissions: authenticatedProcedure.meta({
        openapi: {
            method: 'POST',
            path: getPath('/listAllSubmissions'),
            tags: TAGS,
            protect: true,
        }
    })
        .input(listAllSubmissionsInputModel)
        .output(listAllSubmissionsOutputModel)
        .query(async ({ input, ctx }) => {
            return formSubmissionService.listAllSubmissions({ ...input, userId: ctx.user.id })
        }),

    getDashboardStats: authenticatedProcedure.meta({
        openapi: {
            method: 'POST',
            path: getPath('/getDashboardStats'),
            tags: TAGS,
            protect: true,
        }
    })
        .input(getDashboardStatsInputModel)
        .output(getDashboardStatsOutputModel)
        .query(async ({ input, ctx }) => {
            return formService.getDashboardStats({ userId: ctx.user.id, days: input.days })
        }),

    // Starts AI form generation. Returns immediately; an Inngest workflow does the work.
    generateWithAI: authenticatedProcedure.meta({
        openapi: {
            method: 'POST',
            path: getPath('/generateWithAI'),
            tags: TAGS,
            protect: true,
        }
    })
        .input(generateWithAiInputModel)
        .output(generateWithAiOutputModel)
        .mutation(async ({ input, ctx }) => {
            if (!isAiFormGenerationEnabled()) {
                throw new ServiceError('SERVICE_UNAVAILABLE', "AI form generation isn't set up on this server yet")
            }

            const recent = await aiFormJobService.countSince(ctx.user.id, new Date(Date.now() - 60 * 60 * 1000))
            if (recent >= AI_GENERATIONS_PER_HOUR) {
                throw new ServiceError('TOO_MANY_REQUESTS', `You can generate up to ${AI_GENERATIONS_PER_HOUR} forms per hour. Please try again later.`)
            }

            const job = await aiFormJobService.create({ userId: ctx.user.id, prompt: input.prompt, theme: input.theme })
            try {
                // The event id makes retries of this send idempotent.
                await inngest.send({ ...aiFormGenerateRequested.create({ jobId: job.id }), id: `ai-form-${job.id}` })
            } catch (err) {
                await aiFormJobService.markFailed(job.id, "Couldn't start the AI workflow. Please try again.")
                throw err
            }
            return { jobId: job.id }
        }),

    getAiFormJob: authenticatedProcedure.meta({
        openapi: {
            method: 'GET',
            path: getPath('/getAiFormJob'),
            tags: TAGS,
            protect: true,
        }
    })
        .input(getAiFormJobInputModel)
        .output(getAiFormJobOutputModel)
        .query(async ({ input, ctx }) => {
            const job = await aiFormJobService.getForUser(input.jobId, ctx.user.id)
            if (!job) throw new ServiceError('NOT_FOUND', 'Job not found')
            return { id: job.id, status: job.status, formId: job.formId, error: job.error }
        }),
})
