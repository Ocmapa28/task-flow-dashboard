import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import authRouter from "./auth.js";
import tasksRouter from "./tasks.js";
import expensesRouter from "./expenses.js";
import ideasRouter from "./ideas.js";
import dashboardRouter from "./dashboard.js";
import goalsRouter from "./goals.js";
import habitsRouter from "./habits.js";
import kanbanRouter from "./kanban.js";
import analyticsRouter from "./analytics.js";
import aiRouter from "./ai.js";
import weeklyRouter from "./weekly.js";
import profileRouter from "./profile.js";
import exportRouter from "./export.js";
import badgesRouter from "./badges.js";
import journalRouter from "./journal.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(tasksRouter);
router.use(expensesRouter);
router.use(ideasRouter);
router.use(dashboardRouter);
router.use(goalsRouter);
router.use(habitsRouter);
router.use(kanbanRouter);
router.use(analyticsRouter);
router.use(aiRouter);
router.use(weeklyRouter);
router.use(profileRouter);
router.use(exportRouter);
router.use(badgesRouter);
router.use(journalRouter);

export default router;
