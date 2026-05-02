import { Router, type IRouter } from "express";
import healthRouter from "./health";
import tasksRouter from "./tasks";
import expensesRouter from "./expenses";
import ideasRouter from "./ideas";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(tasksRouter);
router.use(expensesRouter);
router.use(ideasRouter);
router.use(dashboardRouter);

export default router;
