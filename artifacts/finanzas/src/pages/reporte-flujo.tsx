import { useState } from "react";
import { useGetReporteFlujo } from "@workspace/api-client-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PeriodSelector } from "@/components/ui/period-selector";
import { formatCurrency } from "@/lib/format";
import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export default function ReporteFlujo() {
  const [anio, setAnio] = useState(new Date().getFullYear());
  const [mes, setMes] = useState<number>(new Date().getMonth() + 1);

  const { data: reporte, isLoading } = useGetReporteFlujo(
    { anio, mes },
    { query: { enabled: true } }
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Flujo de Caja</h1>
        <PeriodSelector anio={anio} mes={mes} onChange={(a, m) => { setAnio(a); if(m) setMes(m); }} showMes={true} />
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[400px]">Concepto</TableHead>
              <TableHead className="text-right">Valor USD</TableHead>
              <TableHead className="w-[100px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={3} className="text-center py-8"><Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" /></TableCell></TableRow>
            ) : !reporte || reporte.lineas.length === 0 ? (
              <TableRow><TableCell colSpan={3} className="text-center py-8 text-muted-foreground">No hay datos para el periodo seleccionado</TableCell></TableRow>
            ) : (
              <>
                <TableRow className="bg-muted/50 font-semibold">
                  <TableCell>Caja Inicial</TableCell>
                  <TableCell className="text-right text-blue-600">{formatCurrency(reporte.cajaInicial)}</TableCell>
                  <TableCell></TableCell>
                </TableRow>
                
                {reporte.lineas.map((linea, i) => {
                  const isHeader = ["EBITDA", "Flujo Operativo", "Flujo de Inversión", "Flujo de Financiamiento", "Caja Final"].includes(linea.concepto);
                  const isFinal = linea.concepto === "Caja Final";
                  return (
                    <TableRow key={i} className={cn(isHeader ? "font-semibold bg-muted/20" : "", isFinal ? "bg-primary/10" : "")}>
                      <TableCell className={isHeader ? "pl-4" : "pl-12 text-muted-foreground"}>{linea.concepto}</TableCell>
                      <TableCell className={cn("text-right", isFinal ? "text-lg font-bold" : "", linea.valor < 0 ? "text-red-600" : "")}>
                        {formatCurrency(linea.valor)}
                      </TableCell>
                      <TableCell>
                        {linea.esProyeccion && <Badge variant="outline" className="text-[10px]">Proyección</Badge>}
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
