import { useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { 
  useGetDashboardResumen, 
  useGetEbitdaMensual, 
  useGetFlujoMensual, 
  useGetTopVentas 
} from "@workspace/api-client-react";
import { PeriodSelector } from "@/components/ui/period-selector";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/format";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  LineChart,
  Line,
  ComposedChart
} from "recharts";
import { Loader2 } from "lucide-react";

export default function Dashboard() {
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;
  const [anio, setAnio] = useState(currentYear);
  const [mes, setMes] = useState<number | undefined>(currentMonth);

  const { data: resumen, isLoading: loadingResumen } = useGetDashboardResumen(
    { anio, mes: mes || currentMonth },
    { query: { enabled: true } }
  );

  const { data: ebitda, isLoading: loadingEbitda } = useGetEbitdaMensual(
    { anio },
    { query: { enabled: true } }
  );

  const { data: flujo, isLoading: loadingFlujo } = useGetFlujoMensual(
    { anio },
    { query: { enabled: true } }
  );

  const { data: topVentas, isLoading: loadingTopVentas } = useGetTopVentas(
    { anio, mes },
    { query: { enabled: true } }
  );

  const isLoading = loadingResumen || loadingEbitda || loadingFlujo || loadingTopVentas;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Tablero de Indicadores</h1>
        <PeriodSelector anio={anio} mes={mes} onChange={(a, m) => { setAnio(a); setMes(m); }} />
      </div>

      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Ventas del Mes</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(resumen?.ventasMes)}</div>
                <p className="text-xs text-muted-foreground">
                  Presupuesto: {formatCurrency(resumen?.presupuestoVentasMes)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">EBITDA del Mes</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(resumen?.ebitdaMes)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Cuentas por Cobrar</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(resumen?.cxcTotal)}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Caja Final</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(resumen?.cajaMes)}</div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Card className="col-span-1">
              <CardHeader>
                <CardTitle>EBITDA Mensual</CardTitle>
              </CardHeader>
              <CardContent className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={ebitda}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="mesNombre" />
                    <YAxis tickFormatter={(val) => `$${val/1000}k`} />
                    <Tooltip formatter={(val: number) => formatCurrency(val)} />
                    <Bar dataKey="ejecutado" fill="hsl(var(--chart-1))" name="Ejecutado" />
                    <Bar dataKey="anioAnterior" fill="hsl(var(--chart-2))" opacity={0.5} name="Anio anterior" />
                    <Line type="monotone" dataKey="presupuesto" stroke="hsl(var(--chart-3))" strokeWidth={2} name="Presupuesto" />
                  </ComposedChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            
            <Card className="col-span-1">
              <CardHeader>
                <CardTitle>Flujo de Caja Mensual</CardTitle>
              </CardHeader>
              <CardContent className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={flujo}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="mesNombre" />
                    <YAxis tickFormatter={(val) => `$${val/1000}k`} />
                    <Tooltip formatter={(val: number) => formatCurrency(val)} />
                    <Bar dataKey="ejecutado" fill="hsl(var(--chart-4))" name="Ejecutado" />
                    <Bar dataKey="proyectado" fill="hsl(var(--chart-5))" opacity={0.7} name="Proyectado" />
                    <Bar dataKey="anioAnterior" fill="hsl(var(--chart-2))" opacity={0.4} name="Anio anterior" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
          
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Top Ventas por Vendedor</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {topVentas?.porVendedor.map((v, i) => (
                    <div key={i} className="flex items-center justify-between">
                      <div className="font-medium">{v.vendedorNombre}</div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <div className="text-sm font-bold">{formatCurrency(v.totalActual)}</div>
                          <div className="text-xs text-muted-foreground">vs {formatCurrency(v.totalPresupuesto)}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                  {(!topVentas?.porVendedor || topVentas.porVendedor.length === 0) && (
                    <div className="text-sm text-muted-foreground text-center py-4">No hay datos</div>
                  )}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Top Ventas por Solución</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {topVentas?.porSolucion.map((s, i) => (
                    <div key={i} className="flex items-center justify-between">
                      <div className="font-medium">{s.solucionNombre}</div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <div className="text-sm font-bold">{formatCurrency(s.totalActual)}</div>
                          <div className="text-xs text-muted-foreground">vs {formatCurrency(s.totalPresupuesto)}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                  {(!topVentas?.porSolucion || topVentas.porSolucion.length === 0) && (
                    <div className="text-sm text-muted-foreground text-center py-4">No hay datos</div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
