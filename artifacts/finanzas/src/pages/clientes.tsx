import { useState } from "react";
import { useListClientes, useCreateCliente, useUpdateCliente, Cliente } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Edit, Loader2, Plus, Search } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const clienteSchema = z.object({
  nombreComercial: z.string().min(1, "Requerido"),
  razonSocial: z.string().optional().nullable(),
  ruc: z.string().optional().nullable(),
  pais: z.string().optional().nullable(),
  ciudad: z.string().optional().nullable(),
  direccion: z.string().optional().nullable(),
  contactoPrincipal: z.string().optional().nullable(),
  email: z.string().email("Correo inválido").optional().nullable().or(z.literal("")),
  telefono: z.string().optional().nullable(),
  estado: z.enum(["Activo", "Inactivo"]).optional().default("Activo"),
});

export default function Clientes() {
  const [search, setSearch] = useState("");
  const [estadoFilter, setEstadoFilter] = useState<"Activo" | "Inactivo" | "all">("all");
  
  const { data: clientes, isLoading } = useListClientes({
    search: search || undefined,
    estado: estadoFilter === "all" ? undefined : estadoFilter
  });
  
  const [open, setOpen] = useState(false);
  const [editingCliente, setEditingCliente] = useState<Cliente | null>(null);
  
  const createMutation = useCreateCliente();
  const updateMutation = useUpdateCliente();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof clienteSchema>>({
    resolver: zodResolver(clienteSchema),
    defaultValues: {
      nombreComercial: "",
      razonSocial: "",
      ruc: "",
      pais: "",
      ciudad: "",
      direccion: "",
      contactoPrincipal: "",
      email: "",
      telefono: "",
      estado: "Activo",
    }
  });

  const handleOpen = (cliente?: Cliente) => {
    if (cliente) {
      setEditingCliente(cliente);
      form.reset({
        nombreComercial: cliente.nombreComercial,
        razonSocial: cliente.razonSocial || "",
        ruc: cliente.ruc || "",
        pais: cliente.pais || "",
        ciudad: cliente.ciudad || "",
        direccion: cliente.direccion || "",
        contactoPrincipal: cliente.contactoPrincipal || "",
        email: cliente.email || "",
        telefono: cliente.telefono || "",
        estado: cliente.estado as any,
      });
    } else {
      setEditingCliente(null);
      form.reset({
        nombreComercial: "",
        razonSocial: "",
        ruc: "",
        pais: "",
        ciudad: "",
        direccion: "",
        contactoPrincipal: "",
        email: "",
        telefono: "",
        estado: "Activo",
      });
    }
    setOpen(true);
  };

  const onSubmit = (values: z.infer<typeof clienteSchema>) => {
    if (editingCliente) {
      updateMutation.mutate({ id: editingCliente.id, data: values as any }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["/api/clientes"] });
          setOpen(false);
          toast({ title: "Cliente actualizado" });
        }
      });
    } else {
      createMutation.mutate({ data: values as any }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["/api/clientes"] });
          setOpen(false);
          toast({ title: "Cliente creado" });
        }
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Maestro de Clientes</h1>
        <Button onClick={() => handleOpen()}><Plus className="mr-2 h-4 w-4" /> Nuevo Cliente</Button>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative w-64">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Buscar clientes..."
            className="pl-8"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={estadoFilter} onValueChange={(v: any) => setEstadoFilter(v)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Estado" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos los estados</SelectItem>
            <SelectItem value="Activo">Activos</SelectItem>
            <SelectItem value="Inactivo">Inactivos</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre Comercial</TableHead>
              <TableHead>RUC</TableHead>
              <TableHead>Contacto</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Ubicación</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="w-[80px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8"><Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" /></TableCell></TableRow>
            ) : clientes?.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No se encontraron clientes</TableCell></TableRow>
            ) : (
              clientes?.map((cliente) => (
                <TableRow key={cliente.id}>
                  <TableCell className="font-medium">
                    {cliente.nombreComercial}
                    {cliente.razonSocial && <div className="text-xs text-muted-foreground">{cliente.razonSocial}</div>}
                  </TableCell>
                  <TableCell>{cliente.ruc || "-"}</TableCell>
                  <TableCell>{cliente.contactoPrincipal || "-"}</TableCell>
                  <TableCell>{cliente.email || "-"}</TableCell>
                  <TableCell>{cliente.ciudad ? `${cliente.ciudad}${cliente.pais ? `, ${cliente.pais}` : ''}` : "-"}</TableCell>
                  <TableCell>
                    <Badge variant={cliente.estado === "Activo" ? "default" : "secondary"}>
                      {cliente.estado}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" onClick={() => handleOpen(cliente)}>
                      <Edit className="h-4 w-4" />
                    </Button>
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
            <DialogTitle>{editingCliente ? "Editar Cliente" : "Nuevo Cliente"}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField control={form.control} name="nombreComercial" render={({ field }) => (
                  <FormItem><FormLabel>Nombre Comercial *</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="razonSocial" render={({ field }) => (
                  <FormItem><FormLabel>Razón Social</FormLabel><FormControl><Input {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="ruc" render={({ field }) => (
                  <FormItem><FormLabel>RUC</FormLabel><FormControl><Input {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="email" render={({ field }) => (
                  <FormItem><FormLabel>Email</FormLabel><FormControl><Input type="email" {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="contactoPrincipal" render={({ field }) => (
                  <FormItem><FormLabel>Contacto Principal</FormLabel><FormControl><Input {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="telefono" render={({ field }) => (
                  <FormItem><FormLabel>Teléfono</FormLabel><FormControl><Input {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="pais" render={({ field }) => (
                  <FormItem><FormLabel>País</FormLabel><FormControl><Input {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="ciudad" render={({ field }) => (
                  <FormItem><FormLabel>Ciudad</FormLabel><FormControl><Input {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
                )} />
              </div>
              <FormField control={form.control} name="direccion" render={({ field }) => (
                <FormItem><FormLabel>Dirección</FormLabel><FormControl><Input {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
              )} />
              
              {editingCliente && (
                <FormField control={form.control} name="estado" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Estado</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Estado" /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="Activo">Activo</SelectItem>
                        <SelectItem value="Inactivo">Inactivo</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              )}
              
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
    </div>
  );
}
