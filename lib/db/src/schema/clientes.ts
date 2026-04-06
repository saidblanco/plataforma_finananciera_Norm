import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const clientesTable = pgTable("clientes", {
  id: serial("id").primaryKey(),
  nombreComercial: text("nombre_comercial").notNull(),
  razonSocial: text("razon_social"),
  ruc: text("ruc"),
  pais: text("pais"),
  ciudad: text("ciudad"),
  direccion: text("direccion"),
  contactoPrincipal: text("contacto_principal"),
  email: text("email"),
  telefono: text("telefono"),
  estado: text("estado").notNull().default("Activo"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertClienteSchema = createInsertSchema(clientesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertCliente = z.infer<typeof insertClienteSchema>;
export type Cliente = typeof clientesTable.$inferSelect;
