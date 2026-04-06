import { useListImportaciones } from "@workspace/api-client-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { format } from "date-fns";
import { Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function Bitacora() {
  const { data: importaciones, isLoading } = useListImportaciones();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Bitácora de Importaciones</h1>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha/Hora</TableHead>
              <TableHead>Usuario</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Archivo</TableHead>
              <TableHead className="text-center">Total</TableHead>
              <TableHead className="text-center">Exitosos</TableHead>
              <TableHead className="text-center">Errores</TableHead>
              <TableHead>Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={8} className="text-center py-8"><Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" /></TableCell></TableRow>
            ) : !importaciones || importaciones.length === 0 ? (
              <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">No hay registros de importación</TableCell></TableRow>
            ) : (
              importaciones.map((imp) => (
                <TableRow key={imp.id}>
                  <TableCell>{format(new Date(imp.fechaHora), "dd/MM/yyyy HH:mm")}</TableCell>
                  <TableCell>{imp.usuario}</TableCell>
                  <TableCell>{imp.tipoArchivo}</TableCell>
                  <TableCell className="max-w-[200px] truncate" title={imp.nombreArchivo}>{imp.nombreArchivo}</TableCell>
                  <TableCell className="text-center font-medium">{imp.totalProcesado}</TableCell>
                  <TableCell className="text-center text-green-600">{imp.exitosos}</TableCell>
                  <TableCell className="text-center text-red-600">{imp.errores}</TableCell>
                  <TableCell>
                    <Badge variant={imp.errores === 0 ? "default" : imp.exitosos === 0 ? "destructive" : "secondary"}>
                      {imp.errores === 0 ? "Completado" : imp.exitosos === 0 ? "Fallido" : "Parcial"}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
