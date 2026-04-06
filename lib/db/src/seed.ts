import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";
import bcrypt from "bcryptjs";

const { Pool } = pg;

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle(pool, { schema });

  console.log("Seeding database...");

  // 1. Vendedores
  await db.delete(schema.vendedoresTable);
  const vendedores = await db.insert(schema.vendedoresTable).values([
    { nombre: "Carlos Mendoza", activo: true },
    { nombre: "Ana Torres", activo: true },
    { nombre: "Roberto Vega", activo: true },
    { nombre: "Lucia Paredes", activo: true },
    { nombre: "Diego Herrera", activo: true },
  ]).returning();
  console.log(`Inserted ${vendedores.length} vendedores`);

  // 2. Soluciones
  await db.delete(schema.solucionesTable);
  const soluciones = await db.insert(schema.solucionesTable).values([
    { nombre: "Oracle ERP Cloud", activo: true },
    { nombre: "Oracle HCM Cloud", activo: true },
    { nombre: "Oracle CX Cloud", activo: true },
    { nombre: "Oracle Database", activo: true },
    { nombre: "Oracle Analytics", activo: true },
    { nombre: "Oracle NetSuite", activo: true },
    { nombre: "Oracle Infrastructure", activo: true },
  ]).returning();
  console.log(`Inserted ${soluciones.length} soluciones`);

  // 3. Ejecutivos
  await db.delete(schema.ejecutivosTable);
  const ejecutivos = await db.insert(schema.ejecutivosTable).values([
    { nombre: "Maria Quintero", activo: true },
    { nombre: "Jorge Salinas", activo: true },
    { nombre: "Patricia León", activo: true },
  ]).returning();
  console.log(`Inserted ${ejecutivos.length} ejecutivos`);

  // 4. Clasificaciones
  await db.delete(schema.tiposFinancierosTable);
  await db.delete(schema.clasificacionesTable);
  const clases = await db.insert(schema.clasificacionesTable).values([
    { nombre: "Ingresos Operacionales", tipo: "Ingreso" },
    { nombre: "Ingresos No Operacionales", tipo: "Ingreso" },
    { nombre: "Gastos Operacionales", tipo: "Egreso" },
    { nombre: "Gastos No Operacionales", tipo: "Egreso" },
  ]).returning();
  console.log(`Inserted ${clases.length} clasificaciones`);

  const [ingOp, ingNoOp, egOp, egNoOp] = clases;

  // 5. Tipos financieros
  await db.delete(schema.categoriasTable);
  const tipos = await db.insert(schema.tiposFinancierosTable).values([
    { nombre: "Ventas Servicios", clasificacionId: ingOp.id },
    { nombre: "Ventas Licencias", clasificacionId: ingOp.id },
    { nombre: "Aportes de capital", clasificacionId: ingNoOp.id },
    { nombre: "Préstamos recibidos", clasificacionId: ingNoOp.id },
    { nombre: "Propaganda y publicidad", clasificacionId: egOp.id },
    { nombre: "Renta y arrendamientos", clasificacionId: egOp.id },
    { nombre: "Servicios y Suscripciones", clasificacionId: egOp.id },
    { nombre: "Personal", clasificacionId: egOp.id },
    { nombre: "Otros Gastos", clasificacionId: egOp.id },
    { nombre: "Impuestos", clasificacionId: egNoOp.id },
    { nombre: "Gastos Financieros", clasificacionId: egNoOp.id },
    { nombre: "CAPEX", clasificacionId: egNoOp.id },
    { nombre: "Inversiones financieras", clasificacionId: egNoOp.id },
    { nombre: "Pago de Deuda", clasificacionId: egNoOp.id },
    { nombre: "Intereses Pagados", clasificacionId: egNoOp.id },
    { nombre: "Dividendos", clasificacionId: egNoOp.id },
  ]).returning();
  console.log(`Inserted ${tipos.length} tipos financieros`);

  const tipoMap = Object.fromEntries(tipos.map(t => [t.nombre, t]));

  // 6. Categorias
  const categorias = await db.insert(schema.categoriasTable).values([
    { nombre: "Consultoría Oracle", tipoId: tipoMap["Ventas Servicios"].id },
    { nombre: "Soporte Técnico", tipoId: tipoMap["Ventas Servicios"].id },
    { nombre: "Capacitación", tipoId: tipoMap["Ventas Servicios"].id },
    { nombre: "Licencias Oracle Cloud", tipoId: tipoMap["Ventas Licencias"].id },
    { nombre: "Licencias On-Premise", tipoId: tipoMap["Ventas Licencias"].id },
    { nombre: "Aporte de Socios", tipoId: tipoMap["Aportes de capital"].id },
    { nombre: "Préstamo Bancario", tipoId: tipoMap["Préstamos recibidos"].id },
    { nombre: "Marketing Digital", tipoId: tipoMap["Propaganda y publicidad"].id },
    { nombre: "Eventos y Conferencias", tipoId: tipoMap["Propaganda y publicidad"].id },
    { nombre: "Oficina Principal", tipoId: tipoMap["Renta y arrendamientos"].id },
    { nombre: "Software SaaS", tipoId: tipoMap["Servicios y Suscripciones"].id },
    { nombre: "Telecomunicaciones", tipoId: tipoMap["Servicios y Suscripciones"].id },
    { nombre: "Sueldos y Salarios", tipoId: tipoMap["Personal"].id },
    { nombre: "Beneficios Sociales", tipoId: tipoMap["Personal"].id },
    { nombre: "Comisiones", tipoId: tipoMap["Personal"].id },
    { nombre: "Suministros Oficina", tipoId: tipoMap["Otros Gastos"].id },
    { nombre: "Viáticos", tipoId: tipoMap["Otros Gastos"].id },
    { nombre: "Impuesto a la Renta", tipoId: tipoMap["Impuestos"].id },
    { nombre: "IVA", tipoId: tipoMap["Impuestos"].id },
    { nombre: "Intereses Bancarios", tipoId: tipoMap["Gastos Financieros"].id },
    { nombre: "Comisiones Bancarias", tipoId: tipoMap["Gastos Financieros"].id },
    { nombre: "Equipos de Cómputo", tipoId: tipoMap["CAPEX"].id },
    { nombre: "Acciones y Participaciones", tipoId: tipoMap["Inversiones financieras"].id },
    { nombre: "Abono Préstamo", tipoId: tipoMap["Pago de Deuda"].id },
    { nombre: "Intereses de Préstamo", tipoId: tipoMap["Intereses Pagados"].id },
    { nombre: "Distribución Utilidades", tipoId: tipoMap["Dividendos"].id },
  ]).returning();
  console.log(`Inserted ${categorias.length} categorias`);

  // 7. Usuarios
  await db.delete(schema.usuariosTable);
  const adminHash = await bcrypt.hash("Admin123!", 12);
  const vendedorHash = await bcrypt.hash("Vendedor1!", 12);
  const ejHash = await bcrypt.hash("Finanzas1!", 12);
  const dirHash = await bcrypt.hash("Direccion1!", 12);

  const usuarios = await db.insert(schema.usuariosTable).values([
    { email: "admin@oracle-consulting.com", nombre: "Administrador Sistema", passwordHash: adminHash, rol: "Administrador", activo: true },
    { email: "vendedor@oracle-consulting.com", nombre: "Carlos Mendoza", passwordHash: vendedorHash, rol: "Vendedor", activo: true },
    { email: "finanzas@oracle-consulting.com", nombre: "Maria Quintero", passwordHash: ejHash, rol: "EjecutivoFinanzas", activo: true },
    { email: "direccion@oracle-consulting.com", nombre: "Director Financiero", passwordHash: dirHash, rol: "DireccionFinanzas", activo: true },
  ]).returning();
  console.log(`Inserted ${usuarios.length} usuarios`);

  // 8. Clientes
  await db.delete(schema.clientesTable);
  const clientes = await db.insert(schema.clientesTable).values([
    { nombreComercial: "Banco del Pacífico", razonSocial: "Banco del Pacífico S.A.", ruc: "0990012345001", pais: "Ecuador", ciudad: "Guayaquil", contactoPrincipal: "Eduardo Ramos", email: "eramos@bdp.fin.ec", telefono: "+593 4 2xxx xxx", estado: "Activo" },
    { nombreComercial: "Corporación Favorita", razonSocial: "Corporación Favorita C.A.", ruc: "1790016919001", pais: "Ecuador", ciudad: "Quito", contactoPrincipal: "Ana Bermeo", email: "abermeo@favorita.com", telefono: "+593 2 3xxx xxx", estado: "Activo" },
    { nombreComercial: "Petroecuador", razonSocial: "EP Petroecuador", ruc: "1768100520001", pais: "Ecuador", ciudad: "Quito", contactoPrincipal: "Luis Mora", email: "lmora@petroecuador.ec", telefono: "+593 2 2xxx xxx", estado: "Activo" },
    { nombreComercial: "IESS Ecuador", razonSocial: "Instituto Ecuatoriano de Seguridad Social", ruc: "1760001550001", pais: "Ecuador", ciudad: "Quito", contactoPrincipal: "Rosa Castro", email: "rcastro@iess.gob.ec", telefono: "+593 2 2xxx xxx", estado: "Activo" },
    { nombreComercial: "CNT EP", razonSocial: "Corporación Nacional de Telecomunicaciones", ruc: "1768009390001", pais: "Ecuador", ciudad: "Quito", contactoPrincipal: "Marco Silva", email: "msilva@cnt.gob.ec", telefono: "+593 2 2xxx xxx", estado: "Activo" },
    { nombreComercial: "Banco Pichincha", razonSocial: "Banco Pichincha C.A.", ruc: "1791759597001", pais: "Ecuador", ciudad: "Quito", contactoPrincipal: "Elena Vargas", email: "evargas@pichincha.com", telefono: "+593 2 2xxx xxx", estado: "Activo" },
    { nombreComercial: "Cervecería Nacional", razonSocial: "Cervecería Nacional CN S.A.", ruc: "0990020536001", pais: "Ecuador", ciudad: "Guayaquil", contactoPrincipal: "Pedro Ávila", email: "pavila@cn.com.ec", telefono: "+593 4 2xxx xxx", estado: "Activo" },
  ]).returning();
  console.log(`Inserted ${clientes.length} clientes`);

  // 9. Ventas de muestra
  const [admin] = await db.select().from(schema.usuariosTable).limit(1);

  const now = new Date();
  const thisYear = now.getFullYear();

  const ventaData = [
    { vendedorId: vendedores[0].id, clienteId: clientes[0].id, tipo: "Proyecto", solucionId: soluciones[0].id, valorUsd: "150000", condicionPago: "Diferido", plazoMeses: 6, fechaCierre: `${thisYear}-01-15`, estado: "Aprobado" },
    { vendedorId: vendedores[1].id, clienteId: clientes[1].id, tipo: "Proyecto", solucionId: soluciones[1].id, valorUsd: "280000", condicionPago: "Diferido", plazoMeses: 12, fechaCierre: `${thisYear}-02-20`, estado: "Aprobado" },
    { vendedorId: vendedores[2].id, clienteId: clientes[2].id, tipo: "Soporte", solucionId: soluciones[3].id, valorUsd: "45000", condicionPago: "Contado", plazoMeses: null, fechaCierre: `${thisYear}-03-10`, estado: "Aprobado" },
    { vendedorId: vendedores[0].id, clienteId: clientes[3].id, tipo: "Proyecto", solucionId: soluciones[4].id, valorUsd: "320000", condicionPago: "Diferido", plazoMeses: 12, fechaCierre: `${thisYear}-03-25`, estado: "Aprobado" },
    { vendedorId: vendedores[3].id, clienteId: clientes[4].id, tipo: "Soporte", solucionId: soluciones[0].id, valorUsd: "60000", condicionPago: "Contado", plazoMeses: null, fechaCierre: `${thisYear}-04-05`, estado: "PendienteAprobacion" },
    { vendedorId: vendedores[1].id, clienteId: clientes[5].id, tipo: "Proyecto", solucionId: soluciones[5].id, valorUsd: "95000", condicionPago: "Diferido", plazoMeses: 3, fechaCierre: `${thisYear}-04-10`, estado: "Borrador" },
    { vendedorId: vendedores[4].id, clienteId: clientes[6].id, tipo: "Proyecto", solucionId: soluciones[2].id, valorUsd: "175000", condicionPago: "Diferido", plazoMeses: 8, fechaCierre: `${thisYear}-04-12`, estado: "Borrador" },
  ];

  for (const v of ventaData) {
    const [venta] = await db.insert(schema.ventasTable).values({
      vendedorId: v.vendedorId,
      clienteId: v.clienteId,
      tipo: v.tipo,
      solucionId: v.solucionId,
      valorUsd: v.valorUsd,
      condicionPago: v.condicionPago,
      plazoMeses: v.plazoMeses,
      fechaCierre: v.fechaCierre,
      estado: v.estado as "Borrador" | "Aprobado" | "PendienteAprobacion",
      creadoPor: admin.id,
      aprobadoPor: v.estado === "Aprobado" ? admin.id : null,
      fechaAprobacion: v.estado === "Aprobado" ? new Date() : null,
    }).returning();

    // Generate CxC for approved
    if (v.estado === "Aprobado") {
      const valor = parseFloat(v.valorUsd);
      if (v.condicionPago === "Contado") {
        await db.insert(schema.cuentasCobrarTable).values({
          documentoOrigen: "Venta",
          documentoOrigenId: venta.id,
          clienteId: v.clienteId,
          vendedorId: v.vendedorId,
          solucionId: v.solucionId,
          fechaEmision: v.fechaCierre,
          fechaVencimiento: v.fechaCierre,
          montoCuota: valor.toFixed(2),
          saldoPendiente: valor.toFixed(2),
          estado: "Pendiente",
          numeroCuota: 1,
          totalCuotas: 1,
        });
      } else if (v.plazoMeses) {
        const cuota = valor / v.plazoMeses;
        const fechaBase = new Date(v.fechaCierre);
        for (let i = 0; i < v.plazoMeses; i++) {
          const fecha = new Date(fechaBase);
          fecha.setMonth(fecha.getMonth() + i + 1);
          await db.insert(schema.cuentasCobrarTable).values({
            documentoOrigen: "Venta",
            documentoOrigenId: venta.id,
            clienteId: v.clienteId,
            vendedorId: v.vendedorId,
            solucionId: v.solucionId,
            fechaEmision: v.fechaCierre,
            fechaVencimiento: fecha.toISOString().split("T")[0],
            montoCuota: cuota.toFixed(2),
            saldoPendiente: cuota.toFixed(2),
            estado: "Pendiente",
            numeroCuota: i + 1,
            totalCuotas: v.plazoMeses,
          });
        }
      }
    }
  }
  console.log(`Inserted ${ventaData.length} ventas`);

  // 10. Presupuestos de ventas
  for (let mes = 1; mes <= 12; mes++) {
    await db.insert(schema.presupuestosVentasTable).values({
      anio: thisYear,
      mes,
      valorPresupuesto: (100000 + Math.random() * 150000).toFixed(2),
    });
  }
  console.log("Inserted presupuestos de ventas");

  // 11. Ingresos/Egresos de muestra
  const gastoOp = clases.find(c => c.nombre === "Gastos Operacionales")!;
  const tipoPersonal = tipos.find(t => t.nombre === "Personal")!;
  const catSueldos = categorias.find(c => c.nombre === "Sueldos y Salarios")!;
  const tipoRenta = tipos.find(t => t.nombre === "Renta y arrendamientos")!;
  const catOficina = categorias.find(c => c.nombre === "Oficina Principal")!;
  const tipoServ = tipos.find(t => t.nombre === "Servicios y Suscripciones")!;
  const catSoft = categorias.find(c => c.nombre === "Software SaaS")!;

  for (let mes = 1; mes <= Math.min(now.getMonth() + 1, 12); mes++) {
    const mesStr = String(mes).padStart(2, "0");
    if (tipoPersonal && catSueldos && gastoOp) {
      await db.insert(schema.ingresosEgresosTable).values({
        ejecutivoId: ejecutivos[0].id,
        fecha: `${thisYear}-${mesStr}-01`,
        clasificacionId: gastoOp.id,
        tipoId: tipoPersonal.id,
        categoriaId: catSueldos.id,
        valorUsd: "25000.00",
        condicionPago: "Contado",
        descripcion: `Nómina ${mes}/${thisYear}`,
        estado: "Confirmado",
        creadoPor: admin.id,
      });
    }
    if (tipoRenta && catOficina && gastoOp) {
      await db.insert(schema.ingresosEgresosTable).values({
        ejecutivoId: ejecutivos[1].id,
        fecha: `${thisYear}-${mesStr}-01`,
        clasificacionId: gastoOp.id,
        tipoId: tipoRenta.id,
        categoriaId: catOficina.id,
        valorUsd: "3500.00",
        condicionPago: "Contado",
        descripcion: `Arriendo oficina ${mes}/${thisYear}`,
        estado: "Confirmado",
        creadoPor: admin.id,
      });
    }
    if (tipoServ && catSoft && gastoOp) {
      await db.insert(schema.ingresosEgresosTable).values({
        ejecutivoId: ejecutivos[2].id,
        fecha: `${thisYear}-${mesStr}-05`,
        clasificacionId: gastoOp.id,
        tipoId: tipoServ.id,
        categoriaId: catSoft.id,
        valorUsd: "2200.00",
        condicionPago: "Contado",
        descripcion: `Suscripciones SaaS ${mes}/${thisYear}`,
        estado: "Confirmado",
        creadoPor: admin.id,
      });
    }
  }
  console.log("Inserted ingresos/egresos de muestra");

  console.log("Seed completed!");
  await pool.end();
}

main().catch(console.error);
