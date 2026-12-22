import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { config } from "./config/env";
import { initializeDatabase } from "./config/initDb";
import { getHealth } from "./controllers/health.controller";
import authRoutes from "./routes/auth";
import corporateRoutes from "./routes/corporate";
import brandRoutes from "./routes/brands";
import bookingRoutes from "./routes/bookings";
import inquiryRoutes from "./routes/inquiries";
import pageRoutes from "./routes/pages";
import activityLogRoutes from "./routes/activityLogs";
import testimonialRoutes from "./routes/testimonials";
import faqRoutes from "./routes/faqs";
import seoRoutes from "./routes/seo";
import userRoutes from "./routes/users";

const app = express();

const allowedOrigins = config.clientUrl
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      if (
        config.nodeEnv !== "production" &&
        /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
      ) {
        return callback(null, true);
      }
      callback(new Error(`CORS blocked origin: ${origin}`));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());

app.get("/", (_req, res) => {
  res.json({ ok: true, service: "platinum-hospitality-api" });
});
app.get("/api/health", getHealth);

app.use("/api/auth", authRoutes);
app.use("/api/corporate", corporateRoutes);
app.use("/api/brands", brandRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/inquiries", inquiryRoutes);
app.use("/api/pages", pageRoutes);
app.use("/api/activity-logs", activityLogRoutes);
app.use("/api/testimonials", testimonialRoutes);
app.use("/api/faqs", faqRoutes);
app.use("/api/seo", seoRoutes);
app.use("/api/users", userRoutes);

app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
);

async function startServer(): Promise<void> {
  try {
    await initializeDatabase();
    console.log("MySQL schema initialized.");
  } catch (err) {
    console.warn(
      "Warning: Could not initialize MySQL database on startup:",
      (err as Error).message
    );
  }

  app.listen(config.port, () => {
    console.log(
      `Platinum Hospitality API listening on http://localhost:${config.port}`
    );
  });
}

startServer();
