import { Router } from "express";
import { db, ventasTable, cuentasCobrarTable, cuentasPagarTable, ingresosEgresosTable, clasificacionesTable, tiposFinancierosTable, aplicacionesTable, cierresMensualesTable, presupuestosVentasTable, presupuestosCostosTable, vendedoresTable, solucionesTable } from "@workspace/db";
import { eq, and, sql, gte, inArray } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();

const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

async function getVentasAprobadas(anio: number, mes: number) {
  const [result] = await db.select({
    total: sql<number>`COALESCE(SUM(${ventasTable.valorUsd}::numeric), 0)`,
  }).from(ventasTable).where(and(
    eq(ventasTable.estado, "Aprobado"),
    sql`EXTRACT(YEAR FROM ${ventasTable.fechaCierre}::date) = ${anio}`,
    sql`EXTRACT(MONTH FROM ${ventasTable.fechaCierre}::date) = ${mes}`,
  ));
  return Number(result?.total || 0);
}

async function getEgresos(anio: number, mes: number) {
  return db.select({
    tipoNombre: tiposFinancierosTable.nombre,
    total: sql<number>`COALESCE(SUM(${ingresosEgresosTable.valorUsd}::numeric), 0)`,
  }).from(ingresosEgresosTable)
    .leftJoin(clasificacionesTable, eq(ingresosEgresosTable.clasificacionId, clasificacionesTable.id))
    .leftJoin(tiposFinancierosTable, eq(ingresosEgresosTable.tipoId, tiposFinancierosTable.id))
    .where(and(
      eq(clasificacionesTable.tipo, "Egreso"),
      eq(ingresosEgresosTable.estado, "Confirmado"),
      sql`EXTRACT(YEAR FROM ${ingresosEgresosTable.fecha}::date) = ${anio}`,
      sql`EXTRACT(MONTH FROM ${ingresosEgresosTable.fecha}::date) = ${mes}`,
    ))
    .groupBy(tiposFinancierosTable.nombre);
}

const OP_GASTOS = ["Propaganda y publicidad", "Renta y arrendamientos", "Servicios y Suscripciones", "Personal", "Otros Gastos"];

async function calcEbitda(anio: number, mes: number) {
  const ventas = await getVentasAprobadas(anio, mes);
  const egresos = await getEgresos(anio, mes);
  const gastos = egresos.filter(e => OP_GASTOS.includes(e.tipoNombre || "")).reduce((a, e) => a + Number(e.total), 0);
  return { ebitda: ventas - gastos, ventas };
}

// Real cash flow: cobros aplicados + ingresos contado - pagos aplicados - egresos contado
async function calcFlujoCaja(anio: number, mes: number) {
  const [cobrosRes] = await db.select({
    total: sql<number>`COALESCE(SUM(${aplicacionesTable.montoAplicado}::numeric), 0)`,
  }).from(aplicacionesTable).where(and(
    eq(aplicacionesTable.tipo, "Cobro"),
    sql`EXTRACT(YEAR FROM ${aplicacionesTable.fechaAplicacion}::date) = ${anio}`,
    sql`EXTRACT(MONTH FROM ${aplicacionesTable.fechaAplicacion}::date) = ${mes}`,
  ));

  const [pagosRes] = await db.select({
    total: sql<number>`COALESCE(SUM(${aplicacionesTable.montoAplicado}::numeric), 0)`,
  }).from(aplicacionesTable).where(and(
    eq(aplicacionesTable.tipo, "Pago"),
    sql`EXTRACT(YEAR FROM ${aplicacionesTable.fechaAplicacion}::date) = ${anio}`,
    sql`EXTRACT(MONTH FROM ${aplicacionesTable.fechaAplicacion}::date) = ${mes}`,
  ));

  const [ingContadoRes] = await db.select({
    total: sql<number>`COALESCE(SUM(${ingresosEgresosTable.valorUsd}::numeric), 0)`,
  }).from(ingresosEgresosTable)
    .leftJoin(clasificacionesTable, eq(ingresosEgresosTable.clasificacionId, clasificacionesTable.id))
    .where(and(
      eq(clasificacionesTable.tipo, "Ingreso"),
      eq(ingresosEgresosTable.condicionPago, "Contado"),
      eq(ingresosEgresosTable.estado, "Confirmado"),
      sql`EXTRACT(YEAR FROM ${ingresosEgresosTable.fecha}::date) = ${anio}`,
      sql`EXTRACT(MONTH FROM ${ingresosEgresosTable.fecha}::date) = ${mes}`,
    ));

  const [egContadoRes] = await db.select({
    total: sql<number>`COALESCE(SUM(${ingresosEgresosTable.valorUsd}::numeric), 0)`,
  }).from(ingresosEgresosTable)
    .leftJoin(clasificacionesTable, eq(ingresosEgresosTable.clasificacionId, clasificacionesTable.id))
    .where(and(
      eq(clasificacionesTable.tipo, "Egreso"),
      eq(ingresosEgresosTable.condicionPago, "Contado"),
      eq(ingresosEgresosTable.estado, "Confirmado"),
      sql`EXTRACT(YEAR FROM ${ingresosEgresosTable.fecha}::date) = ${anio}`,
      sql`EXTRACT(MONTH FROM ${ingresosEgresosTable.fecha}::date) = ${mes}`,
    ));

  const cobros = Number(cobrosRes?.total || 0);
  const pagos = Number(pagosRes?.total || 0);
  const ingContado = Number(ingContadoRes?.total || 0);
  const egContado = Number(egContadoRes?.total || 0);

  return cobros + ingContado - pagos - egContado;
}

// Projected cash flow: future CxC and CxP vencimientos
async function calcFlujoProyectado(anio: number, mes: number) {
  const fechaDesde = `${anio}-${String(mes).padStart(2, "0")}-01`;

  const [cxcRes] = await db.select({
    total: sql<number>`COALESCE(SUM(${cuentasCobrarTable.saldoPendiente}::numeric), 0)`,
  }).from(cuentasCobrarTable).where(and(
    sql`${cuentasCobrarTable.estado} NOT IN ('Cobrado', 'Anulado')`,
    sql`${cuentasCobrarTable.fechaVencimiento}::date >= ${fechaDesde}::date`,
    sql`EXTRACT(YEAR FROM ${cuentasCobrarTable.fechaVencimiento}::date) = ${anio}`,
    sql`EXTRACT(MONTH FROM ${cuentasCobrarTable.fechaVencimiento}::date) = ${mes}`,
  ));

  const [cxpRes] = await db.select({
    total: sql<number>`COALESCE(SUM(${cuentasPagarTable.saldoPendiente}::numeric), 0)`,
  }).from(cuentasPagarTable).where(and(
    sql`${cuentasPagarTable.estado} NOT IN ('Pagado', 'Anulado')`,
    sql`${cuentasPagarTable.fechaVencimiento}::date >= ${fechaDesde}::date`,
    sql`EXTRACT(YEAR FROM ${cuentasPagarTable.fechaVencimiento}::date) = ${anio}`,
    sql`EXTRACT(MONTH FROM ${cuentasPagarTable.fechaVencimiento}::date) = ${mes}`,
  ));

  return Number(cxcRes?.total || 0) - Number(cxpRes?.total || 0);
}

router.get("/dashboard/resumen", requireAuth, async (req, res): Promise<void> => {
  const { anio, mes } = req.query as Record<string, string>;
  if (!anio || !mes) { res.status(400).json({ error: "Año y mes requeridos" }); return; }
  const anioNum = parseInt(anio, 10);
  const mesNum = parseInt(mes, 10);

  const [{ ebitda, ventas }, flujoEjecutado] = await Promise.all([
    calcEbitda(anioNum, mesNum),
    calcFlujoCaja(anioNum, mesNum),
  ]);

  const [presupuestoRes, cxcRes, cxpRes, pendientesRes, cierresRes] = await Promise.all([
    db.select({ total: sql<number>`COALESCE(SUM(${presupuestosVentasTable.valorPresupuesto}::numeric), 0)` })
      .from(presupuestosVentasTable)
      .where(and(eq(presupuestosVentasTable.anio, anioNum), eq(presupuestosVentasTable.mes, mesNum))),
    db.select({ total: sql<number>`COALESCE(SUM(${cuentasCobrarTable.saldoPendiente}::numeric), 0)` })
      .from(cuentasCobrarTable)
      .where(sql`${cuentasCobrarTable.estado} NOT IN ('Cobrado', 'Anulado')`),
    db.select({ total: sql<number>`COALESCE(SUM(${cuentasPagarTable.saldoPendiente}::numeric), 0)` })
      .from(cuentasPagarTable)
      .where(sql`${cuentasPagarTable.estado} NOT IN ('Pagado', 'Anulado')`),
    db.select({ count: sql<number>`COUNT(*)` }).from(ventasTable).where(eq(ventasTable.estado, "PendienteAprobacion")),
    db.select({ count: sql<number>`COUNT(*)` }).from(cierresMensualesTable).where(eq(cierresMensualesTable.cerrado, true)),
  ]);

  res.json({
    ventasMes: ventas,
    presupuestoVentasMes: Number(presupuestoRes[0]?.total || 0),
    cxcTotal: Number(cxcRes[0]?.total || 0),
    cxpTotal: Number(cxpRes[0]?.total || 0),
    ebitdaMes: ebitda,
    cajaMes: flujoEjecutado,
    ventasPendientesAprobacion: Number(pendientesRes[0]?.count || 0),
    mesesCerrados: Number(cierresRes[0]?.count || 0),
  });
});

// ─── EBITDA Mensual: Ejecutado / Presupuesto / Año anterior (NO proyectado) ──
router.get("/dashboard/ebitda-mensual", requireAuth, async (req, res): Promise<void> => {
  const { anio } = req.query as Record<string, string>;
  if (!anio) { res.status(400).json({ error: "Año requerido" }); return; }
  const anioNum = parseInt(anio, 10);
  const anioAnterior = anioNum - 1;
  const now = new Date();

  const items = await Promise.all(
    Array.from({ length: 12 }, async (_, i) => {
      const mes = i + 1;
      const isPast = anioNum < now.getFullYear() || (anioNum === now.getFullYear() && mes <= now.getMonth() + 1);

      const [{ ebitda: ejecutado }, { ebitda: anterior }] = await Promise.all([
        calcEbitda(anioNum, mes),
        calcEbitda(anioAnterior, mes),
      ]);

      const [pvBudget] = await db.select({
        total: sql<number>`COALESCE(SUM(${presupuestosVentasTable.valorPresupuesto}::numeric), 0)`,
      }).from(presupuestosVentasTable)
        .where(and(eq(presupuestosVentasTable.anio, anioNum), eq(presupuestosVentasTable.mes, mes)));

      return {
        mes, mesNombre: MESES[i],
        ejecutado: isPast ? ejecutado : 0,
        presupuesto: Number(pvBudget?.total || 0),
        anioAnterior: anterior,
      };
    })
  );
  res.json(items);
});

// ─── Flujo Mensual: Ejecutado real / Proyectado CxC-CxP / Año anterior ───────
router.get("/dashboard/flujo-mensual", requireAuth, async (req, res): Promise<void> => {
  const { anio } = req.query as Record<string, string>;
  if (!anio) { res.status(400).json({ error: "Año requerido" }); return; }
  const anioNum = parseInt(anio, 10);
  const anioAnterior = anioNum - 1;
  const now = new Date();

  const items = await Promise.all(
    Array.from({ length: 12 }, async (_, i) => {
      const mes = i + 1;
      const isPast = anioNum < now.getFullYear() || (anioNum === now.getFullYear() && mes <= now.getMonth() + 1);
      const isFuture = !isPast;

      const [ejecutado, proyectado, anioAntVal] = await Promise.all([
        isPast ? calcFlujoCaja(anioNum, mes) : Promise.resolve(0),
        isFuture ? calcFlujoProyectado(anioNum, mes) : Promise.resolve(0),
        calcFlujoCaja(anioAnterior, mes),
      ]);

      return {
        mes, mesNombre: MESES[i],
        ejecutado,
        proyectado,
        anioAnterior: anioAntVal,
        esProyeccion: isFuture,
      };
    })
  );
  res.json(items);
});

router.get("/dashboard/top-ventas", requireAuth, async (req, res): Promise<void> => {
  const { anio, mes } = req.query as Record<string, string>;
  if (!anio) { res.status(400).json({ error: "Año requerido" }); return; }
  const anioNum = parseInt(anio, 10);
  const mesNum = mes ? parseInt(mes, 10) : null;

  const { vendedoresTable: vt, solucionesTable: st } = await import("@workspace/db");

  const conditions = [eq(ventasTable.estado, "Aprobado"), sql`EXTRACT(YEAR FROM ${ventasTable.fechaCierre}::date) = ${anioNum}`];
  if (mesNum) conditions.push(sql`EXTRACT(MONTH FROM ${ventasTable.fechaCierre}::date) = ${mesNum}`);

  const [porVendedor, porSolucion] = await Promise.all([
    db.select({
      vendedorNombre: vt.nombre,
      totalActual: sql<number>`COALESCE(SUM(${ventasTable.valorUsd}::numeric), 0)`,
    }).from(ventasTable).leftJoin(vt, eq(ventasTable.vendedorId, vt.id))
      .where(and(...conditions)).groupBy(vt.nombre).orderBy(sql`2 DESC`),
    db.select({
      solucionNombre: st.nombre,
      totalActual: sql<number>`COALESCE(SUM(${ventasTable.valorUsd}::numeric), 0)`,
    }).from(ventasTable).leftJoin(st, eq(ventasTable.solucionId, st.id))
      .where(and(...conditions)).groupBy(st.nombre).orderBy(sql`2 DESC`),
  ]);

  res.json({
    porVendedor: porVendedor.map(r => ({ vendedorNombre: r.vendedorNombre || "Desconocido", totalActual: Number(r.totalActual), totalPresupuesto: 0 })),
    porSolucion: porSolucion.map(r => ({ solucionNombre: r.solucionNombre || "Desconocido", totalActual: Number(r.totalActual), totalPresupuesto: 0 })),
  });
});

router.get("/dashboard/cumplimiento-ventas-chart", requireAuth, async (req, res): Promise<void> => {
  const { anio, mes, vendedorIds, solucionIds } = req.query as Record<string, string>;
  if (!anio) { res.status(400).json({ error: "Año requerido" }); return; }
  const anioNum = parseInt(anio, 10);
  const mesNum = mes ? parseInt(mes, 10) : null;

  const parsedVendedorIds = vendedorIds ? vendedorIds.split(",").map(Number).filter(Boolean) : [];
  const parsedSolucionIds = solucionIds ? solucionIds.split(",").map(Number).filter(Boolean) : [];

  const ventasConds: Parameters<typeof and>[0][] = [
    eq(ventasTable.estado, "Aprobado"),
    sql`EXTRACT(YEAR FROM ${ventasTable.fechaCierre}::date) = ${anioNum}`,
  ];
  if (mesNum) ventasConds.push(sql`EXTRACT(MONTH FROM ${ventasTable.fechaCierre}::date) = ${mesNum}`);
  if (parsedVendedorIds.length > 0) ventasConds.push(inArray(ventasTable.vendedorId, parsedVendedorIds));
  if (parsedSolucionIds.length > 0) ventasConds.push(inArray(ventasTable.solucionId, parsedSolucionIds));

  const presupConds: Parameters<typeof and>[0][] = [eq(presupuestosVentasTable.anio, anioNum)];
  if (mesNum) presupConds.push(eq(presupuestosVentasTable.mes, mesNum));
  if (parsedVendedorIds.length > 0) presupConds.push(inArray(presupuestosVentasTable.vendedorId, parsedVendedorIds));
  if (parsedSolucionIds.length > 0) presupConds.push(inArray(presupuestosVentasTable.solucionId, parsedSolucionIds));

  const [ejecutadoRes, presupuestoRes] = await Promise.all([
    db.select({ total: sql<number>`COALESCE(SUM(${ventasTable.valorUsd}::numeric), 0)` })
      .from(ventasTable).where(and(...ventasConds)),
    db.select({ total: sql<number>`COALESCE(SUM(${presupuestosVentasTable.valorPresupuesto}::numeric), 0)` })
      .from(presupuestosVentasTable).where(and(...presupConds)),
  ]);

  res.json({
    ejecutado: Number(ejecutadoRes[0]?.total || 0),
    presupuesto: Number(presupuestoRes[0]?.total || 0),
  });
});

router.get("/dashboard/cumplimiento-costos-chart", requireAuth, async (req, res): Promise<void> => {
  const { anio, mes, categoriaIds } = req.query as Record<string, string>;
  if (!anio) { res.status(400).json({ error: "Año requerido" }); return; }
  const anioNum = parseInt(anio, 10);
  const mesNum = mes ? parseInt(mes, 10) : null;

  const parsedCategoriaIds = categoriaIds ? categoriaIds.split(",").map(Number).filter(Boolean) : [];

  const egresosConds: Parameters<typeof and>[0][] = [
    eq(clasificacionesTable.tipo, "Egreso"),
    eq(ingresosEgresosTable.estado, "Confirmado"),
    sql`EXTRACT(YEAR FROM ${ingresosEgresosTable.fecha}::date) = ${anioNum}`,
  ];
  if (mesNum) egresosConds.push(sql`EXTRACT(MONTH FROM ${ingresosEgresosTable.fecha}::date) = ${mesNum}`);
  if (parsedCategoriaIds.length > 0) egresosConds.push(inArray(ingresosEgresosTable.categoriaId, parsedCategoriaIds));

  const presupConds: Parameters<typeof and>[0][] = [eq(presupuestosCostosTable.anio, anioNum)];
  if (mesNum) presupConds.push(eq(presupuestosCostosTable.mes, mesNum));
  if (parsedCategoriaIds.length > 0) presupConds.push(inArray(presupuestosCostosTable.categoriaId, parsedCategoriaIds));

  const [ejecutadoRes, presupuestoRes] = await Promise.all([
    db.select({ total: sql<number>`COALESCE(SUM(${ingresosEgresosTable.valorUsd}::numeric), 0)` })
      .from(ingresosEgresosTable)
      .leftJoin(clasificacionesTable, eq(ingresosEgresosTable.clasificacionId, clasificacionesTable.id))
      .where(and(...egresosConds)),
    db.select({ total: sql<number>`COALESCE(SUM(${presupuestosCostosTable.valorPresupuesto}::numeric), 0)` })
      .from(presupuestosCostosTable).where(and(...presupConds)),
  ]);

  res.json({
    ejecutado: Number(ejecutadoRes[0]?.total || 0),
    presupuesto: Number(presupuestoRes[0]?.total || 0),
  });
});

export default router;
