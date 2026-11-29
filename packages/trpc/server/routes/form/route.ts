import { z } from "zod";
import { authenticatedProcedure, publicProcedure, router } from "../../trpc";
import { generatePath } from "../../utils/path-generator";
import { formService, formFieldService, formSubmissionService } from "../../services";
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
} from "./model";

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
            const { title, description } = input

            const { id } = await formService.createForm({
                title,
                description,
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
})
