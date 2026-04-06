import { pgTable, serial, text, boolean, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const vendedoresTable = pgTable("vendedores", {
  id: serial("id").primaryKey(),
  nombre: text("nombre").notNull(),
  activo: boolean("activo").notNull().default(true),
});

export const solucionesTable = pgTable("soluciones", {
  id: serial("id").primaryKey(),
  nombre: text("nombre").notNull(),
  activo: boolean("activo").notNull().default(true),
});

export const ejecutivosTable = pgTable("ejecutivos", {
  id: serial("id").primaryKey(),
  nombre: text("nombre").notNull(),
  activo: boolean("activo").notNull().default(true),
});

export const clasificacionesTable = pgTable("clasificaciones", {
  id: serial("id").primaryKey(),
  nombre: text("nombre").notNull(),
  tipo: text("tipo").notNull(), // Ingreso | Egreso
});

export const tiposFinancierosTable = pgTable("tipos_financieros", {
  id: serial("id").primaryKey(),
  nombre: text("nombre").notNull(),
  clasificacionId: integer("clasificacion_id").notNull().references(() => clasificacionesTable.id),
});

export const categoriasTable = pgTable("categorias", {
  id: serial("id").primaryKey(),
  nombre: text("nombre").notNull(),
  tipoId: integer("tipo_id").notNull().references(() => tiposFinancierosTable.id),
});

export type Vendedor = typeof vendedoresTable.$inferSelect;
export type Solucion = typeof solucionesTable.$inferSelect;
export type Ejecutivo = typeof ejecutivosTable.$inferSelect;
export type Clasificacion = typeof clasificacionesTable.$inferSelect;
export type TipoFinanciero = typeof tiposFinancierosTable.$inferSelect;
export type Categoria = typeof categoriasTable.$inferSelect;

export const insertVendedorSchema = createInsertSchema(vendedoresTable).omit({ id: true });
export const insertSolucionSchema = createInsertSchema(solucionesTable).omit({ id: true });
export const insertClasificacionSchema = createInsertSchema(clasificacionesTable).omit({ id: true });
export const insertTipoSchema = createInsertSchema(tiposFinancierosTable).omit({ id: true });
export const insertCategoriaSchema = createInsertSchema(categoriasTable).omit({ id: true });

export type InsertVendedor = z.infer<typeof insertVendedorSchema>;
export type InsertSolucion = z.infer<typeof insertSolucionSchema>;
