import { pgTable, serial, text, timestamp, integer, numeric, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { clientesTable } from "./clientes";
import { vendedoresTable, solucionesTable, categoriasTable } from "./catalogos";

export const cuentasCobrarTable = pgTable("cuentas_cobrar", {
  id: serial("id").primaryKey(),
  documentoOrigen: text("documento_origen").notNull(), // Venta | IngresoEgreso
  documentoOrigenId: integer("documento_origen_id").notNull(),
  clienteId: integer("cliente_id").references(() => clientesTable.id),
  vendedorId: integer("vendedor_id").references(() => vendedoresTable.id),
  solucionId: integer("solucion_id").references(() => solucionesTable.id),
  fechaEmision: date("fecha_emision").notNull(),
  fechaVencimiento: date("fecha_vencimiento").notNull(),
  montoCuota: numeric("monto_cuota", { precision: 15, scale: 2 }).notNull(),
  saldoPendiente: numeric("saldo_pendiente", { precision: 15, scale: 2 }).notNull(),
  estado: text("estado").notNull().default("Pendiente"), // Pendiente | ParcialmenteCobrado | Cobrado | Vencido | Anulado
  numeroCuota: integer("numero_cuota"),
  totalCuotas: integer("total_cuotas"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const cuentasPagarTable = pgTable("cuentas_pagar", {
  id: serial("id").primaryKey(),
  documentoOrigen: text("documento_origen").notNull(),
  documentoOrigenId: integer("documento_origen_id").notNull(),
  proveedorConcepto: text("proveedor_concepto").notNull(),
  categoriaId: integer("categoria_id").references(() => categoriasTable.id),
  fechaEmision: date("fecha_emision").notNull(),
  fechaVencimiento: date("fecha_vencimiento").notNull(),
  montoCuota: numeric("monto_cuota", { precision: 15, scale: 2 }).notNull(),
  saldoPendiente: numeric("saldo_pendiente", { precision: 15, scale: 2 }).notNull(),
  estado: text("estado").notNull().default("Pendiente"), // Pendiente | ParcialmentePagado | Pagado | Vencido | Anulado
  numeroCuota: integer("numero_cuota"),
  totalCuotas: integer("total_cuotas"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const aplicacionesTable = pgTable("aplicaciones", {
  id: serial("id").primaryKey(),
  tipo: text("tipo").notNull(), // Cobro | Pago
  fechaAplicacion: date("fecha_aplicacion").notNull(),
  cuentaId: integer("cuenta_id").notNull(),
  documentoOrigen: text("documento_origen"),
  contraparteNombre: text("contraparte_nombre"),
  montoPendiente: numeric("monto_pendiente", { precision: 15, scale: 2 }).notNull(),
  montoAplicado: numeric("monto_aplicado", { precision: 15, scale: 2 }).notNull(),
  metodo: text("metodo").notNull(), // Transferencia | Efectivo | Cheque | Otro
  referencia: text("referencia"),
  creadoPor: integer("creado_por").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type CuentaCobrar = typeof cuentasCobrarTable.$inferSelect;
export type CuentaPagar = typeof cuentasPagarTable.$inferSelect;
export type Aplicacion = typeof aplicacionesTable.$inferSelect;

export const insertCuentaCobrarSchema = createInsertSchema(cuentasCobrarTable).omit({ id: true, createdAt: true, updatedAt: true });
export const insertCuentaPagarSchema = createInsertSchema(cuentasPagarTable).omit({ id: true, createdAt: true, updatedAt: true });
export const insertAplicacionSchema = createInsertSchema(aplicacionesTable).omit({ id: true, createdAt: true });
export type InsertCuentaCobrar = z.infer<typeof insertCuentaCobrarSchema>;
export type InsertCuentaPagar = z.infer<typeof insertCuentaPagarSchema>;
export type InsertAplicacion = z.infer<typeof insertAplicacionSchema>;
