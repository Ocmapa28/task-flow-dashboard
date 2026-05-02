import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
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

const router: IRouter = Router();

router.use(healthRouter);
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

export default router;
