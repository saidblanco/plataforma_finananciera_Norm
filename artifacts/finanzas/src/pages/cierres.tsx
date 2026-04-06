import { useState } from "react";
import { useListCierres, useCerrarMes, useReabrirMes, CierreMensual } from "@workspace/api-client-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatMonthYear, formatDate } from "@/lib/format";
import { Loader2, Lock, Unlock } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";

export default function Cierres() {
  const { data: cierres, isLoading } = useListCierres();
  
  const [cerrarOpen, setCerrarOpen] = useState(false);
  const [reabrirOpen, setReabrirOpen] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<{anio: number, mes: number} | null>(null);
  const [motivo, setMotivo] = useState("");
  
  const cerrarMutation = useCerrarMes();
  const reabrirMutation = useReabrirMes();
  
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Generate periods for the current and previous year to show if missing from DB
  const periods = [];
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;
  
  for (let y = currentYear; y >= currentYear - 1; y--) {
    const endMonth = y === currentYear ? currentMonth : 12;
    for (let m = endMonth; m >= 1; m--) {
      const existing = cierres?.find(c => c.anio === y && c.mes === m);
      periods.push(existing || { id: 0, anio: y, mes: m, cerrado: false });
    }
  }

  const handleCerrar = () => {
    if (!selectedPeriod) return;
    cerrarMutation.mutate({ anio: selectedPeriod.anio, mes: selectedPeriod.mes }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/configuracion/cierres"] });
        setCerrarOpen(false);
        toast({ title: "Mes cerrado exitosamente" });
      }
    });
  };

  const handleReabrir = () => {
    if (!selectedPeriod || !motivo.trim()) return;
    reabrirMutation.mutate({ anio: selectedPeriod.anio, mes: selectedPeriod.mes, data: { motivo } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/configuracion/cierres"] });
        setReabrirOpen(false);
        setMotivo("");
        toast({ title: "Mes reabierto exitosamente" });
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Cierres Mensuales</h1>
      </div>
      
      <p className="text-muted-foreground">
        Cerrar un mes bloquea el registro de nuevas ventas, ingresos, egresos y aplicaciones con fecha de ese mes.
      </p>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Periodo</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Fecha Cierre</TableHead>
              <TableHead>Última Reapertura</TableHead>
              <TableHead className="w-[120px]">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={5} className="text-center py-8"><Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" /></TableCell></TableRow>
            ) : (
              periods.map((p, i) => (
                <TableRow key={i}>
                  <TableCell className="font-medium capitalize">{formatMonthYear(p.mes, p.anio)}</TableCell>
                  <TableCell>
                    <Badge variant={p.cerrado ? "destructive" : "default"}>
                      {p.cerrado ? "Cerrado" : "Abierto"}
                    </Badge>
                  </TableCell>
                  <TableCell>{p.fechaCierre ? formatDate(p.fechaCierre) : "-"}</TableCell>
                  <TableCell>
                    {p.fechaReapertura ? (
                      <div className="text-sm">
                        <div>{formatDate(p.fechaReapertura)}</div>
                        <div className="text-xs text-muted-foreground truncate max-w-[200px]">{p.motivoReapertura}</div>
                      </div>
                    ) : "-"}
                  </TableCell>
                  <TableCell>
                    {p.cerrado ? (
                      <Button variant="outline" size="sm" onClick={() => { setSelectedPeriod({anio: p.anio, mes: p.mes}); setReabrirOpen(true); }}>
                        <Unlock className="mr-2 h-4 w-4" /> Reabrir
                      </Button>
                    ) : (
                      <Button variant="outline" size="sm" onClick={() => { setSelectedPeriod({anio: p.anio, mes: p.mes}); setCerrarOpen(true); }}>
                        <Lock className="mr-2 h-4 w-4" /> Cerrar
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={cerrarOpen} onOpenChange={setCerrarOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cerrar Mes</DialogTitle>
            <DialogDescription>
              ¿Estás seguro que deseas cerrar el mes de {selectedPeriod ? <span className="capitalize font-semibold">{formatMonthYear(selectedPeriod.mes, selectedPeriod.anio)}</span> : ""}?
              No se podrán registrar nuevos movimientos en este periodo.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setCerrarOpen(false)}>Cancelar</Button>
            <Button variant="destructive" onClick={handleCerrar} disabled={cerrarMutation.isPending}>
              {cerrarMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirmar Cierre
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={reabrirOpen} onOpenChange={setReabrirOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reabrir Mes</DialogTitle>
            <DialogDescription>
              Reabrir el mes permitirá registrar movimientos para {selectedPeriod ? <span className="capitalize font-semibold">{formatMonthYear(selectedPeriod.mes, selectedPeriod.anio)}</span> : ""}.
              Es necesario proveer un motivo (se guardará en auditoría).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Motivo de reapertura</label>
              <Input 
                value={motivo} 
                onChange={(e) => setMotivo(e.target.value)} 
                placeholder="Ajuste de factura retrasada..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setReabrirOpen(false)}>Cancelar</Button>
              <Button onClick={handleReabrir} disabled={!motivo.trim() || reabrirMutation.isPending}>
                {reabrirMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Confirmar Reapertura
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
