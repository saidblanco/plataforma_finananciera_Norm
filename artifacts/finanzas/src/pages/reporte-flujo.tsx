import { useState } from "react";
import { useGetReporteFlujo } from "@workspace/api-client-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PeriodSelector } from "@/components/ui/period-selector";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";
import { Loader2, Download } from "lucide-react";
import { cn } from "@/lib/utils";
import { exportToCSV } from "@/lib/csv";

const SUBTOTALES = ["= Flujo Operativo", "= Flujo de Inversion", "= Flujo de Financiamiento", "= Caja Final"];

export default function ReporteFlujo() {
  const [anio, setAnio] = useState(new Date().getFullYear());
  const [mes, setMes] = useState<number>(new Date().getMonth() + 1);

  const { data: reporte, isLoading } = useGetReporteFlujo(
    { anio, mes },
    { query: { enabled: true } }
  );

  const handleExport = () => {
    if (!reporte) return;
    exportToCSV(
      `flujo_${anio}_${String(mes).padStart(2, "0")}.csv`,
      ["Concepto", "Valor USD"],
      reporte.lineas.map((l: any) => [l.concepto, l.valor])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Flujo de Caja</h1>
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
              <TableHead className="w-[450px]">Concepto</TableHead>
              <TableHead className="text-right">Valor USD</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={2} className="text-center py-8"><Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" /></TableCell></TableRow>
            ) : !reporte || !reporte.lineas || reporte.lineas.length === 0 ? (
              <TableRow><TableCell colSpan={2} className="text-center py-8 text-muted-foreground">No hay datos para el periodo seleccionado</TableCell></TableRow>
            ) : (
              <>
                {reporte.lineas.map((linea: any, i: number) => {
                  const isSubtotal = linea.esSubtotal || SUBTOTALES.includes(linea.concepto);
                  const isFinal = linea.concepto === "= Caja Final";
                  return (
                    <TableRow
                      key={i}
                      className={cn(
                        isSubtotal ? "bg-muted/30" : "",
                        isFinal ? "bg-primary/10" : ""
                      )}
                    >
                      <TableCell
                        className={cn(
                          isSubtotal ? "font-bold pl-4" : "pl-10 text-muted-foreground"
                        )}
                      >
                        {linea.concepto}
                      </TableCell>
                      <TableCell
                        className={cn(
                          "text-right",
                          isSubtotal ? "font-bold" : "",
                          isFinal ? "text-lg" : "",
                          linea.valor < 0 ? "text-red-600" : ""
                        )}
                      >
                        {formatCurrency(linea.valor)}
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
