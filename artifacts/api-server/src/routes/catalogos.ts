import { Router } from "express";
import { db, vendedoresTable, solucionesTable, ejecutivosTable, clasificacionesTable, tiposFinancierosTable, categoriasTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireRol } from "../middlewares/auth";

const router = Router();

// ─── Vendedores ─────────────────────────────────────────────────────────────
router.get("/catalogos/vendedores", requireAuth, async (_req, res): Promise<void> => {
  const rows = await db.select().from(vendedoresTable).orderBy(vendedoresTable.nombre);
  res.json(rows);
});

router.post("/catalogos/vendedores", requireAuth, async (req, res): Promise<void> => {
  const { nombre, activo } = req.body;
  if (!nombre) { res.status(400).json({ error: "Nombre requerido" }); return; }
  const [row] = await db.insert(vendedoresTable).values({ nombre, activo: activo ?? true }).returning();
  res.status(201).json(row);
});

// ─── Soluciones ─────────────────────────────────────────────────────────────
router.get("/catalogos/soluciones", requireAuth, async (_req, res): Promise<void> => {
  const rows = await db.select().from(solucionesTable).orderBy(solucionesTable.nombre);
  res.json(rows);
});

router.post("/catalogos/soluciones", requireAuth, requireRol("Administrador", "DireccionFinanzas", "EjecutivoFinanzas"), async (req, res): Promise<void> => {
  const { nombre, activo } = req.body;
  if (!nombre) { res.status(400).json({ error: "Nombre requerido" }); return; }
  const [existing] = await db.select().from(solucionesTable).where(eq(solucionesTable.nombre, nombre.trim()));
  if (existing) { res.status(409).json({ error: "Ya existe una solución con ese nombre" }); return; }
  const [row] = await db.insert(solucionesTable).values({ nombre: nombre.trim(), activo: activo ?? true }).returning();
  res.status(201).json(row);
});

router.patch("/catalogos/soluciones/:id", requireAuth, requireRol("Administrador", "DireccionFinanzas", "EjecutivoFinanzas"), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { nombre, activo } = req.body;
  const updates: Record<string, unknown> = {};
  if (nombre !== undefined) updates.nombre = nombre.trim();
  if (activo !== undefined) updates.activo = activo;
  const [row] = await db.update(solucionesTable).set(updates).where(eq(solucionesTable.id, id)).returning();
  if (!row) { res.status(404).json({ error: "Solución no encontrada" }); return; }
  res.json(row);
});

router.delete("/catalogos/soluciones/:id", requireAuth, requireRol("Administrador"), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  // Soft delete: just inactivate
  const [row] = await db.update(solucionesTable).set({ activo: false }).where(eq(solucionesTable.id, id)).returning();
  if (!row) { res.status(404).json({ error: "Solución no encontrada" }); return; }
  res.json(row);
});

// ─── Ejecutivos ─────────────────────────────────────────────────────────────
router.get("/catalogos/ejecutivos", requireAuth, async (_req, res): Promise<void> => {
  const rows = await db.select().from(ejecutivosTable).orderBy(ejecutivosTable.nombre);
  res.json(rows);
});

// ─── Clasificaciones ─────────────────────────────────────────────────────────
router.get("/catalogos/clasificaciones", requireAuth, async (_req, res): Promise<void> => {
  const rows = await db.select().from(clasificacionesTable).orderBy(clasificacionesTable.nombre);
  res.json(rows);
});

// ─── Tipos ─────────────────────────────────────────────────────────────────
router.get("/catalogos/tipos", requireAuth, async (req, res): Promise<void> => {
  const { clasificacionId } = req.query as { clasificacionId?: string };
  let query = db.select({
    id: tiposFinancierosTable.id,
    nombre: tiposFinancierosTable.nombre,
    clasificacionId: tiposFinancierosTable.clasificacionId,
    clasificacionNombre: clasificacionesTable.nombre,
  }).from(tiposFinancierosTable)
    .leftJoin(clasificacionesTable, eq(tiposFinancierosTable.clasificacionId, clasificacionesTable.id))
    .$dynamic();
  if (clasificacionId) {
    query = query.where(eq(tiposFinancierosTable.clasificacionId, parseInt(clasificacionId, 10)));
  }
  const rows = await query.orderBy(tiposFinancierosTable.nombre);
  res.json(rows);
});

// ─── Categorías ─────────────────────────────────────────────────────────────
router.get("/catalogos/categorias", requireAuth, async (req, res): Promise<void> => {
  const { tipoId } = req.query as { tipoId?: string };
  let query = db.select({
    id: categoriasTable.id,
    nombre: categoriasTable.nombre,
    tipoId: categoriasTable.tipoId,
    tipoNombre: tiposFinancierosTable.nombre,
    clasificacionNombre: clasificacionesTable.nombre,
  }).from(categoriasTable)
    .leftJoin(tiposFinancierosTable, eq(categoriasTable.tipoId, tiposFinancierosTable.id))
    .leftJoin(clasificacionesTable, eq(tiposFinancierosTable.clasificacionId, clasificacionesTable.id))
    .$dynamic();
  if (tipoId) {
    query = query.where(eq(categoriasTable.tipoId, parseInt(tipoId, 10)));
  }
  const rows = await query.orderBy(categoriasTable.nombre);
  res.json(rows);
});

export default router;
