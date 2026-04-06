import { useState } from "react";
import { useGetReportePyG } from "@workspace/api-client-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PeriodSelector } from "@/components/ui/period-selector";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatPercent } from "@/lib/format";
import { Loader2, Download } from "lucide-react";
import { cn } from "@/lib/utils";
import { exportToCSV } from "@/lib/csv";

const SUBTOTALES = ["Ventas Brutas", "Ventas Netas", "Margen Bruto", "EBITDA", "Utilidad Neta"];

export default function ReportePyG() {
  const [anio, setAnio] = useState(new Date().getFullYear());
  const [mes, setMes] = useState<number>(new Date().getMonth() + 1);

  const { data: reporte, isLoading } = useGetReportePyG(
    { anio, mes },
    { query: { enabled: true } }
  );

  const renderVariance = (value: number, pct?: number | null, isFavorable?: boolean | null) => {
    if (!value) return <span className="text-muted-foreground">-</span>;
    const favorable = isFavorable !== undefined && isFavorable !== null ? isFavorable : value >= 0;
    return (
      <div className="flex items-center justify-end gap-2">
        <span className={favorable ? "text-green-600" : "text-red-600"}>
          {value > 0 ? "+" : ""}{formatCurrency(value)}
          {pct !== null && pct !== undefined && ` (${value > 0 ? "+" : ""}${formatPercent(pct * 100)})`}
        </span>
        <div className={cn("h-2 w-2 rounded-full", favorable ? "bg-green-500" : "bg-red-500")} />
      </div>
    );
  };

  const handleExport = () => {
    if (!reporte) return;
    exportToCSV(
      `pyg_${anio}_${String(mes).padStart(2, "0")}.csv`,
      ["Concepto", "Actual", "Presupuesto", "Variacion", "Anio Anterior", "Var vs Anio Anterior"],
      reporte.lineas.map(l => [l.concepto, l.actual, l.presupuesto, l.variacionAbsoluta, l.anioAnterior, l.variacionVsAnioAnterior])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Estado de Resultados (P&G)</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExport} disabled={!reporte}>
            <Download className="h-4 w-4 mr-2" />Exportar CSV
          </Button>
          <PeriodSelector anio={anio} mes={mes} onChange={(a, m) => { setAnio(a); if (m) setMes(m); }} showMes={true} />
        </div>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[300px]">Concepto</TableHead>
              <TableHead className="text-right">Actual</TableHead>
              <TableHead className="text-right">Presupuesto</TableHead>
              <TableHead className="text-right">Variacion</TableHead>
              <TableHead className="text-right">Anio Anterior</TableHead>
              <TableHead className="text-right">Var. Vs Anio Ant.</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={6} className="text-center py-8"><Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" /></TableCell></TableRow>
            ) : !reporte || reporte.lineas.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No hay datos para el periodo seleccionado</TableCell></TableRow>
            ) : (
              <>
                {reporte.lineas.map((linea, i) => {
                  const isSubtotal = SUBTOTALES.includes(linea.concepto);
                  return (
                    <TableRow
                      key={i}
                      className={cn(
                        isSubtotal ? "bg-muted/50" : "",
                        linea.concepto === "Utilidad Neta" ? "bg-primary/10" : ""
                      )}
                    >
                      <TableCell className={cn(isSubtotal ? "pl-4 font-bold" : "pl-8 text-muted-foreground")}>
                        {linea.concepto}
                      </TableCell>
                      <TableCell className={cn("text-right", isSubtotal ? "font-bold" : "")}>
                        {formatCurrency(linea.actual)}
                      </TableCell>
                      <TableCell className={cn("text-right", isSubtotal ? "font-bold" : "")}>
                        {formatCurrency(linea.presupuesto)}
                      </TableCell>
                      <TableCell className="text-right">
                        {renderVariance(linea.variacionAbsoluta, linea.variacionPct, linea.esFavorable)}
                      </TableCell>
                      <TableCell className={cn("text-right", isSubtotal ? "font-bold" : "")}>
                        {formatCurrency(linea.anioAnterior)}
                      </TableCell>
                      <TableCell className="text-right">
                        {renderVariance(linea.variacionVsAnioAnterior, linea.variacionPctAnioAnterior, linea.esFavorable)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
