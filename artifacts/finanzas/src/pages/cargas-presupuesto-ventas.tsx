import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label as UiLabel } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Upload, FileText, Download, Plus, AlertTriangle } from "lucide-react";
import { customFetch } from "@/lib/api";
import { exportToCSV } from "@/lib/csv";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useListVendedores, useListSoluciones } from "@workspace/api-client-react";
import { formatCurrency } from "@/lib/format";

const BASE_URL = import.meta.env.BASE_URL || "/";
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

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

export default function CargasPresupuestoVentas() {
  const { data: vendedores } = useListVendedores();
  const { data: soluciones } = useListSoluciones();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Record<string, string>[]>([]);
  const [modo, setModo] = useState<"acumulativo" | "reemplazo">("acumulativo");
  const [loading, setLoading] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [individual, setIndividual] = useState({ anio: new Date().getFullYear().toString(), mes: "1", vendedorId: "", solucionId: "", tipo: "Proyecto", valorPresupuesto: "" });
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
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
        body: JSON.stringify({ tipoArchivo: "PresupuestoVentas", nombreArchivo: file?.name || "presupuesto_ventas.csv", datos: preview, modo }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Error");
      toast({ title: "Importacion completada", description: `Creados: ${result.creados} | Actualizados: ${result.actualizados} | Eliminados: ${result.eliminados} | Rechazados: ${result.rechazados}` });
      setFile(null); setPreview([]); if (fileRef.current) fileRef.current.value = "";
    } catch (e) {
      toast({ title: "Error", description: e instanceof Error ? e.message : "Error", variant: "destructive" });
    } finally { setLoading(false); }
  };

  const handleIndividual = async () => {
    if (!individual.valorPresupuesto) { toast({ title: "Valor requerido", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const res = await customFetch(`${BASE_URL}api/importaciones/individual`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tipoArchivo: "PresupuestoVentas", datos: individual }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Error");
      toast({ title: "Presupuesto guardado" });
      setFormOpen(false);
    } catch (e) {
      toast({ title: "Error", description: e instanceof Error ? e.message : "Error", variant: "destructive" });
    } finally { setSaving(false); }
  };

  const downloadTemplate = () => {
    exportToCSV("plantilla_presupuesto_ventas.csv", ["anio", "mes", "vendedorId", "solucionId", "tipo", "valorPresupuesto"], [
      [new Date().getFullYear().toString(), "1", "1", "1", "Proyecto", "50000"],
    ]);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Presupuesto de Ventas</h1>
        <Button size="sm" onClick={() => setFormOpen(true)}><Plus className="h-4 w-4 mr-2" />Nuevo Registro</Button>
      </div>

      <Tabs defaultValue="carga-masiva">
        <TabsList>
          <TabsTrigger value="carga-masiva">Carga Masiva (CSV)</TabsTrigger>
        </TabsList>

        <TabsContent value="carga-masiva" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Importar Presupuesto desde CSV</CardTitle>
              <CardDescription>Columnas: anio, mes, vendedorId, solucionId, tipo, valorPresupuesto</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="space-y-1">
                  <UiLabel>Modo de importacion</UiLabel>
                  <Select value={modo} onValueChange={v => setModo(v as any)}>
                    <SelectTrigger className="w-52"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="acumulativo">Acumulativo (agregar/actualizar)</SelectItem>
                      <SelectItem value="reemplazo">Reemplazo (por anio)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {modo === "reemplazo" && (
                  <div className="flex items-center gap-2 text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded-md p-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>Modo reemplazo: se eliminaran todos los registros del mismo anio</span>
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
            <DialogTitle>Nuevo Registro de Presupuesto</DialogTitle>
            <DialogDescription>Ingrese los datos del presupuesto de ventas</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <UiLabel>Anio</UiLabel>
                <Input type="number" value={individual.anio} onChange={e => setIndividual(s => ({ ...s, anio: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <UiLabel>Mes</UiLabel>
                <Select value={individual.mes} onValueChange={v => setIndividual(s => ({ ...s, mes: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{MESES.map((m, i) => <SelectItem key={i + 1} value={String(i + 1)}>{m}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <UiLabel>Vendedor</UiLabel>
                <Select value={individual.vendedorId} onValueChange={v => setIndividual(s => ({ ...s, vendedorId: v }))}>
                  <SelectTrigger><SelectValue placeholder="Seleccionar..." /></SelectTrigger>
                  <SelectContent>{(vendedores as any[] || []).map((v: any) => <SelectItem key={v.id} value={String(v.id)}>{v.nombre}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <UiLabel>Solucion</UiLabel>
                <Select value={individual.solucionId} onValueChange={v => setIndividual(s => ({ ...s, solucionId: v }))}>
                  <SelectTrigger><SelectValue placeholder="Seleccionar..." /></SelectTrigger>
                  <SelectContent>{(soluciones as any[] || []).map((s: any) => <SelectItem key={s.id} value={String(s.id)}>{s.nombre}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <UiLabel>Tipo</UiLabel>
                <Select value={individual.tipo} onValueChange={v => setIndividual(s => ({ ...s, tipo: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Proyecto">Proyecto</SelectItem>
                    <SelectItem value="Soporte">Soporte</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <UiLabel>Valor Presupuesto (USD)</UiLabel>
                <Input type="number" step="0.01" value={individual.valorPresupuesto} onChange={e => setIndividual(s => ({ ...s, valorPresupuesto: e.target.value }))} />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button>
              <Button onClick={handleIndividual} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}Guardar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
