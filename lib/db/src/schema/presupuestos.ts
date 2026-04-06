import { pgTable, serial, integer, numeric, text } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { vendedoresTable, solucionesTable, categoriasTable, tiposFinancierosTable } from "./catalogos";

export const presupuestosVentasTable = pgTable("presupuestos_ventas", {
  id: serial("id").primaryKey(),
  anio: integer("anio").notNull(),
  mes: integer("mes").notNull(),
  vendedorId: integer("vendedor_id").references(() => vendedoresTable.id),
  solucionId: integer("solucion_id").references(() => solucionesTable.id),
  tipo: text("tipo"),
  valorPresupuesto: numeric("valor_presupuesto", { precision: 15, scale: 2 }).notNull(),
});

export const presupuestosCostosTable = pgTable("presupuestos_costos", {
  id: serial("id").primaryKey(),
  anio: integer("anio").notNull(),
  mes: integer("mes").notNull(),
  tipoId: integer("tipo_id").references(() => tiposFinancierosTable.id),
  categoriaId: integer("categoria_id").references(() => categoriasTable.id),
  valorPresupuesto: numeric("valor_presupuesto", { precision: 15, scale: 2 }).notNull(),
});

export type PresupuestoVenta = typeof presupuestosVentasTable.$inferSelect;
export type PresupuestoCosto = typeof presupuestosCostosTable.$inferSelect;

export const insertPresupuestoVentaSchema = createInsertSchema(presupuestosVentasTable).omit({ id: true });
export const insertPresupuestoCostoSchema = createInsertSchema(presupuestosCostosTable).omit({ id: true });
export type InsertPresupuestoVenta = z.infer<typeof insertPresupuestoVentaSchema>;
export type InsertPresupuestoCosto = z.infer<typeof insertPresupuestoCostoSchema>;
