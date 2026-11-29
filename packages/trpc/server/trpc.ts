import { initTRPC, TRPCError } from "@trpc/server";
import { OpenApiMeta } from "trpc-to-openapi";
import { ZodError } from "zod";
import { ServiceError } from "@repo/services/errors";

import { createContext } from "./context";
import { getAuthenticationCookie } from "./utils/cookie";
import { userService } from "./services";

const isProd = process.env.NODE_ENV === "production";

function isZodError(err: unknown): err is ZodError {
  return err instanceof ZodError || (err instanceof Error && err.name === "ZodError");
}

function isServiceError(err: unknown): err is ServiceError {
  return err instanceof ServiceError || (err instanceof Error && err.name === "ServiceError");
}

export const tRPCContext = initTRPC
  .meta<OpenApiMeta>()
  .context<typeof createContext>()
  .create({
    errorFormatter({ shape, error }) {
      // Input validation errors arrive as a JSON dump of every issue; surface the first one as a readable message.
      if (isZodError(error.cause)) {
        return { ...shape, message: error.cause.issues[0]?.message ?? "Invalid input" };
      }
      // Never leak stack traces or database errors to clients in production.
      if (isProd && error.code === "INTERNAL_SERVER_ERROR") {
        return { ...shape, message: "Something went wrong. Please try again." };
      }
      return shape;
    },
  });

export const router = tRPCContext.router;

/** Turns expected service failures into proper tRPC errors (4xx) instead of 500s. */
const mapServiceErrors = tRPCContext.middleware(async ({ next }) => {
  const result = await next();
  if (!result.ok) {
    const cause = result.error.cause;
    if (isServiceError(cause)) {
      throw new TRPCError({ code: cause.code, message: cause.message, cause });
    }
    if (isZodError(cause)) {
      throw new TRPCError({ code: "BAD_REQUEST", message: cause.issues[0]?.message ?? "Invalid input", cause });
    }
  }
  return result;
});

export const publicProcedure = tRPCContext.procedure.use(mapServiceErrors);

export const authenticatedProcedure = publicProcedure.use(async options => {
  const { ctx } = options

  const userToken = getAuthenticationCookie(ctx)
  if (!userToken) throw new TRPCError({ code: "UNAUTHORIZED", message: "user is not logged in" })

  let id: string
  try {
    ({ id } = await userService.verifyAndDecodeUserToken(userToken))
  } catch {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "invalid or expired session" })
  }

  return options.next({
    ctx: {
      ...ctx,
      user: { id }
    }
  })
})
