import { useState, useRef } from "react";
import { useListSoluciones } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Upload, FileText, Download, Plus, Pencil, ToggleLeft, ToggleRight, AlertTriangle } from "lucide-react";
import { customFetch } from "@/lib/api";
import { exportToCSV } from "@/lib/csv";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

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

export default function CargasSoluciones() {
  const { data: soluciones, isLoading } = useListSoluciones();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Record<string, string>[]>([]);
  const [modo, setModo] = useState<"acumulativo" | "reemplazo">("acumulativo");
  const [loading, setLoading] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [newNombre, setNewNombre] = useState("");
  const [savingIndividual, setSavingIndividual] = useState(false);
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
    if (!preview.length) { toast({ title: "Sin datos", variant: "destructive" }); return; }
    setLoading(true);
    try {
      const res = await customFetch(`${BASE_URL}api/importaciones`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tipoArchivo: "Soluciones", nombreArchivo: file?.name || "soluciones.csv", datos: preview, modo }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Error");
      toast({ title: "Importacion completada", description: `Creados: ${result.creados} | Actualizados: ${result.actualizados} | Eliminados: ${result.eliminados}` });
      setFile(null); setPreview([]); if (fileRef.current) fileRef.current.value = "";
      queryClient.invalidateQueries({ queryKey: ["/api/catalogos/soluciones"] });
    } catch (e) {
      toast({ title: "Error", description: e instanceof Error ? e.message : "Error", variant: "destructive" });
    } finally { setLoading(false); }
  };

  const handleIndividual = async () => {
    if (!newNombre.trim()) { toast({ title: "Nombre requerido", variant: "destructive" }); return; }
    setSavingIndividual(true);
    try {
      const res = await customFetch(`${BASE_URL}api/importaciones/individual`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tipoArchivo: "Soluciones", datos: { nombre: newNombre.trim() } }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Error");
      toast({ title: "Solucion guardada" });
      setFormOpen(false); setNewNombre("");
      queryClient.invalidateQueries({ queryKey: ["/api/catalogos/soluciones"] });
    } catch (e) {
      toast({ title: "Error", description: e instanceof Error ? e.message : "Error", variant: "destructive" });
    } finally { setSavingIndividual(false); }
  };

  const toggleActivo = async (id: number, activo: boolean) => {
    try {
      const res = await customFetch(`${BASE_URL}api/catalogos/soluciones/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activo: !activo }),
      });
      if (!res.ok) throw new Error("Error actualizando");
      queryClient.invalidateQueries({ queryKey: ["/api/catalogos/soluciones"] });
    } catch (e) {
      toast({ title: "Error", description: e instanceof Error ? e.message : "Error", variant: "destructive" });
    }
  };

  const downloadTemplate = () => {
    exportToCSV("plantilla_soluciones.csv", ["nombre", "activo"], [["Oracle ERP Cloud", "true"], ["Oracle Analytics", "true"]]);
  };

  const exportCurrent = () => {
    if (!soluciones) return;
    exportToCSV("soluciones.csv", ["nombre", "activo"], (soluciones as any[]).map(s => [s.nombre, s.activo ? "true" : "false"]));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Soluciones</h1>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportCurrent}><Download className="h-4 w-4 mr-2" />Exportar CSV</Button>
          <Button size="sm" onClick={() => { setNewNombre(""); setFormOpen(true); }}><Plus className="h-4 w-4 mr-2" />Nueva Solucion</Button>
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
                  <TableHead>Nombre</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan={3} className="text-center py-8"><Loader2 className="h-6 w-6 animate-spin mx-auto" /></TableCell></TableRow>
                ) : !(soluciones as any[])?.length ? (
                  <TableRow><TableCell colSpan={3} className="text-center py-8 text-muted-foreground">No hay soluciones registradas</TableCell></TableRow>
                ) : (soluciones as any[]).map((s: any) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">{s.nombre}</TableCell>
                    <TableCell><Badge variant={s.activo ? "default" : "secondary"}>{s.activo ? "Activo" : "Inactivo"}</Badge></TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" onClick={() => toggleActivo(s.id, s.activo)}>
                        {s.activo ? <ToggleRight className="h-4 w-4 text-green-600" /> : <ToggleLeft className="h-4 w-4 text-muted-foreground" />}
                        {s.activo ? "Inactivar" : "Activar"}
                      </Button>
                    </TableCell>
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
              <CardDescription>Columnas requeridas: nombre, activo</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="space-y-1">
                  <Label>Modo de importacion</Label>
                  <Select value={modo} onValueChange={v => setModo(v as any)}>
                    <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="acumulativo">Acumulativo</SelectItem>
                      <SelectItem value="reemplazo">Reemplazo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {modo === "reemplazo" && (
                  <div className="flex items-center gap-2 text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded-md p-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>Modo reemplazo: se eliminaran todas las soluciones existentes</span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={downloadTemplate}><FileText className="h-4 w-4 mr-2" />Descargar plantilla</Button>
                <label className="cursor-pointer">
                  <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleFile} />
                  <span className="inline-flex items-center gap-2 rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium hover:bg-accent cursor-pointer">
                    <Upload className="h-4 w-4" />{file ? file.name : "Seleccionar CSV"}
                  </span>
                </label>
              </div>
              {preview.length > 0 && (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">{preview.length} registros listos para importar</p>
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
            <DialogTitle>Nueva Solucion</DialogTitle>
            <DialogDescription>Ingrese el nombre de la solucion</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nombre de la solucion</Label>
              <Input value={newNombre} onChange={e => setNewNombre(e.target.value)} placeholder="Ej: Oracle ERP Cloud" />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button>
              <Button onClick={handleIndividual} disabled={savingIndividual}>
                {savingIndividual && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Guardar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
