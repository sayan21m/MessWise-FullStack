import express from "express";
import helmet from "helmet";
import cors from "cors";
import "./config/db.js";

import { allowedFrontendOrigins, corsOriginDelegate } from "./config/cors.js";
import appRoutes from "./routes/app.routes.js";
import userRoutes from "./routes/user.routes.js";
import messRoutes from "./routes/mess.routes.js";
import transactionRoutes from "./routes/transaction.routes.js";
import mealRoutes from "./routes/meal.routes.js";
import summaryRoutes from "./routes/summary.routes.js";

const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginEmbedderPolicy: false,
  })
);

app.use(
  cors({
    origin: corsOriginDelegate(allowedFrontendOrigins()),
    credentials: true,
  })
);

app.use(express.json());

app.get("/", (_req, res) => {
  res.send("MessWise Backend Running");
});

app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "MessWise API is running",
  });
});

app.use("/api/v1/app", appRoutes);
app.use("/api/v1", userRoutes);
app.use("/api/v1/mess", messRoutes);
// Meal and summary routes go first: transaction routes also match /:mess_id/:tid
app.use("/api/v1/mess", mealRoutes);
app.use("/api/v1/mess", summaryRoutes);
app.use("/api/v1/mess", transactionRoutes);

app.use((error, _req, res, _next) => {
  if (res.headersSent) {
    return;
  }

  const status = Number(error.statusCode || error.status || 500);

  res.status(status).json({
    message: status >= 500 ? "Internal server error" : error.message,
  });
});

export default app;
