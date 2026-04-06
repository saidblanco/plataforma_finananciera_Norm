import { Router } from "express";
import { db, cierresMensualesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, requireRol } from "../middlewares/auth";

const router = Router();

router.get("/cierres", requireAuth, async (_req, res): Promise<void> => {
  const rows = await db.select().from(cierresMensualesTable).orderBy(cierresMensualesTable.anio, cierresMensualesTable.mes);
  res.json(rows);
});

router.post("/cierres/:anio/:mes/cerrar", requireAuth, requireRol("DireccionFinanzas", "Administrador"), async (req, res): Promise<void> => {
  const anio = parseInt(req.params.anio as string, 10);
  const mes = parseInt(req.params.mes as string, 10);

  const [existing] = await db.select().from(cierresMensualesTable)
    .where(and(eq(cierresMensualesTable.anio, anio), eq(cierresMensualesTable.mes, mes)));

  if (existing?.cerrado) {
    res.status(400).json({ error: "El mes ya está cerrado" });
    return;
  }

  let row;
  if (existing) {
    [row] = await db.update(cierresMensualesTable).set({
      cerrado: true, cerradoPor: req.session.userId, fechaCierre: new Date(),
    }).where(eq(cierresMensualesTable.id, existing.id)).returning();
  } else {
    [row] = await db.insert(cierresMensualesTable).values({
      anio, mes, cerrado: true, cerradoPor: req.session.userId, fechaCierre: new Date(),
    }).returning();
  }
  res.json(row);
});

router.post("/cierres/:anio/:mes/reabrir", requireAuth, requireRol("DireccionFinanzas", "Administrador"), async (req, res): Promise<void> => {
  const anio = parseInt(req.params.anio as string, 10);
  const mes = parseInt(req.params.mes as string, 10);
  const { motivo } = req.body;

  if (!motivo) {
    res.status(400).json({ error: "Motivo de reapertura requerido" });
    return;
  }

  const [existing] = await db.select().from(cierresMensualesTable)
    .where(and(eq(cierresMensualesTable.anio, anio), eq(cierresMensualesTable.mes, mes)));

  if (!existing?.cerrado) {
    res.status(400).json({ error: "El mes no está cerrado" });
    return;
  }

  const [row] = await db.update(cierresMensualesTable).set({
    cerrado: false, reabiertoPor: req.session.userId, fechaReapertura: new Date(), motivoReapertura: motivo,
  }).where(eq(cierresMensualesTable.id, existing.id)).returning();
  res.json(row);
});

export default router;
