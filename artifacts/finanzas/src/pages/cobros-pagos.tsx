import { useState } from "react";
import { 
  useListCuentasCobrar, useListCuentasPagar, useCreateAplicacion,
  CuentaCobrar, CuentaPagar 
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
import { DollarSign, Loader2, Download } from "lucide-react";
import { exportToCSV } from "@/lib/csv";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency, formatDate } from "@/lib/format";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const aplicacionSchema = z.object({
  tipo: z.enum(["Cobro", "Pago"]),
  fechaAplicacion: z.string().min(1, "Requerido"),
  cuentaId: z.coerce.number().min(1, "Requerido"),
  montoAplicado: z.coerce.number().min(0.01, "Debe ser mayor a 0"),
  metodo: z.enum(["Transferencia", "Efectivo", "Cheque", "Otro"]),
  referencia: z.string().optional().nullable(),
});

export default function CobrosPagos() {
  const [tab, setTab] = useState<"Cobro" | "Pago">("Cobro");
  const [estadoFilter, setEstadoFilter] = useState<string>("Pendiente");
  
  const { data: cuentasCobrar, isLoading: isLoadingCobrar } = useListCuentasCobrar({
    estado: estadoFilter === "all" ? undefined : estadoFilter
  }, { query: { enabled: tab === "Cobro" } });
  
  const { data: cuentasPagar, isLoading: isLoadingPagar } = useListCuentasPagar({
    estado: estadoFilter === "all" ? undefined : estadoFilter
  }, { query: { enabled: tab === "Pago" } });
  
  const [open, setOpen] = useState(false);
  const [selectedCuenta, setSelectedCuenta] = useState<CuentaCobrar | CuentaPagar | null>(null);
  
  const createMutation = useCreateAplicacion();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof aplicacionSchema>>({
    resolver: zodResolver(aplicacionSchema),
    defaultValues: {
      tipo: "Cobro",
      fechaAplicacion: new Date().toISOString().split('T')[0],
      cuentaId: undefined,
      montoAplicado: 0,
      metodo: "Transferencia",
      referencia: "",
    }
  });

  const handleOpen = (cuenta: CuentaCobrar | CuentaPagar) => {
    setSelectedCuenta(cuenta);
    form.reset({
      tipo: tab,
      fechaAplicacion: new Date().toISOString().split('T')[0],
      cuentaId: cuenta.id,
      montoAplicado: cuenta.saldoPendiente,
      metodo: "Transferencia",
      referencia: "",
    });
    setOpen(true);
  };

  const onSubmit = (values: z.infer<typeof aplicacionSchema>) => {
    if (values.montoAplicado > (selectedCuenta?.saldoPendiente || 0)) {
      form.setError("montoAplicado", { message: "No puede exceder el saldo pendiente" });
      return;
    }
    createMutation.mutate({ data: values as any }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/cuentas-cobrar"] });
        queryClient.invalidateQueries({ queryKey: ["/api/cuentas-pagar"] });
        queryClient.invalidateQueries({ queryKey: ["/api/aplicaciones"] });
        setOpen(false);
        toast({ title: "Aplicación registrada" });
      }
    });
  };

  const isLoading = tab === "Cobro" ? isLoadingCobrar : isLoadingPagar;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Aplicacion de Cobros y Pagos</h1>
        <Button variant="outline" onClick={() => {
          const data = tab === "Cobro" ? cuentasCobrar : cuentasPagar;
          if (!data) return;
          exportToCSV(`${tab.toLowerCase()}s.csv`,
            ["ID", "Cliente/Proveedor", "Fecha Vencimiento", "Monto Original", "Saldo Pendiente", "Estado"],
            (data as any[]).map((c: any) => [c.id, c.clienteNombre || c.proveedorNombre || "", c.fechaVencimiento, c.montoOriginal, c.saldoPendiente, c.estado])
          );
        }}><Download className="mr-2 h-4 w-4" /> Exportar CSV</Button>
      </div>

      <div className="flex items-center gap-4 justify-between">
        <Tabs value={tab} onValueChange={(v) => setTab(v as any)} className="w-[400px]">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="Cobro">Cobros (CxC)</TabsTrigger>
            <TabsTrigger value="Pago">Pagos (CxP)</TabsTrigger>
          </TabsList>
        </Tabs>

        <Select value={estadoFilter} onValueChange={setEstadoFilter}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Estado" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los estados</SelectItem>
            <SelectItem value="Pendiente">Pendiente</SelectItem>
            <SelectItem value="ParcialmenteCobrado">Parcialmente Cobrado / Pagado</SelectItem>
            <SelectItem value="Vencido">Vencido</SelectItem>
            <SelectItem value="Cobrado">Completado</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Vencimiento</TableHead>
              <TableHead>Origen</TableHead>
              <TableHead>Contraparte</TableHead>
              <TableHead className="text-right">Monto Cuota</TableHead>
              <TableHead className="text-right">Saldo Pendiente</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="w-[100px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8"><Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" /></TableCell></TableRow>
            ) : tab === "Cobro" ? (
              cuentasCobrar?.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No se encontraron cuentas por cobrar</TableCell></TableRow>
              ) : (
                cuentasCobrar?.map((cuenta) => (
                  <TableRow key={cuenta.id}>
                    <TableCell>
                      <span className={new Date(cuenta.fechaVencimiento) < new Date() && cuenta.saldoPendiente > 0 ? "text-red-600 font-medium" : ""}>
                        {formatDate(cuenta.fechaVencimiento)}
                      </span>
                    </TableCell>
                    <TableCell>{cuenta.documentoOrigen}</TableCell>
                    <TableCell className="font-medium">{cuenta.clienteNombre}</TableCell>
                    <TableCell className="text-right">{formatCurrency(cuenta.montoCuota)}</TableCell>
                    <TableCell className="text-right font-medium">{formatCurrency(cuenta.saldoPendiente)}</TableCell>
                    <TableCell><Badge variant={cuenta.estado === "Vencido" ? "destructive" : cuenta.estado === "Cobrado" ? "outline" : "default"}>{cuenta.estado}</Badge></TableCell>
                    <TableCell>
                      {cuenta.saldoPendiente > 0 && (
                        <Button variant="ghost" size="sm" onClick={() => handleOpen(cuenta)}>
                          <DollarSign className="mr-1 h-4 w-4 text-green-600" /> Aplicar
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )
            ) : (
              cuentasPagar?.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No se encontraron cuentas por pagar</TableCell></TableRow>
              ) : (
                cuentasPagar?.map((cuenta) => (
                  <TableRow key={cuenta.id}>
                    <TableCell>
                      <span className={new Date(cuenta.fechaVencimiento) < new Date() && cuenta.saldoPendiente > 0 ? "text-red-600 font-medium" : ""}>
                        {formatDate(cuenta.fechaVencimiento)}
                      </span>
                    </TableCell>
                    <TableCell>{cuenta.documentoOrigen}</TableCell>
                    <TableCell className="font-medium">{cuenta.proveedorConcepto}</TableCell>
                    <TableCell className="text-right">{formatCurrency(cuenta.montoCuota)}</TableCell>
                    <TableCell className="text-right font-medium">{formatCurrency(cuenta.saldoPendiente)}</TableCell>
                    <TableCell><Badge variant={cuenta.estado === "Vencido" ? "destructive" : cuenta.estado === "Pagado" ? "outline" : "default"}>{cuenta.estado}</Badge></TableCell>
                    <TableCell>
                      {cuenta.saldoPendiente > 0 && (
                        <Button variant="ghost" size="sm" onClick={() => handleOpen(cuenta)}>
                          <DollarSign className="mr-1 h-4 w-4 text-blue-600" /> Aplicar
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Aplicar {tab}</DialogTitle>
            <DialogDescription>
              {selectedCuenta && (
                <div className="mt-2 space-y-1 text-sm">
                  <div><span className="font-medium">Origen:</span> {selectedCuenta.documentoOrigen}</div>
                  <div><span className="font-medium">Contraparte:</span> {'clienteNombre' in selectedCuenta ? selectedCuenta.clienteNombre : selectedCuenta.proveedorConcepto}</div>
                  <div><span className="font-medium">Saldo Pendiente:</span> {formatCurrency(selectedCuenta.saldoPendiente)}</div>
                </div>
              )}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="fechaAplicacion" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fecha de Aplicación</FormLabel>
                    <FormControl><Input type="date" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="montoAplicado" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Monto a Aplicar (USD)</FormLabel>
                    <FormControl><Input type="number" step="0.01" max={selectedCuenta?.saldoPendiente} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="metodo" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Método</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Seleccione" /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="Transferencia">Transferencia</SelectItem>
                        <SelectItem value="Efectivo">Efectivo</SelectItem>
                        <SelectItem value="Cheque">Cheque</SelectItem>
                        <SelectItem value="Otro">Otro</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="referencia" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Referencia (Opcional)</FormLabel>
                    <FormControl><Input {...field} value={field.value || ''} placeholder="Num. comprobante..." /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </div>
              
              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Confirmar Aplicación
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
