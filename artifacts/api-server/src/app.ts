import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import session from "express-session";
import router from "./routes/index.js";
import { logger } from "./lib/logger.js";
import setupWeeklyEmailJob from "./jobs/weekly-email.js";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) { return { id: req.id, method: req.method, url: req.url?.split("?")[0] }; },
      res(res) { return { statusCode: res.statusCode }; },
    },
  }),
);

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
  secret: process.env["SESSION_SECRET"] || "focusflow-dev-secret",
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: false,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    sameSite: "lax",
  },
}));

app.use("/api", router);

// Start background jobs
setupWeeklyEmailJob();

if (process.env.NODE_ENV === "production") {
  import("path").then((path) => {
    import("url").then((url) => {
      // Resolve path assuming this file is bundled to dist/index.mjs or similar
      const __filename = url.fileURLToPath(import.meta.url);
      const __dirname = path.dirname(__filename);
      const frontendPath = path.resolve(__dirname, "../../focusflow/dist/public");
      
      app.use(express.static(frontendPath));
      app.get("*", (req, res) => {
        res.sendFile(path.resolve(frontendPath, "index.html"));
      });
    });
  });
}

export default app;
