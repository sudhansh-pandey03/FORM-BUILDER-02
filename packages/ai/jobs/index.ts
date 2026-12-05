import { db, eq, and, gte, count } from "@repo/database";
import { aiFormJobsTable } from "@repo/database/models/ai-form-job";

/** Status records for "create a form with AI" requests. */
class AiFormJobService {
  async create(payload: { userId: string; prompt: string; theme?: string }) {
    const [job] = await db
      .insert(aiFormJobsTable)
      .values({ userId: payload.userId, prompt: payload.prompt, theme: payload.theme })
      .returning({ id: aiFormJobsTable.id });
    if (!job) throw new Error("Could not create the AI job");
    return job;
  }

  async get(jobId: string) {
    const [job] = await db.select().from(aiFormJobsTable).where(eq(aiFormJobsTable.id, jobId));
    return job ?? null;
  }

  /** Only returns the job if it belongs to `userId`. */
  async getForUser(jobId: string, userId: string) {
    const [job] = await db
      .select({
        id: aiFormJobsTable.id,
        status: aiFormJobsTable.status,
        formId: aiFormJobsTable.formId,
        error: aiFormJobsTable.error,
        createdAt: aiFormJobsTable.createdAt,
      })
      .from(aiFormJobsTable)
      .where(and(eq(aiFormJobsTable.id, jobId), eq(aiFormJobsTable.userId, userId)));
    return job ?? null;
  }

  async countSince(userId: string, since: Date) {
    const [row] = await db
      .select({ n: count() })
      .from(aiFormJobsTable)
      .where(and(eq(aiFormJobsTable.userId, userId), gte(aiFormJobsTable.createdAt, since)));
    return row?.n ?? 0;
  }

  async markRunning(jobId: string) {
    await db.update(aiFormJobsTable).set({ status: "RUNNING", error: null }).where(eq(aiFormJobsTable.id, jobId));
  }

  async markCompleted(jobId: string, formId: string) {
    await db.update(aiFormJobsTable).set({ status: "COMPLETED", formId, error: null }).where(eq(aiFormJobsTable.id, jobId));
  }

  async markFailed(jobId: string, error: string) {
    await db
      .update(aiFormJobsTable)
      .set({ status: "FAILED", error: error.slice(0, 500) })
      .where(eq(aiFormJobsTable.id, jobId));
  }
}

export const aiFormJobService = new AiFormJobService();
