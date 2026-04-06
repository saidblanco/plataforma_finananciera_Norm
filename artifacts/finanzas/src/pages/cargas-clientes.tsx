import { useState, useRef } from "react";
import { useListClientes } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Upload, FileText, Download, Plus, AlertTriangle } from "lucide-react";
import { customFetch } from "@/lib/api";
import { exportToCSV } from "@/lib/csv";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useForm } from "react-hook-form";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";

const BASE_URL = import.meta.env.BASE_URL || "/";

const parseCSV = (text: string): Record<string, string>[] => {
  const lines = text.split("\n").filter(l => l.trim());
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map(h => h.trim().replace(/^"|"$/g, ""));
  return lines.slice(1).map(line => {
    const values = line.split(",").map(v => v.trim().replace(/^"|"$/g, ""));
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => { obj[h] = values[i] || ""; });
    return obj;
  });
};

const TEMPLATE_HEADERS = ["nombreComercial", "razonSocial", "ruc", "pais", "ciudad", "direccion", "contactoPrincipal", "email", "telefono", "estado"];

export default function CargasClientes() {
  const { data: clientes, isLoading } = useListClientes({});
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Record<string, string>[]>([]);
  const [modo, setModo] = useState<"acumulativo" | "reemplazo">("acumulativo");
  const [loading, setLoading] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [_editingId, setEditingId] = useState<number | null>(null);

  const form = useForm({
    defaultValues: { nombreComercial: "", razonSocial: "", ruc: "", pais: "Ecuador", ciudad: "", email: "", telefono: "", contactoPrincipal: "" },
  });

  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    const reader = new FileReader();
    reader.onload = ev => setPreview(parseCSV(ev.target?.result as string));
    reader.readAsText(f);
  };

  const handleImport = async () => {
    if (!preview.length) { toast({ title: "Sin datos", description: "Cargue un archivo CSV primero", variant: "destructive" }); return; }
    setLoading(true);
    try {
      const res = await customFetch(`${BASE_URL}api/importaciones`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tipoArchivo: "Clientes", nombreArchivo: file?.name || "clientes.csv", datos: preview, modo }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Error importando");
      toast({
        title: "Importacion completada",
        description: `Creados: ${result.creados} | Actualizados: ${result.actualizados} | Eliminados: ${result.eliminados} | Rechazados: ${result.rechazados}`,
      });
      setFile(null); setPreview([]); if (fileRef.current) fileRef.current.value = "";
      queryClient.invalidateQueries({ queryKey: ["/api/clientes"] });
    } catch (e) {
      toast({ title: "Error", description: e instanceof Error ? e.message : "Error desconocido", variant: "destructive" });
    } finally { setLoading(false); }
  };

  const handleIndividual = async (data: any) => {
    try {
      const res = await customFetch(`${BASE_URL}api/importaciones/individual`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tipoArchivo: "Clientes", datos: data }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Error guardando");
      toast({ title: "Cliente guardado correctamente" });
      setFormOpen(false); form.reset();
      queryClient.invalidateQueries({ queryKey: ["/api/clientes"] });
    } catch (e) {
      toast({ title: "Error", description: e instanceof Error ? e.message : "Error desconocido", variant: "destructive" });
    }
  };

  const downloadTemplate = () => {
    exportToCSV("plantilla_clientes.csv", TEMPLATE_HEADERS, [
      ["Empresa ABC", "Empresa ABC S.A.", "1234567890001", "Ecuador", "Quito", "Av. Principal 123", "Juan Perez", "juan@empresa.com", "0991234567", "Activo"],
    ]);
  };

  const exportCurrent = () => {
    if (!clientes) return;
    exportToCSV("clientes.csv", TEMPLATE_HEADERS, clientes.map(c => [
      c.nombreComercial, c.razonSocial, c.ruc, c.pais, c.ciudad, c.direccion, c.contactoPrincipal, c.email, c.telefono, c.estado,
    ]));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Maestro de Clientes</h1>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportCurrent}><Download className="h-4 w-4 mr-2" />Exportar CSV</Button>
          <Button size="sm" onClick={() => { form.reset(); setEditingId(null); setFormOpen(true); }}><Plus className="h-4 w-4 mr-2" />Nuevo Cliente</Button>
        </div>
      </div>

      <Tabs defaultValue="listado">
        <TabsList>
          <TabsTrigger value="listado">Listado</TabsTrigger>
          <TabsTrigger value="carga-masiva">Carga Masiva (CSV)</TabsTrigger>
        </TabsList>

        <TabsContent value="listado">
          <div className="rounded-md border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre Comercial</TableHead>
                  <TableHead>RUC</TableHead>
                  <TableHead>Ciudad</TableHead>
                  <TableHead>Contacto</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8"><Loader2 className="h-6 w-6 animate-spin mx-auto" /></TableCell></TableRow>
                ) : !clientes?.length ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No hay clientes registrados</TableCell></TableRow>
                ) : clientes.map(c => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.nombreComercial}</TableCell>
                    <TableCell>{c.ruc || "-"}</TableCell>
                    <TableCell>{c.ciudad || "-"}</TableCell>
                    <TableCell>{c.contactoPrincipal || "-"}</TableCell>
                    <TableCell>{c.email || "-"}</TableCell>
                    <TableCell><Badge variant={c.estado === "Activo" ? "default" : "secondary"}>{c.estado}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="carga-masiva" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Importar desde CSV</CardTitle>
              <CardDescription>Seleccione el modo de importacion y cargue su archivo CSV</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="space-y-1">
                  <Label>Modo de importacion</Label>
                  <Select value={modo} onValueChange={v => setModo(v as any)}>
                    <SelectTrigger className="w-48">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="acumulativo">Acumulativo (agregar/actualizar)</SelectItem>
                      <SelectItem value="reemplazo">Reemplazo (eliminar todo y recargar)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {modo === "reemplazo" && (
                  <div className="flex items-center gap-2 text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded-md p-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>Modo reemplazo: se eliminaran TODOS los clientes existentes antes de importar</span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={downloadTemplate}>
                  <FileText className="h-4 w-4 mr-2" />Descargar plantilla
                </Button>
                <label className="cursor-pointer">
                  <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleFile} />
                  <span className="inline-flex items-center gap-2 rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium hover:bg-accent cursor-pointer">
                    <Upload className="h-4 w-4" />{file ? file.name : "Seleccionar archivo CSV"}
                  </span>
                </label>
              </div>

              {preview.length > 0 && (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">{preview.length} registros listos para importar</p>
                  <div className="max-h-48 overflow-auto rounded border">
                    <Table>
                      <TableHeader>
                        <TableRow>{Object.keys(preview[0]).map(h => <TableHead key={h}>{h}</TableHead>)}</TableRow>
                      </TableHeader>
                      <TableBody>
                        {preview.slice(0, 5).map((row, i) => (
                          <TableRow key={i}>{Object.values(row).map((v, j) => <TableCell key={j}>{v}</TableCell>)}</TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  <Button onClick={handleImport} disabled={loading}>
                    {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Upload className="h-4 w-4 mr-2" />}
                    Importar {preview.length} registros
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nuevo Cliente</DialogTitle>
            <DialogDescription>Complete los datos del cliente</DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleIndividual)} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <FormField control={form.control} name="nombreComercial" rules={{ required: "Requerido" }} render={({ field }) => (
                  <FormItem><FormLabel>Nombre Comercial *</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="razonSocial" render={({ field }) => (
                  <FormItem><FormLabel>Razon Social</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
                )} />
                <FormField control={form.control} name="ruc" render={({ field }) => (
                  <FormItem><FormLabel>RUC</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
                )} />
                <FormField control={form.control} name="pais" render={({ field }) => (
                  <FormItem><FormLabel>Pais</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
                )} />
                <FormField control={form.control} name="ciudad" render={({ field }) => (
                  <FormItem><FormLabel>Ciudad</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
                )} />
                <FormField control={form.control} name="contactoPrincipal" render={({ field }) => (
                  <FormItem><FormLabel>Contacto</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
                )} />
                <FormField control={form.control} name="email" render={({ field }) => (
                  <FormItem><FormLabel>Email</FormLabel><FormControl><Input {...field} type="email" /></FormControl></FormItem>
                )} />
                <FormField control={form.control} name="telefono" render={({ field }) => (
                  <FormItem><FormLabel>Telefono</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
                )} />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button>
                <Button type="submit">Guardar</Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
