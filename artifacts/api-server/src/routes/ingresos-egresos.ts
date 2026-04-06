import { Router } from "express";
import { db, ingresosEgresosTable, clasificacionesTable, tiposFinancierosTable, categoriasTable, ejecutivosTable, cuentasCobrarTable, cuentasPagarTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();

async function getWithJoins(id: number) {
  const [row] = await db.select({
    id: ingresosEgresosTable.id,
    ejecutivoId: ingresosEgresosTable.ejecutivoId,
    ejecutivoNombre: ejecutivosTable.nombre,
    fecha: ingresosEgresosTable.fecha,
    clasificacionId: ingresosEgresosTable.clasificacionId,
    clasificacionNombre: clasificacionesTable.nombre,
    tipoId: ingresosEgresosTable.tipoId,
    tipoNombre: tiposFinancierosTable.nombre,
    categoriaId: ingresosEgresosTable.categoriaId,
    categoriaNombre: categoriasTable.nombre,
    valorUsd: ingresosEgresosTable.valorUsd,
    condicionPago: ingresosEgresosTable.condicionPago,
    plazoMeses: ingresosEgresosTable.plazoMeses,
    estado: ingresosEgresosTable.estado,
    descripcion: ingresosEgresosTable.descripcion,
    creadoPor: ingresosEgresosTable.creadoPor,
    createdAt: ingresosEgresosTable.createdAt,
    updatedAt: ingresosEgresosTable.updatedAt,
  }).from(ingresosEgresosTable)
    .leftJoin(ejecutivosTable, eq(ingresosEgresosTable.ejecutivoId, ejecutivosTable.id))
    .leftJoin(clasificacionesTable, eq(ingresosEgresosTable.clasificacionId, clasificacionesTable.id))
    .leftJoin(tiposFinancierosTable, eq(ingresosEgresosTable.tipoId, tiposFinancierosTable.id))
    .leftJoin(categoriasTable, eq(ingresosEgresosTable.categoriaId, categoriasTable.id))
    .where(eq(ingresosEgresosTable.id, id));
  return row;
}

async function generarCuentas(ie: { id: number; clasificacionId: number; valorUsd: string; condicionPago: string; plazoMeses: number | null; fecha: string; categoriaId: number; descripcion: string | null }) {
  const [clasificacion] = await db.select().from(clasificacionesTable).where(eq(clasificacionesTable.id, ie.clasificacionId));
  const valor = parseFloat(ie.valorUsd);

  if (clasificacion?.tipo === "Ingreso" && ie.condicionPago === "Diferido" && ie.plazoMeses && ie.plazoMeses > 0) {
    const cuota = valor / ie.plazoMeses;
    const fechaBase = new Date(ie.fecha);
    for (let i = 0; i < ie.plazoMeses; i++) {
      const fecha = new Date(fechaBase);
      fecha.setMonth(fecha.getMonth() + i + 1);
      const fechaStr = fecha.toISOString().split("T")[0];
      await db.insert(cuentasCobrarTable).values({
        documentoOrigen: "IngresoEgreso",
        documentoOrigenId: ie.id,
        fechaEmision: ie.fecha,
        fechaVencimiento: fechaStr,
        montoCuota: cuota.toFixed(2),
        saldoPendiente: cuota.toFixed(2),
        estado: "Pendiente",
        numeroCuota: i + 1,
        totalCuotas: ie.plazoMeses,
      });
    }
  } else if (clasificacion?.tipo === "Egreso" && ie.condicionPago === "Diferido" && ie.plazoMeses && ie.plazoMeses > 0) {
    const cuota = valor / ie.plazoMeses;
    const fechaBase = new Date(ie.fecha);
    for (let i = 0; i < ie.plazoMeses; i++) {
      const fecha = new Date(fechaBase);
      fecha.setMonth(fecha.getMonth() + i + 1);
      const fechaStr = fecha.toISOString().split("T")[0];
      await db.insert(cuentasPagarTable).values({
        documentoOrigen: "IngresoEgreso",
        documentoOrigenId: ie.id,
        proveedorConcepto: ie.descripcion || "Egreso",
        categoriaId: ie.categoriaId,
        fechaEmision: ie.fecha,
        fechaVencimiento: fechaStr,
        montoCuota: cuota.toFixed(2),
        saldoPendiente: cuota.toFixed(2),
        estado: "Pendiente",
        numeroCuota: i + 1,
        totalCuotas: ie.plazoMeses,
      });
    }
  }
}

router.get("/ingresos-egresos", requireAuth, async (req, res): Promise<void> => {
  const { estado, clasificacion, anio, mes, ejecutivoId } = req.query as Record<string, string>;
  const conditions = [];
  if (estado) conditions.push(eq(ingresosEgresosTable.estado, estado));
  if (ejecutivoId) conditions.push(eq(ingresosEgresosTable.ejecutivoId, parseInt(ejecutivoId, 10)));
  if (anio) conditions.push(sql`EXTRACT(YEAR FROM ${ingresosEgresosTable.fecha}::date) = ${parseInt(anio, 10)}`);
  if (mes) conditions.push(sql`EXTRACT(MONTH FROM ${ingresosEgresosTable.fecha}::date) = ${parseInt(mes, 10)}`);
  if (clasificacion) conditions.push(sql`${clasificacionesTable.nombre} = ${clasificacion}`);

  const rows = await db.select({
    id: ingresosEgresosTable.id,
    ejecutivoId: ingresosEgresosTable.ejecutivoId,
    ejecutivoNombre: ejecutivosTable.nombre,
    fecha: ingresosEgresosTable.fecha,
    clasificacionId: ingresosEgresosTable.clasificacionId,
    clasificacionNombre: clasificacionesTable.nombre,
    tipoId: ingresosEgresosTable.tipoId,
    tipoNombre: tiposFinancierosTable.nombre,
    categoriaId: ingresosEgresosTable.categoriaId,
    categoriaNombre: categoriasTable.nombre,
    valorUsd: ingresosEgresosTable.valorUsd,
    condicionPago: ingresosEgresosTable.condicionPago,
    plazoMeses: ingresosEgresosTable.plazoMeses,
    estado: ingresosEgresosTable.estado,
    descripcion: ingresosEgresosTable.descripcion,
    creadoPor: ingresosEgresosTable.creadoPor,
    createdAt: ingresosEgresosTable.createdAt,
    updatedAt: ingresosEgresosTable.updatedAt,
  }).from(ingresosEgresosTable)
    .leftJoin(ejecutivosTable, eq(ingresosEgresosTable.ejecutivoId, ejecutivosTable.id))
    .leftJoin(clasificacionesTable, eq(ingresosEgresosTable.clasificacionId, clasificacionesTable.id))
    .leftJoin(tiposFinancierosTable, eq(ingresosEgresosTable.tipoId, tiposFinancierosTable.id))
    .leftJoin(categoriasTable, eq(ingresosEgresosTable.categoriaId, categoriasTable.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(ingresosEgresosTable.fecha);

  res.json(rows);
});

router.post("/ingresos-egresos", requireAuth, async (req, res): Promise<void> => {
  const { ejecutivoId, fecha, clasificacionId, tipoId, categoriaId, valorUsd, condicionPago, plazoMeses, descripcion } = req.body;
  if (!fecha || !clasificacionId || !tipoId || !categoriaId || !valorUsd || !condicionPago) {
    res.status(400).json({ error: "Campos requeridos faltantes" });
    return;
  }
  if (parseFloat(valorUsd) <= 0) {
    res.status(400).json({ error: "El valor debe ser mayor a 0" });
    return;
  }
  if (condicionPago === "Diferido" && !plazoMeses) {
    res.status(400).json({ error: "Plazo requerido para pago diferido" });
    return;
  }

  const [ie] = await db.insert(ingresosEgresosTable).values({
    ejecutivoId: ejecutivoId || null,
    fecha,
    clasificacionId,
    tipoId,
    categoriaId,
    valorUsd: parseFloat(valorUsd).toString(),
    condicionPago,
    plazoMeses: condicionPago === "Diferido" ? plazoMeses : null,
    descripcion,
    estado: "Registrado",
    creadoPor: req.session.userId!,
  }).returning();

  const withJoins = await getWithJoins(ie.id);
  res.status(201).json(withJoins);
});

router.get("/ingresos-egresos/:id", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const row = await getWithJoins(id);
  if (!row) {
    res.status(404).json({ error: "Registro no encontrado" });
    return;
  }
  res.json(row);
});

router.patch("/ingresos-egresos/:id", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const [existing] = await db.select().from(ingresosEgresosTable).where(eq(ingresosEgresosTable.id, id));
  if (!existing || existing.estado === "Anulado") {
    res.status(400).json({ error: "Registro no encontrado o anulado" });
    return;
  }
  const { ejecutivoId, fecha, clasificacionId, tipoId, categoriaId, valorUsd, condicionPago, plazoMeses, descripcion } = req.body;
  const updates: Record<string, unknown> = {};
  if (ejecutivoId !== undefined) updates.ejecutivoId = ejecutivoId;
  if (fecha !== undefined) updates.fecha = fecha;
  if (clasificacionId !== undefined) updates.clasificacionId = clasificacionId;
  if (tipoId !== undefined) updates.tipoId = tipoId;
  if (categoriaId !== undefined) updates.categoriaId = categoriaId;
  if (valorUsd !== undefined) updates.valorUsd = parseFloat(valorUsd).toString();
  if (condicionPago !== undefined) {
    updates.condicionPago = condicionPago;
    updates.plazoMeses = condicionPago === "Diferido" ? plazoMeses : null;
  }
  if (descripcion !== undefined) updates.descripcion = descripcion;

  const [updated] = await db.update(ingresosEgresosTable).set(updates).where(eq(ingresosEgresosTable.id, id)).returning();
  const withJoins = await getWithJoins(updated.id);
  res.json(withJoins);
});

router.post("/ingresos-egresos/:id/confirmar", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const [existing] = await db.select().from(ingresosEgresosTable).where(eq(ingresosEgresosTable.id, id));
  if (!existing || existing.estado !== "Registrado") {
    res.status(400).json({ error: "Registro no encontrado o no puede confirmarse" });
    return;
  }
  const [updated] = await db.update(ingresosEgresosTable).set({ estado: "Confirmado" }).where(eq(ingresosEgresosTable.id, id)).returning();
  await generarCuentas(updated);
  const withJoins = await getWithJoins(updated.id);
  res.json(withJoins);
});

router.post("/ingresos-egresos/:id/anular", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const [existing] = await db.select().from(ingresosEgresosTable).where(eq(ingresosEgresosTable.id, id));
  if (!existing) {
    res.status(404).json({ error: "Registro no encontrado" });
    return;
  }
  const [updated] = await db.update(ingresosEgresosTable).set({ estado: "Anulado" }).where(eq(ingresosEgresosTable.id, id)).returning();
  // Annul related accounts
  await db.update(cuentasCobrarTable).set({ estado: "Anulado" })
    .where(and(eq(cuentasCobrarTable.documentoOrigen, "IngresoEgreso"), eq(cuentasCobrarTable.documentoOrigenId, id)));
  await db.update(cuentasPagarTable).set({ estado: "Anulado" })
    .where(and(eq(cuentasPagarTable.documentoOrigen, "IngresoEgreso"), eq(cuentasPagarTable.documentoOrigenId, id)));
  const withJoins = await getWithJoins(updated.id);
  res.json(withJoins);
});

export default router;
