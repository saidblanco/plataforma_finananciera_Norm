import { Router } from "express";
import { db, presupuestosVentasTable, presupuestosCostosTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, requireRol } from "../middlewares/auth";

const router = Router();

router.get("/presupuestos/ventas", requireAuth, async (req, res): Promise<void> => {
  const { anio, mes } = req.query as Record<string, string>;
  if (!anio) {
    res.status(400).json({ error: "Año requerido" });
    return;
  }
  const conditions = [eq(presupuestosVentasTable.anio, parseInt(anio, 10))];
  if (mes) conditions.push(eq(presupuestosVentasTable.mes, parseInt(mes, 10)));
  const rows = await db.select().from(presupuestosVentasTable).where(and(...conditions));
  res.json(rows);
});

router.post("/presupuestos/ventas", requireAuth, requireRol("DireccionFinanzas", "Administrador"), async (req, res): Promise<void> => {
  const { anio, mes, vendedorId, solucionId, tipo, valorPresupuesto } = req.body;
  if (!anio || !mes || valorPresupuesto === undefined) {
    res.status(400).json({ error: "Año, mes y valor requeridos" });
    return;
  }
  // Upsert: check if exists
  const conditions = [
    eq(presupuestosVentasTable.anio, anio),
    eq(presupuestosVentasTable.mes, mes),
  ];
  if (vendedorId) conditions.push(eq(presupuestosVentasTable.vendedorId, vendedorId));
  if (solucionId) conditions.push(eq(presupuestosVentasTable.solucionId, solucionId));
  if (tipo) conditions.push(eq(presupuestosVentasTable.tipo, tipo));

  const [existing] = await db.select().from(presupuestosVentasTable).where(and(...conditions));
  let row;
  if (existing) {
    [row] = await db.update(presupuestosVentasTable)
      .set({ valorPresupuesto: parseFloat(valorPresupuesto).toString() })
      .where(eq(presupuestosVentasTable.id, existing.id))
      .returning();
  } else {
    [row] = await db.insert(presupuestosVentasTable).values({
      anio, mes, vendedorId: vendedorId || null, solucionId: solucionId || null,
      tipo: tipo || null, valorPresupuesto: parseFloat(valorPresupuesto).toString(),
    }).returning();
  }
  res.json(row);
});

router.get("/presupuestos/costos", requireAuth, async (req, res): Promise<void> => {
  const { anio, mes } = req.query as Record<string, string>;
  if (!anio) {
    res.status(400).json({ error: "Año requerido" });
    return;
  }
  const conditions = [eq(presupuestosCostosTable.anio, parseInt(anio, 10))];
  if (mes) conditions.push(eq(presupuestosCostosTable.mes, parseInt(mes, 10)));
  const rows = await db.select().from(presupuestosCostosTable).where(and(...conditions));
  res.json(rows);
});

router.post("/presupuestos/costos", requireAuth, requireRol("DireccionFinanzas", "Administrador"), async (req, res): Promise<void> => {
  const { anio, mes, tipoId, categoriaId, valorPresupuesto } = req.body;
  if (!anio || !mes || valorPresupuesto === undefined) {
    res.status(400).json({ error: "Año, mes y valor requeridos" });
    return;
  }
  const conditions = [
    eq(presupuestosCostosTable.anio, anio),
    eq(presupuestosCostosTable.mes, mes),
  ];
  if (tipoId) conditions.push(eq(presupuestosCostosTable.tipoId, tipoId));
  if (categoriaId) conditions.push(eq(presupuestosCostosTable.categoriaId, categoriaId));

  const [existing] = await db.select().from(presupuestosCostosTable).where(and(...conditions));
  let row;
  if (existing) {
    [row] = await db.update(presupuestosCostosTable)
      .set({ valorPresupuesto: parseFloat(valorPresupuesto).toString() })
      .where(eq(presupuestosCostosTable.id, existing.id))
      .returning();
  } else {
    [row] = await db.insert(presupuestosCostosTable).values({
      anio, mes, tipoId: tipoId || null, categoriaId: categoriaId || null,
      valorPresupuesto: parseFloat(valorPresupuesto).toString(),
    }).returning();
  }
  res.json(row);
});

export default router;
