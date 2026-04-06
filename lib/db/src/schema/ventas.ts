import { pgTable, serial, text, timestamp, integer, numeric, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { clientesTable } from "./clientes";
import { vendedoresTable, solucionesTable } from "./catalogos";
import { usuariosTable } from "./usuarios";

export const ventasTable = pgTable("ventas", {
  id: serial("id").primaryKey(),
  vendedorId: integer("vendedor_id").notNull().references(() => vendedoresTable.id),
  clienteId: integer("cliente_id").notNull().references(() => clientesTable.id),
  tipo: text("tipo").notNull(), // Proyecto | Soporte
  solucionId: integer("solucion_id").notNull().references(() => solucionesTable.id),
  valorUsd: numeric("valor_usd", { precision: 15, scale: 2 }).notNull(),
  condicionPago: text("condicion_pago").notNull(), // Contado | Diferido
  plazoMeses: integer("plazo_meses"),
  fechaCierre: date("fecha_cierre").notNull(),
  fechaArranque: date("fecha_arranque"),
  estado: text("estado").notNull().default("Borrador"), // Borrador | PendienteAprobacion | Aprobado | Rechazado | Anulado
  comentarioRechazo: text("comentario_rechazo"),
  aprobadoPor: integer("aprobado_por").references(() => usuariosTable.id),
  fechaAprobacion: timestamp("fecha_aprobacion", { withTimezone: true }),
  creadoPor: integer("creado_por").notNull().references(() => usuariosTable.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertVentaSchema = createInsertSchema(ventasTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertVenta = z.infer<typeof insertVentaSchema>;
export type Venta = typeof ventasTable.$inferSelect;
