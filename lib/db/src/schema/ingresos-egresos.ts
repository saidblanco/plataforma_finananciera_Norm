import { pgTable, serial, text, timestamp, integer, numeric, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { clasificacionesTable, tiposFinancierosTable, categoriasTable, ejecutivosTable } from "./catalogos";
import { usuariosTable } from "./usuarios";

export const ingresosEgresosTable = pgTable("ingresos_egresos", {
  id: serial("id").primaryKey(),
  ejecutivoId: integer("ejecutivo_id").references(() => ejecutivosTable.id),
  fecha: date("fecha").notNull(),
  clasificacionId: integer("clasificacion_id").notNull().references(() => clasificacionesTable.id),
  tipoId: integer("tipo_id").notNull().references(() => tiposFinancierosTable.id),
  categoriaId: integer("categoria_id").notNull().references(() => categoriasTable.id),
  valorUsd: numeric("valor_usd", { precision: 15, scale: 2 }).notNull(),
  condicionPago: text("condicion_pago").notNull(), // Contado | Diferido
  plazoMeses: integer("plazo_meses"),
  estado: text("estado").notNull().default("Registrado"), // Registrado | Confirmado | Anulado
  descripcion: text("descripcion"),
  creadoPor: integer("creado_por").notNull().references(() => usuariosTable.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertIngresoEgresoSchema = createInsertSchema(ingresosEgresosTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertIngresoEgreso = z.infer<typeof insertIngresoEgresoSchema>;
export type IngresoEgreso = typeof ingresosEgresosTable.$inferSelect;
