import { useState } from "react";
import { 
  useListVentas, useCreateVenta, useUpdateVenta, useAprobarVenta, useRechazarVenta, useEnviarVentaAprobacion, useAnularVenta,
  useListClientes, useListVendedores, useListSoluciones, Venta 
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Edit, Loader2, Plus, Send, CheckCircle, XCircle, Ban, Download } from "lucide-react";
import { exportToCSV } from "@/lib/csv";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency, formatDate } from "@/lib/format";
import { useAuth } from "@/contexts/auth-context";

const ventaSchema = z.object({
  vendedorId: z.coerce.number().min(1, "Requerido"),
  clienteId: z.coerce.number().min(1, "Requerido"),
  tipo: z.enum(["Proyecto", "Soporte"]),
  solucionId: z.coerce.number().min(1, "Requerido"),
  valorUsd: z.coerce.number().min(0.01, "Debe ser mayor a 0"),
  condicionPago: z.enum(["Contado", "Diferido"]),
  plazoMeses: z.coerce.number().optional().nullable(),
  fechaCierre: z.string().min(1, "Requerido"),
  fechaArranque: z.string().optional().nullable(),
});

export default function Ventas() {
  const [estadoFilter, setEstadoFilter] = useState<string>("all");
  
  const { data: ventas, isLoading } = useListVentas({
    estado: estadoFilter === "all" ? undefined : estadoFilter
  });
  
  const { data: clientes } = useListClientes({ estado: "Activo" });
  const { data: vendedores } = useListVendedores();
  const { data: soluciones } = useListSoluciones();
  
  const [open, setOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [editingVenta, setEditingVenta] = useState<Venta | null>(null);
  const [rejectComment, setRejectComment] = useState("");
  
  const createMutation = useCreateVenta();
  const updateMutation = useUpdateVenta();
  const enviarMutation = useEnviarVentaAprobacion();
  const aprobarMutation = useAprobarVenta();
  const rechazarMutation = useRechazarVenta();
  const anularMutation = useAnularVenta();
  
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user, hasRole } = useAuth();

  const isVendedor = hasRole(["Vendedor"]);
  const canApprove = hasRole(["DireccionFinanzas", "Administrador"]);

  const form = useForm<z.infer<typeof ventaSchema>>({
    resolver: zodResolver(ventaSchema),
    defaultValues: {
      vendedorId: undefined,
      clienteId: undefined,
      tipo: "Proyecto",
      solucionId: undefined,
      valorUsd: 0,
      condicionPago: "Contado",
      plazoMeses: null,
      fechaCierre: new Date().toISOString().split('T')[0],
      fechaArranque: "",
    }
  });

  const handleOpen = (venta?: Venta) => {
    if (venta) {
      setEditingVenta(venta);
      form.reset({
        vendedorId: venta.vendedorId,
        clienteId: venta.clienteId,
        tipo: venta.tipo as any,
        solucionId: venta.solucionId,
        valorUsd: venta.valorUsd,
        condicionPago: venta.condicionPago as any,
        plazoMeses: venta.plazoMeses,
        fechaCierre: venta.fechaCierre.split('T')[0],
        fechaArranque: venta.fechaArranque ? venta.fechaArranque.split('T')[0] : "",
      });
    } else {
      setEditingVenta(null);
      form.reset({
        vendedorId: isVendedor ? user?.id : undefined,
        clienteId: undefined,
        tipo: "Proyecto",
        solucionId: undefined,
        valorUsd: 0,
        condicionPago: "Contado",
        plazoMeses: null,
        fechaCierre: new Date().toISOString().split('T')[0],
        fechaArranque: "",
      });
    }
    setOpen(true);
  };

  const onSubmit = (values: z.infer<typeof ventaSchema>) => {
    const payload = {
      ...values,
      fechaArranque: values.fechaArranque || null,
      plazoMeses: values.condicionPago === "Contado" ? null : values.plazoMeses
    };

    if (editingVenta) {
      updateMutation.mutate({ id: editingVenta.id, data: payload as any }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["/api/ventas"] });
          setOpen(false);
          toast({ title: "Venta actualizada" });
        }
      });
    } else {
      createMutation.mutate({ data: payload as any }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["/api/ventas"] });
          setOpen(false);
          toast({ title: "Venta registrada" });
        }
      });
    }
  };

  const handleEnviar = (id: number) => {
    enviarMutation.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/ventas"] });
        toast({ title: "Enviado a aprobación" });
      }
    });
  };

  const handleAprobar = (id: number) => {
    aprobarMutation.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/ventas"] });
        toast({ title: "Venta aprobada" });
      }
    });
  };

  const handleRechazar = () => {
    if (!editingVenta || !rejectComment.trim()) return;
    rechazarMutation.mutate({ id: editingVenta.id, data: { comentario: rejectComment } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/ventas"] });
        setRejectOpen(false);
        setRejectComment("");
        toast({ title: "Venta rechazada" });
      }
    });
  };

  const getBadgeVariant = (estado: string) => {
    switch (estado) {
      case "Borrador": return "secondary";
      case "PendienteAprobacion": return "default";
      case "Aprobado": return "outline"; // We should ideally use a success color
      case "Rechazado": return "destructive";
      case "Anulado": return "destructive";
      default: return "default";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Registro de Ventas</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => {
            if (!ventas) return;
            exportToCSV("ventas.csv",
              ["Fecha Cierre", "Cliente", "Vendedor", "Solucion", "Tipo", "Condicion Pago", "Valor USD", "Estado"],
              ventas.map((v: any) => [v.fechaCierre, v.clienteNombre || "", v.vendedorNombre || "", v.solucionNombre || "", v.tipo, v.condicionPago, v.valorUsd, v.estado])
            );
          }}><Download className="mr-2 h-4 w-4" /> Exportar CSV</Button>
          <Button onClick={() => handleOpen()}><Plus className="mr-2 h-4 w-4" /> Registrar Venta</Button>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <Select value={estadoFilter} onValueChange={setEstadoFilter}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Estado" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los estados</SelectItem>
            <SelectItem value="Borrador">Borrador</SelectItem>
            <SelectItem value="PendienteAprobacion">Pendiente Aprobación</SelectItem>
            <SelectItem value="Aprobado">Aprobado</SelectItem>
            <SelectItem value="Rechazado">Rechazado</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha Cierre</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Vendedor</TableHead>
              <TableHead>Solución</TableHead>
              <TableHead className="text-right">Valor USD</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="w-[180px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8"><Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" /></TableCell></TableRow>
            ) : ventas?.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No se encontraron ventas</TableCell></TableRow>
            ) : (
              ventas?.map((venta) => (
                <TableRow key={venta.id}>
                  <TableCell>{formatDate(venta.fechaCierre)}</TableCell>
                  <TableCell className="font-medium">{venta.clienteNombre}</TableCell>
                  <TableCell>{venta.vendedorNombre}</TableCell>
                  <TableCell>{venta.solucionNombre} <span className="text-xs text-muted-foreground block">{venta.tipo}</span></TableCell>
                  <TableCell className="text-right font-medium">{formatCurrency(venta.valorUsd)}</TableCell>
                  <TableCell>
                    <Badge variant={getBadgeVariant(venta.estado)}>
                      {venta.estado}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      {(venta.estado === "Borrador" || venta.estado === "Rechazado") && (
                        <>
                          <Button variant="ghost" size="icon" onClick={() => handleOpen(venta)} title="Editar">
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleEnviar(venta.id)} title="Enviar a Aprobación">
                            <Send className="h-4 w-4 text-blue-600" />
                          </Button>
                        </>
                      )}
                      {venta.estado === "PendienteAprobacion" && canApprove && (
                        <>
                          <Button variant="ghost" size="icon" onClick={() => handleAprobar(venta.id)} title="Aprobar">
                            <CheckCircle className="h-4 w-4 text-green-600" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => { setEditingVenta(venta); setRejectOpen(true); }} title="Rechazar">
                            <XCircle className="h-4 w-4 text-red-600" />
                          </Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingVenta ? "Editar Venta" : "Registrar Venta"}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="clienteId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cliente</FormLabel>
                    <Select onValueChange={(val) => field.onChange(parseInt(val))} value={field.value?.toString()}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Seleccione" /></SelectTrigger></FormControl>
                      <SelectContent>
                        {clientes?.map(c => <SelectItem key={c.id} value={c.id.toString()}>{c.nombreComercial}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="vendedorId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Vendedor</FormLabel>
                    <Select onValueChange={(val) => field.onChange(parseInt(val))} value={field.value?.toString()} disabled={isVendedor}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Seleccione" /></SelectTrigger></FormControl>
                      <SelectContent>
                        {vendedores?.map(v => <SelectItem key={v.id} value={v.id.toString()}>{v.nombre}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="solucionId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Solución</FormLabel>
                    <Select onValueChange={(val) => field.onChange(parseInt(val))} value={field.value?.toString()}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Seleccione" /></SelectTrigger></FormControl>
                      <SelectContent>
                        {soluciones?.map(s => <SelectItem key={s.id} value={s.id.toString()}>{s.nombre}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="tipo" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tipo</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Seleccione" /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="Proyecto">Proyecto</SelectItem>
                        <SelectItem value="Soporte">Soporte</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="valorUsd" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Valor (USD)</FormLabel>
                    <FormControl><Input type="number" step="0.01" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="fechaCierre" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fecha Cierre</FormLabel>
                    <FormControl><Input type="date" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="condicionPago" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Condición de Pago</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Seleccione" /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="Contado">Contado</SelectItem>
                        <SelectItem value="Diferido">Diferido</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                {form.watch("condicionPago") === "Diferido" && (
                  <FormField control={form.control} name="plazoMeses" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Plazo (Meses)</FormLabel>
                      <FormControl><Input type="number" {...field} value={field.value || ''} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                )}
                <FormField control={form.control} name="fechaArranque" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fecha Arranque (Opcional)</FormLabel>
                    <FormControl><Input type="date" {...field} value={field.value || ''} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              
              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
                <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                  {(createMutation.isPending || updateMutation.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Guardar Borrador
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rechazar Venta</DialogTitle>
            <DialogDescription>
              Por favor indique el motivo del rechazo para informar al vendedor.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Comentario de rechazo</label>
              <Input 
                value={rejectComment} 
                onChange={(e) => setRejectComment(e.target.value)} 
                placeholder="Falta adjuntar orden de compra..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setRejectOpen(false)}>Cancelar</Button>
              <Button variant="destructive" onClick={handleRechazar} disabled={!rejectComment.trim() || rechazarMutation.isPending}>
                {rechazarMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Confirmar Rechazo
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
