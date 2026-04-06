import { Router } from "express";
import { db, ventasTable, clientesTable, vendedoresTable, solucionesTable, cuentasCobrarTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { requireAuth, requireRol } from "../middlewares/auth";

const router = Router();

async function generarCuentasCobrar(ventaId: number, valorUsd: number, condicionPago: string, plazoMeses: number | null | undefined, fechaCierre: string, clienteId: number, vendedorId: number, solucionId: number): Promise<void> {
  if (condicionPago === "Contado") {
    await db.insert(cuentasCobrarTable).values({
      documentoOrigen: "Venta",
      documentoOrigenId: ventaId,
      clienteId,
      vendedorId,
      solucionId,
      fechaEmision: fechaCierre,
      fechaVencimiento: fechaCierre,
      montoCuota: valorUsd.toString(),
      saldoPendiente: valorUsd.toString(),
      estado: "Pendiente",
      numeroCuota: 1,
      totalCuotas: 1,
    });
  } else if (condicionPago === "Diferido" && plazoMeses && plazoMeses > 0) {
    const cuota = valorUsd / plazoMeses;
    const fechaBase = new Date(fechaCierre);
    for (let i = 0; i < plazoMeses; i++) {
      const fecha = new Date(fechaBase);
      fecha.setMonth(fecha.getMonth() + i + 1);
      const fechaStr = fecha.toISOString().split("T")[0];
      await db.insert(cuentasCobrarTable).values({
        documentoOrigen: "Venta",
        documentoOrigenId: ventaId,
        clienteId,
        vendedorId,
        solucionId,
        fechaEmision: fechaCierre,
        fechaVencimiento: fechaStr,
        montoCuota: cuota.toFixed(2),
        saldoPendiente: cuota.toFixed(2),
        estado: "Pendiente",
        numeroCuota: i + 1,
        totalCuotas: plazoMeses,
      });
    }
  }
}

async function getVentaWithJoins(id: number) {
  const [venta] = await db.select({
    id: ventasTable.id,
    vendedorId: ventasTable.vendedorId,
    vendedorNombre: vendedoresTable.nombre,
    clienteId: ventasTable.clienteId,
    clienteNombre: clientesTable.nombreComercial,
    tipo: ventasTable.tipo,
    solucionId: ventasTable.solucionId,
    solucionNombre: solucionesTable.nombre,
    valorUsd: ventasTable.valorUsd,
    condicionPago: ventasTable.condicionPago,
    plazoMeses: ventasTable.plazoMeses,
    fechaCierre: ventasTable.fechaCierre,
    fechaArranque: ventasTable.fechaArranque,
    estado: ventasTable.estado,
    comentarioRechazo: ventasTable.comentarioRechazo,
    aprobadoPor: ventasTable.aprobadoPor,
    fechaAprobacion: ventasTable.fechaAprobacion,
    creadoPor: ventasTable.creadoPor,
    createdAt: ventasTable.createdAt,
    updatedAt: ventasTable.updatedAt,
  }).from(ventasTable)
    .leftJoin(vendedoresTable, eq(ventasTable.vendedorId, vendedoresTable.id))
    .leftJoin(clientesTable, eq(ventasTable.clienteId, clientesTable.id))
    .leftJoin(solucionesTable, eq(ventasTable.solucionId, solucionesTable.id))
    .where(eq(ventasTable.id, id));
  return venta;
}

router.get("/ventas", requireAuth, async (req, res): Promise<void> => {
  const { estado, vendedorId, clienteId, anio, mes } = req.query as Record<string, string>;
  const conditions = [];
  if (estado) conditions.push(eq(ventasTable.estado, estado));
  if (vendedorId) conditions.push(eq(ventasTable.vendedorId, parseInt(vendedorId, 10)));
  if (clienteId) conditions.push(eq(ventasTable.clienteId, parseInt(clienteId, 10)));
  if (anio) {
    conditions.push(sql`EXTRACT(YEAR FROM ${ventasTable.fechaCierre}::date) = ${parseInt(anio, 10)}`);
  }
  if (mes) {
    conditions.push(sql`EXTRACT(MONTH FROM ${ventasTable.fechaCierre}::date) = ${parseInt(mes, 10)}`);
  }

  const ventas = await db.select({
    id: ventasTable.id,
    vendedorId: ventasTable.vendedorId,
    vendedorNombre: vendedoresTable.nombre,
    clienteId: ventasTable.clienteId,
    clienteNombre: clientesTable.nombreComercial,
    tipo: ventasTable.tipo,
    solucionId: ventasTable.solucionId,
    solucionNombre: solucionesTable.nombre,
    valorUsd: ventasTable.valorUsd,
    condicionPago: ventasTable.condicionPago,
    plazoMeses: ventasTable.plazoMeses,
    fechaCierre: ventasTable.fechaCierre,
    fechaArranque: ventasTable.fechaArranque,
    estado: ventasTable.estado,
    comentarioRechazo: ventasTable.comentarioRechazo,
    aprobadoPor: ventasTable.aprobadoPor,
    fechaAprobacion: ventasTable.fechaAprobacion,
    creadoPor: ventasTable.creadoPor,
    createdAt: ventasTable.createdAt,
    updatedAt: ventasTable.updatedAt,
  }).from(ventasTable)
    .leftJoin(vendedoresTable, eq(ventasTable.vendedorId, vendedoresTable.id))
    .leftJoin(clientesTable, eq(ventasTable.clienteId, clientesTable.id))
    .leftJoin(solucionesTable, eq(ventasTable.solucionId, solucionesTable.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(ventasTable.createdAt);
  res.json(ventas);
});

router.post("/ventas", requireAuth, async (req, res): Promise<void> => {
  const { vendedorId, clienteId, tipo, solucionId, valorUsd, condicionPago, plazoMeses, fechaCierre, fechaArranque } = req.body;
  if (!vendedorId || !clienteId || !tipo || !solucionId || !valorUsd || !condicionPago || !fechaCierre) {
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

  const [venta] = await db.insert(ventasTable).values({
    vendedorId, clienteId, tipo, solucionId,
    valorUsd: parseFloat(valorUsd).toString(),
    condicionPago,
    plazoMeses: condicionPago === "Diferido" ? plazoMeses : null,
    fechaCierre,
    fechaArranque: fechaArranque || null,
    estado: "Borrador",
    creadoPor: req.session.userId!,
  }).returning();

  const withJoins = await getVentaWithJoins(venta.id);
  res.status(201).json(withJoins);
});

router.get("/ventas/cumplimiento", requireAuth, async (req, res): Promise<void> => {
  const { anio, mes, vendedorId, solucionId } = req.query as Record<string, string>;
  if (!anio) {
    res.status(400).json({ error: "Año requerido" });
    return;
  }

  const anioNum = parseInt(anio, 10);
  const mesNum = mes ? parseInt(mes, 10) : null;
  const anioAnterior = anioNum - 1;

  const buildConditions = (anioTarget: number) => {
    const conds: Parameters<typeof and>[0][] = [
      eq(ventasTable.estado, "Aprobado"),
      sql`EXTRACT(YEAR FROM ${ventasTable.fechaCierre}::date) = ${anioTarget}`,
    ];
    if (mesNum) conds.push(sql`EXTRACT(MONTH FROM ${ventasTable.fechaCierre}::date) = ${mesNum}`);
    if (vendedorId) conds.push(eq(ventasTable.vendedorId, parseInt(vendedorId, 10)));
    if (solucionId) conds.push(eq(ventasTable.solucionId, parseInt(solucionId, 10)));
    return conds;
  };

  const [actuals, prevYearActuals] = await Promise.all([
    db.select({
      vendedorId: ventasTable.vendedorId,
      vendedorNombre: vendedoresTable.nombre,
      solucionId: ventasTable.solucionId,
      solucionNombre: solucionesTable.nombre,
      tipo: ventasTable.tipo,
      mes: sql<number>`EXTRACT(MONTH FROM ${ventasTable.fechaCierre}::date)`,
      total: sql<number>`COALESCE(SUM(${ventasTable.valorUsd}::numeric), 0)`,
    }).from(ventasTable)
      .leftJoin(vendedoresTable, eq(ventasTable.vendedorId, vendedoresTable.id))
      .leftJoin(solucionesTable, eq(ventasTable.solucionId, solucionesTable.id))
      .where(and(...buildConditions(anioNum)))
      .groupBy(
        ventasTable.vendedorId, vendedoresTable.nombre,
        ventasTable.solucionId, solucionesTable.nombre,
        ventasTable.tipo,
        sql`EXTRACT(MONTH FROM ${ventasTable.fechaCierre}::date)`,
      ),
    db.select({
      vendedorId: ventasTable.vendedorId,
      solucionId: ventasTable.solucionId,
      tipo: ventasTable.tipo,
      mes: sql<number>`EXTRACT(MONTH FROM ${ventasTable.fechaCierre}::date)`,
      total: sql<number>`COALESCE(SUM(${ventasTable.valorUsd}::numeric), 0)`,
    }).from(ventasTable)
      .where(and(...buildConditions(anioAnterior)))
      .groupBy(
        ventasTable.vendedorId, ventasTable.solucionId,
        ventasTable.tipo,
        sql`EXTRACT(MONTH FROM ${ventasTable.fechaCierre}::date)`,
      ),
  ]);

  const results = actuals.map((a) => {
    const prev = prevYearActuals.find(p =>
      p.vendedorId === a.vendedorId && p.solucionId === a.solucionId &&
      p.tipo === a.tipo && Number(p.mes) === Number(a.mes)
    );
    const actual = Number(a.total);
    const anioAnteriorVal = Number(prev?.total || 0);
    return {
      vendedorId: a.vendedorId,
      vendedorNombre: a.vendedorNombre,
      solucionId: a.solucionId,
      solucionNombre: a.solucionNombre,
      tipo: a.tipo,
      mes: Number(a.mes),
      actual,
      presupuesto: 0,
      variacionAbsoluta: actual,
      variacionPct: null,
      anioAnterior: anioAnteriorVal,
      variacionVsAnioAnterior: actual - anioAnteriorVal,
      variacionPctAnioAnterior: anioAnteriorVal > 0 ? ((actual - anioAnteriorVal) / anioAnteriorVal) * 100 : null,
    };
  });

  res.json(results);
});

router.get("/ventas/:id", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const venta = await getVentaWithJoins(id);
  if (!venta) {
    res.status(404).json({ error: "Venta no encontrada" });
    return;
  }
  res.json(venta);
});

router.patch("/ventas/:id", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const [existing] = await db.select().from(ventasTable).where(eq(ventasTable.id, id));
  if (!existing) {
    res.status(404).json({ error: "Venta no encontrada" });
    return;
  }
  if (!["Borrador", "Rechazado"].includes(existing.estado)) {
    res.status(400).json({ error: "Solo se pueden editar ventas en estado Borrador o Rechazado" });
    return;
  }

  const { vendedorId, clienteId, tipo, solucionId, valorUsd, condicionPago, plazoMeses, fechaCierre, fechaArranque } = req.body;
  const updates: Record<string, unknown> = {};
  if (vendedorId !== undefined) updates.vendedorId = vendedorId;
  if (clienteId !== undefined) updates.clienteId = clienteId;
  if (tipo !== undefined) updates.tipo = tipo;
  if (solucionId !== undefined) updates.solucionId = solucionId;
  if (valorUsd !== undefined) updates.valorUsd = parseFloat(valorUsd).toString();
  if (condicionPago !== undefined) {
    updates.condicionPago = condicionPago;
    updates.plazoMeses = condicionPago === "Diferido" ? plazoMeses : null;
  }
  if (fechaCierre !== undefined) updates.fechaCierre = fechaCierre;
  if (fechaArranque !== undefined) updates.fechaArranque = fechaArranque;

  const [updated] = await db.update(ventasTable).set(updates).where(eq(ventasTable.id, id)).returning();
  const withJoins = await getVentaWithJoins(updated.id);
  res.json(withJoins);
});

router.post("/ventas/:id/enviar-aprobacion", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const [existing] = await db.select().from(ventasTable).where(eq(ventasTable.id, id));
  if (!existing) {
    res.status(404).json({ error: "Venta no encontrada" });
    return;
  }
  if (!["Borrador", "Rechazado"].includes(existing.estado)) {
    res.status(400).json({ error: "Solo se pueden enviar ventas en estado Borrador o Rechazado" });
    return;
  }
  const [updated] = await db.update(ventasTable).set({ estado: "PendienteAprobacion" }).where(eq(ventasTable.id, id)).returning();
  const withJoins = await getVentaWithJoins(updated.id);
  res.json(withJoins);
});

router.post("/ventas/:id/aprobar", requireAuth, requireRol("DireccionFinanzas", "Administrador"), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const [existing] = await db.select().from(ventasTable).where(eq(ventasTable.id, id));
  if (!existing) {
    res.status(404).json({ error: "Venta no encontrada" });
    return;
  }
  if (existing.estado !== "PendienteAprobacion") {
    res.status(400).json({ error: "Solo se pueden aprobar ventas pendientes de aprobación" });
    return;
  }

  const [updated] = await db.update(ventasTable).set({
    estado: "Aprobado",
    aprobadoPor: req.session.userId,
    fechaAprobacion: new Date(),
  }).where(eq(ventasTable.id, id)).returning();

  // Generate accounts receivable
  await generarCuentasCobrar(
    id,
    parseFloat(updated.valorUsd),
    updated.condicionPago,
    updated.plazoMeses,
    updated.fechaCierre,
    updated.clienteId,
    updated.vendedorId,
    updated.solucionId,
  );

  const withJoins = await getVentaWithJoins(updated.id);
  res.json(withJoins);
});

router.post("/ventas/:id/rechazar", requireAuth, requireRol("DireccionFinanzas", "Administrador"), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { comentario } = req.body;
  if (!comentario) {
    res.status(400).json({ error: "Comentario de rechazo requerido" });
    return;
  }
  const [existing] = await db.select().from(ventasTable).where(eq(ventasTable.id, id));
  if (!existing || existing.estado !== "PendienteAprobacion") {
    res.status(400).json({ error: "Venta no encontrada o no está pendiente de aprobación" });
    return;
  }
  const [updated] = await db.update(ventasTable).set({ estado: "Rechazado", comentarioRechazo: comentario }).where(eq(ventasTable.id, id)).returning();
  const withJoins = await getVentaWithJoins(updated.id);
  res.json(withJoins);
});

router.post("/ventas/:id/anular", requireAuth, requireRol("DireccionFinanzas", "Administrador"), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const [existing] = await db.select().from(ventasTable).where(eq(ventasTable.id, id));
  if (!existing) {
    res.status(404).json({ error: "Venta no encontrada" });
    return;
  }
  const [updated] = await db.update(ventasTable).set({ estado: "Anulado" }).where(eq(ventasTable.id, id)).returning();
  // Also annul related CxC
  await db.update(cuentasCobrarTable)
    .set({ estado: "Anulado" })
    .where(and(eq(cuentasCobrarTable.documentoOrigen, "Venta"), eq(cuentasCobrarTable.documentoOrigenId, id)));
  const withJoins = await getVentaWithJoins(updated.id);
  res.json(withJoins);
});

export default router;
