import { useState } from "react";
import { useCreateImportacion } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Upload, FileText, Loader2, AlertCircle, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function Importar() {
  const [tab, setTab] = useState<string>("Clientes");
  const [file, setFile] = useState<File | null>(null);
  const [dataPreview, setDataPreview] = useState<any[]>([]);
  
  const createMutation = useCreateImportacion();
  const { toast } = useToast();

  const parseCSV = (text: string) => {
    const lines = text.split('\n');
    if (lines.length < 2) return [];
    
    const headers = lines[0].split(',').map(h => h.trim());
    const result = [];
    
    for (let i = 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      const values = lines[i].split(',');
      const obj: any = {};
      headers.forEach((h, index) => {
        obj[h] = values[index]?.trim() || '';
      });
      result.push(obj);
    }
    return result;
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;
    
    setFile(selectedFile);
    
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = parseCSV(text);
        setDataPreview(parsed);
      } catch (error) {
        toast({ title: "Error al leer archivo", variant: "destructive" });
      }
    };
    reader.readAsText(selectedFile);
  };

  const handleImport = () => {
    if (!file || dataPreview.length === 0) return;
    
    createMutation.mutate({
      data: {
        tipoArchivo: tab as any,
        nombreArchivo: file.name,
        datos: dataPreview
      }
    }, {
      onSuccess: (result) => {
        setFile(null);
        setDataPreview([]);
        
        if (result.errores > 0) {
          toast({ 
            title: "Importación parcial", 
            description: `${result.exitosos} exitosos, ${result.errores} errores. Revisa la bitácora.`,
            variant: "destructive"
          });
        } else {
          toast({ 
            title: "Importación exitosa", 
            description: `${result.exitosos} registros procesados correctamente.`
          });
        }
      }
    });
  };

  const downloadTemplate = () => {
    // Generate dummy template headers based on tab
    const templates: Record<string, string> = {
      "Clientes": "nombreComercial,razonSocial,ruc,email,estado\nEjemplo Corp,Ejemplo SA,123456789,info@ejemplo.com,Activo",
      "Ventas": "clienteId,vendedorId,solucionId,tipo,valorUsd,fechaCierre\n1,1,1,Proyecto,5000,2024-01-15",
      "IngresosEgresos": "fecha,clasificacionId,tipoId,categoriaId,valorUsd,descripcion\n2024-01-15,1,1,1,1500,Pago servicios",
      "PresupuestoVentas": "anio,mes,vendedorId,solucionId,valorPresupuesto\n2024,1,1,1,50000",
      "PresupuestoCostos": "anio,mes,categoriaId,tipoId,valorPresupuesto\n2024,1,1,1,10000",
      "Aplicaciones": "tipo,fechaAplicacion,cuentaId,montoAplicado,metodo\nCobro,2024-01-15,1,500,Transferencia"
    };

    const content = templates[tab] || "col1,col2\nval1,val2";
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `plantilla_${tab.toLowerCase()}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const tabsList = [
    "Clientes", "Ventas", "IngresosEgresos", "PresupuestoVentas", "PresupuestoCostos", "Aplicaciones"
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Importación Masiva (CSV)</h1>
      </div>

      <Tabs value={tab} onValueChange={(v) => { setTab(v); setFile(null); setDataPreview([]); }} className="w-full">
        <TabsList className="flex flex-wrap w-full justify-start h-auto">
          {tabsList.map(t => (
            <TabsTrigger key={t} value={t} className="px-4 py-2">{t.replace(/([A-Z])/g, ' $1').trim()}</TabsTrigger>
          ))}
        </TabsList>
        
        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-1 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Instrucciones</CardTitle>
                <CardDescription>Para importar {tab.replace(/([A-Z])/g, ' $1').trim().toLowerCase()}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <ol className="list-decimal pl-4 space-y-2 text-sm text-muted-foreground">
                  <li>Descargue la plantilla CSV.</li>
                  <li>Llene los datos respetando el formato de columnas.</li>
                  <li>No elimine ni cambie los encabezados.</li>
                  <li>Guarde el archivo como CSV delimitado por comas.</li>
                  <li>Suba el archivo aquí.</li>
                </ol>
                <Button variant="outline" className="w-full" onClick={downloadTemplate}>
                  <FileText className="mr-2 h-4 w-4" />
                  Descargar Plantilla
                </Button>
              </CardContent>
            </Card>
          </div>
          
          <div className="md:col-span-2">
            <Card className="h-full border-dashed border-2">
              <CardContent className="flex flex-col items-center justify-center h-full min-h-[300px] p-6">
                {!file ? (
                  <div className="text-center space-y-4">
                    <div className="mx-auto w-16 h-16 rounded-full bg-muted flex items-center justify-center">
                      <Upload className="h-8 w-8 text-muted-foreground" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold">Seleccione un archivo CSV</h3>
                      <p className="text-sm text-muted-foreground mt-1">Solamente archivos .csv hasta 5MB</p>
                    </div>
                    <Input 
                      type="file" 
                      accept=".csv" 
                      className="max-w-[250px] mx-auto cursor-pointer" 
                      onChange={handleFileUpload}
                    />
                  </div>
                ) : (
                  <div className="w-full space-y-4">
                    <div className="flex items-center justify-between border-b pb-4">
                      <div className="flex items-center gap-3">
                        <FileText className="h-8 w-8 text-primary" />
                        <div>
                          <p className="font-medium">{file.name}</p>
                          <p className="text-xs text-muted-foreground">{(file.size / 1024).toFixed(2)} KB • {dataPreview.length} registros detectados</p>
                        </div>
                      </div>
                      <Button variant="ghost" onClick={() => { setFile(null); setDataPreview([]); }}>Cancelar</Button>
                    </div>
                    
                    {createMutation.data && (
                      <Alert variant={createMutation.data.errores > 0 ? "destructive" : "default"} className="bg-muted/50">
                        {createMutation.data.errores > 0 ? <AlertCircle className="h-4 w-4" /> : <CheckCircle className="h-4 w-4" />}
                        <AlertTitle>Resultado de importación</AlertTitle>
                        <AlertDescription>
                          {createMutation.data.exitosos} registros exitosos, {createMutation.data.errores} con error.
                        </AlertDescription>
                      </Alert>
                    )}
                    
                    <div className="flex justify-end pt-4">
                      <Button onClick={handleImport} disabled={createMutation.isPending || dataPreview.length === 0}>
                        {createMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Procesar Importación
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </Tabs>
    </div>
  );
}
