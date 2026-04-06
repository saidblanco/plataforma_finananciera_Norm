import { Router } from "express";
import { db, ventasTable, cuentasCobrarTable, cuentasPagarTable, ingresosEgresosTable, clasificacionesTable, tiposFinancierosTable, cierresMensualesTable, presupuestosVentasTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();

const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

router.get("/dashboard/resumen", requireAuth, async (req, res): Promise<void> => {
  const { anio, mes } = req.query as Record<string, string>;
  if (!anio || !mes) {
    res.status(400).json({ error: "Año y mes requeridos" });
    return;
  }
  const anioNum = parseInt(anio, 10);
  const mesNum = parseInt(mes, 10);

  const [ventasRes, presupuestoRes, cxcRes, cxpRes, pendientesRes, cierresRes] = await Promise.all([
    db.select({ total: sql<number>`COALESCE(SUM(${ventasTable.valorUsd}::numeric), 0)` }).from(ventasTable)
      .where(and(eq(ventasTable.estado, "Aprobado"), sql`EXTRACT(YEAR FROM ${ventasTable.fechaCierre}::date) = ${anioNum}`, sql`EXTRACT(MONTH FROM ${ventasTable.fechaCierre}::date) = ${mesNum}`)),
    db.select({ total: sql<number>`COALESCE(SUM(${presupuestosVentasTable.valorPresupuesto}::numeric), 0)` }).from(presupuestosVentasTable)
      .where(and(eq(presupuestosVentasTable.anio, anioNum), eq(presupuestosVentasTable.mes, mesNum))),
    db.select({ total: sql<number>`COALESCE(SUM(${cuentasCobrarTable.saldoPendiente}::numeric), 0)` }).from(cuentasCobrarTable)
      .where(sql`${cuentasCobrarTable.estado} NOT IN ('Cobrado', 'Anulado')`),
    db.select({ total: sql<number>`COALESCE(SUM(${cuentasPagarTable.saldoPendiente}::numeric), 0)` }).from(cuentasPagarTable)
      .where(sql`${cuentasPagarTable.estado} NOT IN ('Pagado', 'Anulado')`),
    db.select({ count: sql<number>`COUNT(*)` }).from(ventasTable).where(eq(ventasTable.estado, "PendienteAprobacion")),
    db.select({ count: sql<number>`COUNT(*)` }).from(cierresMensualesTable).where(eq(cierresMensualesTable.cerrado, true)),
  ]);

  const ventasMes = Number(ventasRes[0]?.total || 0);
  const presupuestoVentasMes = Number(presupuestoRes[0]?.total || 0);
  const cxcTotal = Number(cxcRes[0]?.total || 0);
  const cxpTotal = Number(cxpRes[0]?.total || 0);

  // EBITDA estimate
  const egresos = await db.select({
    tipoNombre: tiposFinancierosTable.nombre,
    total: sql<number>`COALESCE(SUM(${ingresosEgresosTable.valorUsd}::numeric), 0)`,
  }).from(ingresosEgresosTable)
    .leftJoin(clasificacionesTable, eq(ingresosEgresosTable.clasificacionId, clasificacionesTable.id))
    .leftJoin(tiposFinancierosTable, eq(ingresosEgresosTable.tipoId, tiposFinancierosTable.id))
    .where(and(
      eq(clasificacionesTable.tipo, "Egreso"),
      eq(ingresosEgresosTable.estado, "Confirmado"),
      sql`EXTRACT(YEAR FROM ${ingresosEgresosTable.fecha}::date) = ${anioNum}`,
      sql`EXTRACT(MONTH FROM ${ingresosEgresosTable.fecha}::date) = ${mesNum}`,
    ))
    .groupBy(tiposFinancierosTable.nombre);

  const opGastos = ["Propaganda y publicidad", "Renta y arrendamientos", "Servicios y Suscripciones", "Personal", "Otros Gastos"];
  const totalOpGastos = egresos.filter(e => opGastos.includes(e.tipoNombre || "")).reduce((a, e) => a + Number(e.total), 0);
  const ebitdaMes = ventasMes - totalOpGastos;

  res.json({
    ventasMes, presupuestoVentasMes, cxcTotal, cxpTotal,
    ebitdaMes, cajaMes: ebitdaMes, // Simplified cash = EBITDA for now
    ventasPendientesAprobacion: Number(pendientesRes[0]?.count || 0),
    mesesCerrados: Number(cierresRes[0]?.count || 0),
  });
});

router.get("/dashboard/ebitda-mensual", requireAuth, async (req, res): Promise<void> => {
  const { anio } = req.query as Record<string, string>;
  if (!anio) {
    res.status(400).json({ error: "Año requerido" });
    return;
  }
  const anioNum = parseInt(anio, 10);
  const anioAnterior = anioNum - 1;
  const now = new Date();

  const items = await Promise.all(
    Array.from({ length: 12 }, async (_, i) => {
      const mes = i + 1;
      const isFuture = anioNum > now.getFullYear() || (anioNum === now.getFullYear() && mes > now.getMonth() + 1);

      const [vRes, vResAnt] = await Promise.all([
        db.select({ total: sql<number>`COALESCE(SUM(${ventasTable.valorUsd}::numeric), 0)` }).from(ventasTable)
          .where(and(eq(ventasTable.estado, "Aprobado"), sql`EXTRACT(YEAR FROM ${ventasTable.fechaCierre}::date) = ${anioNum}`, sql`EXTRACT(MONTH FROM ${ventasTable.fechaCierre}::date) = ${mes}`)),
        db.select({ total: sql<number>`COALESCE(SUM(${ventasTable.valorUsd}::numeric), 0)` }).from(ventasTable)
          .where(and(eq(ventasTable.estado, "Aprobado"), sql`EXTRACT(YEAR FROM ${ventasTable.fechaCierre}::date) = ${anioAnterior}`, sql`EXTRACT(MONTH FROM ${ventasTable.fechaCierre}::date) = ${mes}`)),
      ]);

      const ventas = Number(vRes[0]?.total || 0);
      const ventasAnt = Number(vResAnt[0]?.total || 0);
      const [pvBudget] = await db.select({ total: sql<number>`COALESCE(SUM(${presupuestosVentasTable.valorPresupuesto}::numeric), 0)` }).from(presupuestosVentasTable)
        .where(and(eq(presupuestosVentasTable.anio, anioNum), eq(presupuestosVentasTable.mes, mes)));

      return {
        mes, mesNombre: MESES[i],
        ejecutado: isFuture ? 0 : ventas,
        proyectado: isFuture ? ventas : 0,
        presupuesto: Number(pvBudget?.total || 0),
        anioAnterior: ventasAnt,
        esProyeccion: isFuture,
      };
    })
  );
  res.json(items);
});

router.get("/dashboard/flujo-mensual", requireAuth, async (req, res): Promise<void> => {
  const { anio } = req.query as Record<string, string>;
  if (!anio) {
    res.status(400).json({ error: "Año requerido" });
    return;
  }
  const anioNum = parseInt(anio, 10);
  const anioAnterior = anioNum - 1;
  const now = new Date();

  const items = await Promise.all(
    Array.from({ length: 12 }, async (_, i) => {
      const mes = i + 1;
      const isFuture = anioNum > now.getFullYear() || (anioNum === now.getFullYear() && mes > now.getMonth() + 1);

      const [vRes, vResAnt] = await Promise.all([
        db.select({ total: sql<number>`COALESCE(SUM(${ventasTable.valorUsd}::numeric), 0)` }).from(ventasTable)
          .where(and(eq(ventasTable.estado, "Aprobado"), sql`EXTRACT(YEAR FROM ${ventasTable.fechaCierre}::date) = ${anioNum}`, sql`EXTRACT(MONTH FROM ${ventasTable.fechaCierre}::date) = ${mes}`)),
        db.select({ total: sql<number>`COALESCE(SUM(${ventasTable.valorUsd}::numeric), 0)` }).from(ventasTable)
          .where(and(eq(ventasTable.estado, "Aprobado"), sql`EXTRACT(YEAR FROM ${ventasTable.fechaCierre}::date) = ${anioAnterior}`, sql`EXTRACT(MONTH FROM ${ventasTable.fechaCierre}::date) = ${mes}`)),
      ]);

      const caja = Number(vRes[0]?.total || 0);
      const cajaAnt = Number(vResAnt[0]?.total || 0);

      return {
        mes, mesNombre: MESES[i],
        ejecutado: isFuture ? 0 : caja,
        proyectado: isFuture ? caja : 0,
        anioAnterior: cajaAnt,
        esProyeccion: isFuture,
      };
    })
  );
  res.json(items);
});

router.get("/dashboard/top-ventas", requireAuth, async (req, res): Promise<void> => {
  const { anio, mes } = req.query as Record<string, string>;
  if (!anio) {
    res.status(400).json({ error: "Año requerido" });
    return;
  }
  const anioNum = parseInt(anio, 10);
  const mesNum = mes ? parseInt(mes, 10) : null;

  const conditions = [eq(ventasTable.estado, "Aprobado"), sql`EXTRACT(YEAR FROM ${ventasTable.fechaCierre}::date) = ${anioNum}`];
  if (mesNum) conditions.push(sql`EXTRACT(MONTH FROM ${ventasTable.fechaCierre}::date) = ${mesNum}`);

  const { db: database, vendedoresTable: vt, solucionesTable: st } = await import("@workspace/db");

  const [porVendedor, porSolucion] = await Promise.all([
    db.select({
      vendedorNombre: vt.nombre,
      totalActual: sql<number>`COALESCE(SUM(${ventasTable.valorUsd}::numeric), 0)`,
    }).from(ventasTable)
      .leftJoin(vt, eq(ventasTable.vendedorId, vt.id))
      .where(and(...conditions))
      .groupBy(vt.nombre)
      .orderBy(sql`2 DESC`),
    db.select({
      solucionNombre: st.nombre,
      totalActual: sql<number>`COALESCE(SUM(${ventasTable.valorUsd}::numeric), 0)`,
    }).from(ventasTable)
      .leftJoin(st, eq(ventasTable.solucionId, st.id))
      .where(and(...conditions))
      .groupBy(st.nombre)
      .orderBy(sql`2 DESC`),
  ]);

  res.json({
    porVendedor: porVendedor.map(r => ({ vendedorNombre: r.vendedorNombre || "Desconocido", totalActual: Number(r.totalActual), totalPresupuesto: 0 })),
    porSolucion: porSolucion.map(r => ({ solucionNombre: r.solucionNombre || "Desconocido", totalActual: Number(r.totalActual), totalPresupuesto: 0 })),
  });
});

export default router;
