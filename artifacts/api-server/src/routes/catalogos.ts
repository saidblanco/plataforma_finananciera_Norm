import { Router } from "express";
import { db, vendedoresTable, solucionesTable, ejecutivosTable, clasificacionesTable, tiposFinancierosTable, categoriasTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();

router.get("/catalogos/vendedores", requireAuth, async (_req, res): Promise<void> => {
  const rows = await db.select().from(vendedoresTable).orderBy(vendedoresTable.nombre);
  res.json(rows);
});

router.post("/catalogos/vendedores", requireAuth, async (req, res): Promise<void> => {
  const { nombre, activo } = req.body;
  if (!nombre) {
    res.status(400).json({ error: "Nombre requerido" });
    return;
  }
  const [row] = await db.insert(vendedoresTable).values({ nombre, activo: activo ?? true }).returning();
  res.status(201).json(row);
});

router.get("/catalogos/soluciones", requireAuth, async (_req, res): Promise<void> => {
  const rows = await db.select().from(solucionesTable).orderBy(solucionesTable.nombre);
  res.json(rows);
});

router.get("/catalogos/ejecutivos", requireAuth, async (_req, res): Promise<void> => {
  const rows = await db.select().from(ejecutivosTable).orderBy(ejecutivosTable.nombre);
  res.json(rows);
});

router.get("/catalogos/clasificaciones", requireAuth, async (_req, res): Promise<void> => {
  const rows = await db.select().from(clasificacionesTable).orderBy(clasificacionesTable.nombre);
  res.json(rows);
});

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
