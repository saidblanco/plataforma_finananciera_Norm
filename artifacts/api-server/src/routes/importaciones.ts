import { Router } from "express";
import { db, importacionesTable, clientesTable, solucionesTable, presupuestosVentasTable, presupuestosCostosTable, categoriasTable, tiposFinancierosTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();

type ErrorDetail = { fila: number; error: string };

// ─── Validators ────────────────────────────────────────────────────────────────

function validateCliente(row: Record<string, string>, i: number): ErrorDetail | null {
  if (!row.nombreComercial?.trim()) return { fila: i + 1, error: "nombreComercial es requerido" };
  return null;
}

function validateSolucion(row: Record<string, string>, i: number): ErrorDetail | null {
  if (!row.nombre?.trim()) return { fila: i + 1, error: "nombre es requerido" };
  return null;
}

async function validatePresupuestoVenta(row: Record<string, string>, i: number): Promise<ErrorDetail | null> {
  if (!row.anio || isNaN(parseInt(row.anio))) return { fila: i + 1, error: "anio inválido" };
  if (!row.mes || isNaN(parseInt(row.mes)) || parseInt(row.mes) < 1 || parseInt(row.mes) > 12)
    return { fila: i + 1, error: "mes inválido (1-12)" };
  if (!row.valorPresupuesto || isNaN(parseFloat(row.valorPresupuesto)))
    return { fila: i + 1, error: "valorPresupuesto inválido" };
  return null;
}

async function validatePresupuestoCosto(row: Record<string, string>, i: number): Promise<ErrorDetail | null> {
  if (!row.anio || isNaN(parseInt(row.anio))) return { fila: i + 1, error: "anio inválido" };
  if (!row.mes || isNaN(parseInt(row.mes)) || parseInt(row.mes) < 1 || parseInt(row.mes) > 12)
    return { fila: i + 1, error: "mes inválido (1-12)" };
  if (!row.valorPresupuesto || isNaN(parseFloat(row.valorPresupuesto)))
    return { fila: i + 1, error: "valorPresupuesto inválido" };
  return null;
}

// ─── Processors ────────────────────────────────────────────────────────────────

async function processClientes(datos: Record<string, string>[], modo: string) {
  let creados = 0, actualizados = 0, eliminados = 0, rechazados = 0;
  const errores: ErrorDetail[] = [];

  if (modo === "reemplazo") {
    const r = await db.delete(clientesTable).returning();
    eliminados = r.length;
  }

  for (let i = 0; i < datos.length; i++) {
    const row = datos[i];
    const err = validateCliente(row, i);
    if (err) { errores.push(err); rechazados++; continue; }

    try {
      if (modo === "acumulativo") {
        // Check if ruc already exists for upsert
        const ruc = row.ruc?.trim();
        if (ruc) {
          const [existing] = await db.select().from(clientesTable).where(eq(clientesTable.ruc, ruc));
          if (existing) {
            await db.update(clientesTable).set({
              nombreComercial: row.nombreComercial.trim(),
              razonSocial: row.razonSocial?.trim() || null,
              pais: row.pais?.trim() || null,
              ciudad: row.ciudad?.trim() || null,
              direccion: row.direccion?.trim() || null,
              contactoPrincipal: row.contactoPrincipal?.trim() || null,
              email: row.email?.trim() || null,
              telefono: row.telefono?.trim() || null,
              estado: row.estado?.trim() || "Activo",
            }).where(eq(clientesTable.id, existing.id));
            actualizados++;
            continue;
          }
        }
      }
      await db.insert(clientesTable).values({
        nombreComercial: row.nombreComercial.trim(),
        razonSocial: row.razonSocial?.trim() || null,
        ruc: row.ruc?.trim() || null,
        pais: row.pais?.trim() || null,
        ciudad: row.ciudad?.trim() || null,
        direccion: row.direccion?.trim() || null,
        contactoPrincipal: row.contactoPrincipal?.trim() || null,
        email: row.email?.trim() || null,
        telefono: row.telefono?.trim() || null,
        estado: row.estado?.trim() || "Activo",
      });
      creados++;
    } catch (e) {
      errores.push({ fila: i + 1, error: e instanceof Error ? e.message : "Error desconocido" });
      rechazados++;
    }
  }

  return { creados, actualizados, eliminados, rechazados, errores };
}

async function processSoluciones(datos: Record<string, string>[], modo: string) {
  let creados = 0, actualizados = 0, eliminados = 0, rechazados = 0;
  const errores: ErrorDetail[] = [];

  if (modo === "reemplazo") {
    const r = await db.delete(solucionesTable).returning();
    eliminados = r.length;
  }

  for (let i = 0; i < datos.length; i++) {
    const row = datos[i];
    const err = validateSolucion(row, i);
    if (err) { errores.push(err); rechazados++; continue; }

    try {
      const nombre = row.nombre.trim();
      if (modo === "acumulativo") {
        const [existing] = await db.select().from(solucionesTable).where(eq(solucionesTable.nombre, nombre));
        if (existing) {
          await db.update(solucionesTable).set({
            activo: row.activo?.toLowerCase() !== "false",
          }).where(eq(solucionesTable.id, existing.id));
          actualizados++;
          continue;
        }
      }
      await db.insert(solucionesTable).values({
        nombre,
        activo: row.activo?.toLowerCase() !== "false",
      });
      creados++;
    } catch (e) {
      errores.push({ fila: i + 1, error: e instanceof Error ? e.message : "Error desconocido" });
      rechazados++;
    }
  }

  return { creados, actualizados, eliminados, rechazados, errores };
}

async function processPresupuestosVentas(datos: Record<string, string>[], modo: string) {
  let creados = 0, actualizados = 0, eliminados = 0, rechazados = 0;
  const errores: ErrorDetail[] = [];

  // For reemplazo, delete by year (if specified) or all
  if (modo === "reemplazo" && datos.length > 0) {
    const anios = [...new Set(datos.map(d => parseInt(d.anio || "0")).filter(a => a > 0))];
    for (const anio of anios) {
      const r = await db.delete(presupuestosVentasTable).where(eq(presupuestosVentasTable.anio, anio)).returning();
      eliminados += r.length;
    }
  }

  for (let i = 0; i < datos.length; i++) {
    const row = datos[i];
    const err = await validatePresupuestoVenta(row, i);
    if (err) { errores.push(err); rechazados++; continue; }

    try {
      const anio = parseInt(row.anio);
      const mes = parseInt(row.mes);
      const valor = parseFloat(row.valorPresupuesto);
      const vendedorId = row.vendedorId ? parseInt(row.vendedorId) : null;
      const solucionId = row.solucionId ? parseInt(row.solucionId) : null;
      const tipo = row.tipo?.trim() || null;

      if (modo === "acumulativo") {
        const conditions = [eq(presupuestosVentasTable.anio, anio), eq(presupuestosVentasTable.mes, mes)];
        const [existing] = await db.select().from(presupuestosVentasTable).where(and(...conditions));
        if (existing) {
          await db.update(presupuestosVentasTable)
            .set({ valorPresupuesto: valor.toFixed(2) })
            .where(eq(presupuestosVentasTable.id, existing.id));
          actualizados++;
          continue;
        }
      }

      await db.insert(presupuestosVentasTable).values({
        anio, mes, vendedorId, solucionId, tipo,
        valorPresupuesto: valor.toFixed(2),
      });
      creados++;
    } catch (e) {
      errores.push({ fila: i + 1, error: e instanceof Error ? e.message : "Error desconocido" });
      rechazados++;
    }
  }

  return { creados, actualizados, eliminados, rechazados, errores };
}

async function processPresupuestosCostos(datos: Record<string, string>[], modo: string) {
  let creados = 0, actualizados = 0, eliminados = 0, rechazados = 0;
  const errores: ErrorDetail[] = [];

  if (modo === "reemplazo" && datos.length > 0) {
    const anios = [...new Set(datos.map(d => parseInt(d.anio || "0")).filter(a => a > 0))];
    for (const anio of anios) {
      const r = await db.delete(presupuestosCostosTable).where(eq(presupuestosCostosTable.anio, anio)).returning();
      eliminados += r.length;
    }
  }

  for (let i = 0; i < datos.length; i++) {
    const row = datos[i];
    const err = await validatePresupuestoCosto(row, i);
    if (err) { errores.push(err); rechazados++; continue; }

    try {
      const anio = parseInt(row.anio);
      const mes = parseInt(row.mes);
      const valor = parseFloat(row.valorPresupuesto);
      const tipoId = row.tipoId ? parseInt(row.tipoId) : null;
      const categoriaId = row.categoriaId ? parseInt(row.categoriaId) : null;

      if (modo === "acumulativo") {
        const conditions = [eq(presupuestosCostosTable.anio, anio), eq(presupuestosCostosTable.mes, mes)];
        const [existing] = await db.select().from(presupuestosCostosTable).where(and(...conditions));
        if (existing) {
          await db.update(presupuestosCostosTable)
            .set({ valorPresupuesto: valor.toFixed(2) })
            .where(eq(presupuestosCostosTable.id, existing.id));
          actualizados++;
          continue;
        }
      }

      await db.insert(presupuestosCostosTable).values({
        anio, mes, tipoId, categoriaId,
        valorPresupuesto: valor.toFixed(2),
      });
      creados++;
    } catch (e) {
      errores.push({ fila: i + 1, error: e instanceof Error ? e.message : "Error desconocido" });
      rechazados++;
    }
  }

  return { creados, actualizados, eliminados, rechazados, errores };
}

// ─── Routes ────────────────────────────────────────────────────────────────────

router.get("/importaciones", requireAuth, async (req, res): Promise<void> => {
  const rows = await db.select().from(importacionesTable).orderBy(importacionesTable.fechaHora);
  res.json(rows.reverse());
});

// Individual entry (single record load)
router.post("/importaciones/individual", requireAuth, async (req, res): Promise<void> => {
  const { tipoArchivo, datos } = req.body;
  if (!tipoArchivo || !datos || typeof datos !== "object") {
    res.status(400).json({ error: "tipoArchivo y datos requeridos" });
    return;
  }

  const usuario = req.session.userName || "Sistema";
  let result: { creados: number; actualizados: number; eliminados: number; rechazados: number; errores: ErrorDetail[] };

  const row = datos as Record<string, string>;
  try {
    if (tipoArchivo === "Clientes") {
      result = await processClientes([row], "acumulativo");
    } else if (tipoArchivo === "Soluciones") {
      result = await processSoluciones([row], "acumulativo");
    } else if (tipoArchivo === "PresupuestoVentas") {
      result = await processPresupuestosVentas([row], "acumulativo");
    } else if (tipoArchivo === "PresupuestoCostos") {
      result = await processPresupuestosCostos([row], "acumulativo");
    } else {
      res.status(400).json({ error: "Tipo de archivo no soportado" });
      return;
    }
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : "Error interno" });
    return;
  }

  const exitosos = result.creados + result.actualizados;
  const [importacion] = await db.insert(importacionesTable).values({
    usuario, tipoArchivo, modalidad: "individual", modo: "acumulativo",
    nombreArchivo: "(entrada manual)",
    totalProcesado: 1,
    exitosos, actualizados: result.actualizados, eliminados: result.eliminados,
    rechazados: result.rechazados, errores: result.errores.length,
    detalleErrores: result.errores.length > 0 ? JSON.stringify(result.errores) : null,
  }).returning();

  res.json({
    importacionId: importacion.id,
    exitosos, actualizados: result.actualizados, creados: result.creados,
    rechazados: result.rechazados, errores: result.errores,
  });
});

// Bulk / masiva import
router.post("/importaciones", requireAuth, async (req, res): Promise<void> => {
  const { tipoArchivo, nombreArchivo, datos, modo } = req.body;
  if (!tipoArchivo || !nombreArchivo || !Array.isArray(datos)) {
    res.status(400).json({ error: "tipoArchivo, nombreArchivo y datos requeridos" });
    return;
  }
  if (!modo || !["reemplazo", "acumulativo"].includes(modo)) {
    res.status(400).json({ error: "modo debe ser 'reemplazo' o 'acumulativo'" });
    return;
  }

  const usuario = req.session.userName || "Sistema";
  let result: { creados: number; actualizados: number; eliminados: number; rechazados: number; errores: ErrorDetail[] };

  try {
    if (tipoArchivo === "Clientes") {
      result = await processClientes(datos, modo);
    } else if (tipoArchivo === "Soluciones") {
      result = await processSoluciones(datos, modo);
    } else if (tipoArchivo === "PresupuestoVentas") {
      result = await processPresupuestosVentas(datos, modo);
    } else if (tipoArchivo === "PresupuestoCostos") {
      result = await processPresupuestosCostos(datos, modo);
    } else {
      res.status(400).json({ error: "Tipo no soportado. Use: Clientes, Soluciones, PresupuestoVentas, PresupuestoCostos" });
      return;
    }
  } catch (e) {
    res.status(500).json({ error: e instanceof Error ? e.message : "Error interno" });
    return;
  }

  const exitosos = result.creados + result.actualizados;
  const [importacion] = await db.insert(importacionesTable).values({
    usuario, tipoArchivo, modalidad: "masiva", modo, nombreArchivo,
    totalProcesado: datos.length,
    exitosos, actualizados: result.actualizados, eliminados: result.eliminados,
    rechazados: result.rechazados, errores: result.errores.length,
    detalleErrores: result.errores.length > 0 ? JSON.stringify(result.errores) : null,
  }).returning();

  res.json({
    importacionId: importacion.id,
    totalProcesado: datos.length, exitosos,
    creados: result.creados, actualizados: result.actualizados,
    eliminados: result.eliminados, rechazados: result.rechazados,
    errores: result.errores.length, detalleErrores: result.errores,
  });
});

export default router;
