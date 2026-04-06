import { Router } from "express";
import bcrypt from "bcryptjs";
import { db, usuariosTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, requireRol } from "../middlewares/auth";

const router = Router();

router.get("/usuarios", requireAuth, requireRol("Administrador"), async (req, res): Promise<void> => {
  const users = await db.select().from(usuariosTable).orderBy(usuariosTable.nombre);
  res.json(users.map(({ passwordHash: _ph, ...u }) => u));
});

router.get("/usuarios/:id", requireAuth, requireRol("Administrador"), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const [user] = await db.select().from(usuariosTable).where(eq(usuariosTable.id, id));
  if (!user) {
    res.status(404).json({ error: "Usuario no encontrado" });
    return;
  }
  const { passwordHash: _ph, ...safeUser } = user;
  res.json(safeUser);
});

router.post("/usuarios", requireAuth, requireRol("Administrador"), async (req, res): Promise<void> => {
  const { email, nombre, password, rol } = req.body;
  if (!email || !nombre || !password || !rol) {
    res.status(400).json({ error: "Campos requeridos: email, nombre, password, rol" });
    return;
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const [user] = await db.insert(usuariosTable).values({ email, nombre, passwordHash, rol }).returning();
  const { passwordHash: _ph, ...safeUser } = user;
  res.status(201).json(safeUser);
});

router.patch("/usuarios/:id", requireAuth, requireRol("Administrador"), async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { email, nombre, rol, activo, password } = req.body;
  const updates: Record<string, unknown> = {};
  if (email !== undefined) updates.email = email;
  if (nombre !== undefined) updates.nombre = nombre;
  if (rol !== undefined) updates.rol = rol;
  if (activo !== undefined) updates.activo = activo;
  if (password) updates.passwordHash = await bcrypt.hash(password, 12);

  const [user] = await db.update(usuariosTable).set(updates).where(eq(usuariosTable.id, id)).returning();
  if (!user) {
    res.status(404).json({ error: "Usuario no encontrado" });
    return;
  }
  const { passwordHash: _ph, ...safeUser } = user;
  res.json(safeUser);
});

export default router;
