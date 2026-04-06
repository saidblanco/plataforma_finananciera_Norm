# Plataforma Financiera - Oracle Consulting

## Overview
A comprehensive multi-user financial management web platform built for an Oracle consulting company. All UI is in Spanish.

## Architecture
- **Monorepo**: pnpm workspaces
- **Frontend**: React + Vite (artifact: `finanzas`, port: dynamic via `PORT` env)
- **Backend**: Express.js API server (artifact: `api-server`, port: 8080)
- **Database**: PostgreSQL via Drizzle ORM

## Key Packages
- `artifacts/finanzas` - React/Vite frontend SPA
- `artifacts/api-server` - Express REST API with session auth
- `lib/db` - Drizzle ORM schema, migrations, seed script
- `lib/api-client-react` - Auto-generated React Query hooks from OpenAPI spec

## Authentication
- Session-based auth using `express-session` + `connect-pg-simple`
- Password hashing via `bcryptjs`
- Session table created manually in PostgreSQL
- Credentials flow: login → session cookie → all subsequent requests use cookie

## Roles
- **Vendedor** - Can create/manage sales, view own data
- **EjecutivoFinanzas** - Can manage income/expenses, CxC/CxP, view reports
- **DireccionFinanzas** - Can approve/reject sales, manage budgets, close months
- **Administrador** - Full access including user management

## Test Credentials
- Admin: `admin@oracle-consulting.com` / `Admin123!`
- Vendedor: `vendedor@oracle-consulting.com` / `Vendedor1!`
- Finanzas: `finanzas@oracle-consulting.com` / `Finanzas1!`
- Dirección: `direccion@oracle-consulting.com` / `Direccion1!`

## Database Schema
- `usuarios` - System users with roles
- `vendedores`, `soluciones`, `ejecutivos` - Catalog tables
- `clasificaciones`, `tipos_financieros`, `categorias` - Financial hierarchy
- `clientes` - Clients/customers
- `ventas` - Sales with approval workflow
- `ingresos_egresos` - Income and expenses
- `cuentas_cobrar`, `cuentas_pagar` - Accounts receivable/payable
- `aplicaciones` - Payment/collection applications
- `presupuestos_ventas`, `presupuestos_costos` - Budgets
- `cierres_mensuales` - Monthly period closings
- `importaciones` - Bulk import log
- `session` - Express session storage

## API Routes
All routes prefixed with `/api`:
- `/auth/login`, `/auth/logout`, `/auth/me`
- `/usuarios` (admin only)
- `/clientes`
- `/catalogos/vendedores`, `/catalogos/soluciones`, `/catalogos/ejecutivos`, `/catalogos/clasificaciones`, `/catalogos/tipos`, `/catalogos/categorias`
- `/ventas` with sub-actions: `/enviar-aprobacion`, `/aprobar`, `/rechazar`, `/anular`
- `/ingresos-egresos` with sub-actions: `/confirmar`, `/anular`
- `/cuentas-cobrar`, `/cuentas-pagar`, `/aplicaciones`
- `/presupuestos/ventas`, `/presupuestos/costos`
- `/cierres/:anio/:mes/cerrar`, `/cierres/:anio/:mes/reabrir`
- `/reportes/pyg`, `/reportes/flujo`, `/reportes/cumplimiento-costos`
- `/dashboard/resumen`, `/dashboard/ebitda-mensual`, `/dashboard/flujo-mensual`, `/dashboard/top-ventas`
- `/importaciones`

## Frontend Pages
- `/login` - Login page
- `/` - Dashboard with KPIs, EBITDA chart, cash flow chart, top sales
- `/ventas/clientes` - Client CRUD
- `/ventas/ventas` - Sales management with approval workflow
- `/ventas/cumplimiento` - Sales compliance vs budget
- `/costos/ingresos-egresos` - Income/expense management
- `/costos/cobros-pagos` - Collections and payments (CxC/CxP)
- `/costos/cumplimiento` - Cost compliance vs budget
- `/reportes/pyg` - P&G report with traffic light indicators
- `/reportes/flujo` - Cash flow report
- `/cargas/importar` - CSV bulk imports
- `/cargas/bitacora` - Import log
- `/admin/cierres` - Monthly period closings
- `/admin/usuarios` - User management (admin only)

## Development
```bash
# Push DB schema
pnpm --filter @workspace/db run push

# Seed database
pnpm --filter @workspace/db run seed

# Start API server
pnpm --filter @workspace/api-server run dev

# Start frontend
pnpm --filter @workspace/finanzas run dev
```

## Vite Proxy
The Vite dev server proxies `/api` calls to `http://localhost:8080` so the frontend and API share the same origin for cookies.

## Notes
- All amounts stored as `numeric(15,2)` in DB, returned as strings, parsed with `parseFloat()` in routes
- Session secret: `SESSION_SECRET` env var (falls back to dev default)
- On venta approval, CxC records are auto-generated based on payment terms
- On ingreso/egreso confirmation with "Diferido" payment, CxC/CxP records are auto-generated
