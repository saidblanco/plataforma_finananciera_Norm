import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import usuariosRouter from "./usuarios";
import clientesRouter from "./clientes";
import catalogosRouter from "./catalogos";
import ventasRouter from "./ventas";
import ingresosEgresosRouter from "./ingresos-egresos";
import cuentasRouter from "./cuentas";
import presupuestosRouter from "./presupuestos";
import cierresRouter from "./cierres";
import reportesRouter from "./reportes";
import dashboardRouter from "./dashboard";
import importacionesRouter from "./importaciones";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(usuariosRouter);
router.use(clientesRouter);
router.use(catalogosRouter);
router.use(ventasRouter);
router.use(ingresosEgresosRouter);
router.use(cuentasRouter);
router.use(presupuestosRouter);
router.use(cierresRouter);
router.use(reportesRouter);
router.use(dashboardRouter);
router.use(importacionesRouter);

export default router;
