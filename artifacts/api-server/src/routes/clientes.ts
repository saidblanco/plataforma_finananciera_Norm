import { Router } from "express";
import { db, clientesTable } from "@workspace/db";
import { eq, and, ilike, or } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";

const router = Router();

router.get("/clientes", requireAuth, async (req, res): Promise<void> => {
  const { estado, search } = req.query as { estado?: string; search?: string };
  let query = db.select().from(clientesTable).$dynamic();

  const conditions = [];
  if (estado) conditions.push(eq(clientesTable.estado, estado));
  if (search) {
    conditions.push(
      or(
        ilike(clientesTable.nombreComercial, `%${search}%`),
        ilike(clientesTable.razonSocial, `%${search}%`),
        ilike(clientesTable.ruc, `%${search}%`),
      )!
    );
  }
  if (conditions.length > 0) query = query.where(and(...conditions));

  const clientes = await query.orderBy(clientesTable.nombreComercial);
  res.json(clientes);
});

router.post("/clientes", requireAuth, async (req, res): Promise<void> => {
  const { nombreComercial, razonSocial, ruc, pais, ciudad, direccion, contactoPrincipal, email, telefono, estado } = req.body;
  if (!nombreComercial) {
    res.status(400).json({ error: "Nombre comercial es requerido" });
    return;
  }
  const [cliente] = await db.insert(clientesTable).values({
    nombreComercial, razonSocial, ruc, pais, ciudad, direccion, contactoPrincipal, email, telefono,
    estado: estado || "Activo",
  }).returning();
  res.status(201).json(cliente);
});

router.get("/clientes/:id", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const [cliente] = await db.select().from(clientesTable).where(eq(clientesTable.id, id));
  if (!cliente) {
    res.status(404).json({ error: "Cliente no encontrado" });
    return;
  }
  res.json(cliente);
});

router.patch("/clientes/:id", requireAuth, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { nombreComercial, razonSocial, ruc, pais, ciudad, direccion, contactoPrincipal, email, telefono, estado } = req.body;
  const updates: Record<string, unknown> = {};
  if (nombreComercial !== undefined) updates.nombreComercial = nombreComercial;
  if (razonSocial !== undefined) updates.razonSocial = razonSocial;
  if (ruc !== undefined) updates.ruc = ruc;
  if (pais !== undefined) updates.pais = pais;
  if (ciudad !== undefined) updates.ciudad = ciudad;
  if (direccion !== undefined) updates.direccion = direccion;
  if (contactoPrincipal !== undefined) updates.contactoPrincipal = contactoPrincipal;
  if (email !== undefined) updates.email = email;
  if (telefono !== undefined) updates.telefono = telefono;
  if (estado !== undefined) updates.estado = estado;

  const [cliente] = await db.update(clientesTable).set(updates).where(eq(clientesTable.id, id)).returning();
  if (!cliente) {
    res.status(404).json({ error: "Cliente no encontrado" });
    return;
  }
  res.json(cliente);
});

export default router;
