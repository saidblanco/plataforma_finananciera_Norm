import { useState } from "react";
import { 
  useListIngresosEgresos, useCreateIngresoEgreso, useUpdateIngresoEgreso, useConfirmarIngresoEgreso, useAnularIngresoEgreso,
  useListEjecutivos, useListClasificaciones, useListTipos, useListCategorias, IngresoEgreso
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
import { Edit, Loader2, Plus, CheckCircle, Ban, Download } from "lucide-react";
import { exportToCSV } from "@/lib/csv";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency, formatDate } from "@/lib/format";

const registroSchema = z.object({
  ejecutivoId: z.coerce.number().optional().nullable(),
  fecha: z.string().min(1, "Requerido"),
  clasificacionId: z.coerce.number().min(1, "Requerido"),
  tipoId: z.coerce.number().min(1, "Requerido"),
  categoriaId: z.coerce.number().min(1, "Requerido"),
  valorUsd: z.coerce.number().min(0.01, "Debe ser mayor a 0"),
  condicionPago: z.enum(["Contado", "Diferido"]),
  plazoMeses: z.coerce.number().optional().nullable(),
  descripcion: z.string().optional().nullable(),
});

export default function IngresosEgresos() {
  const [estadoFilter, setEstadoFilter] = useState<string>("all");
  
  const { data: registros, isLoading } = useListIngresosEgresos({
    estado: estadoFilter === "all" ? undefined : estadoFilter
  });
  
  const { data: ejecutivos } = useListEjecutivos();
  const { data: clasificaciones } = useListClasificaciones();
  const { data: tipos } = useListTipos();
  const { data: categorias } = useListCategorias();
  
  const [open, setOpen] = useState(false);
  const [editingRegistro, setEditingRegistro] = useState<IngresoEgreso | null>(null);
  const [anularOpen, setAnularOpen] = useState(false);
  const [anularMotivo, setAnularMotivo] = useState("");
  
  const createMutation = useCreateIngresoEgreso();
  const updateMutation = useUpdateIngresoEgreso();
  const confirmarMutation = useConfirmarIngresoEgreso();
  const anularMutation = useAnularIngresoEgreso();
  
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof registroSchema>>({
    resolver: zodResolver(registroSchema),
    defaultValues: {
      fecha: new Date().toISOString().split('T')[0],
      clasificacionId: undefined,
      tipoId: undefined,
      categoriaId: undefined,
      valorUsd: 0,
      condicionPago: "Contado",
      descripcion: "",
    }
  });

  const selectedClasificacionId = form.watch("clasificacionId");
  const selectedTipoId = form.watch("tipoId");

  const filteredTipos = tipos?.filter(t => t.clasificacionId === selectedClasificacionId) || [];
  const filteredCategorias = categorias?.filter(c => c.tipoId === selectedTipoId) || [];

  const handleOpen = (registro?: IngresoEgreso) => {
    if (registro) {
      setEditingRegistro(registro);
      form.reset({
        ejecutivoId: registro.ejecutivoId,
        fecha: registro.fecha.split('T')[0],
        clasificacionId: registro.clasificacionId,
        tipoId: registro.tipoId,
        categoriaId: registro.categoriaId,
        valorUsd: registro.valorUsd,
        condicionPago: registro.condicionPago as any,
        plazoMeses: registro.plazoMeses,
        descripcion: registro.descripcion || "",
      });
    } else {
      setEditingRegistro(null);
      form.reset({
        fecha: new Date().toISOString().split('T')[0],
        clasificacionId: undefined,
        tipoId: undefined,
        categoriaId: undefined,
        valorUsd: 0,
        condicionPago: "Contado",
        descripcion: "",
      });
    }
    setOpen(true);
  };

  const onSubmit = (values: z.infer<typeof registroSchema>) => {
    const payload = {
      ...values,
      plazoMeses: values.condicionPago === "Contado" ? null : values.plazoMeses
    };

    if (editingRegistro) {
      updateMutation.mutate({ id: editingRegistro.id, data: payload as any }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["/api/ingresos-egresos"] });
          setOpen(false);
          toast({ title: "Registro actualizado" });
        }
      });
    } else {
      createMutation.mutate({ data: payload as any }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["/api/ingresos-egresos"] });
          setOpen(false);
          toast({ title: "Registro creado" });
        }
      });
    }
  };

  const handleConfirmar = (id: number) => {
    confirmarMutation.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/ingresos-egresos"] });
        toast({ title: "Registro confirmado" });
      }
    });
  };

  const handleAnular = () => {
    if (!editingRegistro || !anularMotivo.trim()) return;
    anularMutation.mutate({ id: editingRegistro.id, data: { motivo: anularMotivo } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/ingresos-egresos"] });
        setAnularOpen(false);
        setAnularMotivo("");
        toast({ title: "Registro anulado" });
      }
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Registro de Ingresos y Egresos</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => {
            if (!registros) return;
            exportToCSV("ingresos_egresos.csv",
              ["Fecha", "Clasificacion", "Tipo", "Categoria", "Valor USD", "Condicion Pago", "Estado"],
              registros.map((r: any) => [r.fecha, r.clasificacionNombre || "", r.tipoNombre || "", r.categoriaNombre || "", r.valorUsd, r.condicionPago, r.estado])
            );
          }}><Download className="mr-2 h-4 w-4" /> Exportar CSV</Button>
          <Button onClick={() => handleOpen()}><Plus className="mr-2 h-4 w-4" /> Nuevo Registro</Button>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <Select value={estadoFilter} onValueChange={setEstadoFilter}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Estado" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los estados</SelectItem>
            <SelectItem value="Registrado">Registrado</SelectItem>
            <SelectItem value="Confirmado">Confirmado</SelectItem>
            <SelectItem value="Anulado">Anulado</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Fecha</TableHead>
              <TableHead>Clasificación</TableHead>
              <TableHead>Categoría</TableHead>
              <TableHead>Descripción</TableHead>
              <TableHead className="text-right">Valor USD</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="w-[140px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8"><Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" /></TableCell></TableRow>
            ) : registros?.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No se encontraron registros</TableCell></TableRow>
            ) : (
              registros?.map((registro) => (
                <TableRow key={registro.id}>
                  <TableCell>{formatDate(registro.fecha)}</TableCell>
                  <TableCell>
                    <span className={registro.clasificacionNombre === "Ingreso" ? "text-green-600 font-medium" : "text-red-600 font-medium"}>
                      {registro.clasificacionNombre}
                    </span>
                  </TableCell>
                  <TableCell>{registro.categoriaNombre}</TableCell>
                  <TableCell className="max-w-[200px] truncate">{registro.descripcion}</TableCell>
                  <TableCell className="text-right font-medium">{formatCurrency(registro.valorUsd)}</TableCell>
                  <TableCell>
                    <Badge variant={registro.estado === "Registrado" ? "secondary" : registro.estado === "Confirmado" ? "default" : "destructive"}>
                      {registro.estado}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      {registro.estado === "Registrado" && (
                        <>
                          <Button variant="ghost" size="icon" onClick={() => handleOpen(registro)} title="Editar">
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => handleConfirmar(registro.id)} title="Confirmar">
                            <CheckCircle className="h-4 w-4 text-green-600" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => { setEditingRegistro(registro); setAnularOpen(true); }} title="Anular">
                            <Ban className="h-4 w-4 text-red-600" />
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
            <DialogTitle>{editingRegistro ? "Editar Registro" : "Nuevo Registro"}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="fecha" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fecha</FormLabel>
                    <FormControl><Input type="date" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="ejecutivoId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Ejecutivo (Opcional)</FormLabel>
                    <Select onValueChange={(val) => field.onChange(parseInt(val))} value={field.value?.toString() || ""}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Ninguno" /></SelectTrigger></FormControl>
                      <SelectContent>
                        {ejecutivos?.map(e => <SelectItem key={e.id} value={e.id.toString()}>{e.nombre}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                
                <FormField control={form.control} name="clasificacionId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Clasificación</FormLabel>
                    <Select 
                      onValueChange={(val) => {
                        field.onChange(parseInt(val));
                        form.setValue("tipoId", undefined as any);
                        form.setValue("categoriaId", undefined as any);
                      }} 
                      value={field.value?.toString()}
                    >
                      <FormControl><SelectTrigger><SelectValue placeholder="Seleccione" /></SelectTrigger></FormControl>
                      <SelectContent>
                        {clasificaciones?.map(c => <SelectItem key={c.id} value={c.id.toString()}>{c.nombre}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                
                <FormField control={form.control} name="tipoId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tipo</FormLabel>
                    <Select 
                      onValueChange={(val) => {
                        field.onChange(parseInt(val));
                        form.setValue("categoriaId", undefined as any);
                      }} 
                      value={field.value?.toString()} 
                      disabled={!selectedClasificacionId}
                    >
                      <FormControl><SelectTrigger><SelectValue placeholder="Seleccione" /></SelectTrigger></FormControl>
                      <SelectContent>
                        {filteredTipos.map(t => <SelectItem key={t.id} value={t.id.toString()}>{t.nombre}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                
                <FormField control={form.control} name="categoriaId" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Categoría</FormLabel>
                    <Select onValueChange={(val) => field.onChange(parseInt(val))} value={field.value?.toString()} disabled={!selectedTipoId}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Seleccione" /></SelectTrigger></FormControl>
                      <SelectContent>
                        {filteredCategorias.map(c => <SelectItem key={c.id} value={c.id.toString()}>{c.nombre}</SelectItem>)}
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
              </div>
              
              <FormField control={form.control} name="descripcion" render={({ field }) => (
                <FormItem>
                  <FormLabel>Descripción</FormLabel>
                  <FormControl><Input {...field} value={field.value || ''} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              
              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
                <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
                  {(createMutation.isPending || updateMutation.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Guardar
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={anularOpen} onOpenChange={setAnularOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Anular Registro</DialogTitle>
            <DialogDescription>
              Por favor indique el motivo de la anulación.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Motivo</label>
              <Input 
                value={anularMotivo} 
                onChange={(e) => setAnularMotivo(e.target.value)} 
                placeholder="Error de digitación..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setAnularOpen(false)}>Cancelar</Button>
              <Button variant="destructive" onClick={handleAnular} disabled={!anularMotivo.trim() || anularMutation.isPending}>
                {anularMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Confirmar Anulación
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
