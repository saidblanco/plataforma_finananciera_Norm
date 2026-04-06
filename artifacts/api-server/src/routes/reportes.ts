import { Router } from "express";
import { db, ventasTable, ingresosEgresosTable, cuentasCobrarTable, cuentasPagarTable, clasificacionesTable, tiposFinancierosTable, categoriasTable, presupuestosVentasTable, presupuestosCostosTable, aplicacionesTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();

async function getVentasAprobadas(anio: number, mes: number) {
  const [result] = await db.select({
    total: sql<number>`COALESCE(SUM(${ventasTable.valorUsd}::numeric), 0)`,
  }).from(ventasTable)
    .where(and(
      eq(ventasTable.estado, "Aprobado"),
      sql`EXTRACT(YEAR FROM ${ventasTable.fechaCierre}::date) = ${anio}`,
      sql`EXTRACT(MONTH FROM ${ventasTable.fechaCierre}::date) = ${mes}`,
    ));
  return Number(result?.total || 0);
}

async function getEgresosPorTipo(anio: number, mes: number) {
  const rows = await db.select({
    tipoNombre: tiposFinancierosTable.nombre,
    categoriaNombre: categoriasTable.nombre,
    total: sql<number>`COALESCE(SUM(${ingresosEgresosTable.valorUsd}::numeric), 0)`,
  }).from(ingresosEgresosTable)
    .leftJoin(clasificacionesTable, eq(ingresosEgresosTable.clasificacionId, clasificacionesTable.id))
    .leftJoin(tiposFinancierosTable, eq(ingresosEgresosTable.tipoId, tiposFinancierosTable.id))
    .leftJoin(categoriasTable, eq(ingresosEgresosTable.categoriaId, categoriasTable.id))
    .where(and(
      eq(clasificacionesTable.tipo, "Egreso"),
      eq(ingresosEgresosTable.estado, "Confirmado"),
      sql`EXTRACT(YEAR FROM ${ingresosEgresosTable.fecha}::date) = ${anio}`,
      sql`EXTRACT(MONTH FROM ${ingresosEgresosTable.fecha}::date) = ${mes}`,
    ))
    .groupBy(tiposFinancierosTable.nombre, categoriasTable.nombre);
  return rows;
}

async function getEgresosByCategoria(anio: number, mes: number, categoriaNombre: string | string[]) {
  const categorias = Array.isArray(categoriaNombre) ? categoriaNombre : [categoriaNombre];
  const rows = await db.select({
    total: sql<number>`COALESCE(SUM(${ingresosEgresosTable.valorUsd}::numeric), 0)`,
  }).from(ingresosEgresosTable)
    .leftJoin(clasificacionesTable, eq(ingresosEgresosTable.clasificacionId, clasificacionesTable.id))
    .leftJoin(tiposFinancierosTable, eq(ingresosEgresosTable.tipoId, tiposFinancierosTable.id))
    .where(and(
      eq(clasificacionesTable.tipo, "Egreso"),
      eq(ingresosEgresosTable.estado, "Confirmado"),
      sql`EXTRACT(YEAR FROM ${ingresosEgresosTable.fecha}::date) = ${anio}`,
      sql`EXTRACT(MONTH FROM ${ingresosEgresosTable.fecha}::date) = ${mes}`,
      sql`${tiposFinancierosTable.nombre} = ANY(${categorias})`,
    ));
  return Number(rows[0]?.total || 0);
}

router.get("/reportes/pyg", requireAuth, async (req, res): Promise<void> => {
  const { anio, mes } = req.query as Record<string, string>;
  if (!anio || !mes) {
    res.status(400).json({ error: "Año y mes requeridos" });
    return;
  }
  const anioNum = parseInt(anio, 10);
  const mesNum = parseInt(mes, 10);
  const anioAnterior = anioNum - 1;

  const [ventasBrutas, ventasBrutasAnterior] = await Promise.all([
    getVentasAprobadas(anioNum, mesNum),
    getVentasAprobadas(anioAnterior, mesNum),
  ]);

  const egresos = await getEgresosPorTipo(anioNum, mesNum);
  const egresosAnterior = await getEgresosPorTipo(anioAnterior, mesNum);

  const sumByTipo = (data: typeof egresos, tipo: string) =>
    data.filter(e => e.tipoNombre === tipo).reduce((a, e) => a + Number(e.total), 0);

  const propagandaPublicidad = sumByTipo(egresos, "Propaganda y publicidad");
  const rentaArrendamientos = sumByTipo(egresos, "Renta y arrendamientos");
  const serviciosSuscripciones = sumByTipo(egresos, "Servicios y Suscripciones");
  const personal = sumByTipo(egresos, "Personal");
  const otrosGastos = sumByTipo(egresos, "Otros Gastos");
  const impuestos = sumByTipo(egresos, "Impuestos");
  const gastosFinancieros = sumByTipo(egresos, "Gastos Financieros");

  const propagandaPublicidadAnt = sumByTipo(egresosAnterior, "Propaganda y publicidad");
  const rentaArrendamientosAnt = sumByTipo(egresosAnterior, "Renta y arrendamientos");
  const serviciosSuscripcionesAnt = sumByTipo(egresosAnterior, "Servicios y Suscripciones");
  const personalAnt = sumByTipo(egresosAnterior, "Personal");
  const otrosGastosAnt = sumByTipo(egresosAnterior, "Otros Gastos");
  const impuestosAnt = sumByTipo(egresosAnterior, "Impuestos");
  const gastosFinancierosAnt = sumByTipo(egresosAnterior, "Gastos Financieros");

  // Get budgets
  const [pvBudget] = await db.select({
    total: sql<number>`COALESCE(SUM(${presupuestosVentasTable.valorPresupuesto}::numeric), 0)`,
  }).from(presupuestosVentasTable)
    .where(and(
      eq(presupuestosVentasTable.anio, anioNum),
      eq(presupuestosVentasTable.mes, mesNum),
    ));
  const presupuestoVentas = Number(pvBudget?.total || 0);

  const descuentos = 0; // Future: add discount capture
  const costosDirectos = 0; // Future: configure direct cost categories

  const ventasNetas = ventasBrutas - descuentos;
  const ventasNetasAnt = ventasBrutasAnterior;
  const margenBruto = ventasNetas - costosDirectos;
  const margenBrutoAnt = ventasNetasAnt;

  const totalGastosOp = propagandaPublicidad + rentaArrendamientos + serviciosSuscripciones + personal + otrosGastos;
  const totalGastosOpAnt = propagandaPublicidadAnt + rentaArrendamientosAnt + serviciosSuscripcionesAnt + personalAnt + otrosGastosAnt;

  const ebitda = margenBruto - totalGastosOp;
  const ebitdaAnt = margenBrutoAnt - totalGastosOpAnt;
  const utilidadNeta = ebitda - impuestos - gastosFinancieros;
  const utilidadNetaAnt = ebitdaAnt - impuestosAnt - gastosFinancierosAnt;

  function pct(actual: number, prev: number) {
    if (prev === 0) return null;
    return ((actual - prev) / Math.abs(prev)) * 100;
  }

  function linea(concepto: string, actual: number, presupuesto: number, ant: number, esIngreso: boolean) {
    const varAbs = actual - presupuesto;
    const varPct = pct(actual, presupuesto);
    const varVsAnt = actual - ant;
    const varPctAnt = pct(actual, ant);
    const esFavorable = esIngreso ? actual >= presupuesto : actual <= presupuesto;
    return { concepto, actual, presupuesto, variacionAbsoluta: varAbs, variacionPct: varPct, anioAnterior: ant, variacionVsAnioAnterior: varVsAnt, variacionPctAnioAnterior: varPctAnt, esFavorable };
  }

  const lineas = [
    linea("Ventas Brutas", ventasBrutas, presupuestoVentas, ventasBrutasAnterior, true),
    linea("(-) Descuentos", descuentos, 0, 0, false),
    linea("Ventas Netas", ventasNetas, presupuestoVentas, ventasNetasAnt, true),
    linea("(-) Costos Directos", costosDirectos, 0, 0, false),
    linea("= Margen Bruto", margenBruto, presupuestoVentas, margenBrutoAnt, true),
    linea("(-) Propaganda y publicidad", propagandaPublicidad, 0, propagandaPublicidadAnt, false),
    linea("(-) Renta y arrendamientos", rentaArrendamientos, 0, rentaArrendamientosAnt, false),
    linea("(-) Servicios y Suscripciones", serviciosSuscripciones, 0, serviciosSuscripcionesAnt, false),
    linea("(-) Personal", personal, 0, personalAnt, false),
    linea("(-) Otros Gastos", otrosGastos, 0, otrosGastosAnt, false),
    linea("= EBITDA", ebitda, 0, ebitdaAnt, true),
    linea("(-) Impuestos", impuestos, 0, impuestosAnt, false),
    linea("(-) Gastos Financieros", gastosFinancieros, 0, gastosFinancierosAnt, false),
    linea("= Utilidad Neta", utilidadNeta, 0, utilidadNetaAnt, true),
  ];

  res.json({
    anio: anioNum, mes: mesNum, lineas,
    ventasBrutas, descuentos, ventasNetas, costosDirectos, margenBruto,
    ebitda, impuestos, gastosFinancieros, utilidadNeta,
  });
});

router.get("/reportes/flujo", requireAuth, async (req, res): Promise<void> => {
  const { anio, mes } = req.query as Record<string, string>;
  if (!anio || !mes) { res.status(400).json({ error: "Año y mes requeridos" }); return; }
  const anioNum = parseInt(anio, 10);
  const mesNum = parseInt(mes, 10);

  const mesFilter = and(
    sql`EXTRACT(YEAR FROM ${aplicacionesTable.fechaAplicacion}::date) = ${anioNum}`,
    sql`EXTRACT(MONTH FROM ${aplicacionesTable.fechaAplicacion}::date) = ${mesNum}`,
  );

  // Cobros aplicados (real cash in)
  const [cobrosRes] = await db.select({ total: sql<number>`COALESCE(SUM(${aplicacionesTable.montoAplicado}::numeric), 0)` })
    .from(aplicacionesTable).where(and(eq(aplicacionesTable.tipo, "Cobro"), mesFilter));
  const cobros = Number(cobrosRes?.total || 0);

  // Pagos aplicados (real cash out)
  const [pagosRes] = await db.select({ total: sql<number>`COALESCE(SUM(${aplicacionesTable.montoAplicado}::numeric), 0)` })
    .from(aplicacionesTable).where(and(eq(aplicacionesTable.tipo, "Pago"), mesFilter));
  const pagos = Number(pagosRes?.total || 0);

  // Ingresos contado confirmados
  const ingresosRows = await db.select({
    tipoNombre: tiposFinancierosTable.nombre,
    total: sql<number>`COALESCE(SUM(${ingresosEgresosTable.valorUsd}::numeric), 0)`,
  }).from(ingresosEgresosTable)
    .leftJoin(clasificacionesTable, eq(ingresosEgresosTable.clasificacionId, clasificacionesTable.id))
    .leftJoin(tiposFinancierosTable, eq(ingresosEgresosTable.tipoId, tiposFinancierosTable.id))
    .where(and(
      eq(clasificacionesTable.tipo, "Ingreso"),
      eq(ingresosEgresosTable.estado, "Confirmado"),
      sql`EXTRACT(YEAR FROM ${ingresosEgresosTable.fecha}::date) = ${anioNum}`,
      sql`EXTRACT(MONTH FROM ${ingresosEgresosTable.fecha}::date) = ${mesNum}`,
    ))
    .groupBy(tiposFinancierosTable.nombre);

  const sumIngByTipo = (tipo: string) =>
    ingresosRows.filter(r => r.tipoNombre === tipo).reduce((a, r) => a + Number(r.total), 0);

  // Egresos contado confirmados
  const egresosRows = await getEgresosPorTipo(anioNum, mesNum);
  const sumByTipo = (data: typeof egresosRows, tipo: string) =>
    data.filter(e => e.tipoNombre === tipo).reduce((a, e) => a + Number(e.total), 0);

  const [ingContadoRes] = await db.select({ total: sql<number>`COALESCE(SUM(${ingresosEgresosTable.valorUsd}::numeric), 0)` })
    .from(ingresosEgresosTable)
    .leftJoin(clasificacionesTable, eq(ingresosEgresosTable.clasificacionId, clasificacionesTable.id))
    .where(and(
      eq(clasificacionesTable.tipo, "Ingreso"),
      eq(ingresosEgresosTable.condicionPago, "Contado"),
      eq(ingresosEgresosTable.estado, "Confirmado"),
      sql`EXTRACT(YEAR FROM ${ingresosEgresosTable.fecha}::date) = ${anioNum}`,
      sql`EXTRACT(MONTH FROM ${ingresosEgresosTable.fecha}::date) = ${mesNum}`,
    ));
  const ingresoContado = Number(ingContadoRes?.total || 0);

  const [egContadoRes] = await db.select({ total: sql<number>`COALESCE(SUM(${ingresosEgresosTable.valorUsd}::numeric), 0)` })
    .from(ingresosEgresosTable)
    .leftJoin(clasificacionesTable, eq(ingresosEgresosTable.clasificacionId, clasificacionesTable.id))
    .where(and(
      eq(clasificacionesTable.tipo, "Egreso"),
      eq(ingresosEgresosTable.condicionPago, "Contado"),
      eq(ingresosEgresosTable.estado, "Confirmado"),
      sql`EXTRACT(YEAR FROM ${ingresosEgresosTable.fecha}::date) = ${anioNum}`,
      sql`EXTRACT(MONTH FROM ${ingresosEgresosTable.fecha}::date) = ${mesNum}`,
    ));
  const egresoContado = Number(egContadoRes?.total || 0);

  const aportesCapital = sumIngByTipo("Aportes de capital");
  const prestamosRecibidos = sumIngByTipo("Préstamos recibidos");
  const capex = sumByTipo(egresosRows, "CAPEX");
  const inversionesFinancieras = sumByTipo(egresosRows, "Inversiones financieras");
  const pagoDeuda = sumByTipo(egresosRows, "Pago de Deuda");
  const interesesPagados = sumByTipo(egresosRows, "Intereses Pagados");
  const dividendos = sumByTipo(egresosRows, "Dividendos");

  const cajaInicial = 0;
  const flujoOperativo = cobros + ingresoContado - pagos - egresoContado;
  const flujoInversion = -capex - inversionesFinancieras;
  const flujoFinanciamiento = aportesCapital + prestamosRecibidos - pagoDeuda - interesesPagados - dividendos;
  const cajaFinal = cajaInicial + flujoOperativo + flujoInversion + flujoFinanciamiento;

  const lineas = [
    { concepto: "(+) Cobros aplicados", valor: cobros, esSubtotal: false },
    { concepto: "(+) Ingresos de contado", valor: ingresoContado, esSubtotal: false },
    { concepto: "(-) Pagos aplicados", valor: -pagos, esSubtotal: false },
    { concepto: "(-) Egresos de contado", valor: -egresoContado, esSubtotal: false },
    { concepto: "= Flujo Operativo", valor: flujoOperativo, esSubtotal: true },
    { concepto: "(-) CAPEX", valor: -capex, esSubtotal: false },
    { concepto: "(-) Inversiones financieras", valor: -inversionesFinancieras, esSubtotal: false },
    { concepto: "= Flujo de Inversión", valor: flujoInversion, esSubtotal: true },
    { concepto: "(+) Aportes de capital", valor: aportesCapital, esSubtotal: false },
    { concepto: "(+) Préstamos recibidos", valor: prestamosRecibidos, esSubtotal: false },
    { concepto: "(-) Pago de deuda", valor: -pagoDeuda, esSubtotal: false },
    { concepto: "(-) Intereses pagados", valor: -interesesPagados, esSubtotal: false },
    { concepto: "(-) Dividendos", valor: -dividendos, esSubtotal: false },
    { concepto: "= Flujo de Financiamiento", valor: flujoFinanciamiento, esSubtotal: true },
    { concepto: "(+) Caja Inicial", valor: cajaInicial, esSubtotal: false },
    { concepto: "= Caja Final", valor: cajaFinal, esSubtotal: true },
  ];

  res.json({
    anio: anioNum, mes: mesNum, lineas,
    cobros, pagos, ingresoContado, egresoContado,
    flujoOperativo, flujoInversion, flujoFinanciamiento,
    aportesCapital, prestamosRecibidos, capex, inversionesFinancieras,
    pagoDeuda, interesesPagados, dividendos, cajaInicial, cajaFinal,
  });
});

router.get("/reportes/cumplimiento-costos", requireAuth, async (req, res): Promise<void> => {
  const { anio, mes } = req.query as Record<string, string>;
  if (!anio) {
    res.status(400).json({ error: "Año requerido" });
    return;
  }
  const anioNum = parseInt(anio, 10);
  const anioAnterior = anioNum - 1;

  const conditions = [
    eq(clasificacionesTable.tipo, "Egreso"),
    eq(ingresosEgresosTable.estado, "Confirmado"),
    sql`EXTRACT(YEAR FROM ${ingresosEgresosTable.fecha}::date) = ${anioNum}`,
  ];
  if (mes) conditions.push(sql`EXTRACT(MONTH FROM ${ingresosEgresosTable.fecha}::date) = ${parseInt(mes, 10)}`);

  const actuals = await db.select({
    categoriaId: categoriasTable.id,
    categoriaNombre: categoriasTable.nombre,
    tipoId: tiposFinancierosTable.id,
    tipoNombre: tiposFinancierosTable.nombre,
    mes: sql<number>`EXTRACT(MONTH FROM ${ingresosEgresosTable.fecha}::date)`,
    total: sql<number>`COALESCE(SUM(${ingresosEgresosTable.valorUsd}::numeric), 0)`,
  }).from(ingresosEgresosTable)
    .leftJoin(clasificacionesTable, eq(ingresosEgresosTable.clasificacionId, clasificacionesTable.id))
    .leftJoin(tiposFinancierosTable, eq(ingresosEgresosTable.tipoId, tiposFinancierosTable.id))
    .leftJoin(categoriasTable, eq(ingresosEgresosTable.categoriaId, categoriasTable.id))
    .where(and(...conditions))
    .groupBy(categoriasTable.id, categoriasTable.nombre, tiposFinancierosTable.id, tiposFinancierosTable.nombre, sql`EXTRACT(MONTH FROM ${ingresosEgresosTable.fecha}::date)`);

  const results = actuals.map(a => ({
    categoriaId: a.categoriaId,
    categoriaNombre: a.categoriaNombre,
    tipoId: a.tipoId,
    tipoNombre: a.tipoNombre,
    mes: Number(a.mes),
    actual: Number(a.total),
    presupuesto: 0,
    variacionAbsoluta: -Number(a.total),
    variacionPct: null as number | null,
    anioAnterior: 0,
    variacionVsAnioAnterior: Number(a.total),
    variacionPctAnioAnterior: null as number | null,
  }));

  res.json(results);
});

export default router;
