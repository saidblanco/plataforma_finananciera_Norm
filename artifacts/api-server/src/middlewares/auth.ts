import type { Request, Response, NextFunction } from "express";

declare module "express-session" {
  interface SessionData {
    userId?: number;
    userRol?: string;
    userName?: string;
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.session?.userId) {
    res.status(401).json({ error: "No autorizado" });
    return;
  }
  next();
}

export function requireRol(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.session?.userId) {
      res.status(401).json({ error: "No autorizado" });
      return;
    }
    if (!roles.includes(req.session.userRol || "")) {
      res.status(403).json({ error: "Sin permisos suficientes" });
      return;
    }
    next();
  };
}
