import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import { startDailyNotificationScheduler } from "./services/pushNotifications";
import { pool } from "./db";
import { apiLimiter } from "./middleware/rateLimiter";

const app = express();
const httpServer = createServer(app);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false }));

app.use("/api", apiLimiter);

if (!process.env.ADMIN_SECRET) {
  console.warn("[Security] ADMIN_SECRET is not set — admin endpoints will be disabled. Set ADMIN_SECRET in your environment secrets.");
}

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  // Add new columns if they don't exist yet (safe to run repeatedly)
  await pool.query(`
    ALTER TABLE sea_service_documents
    ADD COLUMN IF NOT EXISTS maintenance_yes_no text
  `).catch((err: Error) => {
    console.warn("[Startup] Could not add maintenance_yes_no column:", err.message);
  });

  // Add created_at to friendships table if missing
  await pool.query(`
    ALTER TABLE friendships
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW()
  `).catch((err: Error) => {
    console.warn("[Startup] Could not add friendships.created_at:", err.message);
  });

  // Create activity_events table if it doesn't exist
  await pool.query(`
    CREATE TABLE IF NOT EXISTS activity_events (
      id SERIAL PRIMARY KEY,
      actor_user_id INTEGER NOT NULL,
      event_type TEXT NOT NULL,
      entity_type TEXT,
      entity_id INTEGER,
      metadata JSONB,
      is_public BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT NOW()
    )
  `).catch((err: Error) => {
    console.warn("[Startup] Could not create activity_events table:", err.message);
  });

  // Fix any active PDF templates where "YES/NO" fields are mistakenly mapped
  // to "leave_days" (the count) instead of "leave_yes_no" (YES/NO string).
  await pool.query(`
    UPDATE pdf_templates
    SET field_schema = (
      SELECT jsonb_agg(
        CASE
          WHEN (f->>'name') ILIKE '%YES/NO%' AND (f->>'mappedKey') = 'leave_days'
            THEN jsonb_set(f, '{mappedKey}', '"leave_yes_no"')
          ELSE f
        END
      )
      FROM jsonb_array_elements(field_schema) f
    )
    WHERE is_active = true
      AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(field_schema) f2
        WHERE (f2->>'name') ILIKE '%YES/NO%' AND (f2->>'mappedKey') = 'leave_days'
      )
  `).catch((err: Error) => {
    console.warn("[Startup] Could not patch leave_yes_no field mapping:", err.message);
  });

  await registerRoutes(httpServer, app);

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    console.error("Internal Server Error:", err);

    if (res.headersSent) {
      return next(err);
    }

    return res.status(status).json({ message });
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    () => {
      log(`serving on port ${port}`);
      startDailyNotificationScheduler();
    },
  );
})();
