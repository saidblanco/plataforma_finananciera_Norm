import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const importacionesTable = pgTable("importaciones", {
  id: serial("id").primaryKey(),
  usuario: text("usuario").notNull(),
  fechaHora: timestamp("fecha_hora", { withTimezone: true }).notNull().defaultNow(),
  tipoArchivo: text("tipo_archivo").notNull(),
  modalidad: text("modalidad").notNull().default("masiva"),
  modo: text("modo"),
  nombreArchivo: text("nombre_archivo").notNull(),
  totalProcesado: integer("total_procesado").notNull().default(0),
  exitosos: integer("exitosos").notNull().default(0),
  actualizados: integer("actualizados").notNull().default(0),
  eliminados: integer("eliminados").notNull().default(0),
  rechazados: integer("rechazados").notNull().default(0),
  errores: integer("errores").notNull().default(0),
  detalleErrores: text("detalle_errores"),
});

export type Importacion = typeof importacionesTable.$inferSelect;
export const insertImportacionSchema = createInsertSchema(importacionesTable).omit({ id: true });
export type InsertImportacion = z.infer<typeof insertImportacionSchema>;
