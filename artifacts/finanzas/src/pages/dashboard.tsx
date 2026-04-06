import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  useGetDashboardResumen,
  useGetEbitdaMensual,
  useGetFlujoMensual,
  useGetTopVentas,
  useListVendedores,
  useListSoluciones,
  useListCategorias,
  customFetch,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MultiSelect, MultiSelectOption } from "@/components/ui/multi-select";
import { formatCurrency } from "@/lib/format";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ComposedChart,
  Line,
} from "recharts";
import { Loader2, X } from "lucide-react";

const CURRENT_YEAR = new Date().getFullYear();
const CURRENT_MONTH = new Date().getMonth() + 1;
const MESES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
const YEARS = Array.from({ length: 5 }, (_, i) => CURRENT_YEAR - 2 + i);

function ComplianceCard({
  title,
  ejecutado,
  presupuesto,
  isLoading,
}: {
  title: string;
  ejecutado: number;
  presupuesto: number;
  isLoading: boolean;
}) {
  const pct = presupuesto > 0 ? Math.round((ejecutado / presupuesto) * 100) : null;
  const data = [{ name: "Valores", ejecutado, presupuesto }];

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-base">{title}</CardTitle>
          {pct !== null && (
            <Badge variant={pct >= 100 ? "default" : pct >= 75 ? "secondary" : "destructive"}>
              {pct}% cumplido
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="h-28 flex items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-3">
            <div className="h-[110px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} layout="vertical" margin={{ left: 0, right: 8, top: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" hide />
                  <Tooltip formatter={(v: number) => formatCurrency(v)} />
                  <Bar dataKey="presupuesto" fill="hsl(var(--chart-2))" opacity={0.4} name="Presupuesto" radius={[0, 4, 4, 0]} />
                  <Bar dataKey="ejecutado" fill="hsl(var(--chart-1))" name="Ejecutado" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-between text-sm text-muted-foreground">
              <span>
                Ejecutado: <strong className="text-foreground">{formatCurrency(ejecutado)}</strong>
              </span>
              <span>
                Presupuesto: <strong className="text-foreground">{formatCurrency(presupuesto)}</strong>
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const { data: resumenFijo, isLoading: loadingResumen } = useGetDashboardResumen(
    { anio: CURRENT_YEAR, mes: CURRENT_MONTH },
    { query: { enabled: true } }
  );
  const { data: ebitdaData, isLoading: loadingEbitda } = useGetEbitdaMensual(
    { anio: CURRENT_YEAR },
    { query: { enabled: true } }
  );
  const { data: flujoData, isLoading: loadingFlujo } = useGetFlujoMensual(
    { anio: CURRENT_YEAR },
    { query: { enabled: true } }
  );

  const { data: vendedores = [] } = useListVendedores({ query: { enabled: true } });
  const { data: soluciones = [] } = useListSoluciones({ query: { enabled: true } });
  const { data: categorias = [] } = useListCategorias({}, { query: { enabled: true } });

  const [anio, setAnio] = useState(CURRENT_YEAR);
  const [mes, setMes] = useState<number | null>(CURRENT_MONTH);
  const [vendedorIds, setVendedorIds] = useState<(number | string)[]>([]);
  const [solucionIds, setSolucionIds] = useState<(number | string)[]>([]);
  const [categoriaIds, setCategoriaIds] = useState<(number | string)[]>([]);

  const { data: topVentas, isLoading: loadingTop } = useGetTopVentas(
    { anio, mes: mes ?? undefined },
    { query: { enabled: true } }
  );

  const vParams = new URLSearchParams({ anio: String(anio) });
  if (mes) vParams.set("mes", String(mes));
  if (vendedorIds.length > 0) vParams.set("vendedorIds", vendedorIds.join(","));
  if (solucionIds.length > 0) vParams.set("solucionIds", solucionIds.join(","));

  const cParams = new URLSearchParams({ anio: String(anio) });
  if (mes) cParams.set("mes", String(mes));
  if (categoriaIds.length > 0) cParams.set("categoriaIds", categoriaIds.join(","));

  const { data: cumplVentas, isLoading: loadingCumplV } = useQuery({
    queryKey: ["cumpl-ventas-chart", anio, mes, vendedorIds, solucionIds],
    queryFn: () =>
      customFetch(`/api/dashboard/cumplimiento-ventas-chart?${vParams}`).then(
        (r) => r.json() as Promise<{ ejecutado: number; presupuesto: number }>
      ),
  });

  const { data: cumplCostos, isLoading: loadingCumplC } = useQuery({
    queryKey: ["cumpl-costos-chart", anio, mes, categoriaIds],
    queryFn: () =>
      customFetch(`/api/dashboard/cumplimiento-costos-chart?${cParams}`).then(
        (r) => r.json() as Promise<{ ejecutado: number; presupuesto: number }>
      ),
  });

  const vendedorOptions: MultiSelectOption[] = (vendedores as any[]).map((v) => ({ value: v.id, label: v.nombre }));
  const solucionOptions: MultiSelectOption[] = (soluciones as any[]).map((s) => ({ value: s.id, label: s.nombre }));
  const categoriaOptions: MultiSelectOption[] = (categorias as any[]).map((c) => ({ value: c.id, label: c.nombre }));

  const hasFilters =
    vendedorIds.length > 0 ||
    solucionIds.length > 0 ||
    categoriaIds.length > 0 ||
    anio !== CURRENT_YEAR ||
    mes !== CURRENT_MONTH;

  const clearFilters = () => {
    setAnio(CURRENT_YEAR);
    setMes(CURRENT_MONTH);
    setVendedorIds([]);
    setSolucionIds([]);
    setCategoriaIds([]);
  };

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold tracking-tight">Tablero de Indicadores</h1>

      {/* ── SECCIÓN FIJA: EBITDA + Caja Final + gráficas anuales ─────── */}
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">EBITDA del Mes</CardTitle>
            </CardHeader>
            <CardContent>
              {loadingResumen ? (
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              ) : (
                <>
                  <div className="text-2xl font-bold">{formatCurrency(resumenFijo?.ebitdaMes)}</div>
                  <p className="text-xs text-muted-foreground">
                    {MESES[CURRENT_MONTH - 1]} {CURRENT_YEAR}
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Caja Final</CardTitle>
            </CardHeader>
            <CardContent>
              {loadingResumen ? (
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              ) : (
                <>
                  <div className="text-2xl font-bold">{formatCurrency(resumenFijo?.cajaMes)}</div>
                  <p className="text-xs text-muted-foreground">
                    {MESES[CURRENT_MONTH - 1]} {CURRENT_YEAR}
                  </p>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">EBITDA Mensual {CURRENT_YEAR}</CardTitle>
            </CardHeader>
            <CardContent className="h-[280px]">
              {loadingEbitda ? (
                <div className="h-full flex items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={ebitdaData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="mesNombre" tick={{ fontSize: 12 }} />
                    <YAxis tickFormatter={(v) => `$${v / 1000}k`} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v: number) => formatCurrency(v)} />
                    <Bar dataKey="ejecutado" fill="hsl(var(--chart-1))" name="Ejecutado" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="anioAnterior" fill="hsl(var(--chart-2))" opacity={0.5} name="Año anterior" radius={[4, 4, 0, 0]} />
                    <Line type="monotone" dataKey="presupuesto" stroke="hsl(var(--chart-3))" strokeWidth={2} name="Presupuesto" dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Flujo de Caja Mensual {CURRENT_YEAR}</CardTitle>
            </CardHeader>
            <CardContent className="h-[280px]">
              {loadingFlujo ? (
                <div className="h-full flex items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={flujoData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="mesNombre" tick={{ fontSize: 12 }} />
                    <YAxis tickFormatter={(v) => `$${v / 1000}k`} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v: number) => formatCurrency(v)} />
                    <Bar dataKey="ejecutado" fill="hsl(var(--chart-4))" name="Ejecutado" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="proyectado" fill="hsl(var(--chart-5))" opacity={0.6} name="Proyectado" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="anioAnterior" fill="hsl(var(--chart-2))" opacity={0.4} name="Año anterior" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* ── FILTROS ───────────────────────────────────────────────────── */}
      <div className="rounded-lg border bg-card p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Filtros</h2>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="h-7 text-xs gap-1">
              <X className="h-3 w-3" />
              Limpiar filtros
            </Button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Año</label>
            <Select value={String(anio)} onValueChange={(v) => setAnio(Number(v))}>
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {YEARS.map((y) => (
                  <SelectItem key={y} value={String(y)}>
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Mes</label>
            <Select
              value={mes ? String(mes) : "todos"}
              onValueChange={(v) => setMes(v === "todos" ? null : Number(v))}
            >
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos los meses</SelectItem>
                {MESES.map((m, i) => (
                  <SelectItem key={i + 1} value={String(i + 1)}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Vendedor</label>
            <MultiSelect
              options={vendedorOptions}
              selected={vendedorIds}
              onChange={setVendedorIds}
              placeholder="Todos los vendedores"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Solución</label>
            <MultiSelect
              options={solucionOptions}
              selected={solucionIds}
              onChange={setSolucionIds}
              placeholder="Todas las soluciones"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Categoría de costos</label>
            <MultiSelect
              options={categoriaOptions}
              selected={categoriaIds}
              onChange={setCategoriaIds}
              placeholder="Todas las categorías"
            />
          </div>
        </div>

        {hasFilters && (
          <div className="flex flex-wrap gap-2 pt-1">
            {anio !== CURRENT_YEAR && (
              <Badge variant="secondary">
                Año: {anio}{" "}
                <button onClick={() => setAnio(CURRENT_YEAR)} className="ml-1 opacity-60 hover:opacity-100">×</button>
              </Badge>
            )}
            {mes === null && (
              <Badge variant="secondary">
                Todos los meses{" "}
                <button onClick={() => setMes(CURRENT_MONTH)} className="ml-1 opacity-60 hover:opacity-100">×</button>
              </Badge>
            )}
            {mes !== null && mes !== CURRENT_MONTH && (
              <Badge variant="secondary">
                {MESES[mes - 1]}{" "}
                <button onClick={() => setMes(CURRENT_MONTH)} className="ml-1 opacity-60 hover:opacity-100">×</button>
              </Badge>
            )}
            {vendedorIds.length > 0 && (
              <Badge variant="secondary">
                {vendedorIds.length} vendedor{vendedorIds.length !== 1 ? "es" : ""}{" "}
                <button onClick={() => setVendedorIds([])} className="ml-1 opacity-60 hover:opacity-100">×</button>
              </Badge>
            )}
            {solucionIds.length > 0 && (
              <Badge variant="secondary">
                {solucionIds.length} solución{solucionIds.length !== 1 ? "es" : ""}{" "}
                <button onClick={() => setSolucionIds([])} className="ml-1 opacity-60 hover:opacity-100">×</button>
              </Badge>
            )}
            {categoriaIds.length > 0 && (
              <Badge variant="secondary">
                {categoriaIds.length} categoría{categoriaIds.length !== 1 ? "s" : ""}{" "}
                <button onClick={() => setCategoriaIds([])} className="ml-1 opacity-60 hover:opacity-100">×</button>
              </Badge>
            )}
          </div>
        )}
      </div>

      {/* ── GRÁFICAS DE CUMPLIMIENTO ─────────────────────────────────── */}
      <div className="grid gap-4 md:grid-cols-2">
        <ComplianceCard
          title="Cumplimiento Presupuesto de Ventas"
          ejecutado={cumplVentas?.ejecutado ?? 0}
          presupuesto={cumplVentas?.presupuesto ?? 0}
          isLoading={loadingCumplV}
        />
        <ComplianceCard
          title="Cumplimiento Presupuesto de Costos"
          ejecutado={cumplCostos?.ejecutado ?? 0}
          presupuesto={cumplCostos?.presupuesto ?? 0}
          isLoading={loadingCumplC}
        />
      </div>

      {/* ── TOP VENTAS ────────────────────────────────────────────────── */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Top Ventas por Vendedor</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingTop ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <div className="space-y-3">
                {topVentas?.porVendedor.map((v, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <span className="text-sm font-medium">{v.vendedorNombre}</span>
                    <span className="text-sm font-bold">{formatCurrency(v.totalActual)}</span>
                  </div>
                ))}
                {(!topVentas?.porVendedor || topVentas.porVendedor.length === 0) && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No hay datos para los filtros seleccionados
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top Ventas por Solución</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingTop ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <div className="space-y-3">
                {topVentas?.porSolucion.map((s, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <span className="text-sm font-medium">{s.solucionNombre}</span>
                    <span className="text-sm font-bold">{formatCurrency(s.totalActual)}</span>
                  </div>
                ))}
                {(!topVentas?.porSolucion || topVentas.porSolucion.length === 0) && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No hay datos para los filtros seleccionados
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
