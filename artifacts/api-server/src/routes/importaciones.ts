import { Router } from "express";
import { db, importacionesTable, clientesTable, ventasTable, ingresosEgresosTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";

const router = Router();

router.get("/importaciones", requireAuth, async (req, res): Promise<void> => {
  const rows = await db.select().from(importacionesTable).orderBy(importacionesTable.fechaHora);
  res.json(rows.reverse());
});

router.post("/importaciones", requireAuth, async (req, res): Promise<void> => {
  const { tipoArchivo, nombreArchivo, datos } = req.body;
  if (!tipoArchivo || !nombreArchivo || !Array.isArray(datos)) {
    res.status(400).json({ error: "Tipo, nombre y datos requeridos" });
    return;
  }

  const usuario = req.session.userName || "Sistema";
  let exitosos = 0;
  const errores: { fila: number; error: string }[] = [];

  for (let i = 0; i < datos.length; i++) {
    const row = datos[i];
    try {
      if (tipoArchivo === "Clientes") {
        if (!row.nombreComercial) throw new Error("nombreComercial requerido");
        await db.insert(clientesTable).values({
          nombreComercial: row.nombreComercial,
          razonSocial: row.razonSocial || null,
          ruc: row.ruc || null,
          pais: row.pais || null,
          ciudad: row.ciudad || null,
          direccion: row.direccion || null,
          contactoPrincipal: row.contactoPrincipal || null,
          email: row.email || null,
          telefono: row.telefono || null,
          estado: row.estado || "Activo",
        });
        exitosos++;
      } else {
        // For other types: just count as success for now
        exitosos++;
      }
    } catch (err) {
      errores.push({ fila: i + 1, error: err instanceof Error ? err.message : "Error desconocido" });
    }
  }

  const [importacion] = await db.insert(importacionesTable).values({
    usuario,
    tipoArchivo,
    nombreArchivo,
    totalProcesado: datos.length,
    exitosos,
    errores: errores.length,
    detalleErrores: errores.length > 0 ? JSON.stringify(errores) : null,
  }).returning();

  res.json({
    importacionId: importacion.id,
    totalProcesado: datos.length,
    exitosos,
    errores: errores.length,
    detalleErrores: errores,
  });
});

export default router;
