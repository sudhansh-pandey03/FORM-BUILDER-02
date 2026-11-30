import { trpc } from "~/trpc/client";

export const useCreateForm = () => {
    const utils = trpc.useUtils()

    const {
        mutateAsync: createFormAsync,
        mutate: createForm,
        error,
        failureCount,
        isError,
        isIdle,
        isSuccess,
        isPending,
        status
    } = trpc.form.createForm.useMutation({
        onSuccess: async () => {
            await utils.form.invalidate()
        }
    })

    return {
        createFormAsync,
        createForm,
        error,
        failureCount,
        isError,
        isIdle,
        isSuccess,
        isPending,
        status
    }
}

export const useUpdateForm = () => {
    const utils = trpc.useUtils()

    const { mutateAsync: updateFormAsync, isPending } = trpc.form.updateForm.useMutation({
        onSuccess: async () => {
            await utils.form.invalidate()
        }
    })

    return { updateFormAsync, isPending }
}

export const useDeleteForm = () => {
    const utils = trpc.useUtils()

    const { mutateAsync: deleteFormAsync, isPending } = trpc.form.deleteForm.useMutation({
        onSuccess: async () => {
            await utils.form.invalidate()
        }
    })

    return { deleteFormAsync, isPending }
}

export const useListForms = () => {
    const { data: forms, error, isFetched, isFetching, isLoading, status } =
        trpc.form.listForms.useQuery()

    return {
        forms,
        error,
        isFetched,
        isFetching,
        isLoading,
        status
    }
}

export const useGetFields = (formId: string) => {
    const { data: fields, error, isFetched, isFetching, isLoading, status } =
        trpc.form.getFields.useQuery({ formId })

    return {
        fields,
        error,
        isFetched,
        isFetching,
        isLoading,
        status
    }
}

/** Field mutations change the public form, the editor, and response labels. */
const useInvalidateFormData = (formId: string) => {
    const utils = trpc.useUtils()
    return async () => {
        await Promise.all([
            utils.form.getFields.invalidate({ formId }),
            utils.form.getForm.invalidate({ formId }),
            utils.form.listAllSubmissions.invalidate(),
        ])
    }
}

export const useCreateField = (formId: string) => {
    const invalidate = useInvalidateFormData(formId)

    const {
        mutateAsync: createFieldAsync,
        mutate: createField,
        error,
        failureCount,
        isError,
        isIdle,
        isSuccess,
        isPending,
        status,
        reset,
    } = trpc.form.createField.useMutation({ onSuccess: invalidate })

    return {
        createFieldAsync,
        createField,
        error,
        failureCount,
        isError,
        isIdle,
        isSuccess,
        isPending,
        status,
        reset,
    }
}

export const useUpdateField = (formId: string) => {
    const invalidate = useInvalidateFormData(formId)

    const {
        mutateAsync: updateFieldAsync,
        mutate: updateField,
        error,
        failureCount,
        isError,
        isIdle,
        isSuccess,
        isPending,
        status,
        reset,
    } = trpc.form.updateField.useMutation({ onSuccess: invalidate })

    return {
        updateFieldAsync,
        updateField,
        error,
        failureCount,
        isError,
        isIdle,
        isSuccess,
        isPending,
        status,
        reset,
    }
}

export const useDeleteField = (formId: string) => {
    const invalidate = useInvalidateFormData(formId)

    const {
        mutateAsync: deleteFieldAsync,
        mutate: deleteField,
        error,
        failureCount,
        isError,
        isIdle,
        isSuccess,
        isPending,
        status,
    } = trpc.form.deleteField.useMutation({ onSuccess: invalidate })

    return {
        deleteFieldAsync,
        deleteField,
        error,
        failureCount,
        isError,
        isIdle,
        isSuccess,
        isPending,
        status,
    }
}

export const useMoveField = (formId: string) => {
    const invalidate = useInvalidateFormData(formId)

    const { mutateAsync: moveFieldAsync, isPending } = trpc.form.moveField.useMutation({ onSuccess: invalidate })

    return { moveFieldAsync, isPending }
}

export const useGetForm = (formId: string) => {
    const { data: form, error, isFetched, isFetching, isLoading, status } =
        trpc.form.getForm.useQuery({ formId }, { retry: false })

    return {
        form,
        error,
        isFetched,
        isFetching,
        isLoading,
        status,
    }
}

export const useGetFormSubmissions = (formId: string) => {
    const { data: submissions, error, isFetched, isFetching, isLoading, status } =
        trpc.form.getFormSubmissions.useQuery({ formId })

    return {
        submissions,
        error,
        isFetched,
        isFetching,
        isLoading,
        status,
    }
}

export const useSubmitForm = () => {
    const {
        mutateAsync: submitFormAsync,
        mutate: submitForm,
        error,
        failureCount,
        isError,
        isIdle,
        isSuccess,
        status,
    } = trpc.form.submitForm.useMutation()

    return {
        submitFormAsync,
        submitForm,
        error,
        failureCount,
        isError,
        isIdle,
        isSuccess,
        status,
    }
}

/** Every response across all the user's forms, newest first, loaded page by page. */
export const useListAllSubmissions = (filters: { formId?: string; search?: string }, opts?: { limit?: number }) => {
    const query = trpc.form.listAllSubmissions.useInfiniteQuery(
        { limit: opts?.limit ?? 20, formId: filters.formId, search: filters.search || undefined },
        { getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined },
    )

    const submissions = query.data?.pages.flatMap((page) => page.items) ?? []

    return {
        submissions,
        error: query.error,
        isLoading: query.isLoading,
        isFetching: query.isFetching,
        hasNextPage: query.hasNextPage,
        fetchNextPage: query.fetchNextPage,
        isFetchingNextPage: query.isFetchingNextPage,
        refetch: query.refetch,
    }
}

export const useDashboardStats = (days = 30) => {
    const { data: stats, error, isLoading } = trpc.form.getDashboardStats.useQuery({ days })
    return { stats, error, isLoading }
}

/** Starts AI form generation; returns a job id to poll with useAiFormJob. */
export const useGenerateFormWithAI = () => {
    const { mutateAsync: generateFormWithAIAsync, isPending, reset } = trpc.form.generateWithAI.useMutation()
    return { generateFormWithAIAsync, isPending, reset }
}

/** Polls an AI generation job every 1.5s until it completes or fails. */
export const useAiFormJob = (jobId: string | null) => {
    const { data: job, error } = trpc.form.getAiFormJob.useQuery(
        { jobId: jobId ?? "00000000-0000-4000-8000-000000000000" },
        {
            enabled: !!jobId,
            refetchInterval: (query) => {
                const status = query.state.data?.status
                return status === "COMPLETED" || status === "FAILED" ? false : 1500
            },
            refetchOnWindowFocus: false,
            staleTime: 0,
        },
    )
    return { job: jobId ? job : undefined, error }
}
