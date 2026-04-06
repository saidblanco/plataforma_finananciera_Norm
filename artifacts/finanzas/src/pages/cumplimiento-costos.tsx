import { useState } from "react";
import { useGetCumplimientoCostos } from "@workspace/api-client-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PeriodSelector } from "@/components/ui/period-selector";
import { formatCurrency, formatPercent } from "@/lib/format";
import { Loader2 } from "lucide-react";

export default function CumplimientoCostos() {
  const [anio, setAnio] = useState(new Date().getFullYear());
  const [mes, setMes] = useState<number | undefined>(new Date().getMonth() + 1);

  const { data: cumplimiento, isLoading } = useGetCumplimientoCostos(
    { anio, mes },
    { query: { enabled: true } }
  );

  const renderVariance = (value: number, pct?: number | null) => {
    // For costs: less is better (positive variance means we saved money, favorable)
    // Wait, let's see how the API calculates it. If Variacion = Presupuesto - Actual, then positive is good.
    // If Variacion = Actual - Presupuesto, then positive means cost overrun (bad).
    // Based on standard variance: Positive absolute means actual > budget, so it's a cost overrun.
    const isOverrun = value > 0;
    const colorClass = isOverrun ? "text-red-600" : "text-green-600";
    return (
      <span className={colorClass}>
        {isOverrun ? "+" : ""}{formatCurrency(value)}
        {pct !== null && pct !== undefined && ` (${isOverrun ? "+" : ""}${formatPercent(pct * 100)})`}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Cumplimiento a Presupuesto de Costos</h1>
        <PeriodSelector anio={anio} mes={mes} onChange={(a, m) => { setAnio(a); setMes(m); }} />
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Categoría</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead className="text-right">Actual</TableHead>
              <TableHead className="text-right">Presupuesto</TableHead>
              <TableHead className="text-right">Variación (Vs Presupuesto)</TableHead>
              <TableHead className="text-right">Año Anterior</TableHead>
              <TableHead className="text-right">Variación (Vs Año Ant.)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8"><Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" /></TableCell></TableRow>
            ) : !cumplimiento || cumplimiento.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No hay datos para el periodo seleccionado</TableCell></TableRow>
            ) : (
              cumplimiento.map((row, i) => (
                <TableRow key={i}>
                  <TableCell className="font-medium">{row.categoriaNombre || 'Total'}</TableCell>
                  <TableCell>{row.tipoNombre || 'Todas'}</TableCell>
                  <TableCell className="text-right font-medium">{formatCurrency(row.actual)}</TableCell>
                  <TableCell className="text-right">{formatCurrency(row.presupuesto)}</TableCell>
                  <TableCell className="text-right font-medium">{renderVariance(row.variacionAbsoluta, row.variacionPct)}</TableCell>
                  <TableCell className="text-right">{formatCurrency(row.anioAnterior)}</TableCell>
                  <TableCell className="text-right font-medium">{renderVariance(row.variacionVsAnioAnterior, row.variacionPctAnioAnterior)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
