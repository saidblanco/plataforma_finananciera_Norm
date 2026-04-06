import { pgTable, serial, integer, boolean, timestamp, text } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usuariosTable } from "./usuarios";

export const cierresMensualesTable = pgTable("cierres_mensuales", {
  id: serial("id").primaryKey(),
  anio: integer("anio").notNull(),
  mes: integer("mes").notNull(),
  cerrado: boolean("cerrado").notNull().default(false),
  cerradoPor: integer("cerrado_por").references(() => usuariosTable.id),
  fechaCierre: timestamp("fecha_cierre", { withTimezone: true }),
  reabiertoPor: integer("reabierto_por").references(() => usuariosTable.id),
  fechaReapertura: timestamp("fecha_reapertura", { withTimezone: true }),
  motivoReapertura: text("motivo_reapertura"),
});

export type CierreMensual = typeof cierresMensualesTable.$inferSelect;
export const insertCierreSchema = createInsertSchema(cierresMensualesTable).omit({ id: true });
export type InsertCierre = z.infer<typeof insertCierreSchema>;
