import { Router } from "express";
import bcrypt from "bcryptjs";
import { db, usuariosTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middlewares/auth";
import { logger } from "../lib/logger";

const router = Router();

router.post("/auth/login", async (req, res): Promise<void> => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400).json({ error: "Email y contraseña requeridos" });
    return;
  }

  const [user] = await db.select().from(usuariosTable).where(eq(usuariosTable.email, email));

  if (!user || !user.activo) {
    res.status(401).json({ error: "Credenciales inválidas" });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Credenciales inválidas" });
    return;
  }

  req.session.userId = user.id;
  req.session.userRol = user.rol;
  req.session.userName = user.nombre;

  const { passwordHash: _ph, ...safeUser } = user;
  req.session.save((err) => {
    if (err) {
      logger.error({ err, sessionId: req.sessionID, userId: user.id }, "Failed to persist session during login");
      res.status(500).json({ error: "No se pudo guardar la sesión" });
      return;
    }

    res.json({
      usuario: safeUser,
      token: req.sessionID,
    });
  });
});

router.post("/auth/logout", (req, res): void => {
  req.session.destroy(() => {
    res.json({ message: "Sesión cerrada" });
  });
});

router.get("/auth/me", requireAuth, async (req, res): Promise<void> => {
  const [user] = await db.select().from(usuariosTable).where(eq(usuariosTable.id, req.session.userId!));
  if (!user) {
    res.status(401).json({ error: "Usuario no encontrado" });
    return;
  }
  const { passwordHash: _ph, ...safeUser } = user;
  res.json(safeUser);
});

export default router;
