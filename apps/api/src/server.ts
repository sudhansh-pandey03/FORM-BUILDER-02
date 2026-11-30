import express from "express";
import { logger } from "@repo/logger";
import cors from "cors";

import * as trpcExpress from "@trpc/server/adapters/express";
import { generateOpenApiDocument, createOpenApiExpressMiddleware } from "trpc-to-openapi";
// import { apiReference } from "@scalar/express-api-reference";
import cookieParser from 'cookie-parser'
import { serve as serveInngest } from "inngest/express";
import { inngest, functions as inngestFunctions } from "@repo/ai/inngest";

import { serverRouter, createContext } from "@repo/trpc/server";

import { env } from "./env";

export const app = express();
const openApiDocument = generateOpenApiDocument(serverRouter, {
  title: "Form Builder OpenAPI",
  version: "1.0.0",
  baseUrl: env.BASE_URL.concat("/api"),
});



const allowedOrigins = [
  env.FRONTEND_URL,
  env.BASE_URL,
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:3001",
  "http://127.0.0.1:3001",
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(null, false);
    },
    credentials: true,
    methods: ["GET", "HEAD", "PUT", "PATCH", "POST", "DELETE", "OPTIONS"],
   allowedHeaders: ["Content-Type", "Authorization", "Cookie"],
  }),
);

app.use(cookieParser())

// Inngest sends step state in request bodies, which can exceed the 100kb default.
app.use(express.json({ limit: "4mb" }));

app.get("/", (req, res) => {
  return res.json({ message: "Form Builder API is up and running" });
});

app.get("/health", (req, res) => {
  return res.json({ message: "Form Builder API is healthy", healthy: true });
});

logger.debug(`openapi.json: ${env.BASE_URL}/openapi.json`);
app.get("/openapi.json", (req, res) => {
  return res.json(openApiDocument);
});

logger.debug(`docs: ${env.BASE_URL}/docs`);
// app.use("/docs", apiReference({ url: "/openapi.json" }));

// Inngest calls this endpoint to run workflows (must be registered before the "/api" REST handler).
app.use("/api/inngest", serveInngest({ client: inngest, functions: inngestFunctions }));

app.use(
  "/api",
  createOpenApiExpressMiddleware({
    router: serverRouter,
    createContext,
  }),
);

app.use(
  "/trpc",
  trpcExpress.createExpressMiddleware({
    router: serverRouter,
    createContext,
  }),
);

export default app;
