import { useState } from "react";
import { useListUsuarios, useCreateUsuario, useUpdateUsuario, Usuario } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Edit, Loader2, Plus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

const usuarioSchema = z.object({
  email: z.string().email("Correo inválido"),
  nombre: z.string().min(1, "Requerido"),
  password: z.string().optional(),
  rol: z.enum(["Vendedor", "EjecutivoFinanzas", "DireccionFinanzas", "Administrador"]),
  activo: z.boolean().optional().default(true),
});

export default function Usuarios() {
  const { data: usuarios, isLoading } = useListUsuarios();
  const [open, setOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<Usuario | null>(null);
  
  const createMutation = useCreateUsuario();
  const updateMutation = useUpdateUsuario();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof usuarioSchema>>({
    resolver: zodResolver(usuarioSchema),
    defaultValues: {
      email: "",
      nombre: "",
      password: "",
      rol: "Vendedor",
      activo: true,
    }
  });

  const handleOpen = (user?: Usuario) => {
    if (user) {
      setEditingUser(user);
      form.reset({
        email: user.email,
        nombre: user.nombre,
        rol: user.rol,
        activo: user.activo,
      });
    } else {
      setEditingUser(null);
      form.reset({
        email: "",
        nombre: "",
        password: "",
        rol: "Vendedor",
        activo: true,
      });
    }
    setOpen(true);
  };

  const onSubmit = (values: z.infer<typeof usuarioSchema>) => {
    if (editingUser) {
      updateMutation.mutate({ id: editingUser.id, data: values as any }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["/api/usuarios"] });
          setOpen(false);
          toast({ title: "Usuario actualizado" });
        }
      });
    } else {
      if (!values.password) {
        form.setError("password", { message: "Requerido para nuevos usuarios" });
        return;
      }
      createMutation.mutate({ data: values as any }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["/api/usuarios"] });
          setOpen(false);
          toast({ title: "Usuario creado" });
        }
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Administración de Usuarios</h1>
        <Button onClick={() => handleOpen()}><Plus className="mr-2 h-4 w-4" /> Nuevo Usuario</Button>
      </div>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Rol</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Fecha Creación</TableHead>
              <TableHead className="w-[80px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={6} className="text-center py-8"><Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" /></TableCell></TableRow>
            ) : usuarios?.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No hay usuarios</TableCell></TableRow>
            ) : (
              usuarios?.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">{user.nombre}</TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>{user.rol}</TableCell>
                  <TableCell>
                    <Badge variant={user.activo ? "default" : "secondary"}>
                      {user.activo ? "Activo" : "Inactivo"}
                    </Badge>
                  </TableCell>
                  <TableCell>{format(new Date(user.createdAt), "dd/MM/yyyy")}</TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" onClick={() => handleOpen(user)}>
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
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingUser ? "Editar Usuario" : "Nuevo Usuario"}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField control={form.control} name="nombre" render={({ field }) => (
                <FormItem><FormLabel>Nombre</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="email" render={({ field }) => (
                <FormItem><FormLabel>Email</FormLabel><FormControl><Input type="email" {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              {!editingUser && (
                <FormField control={form.control} name="password" render={({ field }) => (
                  <FormItem><FormLabel>Contraseña</FormLabel><FormControl><Input type="password" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
              )}
              <FormField control={form.control} name="rol" render={({ field }) => (
                <FormItem>
                  <FormLabel>Rol</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl><SelectTrigger><SelectValue placeholder="Seleccione un rol" /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="Vendedor">Vendedor</SelectItem>
                      <SelectItem value="EjecutivoFinanzas">Ejecutivo de Finanzas</SelectItem>
                      <SelectItem value="DireccionFinanzas">Dirección de Finanzas</SelectItem>
                      <SelectItem value="Administrador">Administrador</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              {editingUser && (
                <FormField control={form.control} name="activo" render={({ field }) => (
                  <FormItem className="flex items-center gap-2">
                    <FormControl><Input type="checkbox" checked={field.value} onChange={e => field.onChange(e.target.checked)} className="w-4 h-4" /></FormControl>
                    <FormLabel className="!mt-0">Usuario Activo</FormLabel>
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
