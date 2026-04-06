import { Router } from "express";
import { db, cuentasCobrarTable, cuentasPagarTable, aplicacionesTable, clientesTable, vendedoresTable, solucionesTable, categoriasTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();

router.get("/cuentas-cobrar", requireAuth, async (req, res): Promise<void> => {
  const { estado, clienteId, vendedorId, anio, mes } = req.query as Record<string, string>;
  const conditions = [];
  if (estado) conditions.push(eq(cuentasCobrarTable.estado, estado));
  if (clienteId) conditions.push(eq(cuentasCobrarTable.clienteId, parseInt(clienteId, 10)));
  if (vendedorId) conditions.push(eq(cuentasCobrarTable.vendedorId, parseInt(vendedorId, 10)));
  if (anio) conditions.push(sql`EXTRACT(YEAR FROM ${cuentasCobrarTable.fechaVencimiento}::date) = ${parseInt(anio, 10)}`);
  if (mes) conditions.push(sql`EXTRACT(MONTH FROM ${cuentasCobrarTable.fechaVencimiento}::date) = ${parseInt(mes, 10)}`);

  const rows = await db.select({
    id: cuentasCobrarTable.id,
    documentoOrigen: cuentasCobrarTable.documentoOrigen,
    documentoOrigenId: cuentasCobrarTable.documentoOrigenId,
    clienteId: cuentasCobrarTable.clienteId,
    clienteNombre: clientesTable.nombreComercial,
    vendedorId: cuentasCobrarTable.vendedorId,
    vendedorNombre: vendedoresTable.nombre,
    solucionId: cuentasCobrarTable.solucionId,
    solucionNombre: solucionesTable.nombre,
    fechaEmision: cuentasCobrarTable.fechaEmision,
    fechaVencimiento: cuentasCobrarTable.fechaVencimiento,
    montoCuota: cuentasCobrarTable.montoCuota,
    saldoPendiente: cuentasCobrarTable.saldoPendiente,
    estado: cuentasCobrarTable.estado,
    numeroCuota: cuentasCobrarTable.numeroCuota,
    totalCuotas: cuentasCobrarTable.totalCuotas,
  }).from(cuentasCobrarTable)
    .leftJoin(clientesTable, eq(cuentasCobrarTable.clienteId, clientesTable.id))
    .leftJoin(vendedoresTable, eq(cuentasCobrarTable.vendedorId, vendedoresTable.id))
    .leftJoin(solucionesTable, eq(cuentasCobrarTable.solucionId, solucionesTable.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(cuentasCobrarTable.fechaVencimiento);

  res.json(rows);
});

router.get("/cuentas-pagar", requireAuth, async (req, res): Promise<void> => {
  const { estado, anio, mes } = req.query as Record<string, string>;
  const conditions = [];
  if (estado) conditions.push(eq(cuentasPagarTable.estado, estado));
  if (anio) conditions.push(sql`EXTRACT(YEAR FROM ${cuentasPagarTable.fechaVencimiento}::date) = ${parseInt(anio, 10)}`);
  if (mes) conditions.push(sql`EXTRACT(MONTH FROM ${cuentasPagarTable.fechaVencimiento}::date) = ${parseInt(mes, 10)}`);

  const rows = await db.select({
    id: cuentasPagarTable.id,
    documentoOrigen: cuentasPagarTable.documentoOrigen,
    documentoOrigenId: cuentasPagarTable.documentoOrigenId,
    proveedorConcepto: cuentasPagarTable.proveedorConcepto,
    categoriaId: cuentasPagarTable.categoriaId,
    categoriaNombre: categoriasTable.nombre,
    fechaEmision: cuentasPagarTable.fechaEmision,
    fechaVencimiento: cuentasPagarTable.fechaVencimiento,
    montoCuota: cuentasPagarTable.montoCuota,
    saldoPendiente: cuentasPagarTable.saldoPendiente,
    estado: cuentasPagarTable.estado,
    numeroCuota: cuentasPagarTable.numeroCuota,
    totalCuotas: cuentasPagarTable.totalCuotas,
  }).from(cuentasPagarTable)
    .leftJoin(categoriasTable, eq(cuentasPagarTable.categoriaId, categoriasTable.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(cuentasPagarTable.fechaVencimiento);

  res.json(rows);
});

router.get("/aplicaciones", requireAuth, async (req, res): Promise<void> => {
  const { tipo, anio, mes } = req.query as Record<string, string>;
  const conditions = [];
  if (tipo) conditions.push(eq(aplicacionesTable.tipo, tipo));
  if (anio) conditions.push(sql`EXTRACT(YEAR FROM ${aplicacionesTable.fechaAplicacion}::date) = ${parseInt(anio, 10)}`);
  if (mes) conditions.push(sql`EXTRACT(MONTH FROM ${aplicacionesTable.fechaAplicacion}::date) = ${parseInt(mes, 10)}`);

  const rows = await db.select().from(aplicacionesTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(aplicacionesTable.fechaAplicacion);
  res.json(rows);
});

router.post("/aplicaciones", requireAuth, async (req, res): Promise<void> => {
  const { tipo, fechaAplicacion, cuentaId, montoAplicado, metodo, referencia } = req.body;
  if (!tipo || !fechaAplicacion || !cuentaId || !montoAplicado || !metodo) {
    res.status(400).json({ error: "Campos requeridos faltantes" });
    return;
  }

  const montoNum = parseFloat(montoAplicado);
  if (montoNum <= 0) {
    res.status(400).json({ error: "Monto debe ser mayor a 0" });
    return;
  }

  if (tipo === "Cobro") {
    const [cuenta] = await db.select().from(cuentasCobrarTable).where(eq(cuentasCobrarTable.id, cuentaId));
    if (!cuenta) {
      res.status(404).json({ error: "Cuenta por cobrar no encontrada" });
      return;
    }
    if (["Cobrado", "Anulado"].includes(cuenta.estado)) {
      res.status(400).json({ error: "Cuenta ya cobrada o anulada" });
      return;
    }
    const saldo = parseFloat(cuenta.saldoPendiente);
    if (montoNum > saldo) {
      res.status(400).json({ error: "Monto supera el saldo pendiente" });
      return;
    }
    const nuevoSaldo = saldo - montoNum;
    const nuevoEstado = nuevoSaldo <= 0 ? "Cobrado" : "ParcialmenteCobrado";

    const [aplicacion] = await db.insert(aplicacionesTable).values({
      tipo, fechaAplicacion, cuentaId, montoAplicado: montoNum.toString(),
      montoPendiente: saldo.toString(), metodo, referencia,
      documentoOrigen: cuenta.documentoOrigen,
      contraparteNombre: null,
      creadoPor: req.session.userId!,
    }).returning();

    await db.update(cuentasCobrarTable).set({
      saldoPendiente: nuevoSaldo.toFixed(2),
      estado: nuevoEstado,
    }).where(eq(cuentasCobrarTable.id, cuentaId));

    res.status(201).json(aplicacion);
  } else {
    const [cuenta] = await db.select().from(cuentasPagarTable).where(eq(cuentasPagarTable.id, cuentaId));
    if (!cuenta) {
      res.status(404).json({ error: "Cuenta por pagar no encontrada" });
      return;
    }
    if (["Pagado", "Anulado"].includes(cuenta.estado)) {
      res.status(400).json({ error: "Cuenta ya pagada o anulada" });
      return;
    }
    const saldo = parseFloat(cuenta.saldoPendiente);
    if (montoNum > saldo) {
      res.status(400).json({ error: "Monto supera el saldo pendiente" });
      return;
    }
    const nuevoSaldo = saldo - montoNum;
    const nuevoEstado = nuevoSaldo <= 0 ? "Pagado" : "ParcialmentePagado";

    const [aplicacion] = await db.insert(aplicacionesTable).values({
      tipo, fechaAplicacion, cuentaId, montoAplicado: montoNum.toString(),
      montoPendiente: saldo.toString(), metodo, referencia,
      documentoOrigen: cuenta.documentoOrigen,
      contraparteNombre: cuenta.proveedorConcepto,
      creadoPor: req.session.userId!,
    }).returning();

    await db.update(cuentasPagarTable).set({
      saldoPendiente: nuevoSaldo.toFixed(2),
      estado: nuevoEstado,
    }).where(eq(cuentasPagarTable.id, cuentaId));

    res.status(201).json(aplicacion);
  }
});

export default router;
