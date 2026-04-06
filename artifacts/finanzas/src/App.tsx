import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/auth-context";
import { AuthGuard } from "@/lib/auth-guard";
import { AppLayout } from "@/components/layout/app-layout";

// Pages
import NotFound from "@/pages/not-found";
import Login from "@/pages/login";
import Dashboard from "@/pages/dashboard";
import Usuarios from "@/pages/usuarios";
import Clientes from "@/pages/clientes";
import Ventas from "@/pages/ventas";
import CumplimientoVentas from "@/pages/cumplimiento-ventas";
import IngresosEgresos from "@/pages/ingresos-egresos";
import CobrosPagos from "@/pages/cobros-pagos";
import CumplimientoCostos from "@/pages/cumplimiento-costos";
import PyG from "@/pages/reporte-pyg";
import Flujo from "@/pages/reporte-flujo";
import Importar from "@/pages/importar";
import Bitacora from "@/pages/bitacora";
import Cierres from "@/pages/cierres";

const ProtectedRoute = ({ component: Component, allowedRoles }: { component: any, allowedRoles?: string[] }) => {
  return (
    <AuthGuard allowedRoles={allowedRoles}>
      <AppLayout>
        <Component />
      </AppLayout>
    </AuthGuard>
  );
};

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      
      <Route path="/">
        <ProtectedRoute component={Dashboard} />
      </Route>
      <Route path="/ventas/clientes">
        <ProtectedRoute component={Clientes} />
      </Route>
      <Route path="/ventas/ventas">
        <ProtectedRoute component={Ventas} />
      </Route>
      <Route path="/ventas/cumplimiento">
        <ProtectedRoute component={CumplimientoVentas} />
      </Route>
      
      <Route path="/costos/ingresos-egresos">
        <ProtectedRoute component={IngresosEgresos} />
      </Route>
      <Route path="/costos/cobros-pagos">
        <ProtectedRoute component={CobrosPagos} />
      </Route>
      <Route path="/costos/cumplimiento">
        <ProtectedRoute component={CumplimientoCostos} />
      </Route>
      
      <Route path="/reportes/pyg">
        <ProtectedRoute component={PyG} allowedRoles={["EjecutivoFinanzas", "DireccionFinanzas", "Administrador"]} />
      </Route>
      <Route path="/reportes/flujo">
        <ProtectedRoute component={Flujo} allowedRoles={["EjecutivoFinanzas", "DireccionFinanzas", "Administrador"]} />
      </Route>
      
      <Route path="/cargas/importar">
        <ProtectedRoute component={Importar} />
      </Route>
      <Route path="/cargas/bitacora">
        <ProtectedRoute component={Bitacora} />
      </Route>
      
      <Route path="/admin/usuarios">
        <ProtectedRoute component={Usuarios} allowedRoles={["Administrador"]} />
      </Route>
      <Route path="/configuracion/cierres">
        <ProtectedRoute component={Cierres} allowedRoles={["Administrador", "DireccionFinanzas"]} />
      </Route>
      
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthProvider>
            <Router />
          </AuthProvider>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
