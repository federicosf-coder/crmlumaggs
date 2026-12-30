import { useState } from "react";
import { toast } from "sonner";
import { FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { fetchAllRows } from "@/lib/supabasePagination";
import { LISTAS_PRECIO, descargarListaPreciosPdf, mesesDesde, type AgrupacionLista, type ColumnasLista, type ProductoLista } from "@/lib/generateListaPreciosPdf";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const db = supabase as any;

async function cargarLista(lista: (typeof LISTAS_PRECIO)[number]) {
  const [productos, niveles, compras, pedidas, carga] = await Promise.all([
    fetchAllRows<any>((a, b) => db.from("productos")
      .select("codigo, nombre_producto, lista_nombre, lista_tipo, lista_subtipo, precio_base_uf1, precio_uf2, precio_uf3, precio_r1, precio_r2, precio_r3, presentaciones(nombre), marca:product_option_values!productos_marca_id_fkey(value)")
      .eq("is_active", true).eq("lista_visible", true).order("codigo").range(a, b)),
    fetchAllRows<any>((a, b) => db.from("inv_niveles_inventario")
      .select("codigo_producto").eq("empresa_vendedora", lista.empresa).gt("stock_total", 0).order("id").range(a, b)),
    fetchAllRows<any>((a, b) => db.from("inv_kardex_movimientos")
      .select("codigo_producto, fecha").eq("empresa_vendedora", lista.empresa).eq("tipo", "compra").gt("entradas", 0).order("id").range(a, b)),
    fetchAllRows<any>((a, b) => db.from("inv_pedido_lineas")
      .select("codigo_producto, inv_pedidos!inner(estatus)").not("inv_pedidos.estatus", "in", "(cerrado,cancelado,recibido)").order("id").range(a, b)),
    db.from("inv_kardex_cargas").select("created_at").eq("empresa_vendedora", lista.empresa).eq("tipo", "inventario_unidades").eq("estatus", "completado")
      .order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (carga.error) throw carga.error;

  const conStock = new Set(niveles.map(n => String(n.codigo_producto).trim()));
  const ultima = new Map<string, string>();
  for (const c of compras) {
    const cod = String(c.codigo_producto).trim();
    if (c.fecha && c.fecha > (ultima.get(cod) ?? "")) ultima.set(cod, c.fecha);
  }
  const enPedido = new Set(pedidas.map(l => String(l.codigo_producto ?? "").trim()));
  // Sin compra registrada: "+N m" cuando el kardex cubre al menos 6 meses; si cubre menos, no se puede afirmar nada.
  const primera = compras.reduce<string | null>((min, c) => (c.fecha && (!min || c.fecha < min) ? c.fecha : min), null);
  const cubiertos = primera ? parseInt(mesesDesde(primera).replace("<", "")) : 0;
  const sinCompra = cubiertos >= 6 ? `+${cubiertos} m` : "–";
  const rows: ProductoLista[] = productos.filter(p => lista.marcas.includes(p.marca?.value)).map(p => {
    const codigo = String(p.codigo).trim();
    // Las variaciones (caja de 10 cartuchos: código + letra) toman la compra del producto principal.
    const fecha = ultima.get(codigo) ?? (/^\d+[A-Z]$/.test(codigo) ? ultima.get(codigo.slice(0, -1)) : undefined);
    return {
      codigo,
      nombre: p.lista_nombre || p.nombre_producto,
      marca: p.marca?.value ?? "",
      presentacion: p.presentaciones?.nombre ?? "Sin presentación",
      tipo: p.lista_tipo ?? "",
      subtipo: p.lista_subtipo ?? "",
      precios: [p.precio_base_uf1, p.precio_uf2, p.precio_uf3, p.precio_r1, p.precio_r2, p.precio_r3].map(Number),
      ultimaCompra: fecha ? mesesDesde(fecha) : enPedido.has(codigo) ? "Pedido" : sinCompra,
      hayExistencia: conStock.has(codigo),
    };
  });
  const creada = carga.data?.created_at ? new Date(carga.data.created_at) : null;
  const fechaInventario = creada ? creada.toLocaleDateString("en-CA", { timeZone: "America/Tijuana" }) : null;
  return { rows, fechaInventario };
}

export function ListaPreciosDialog() {
  const { profile, user } = useAuth();
  const [open, setOpen] = useState(false);
  const [listaKey, setListaKey] = useState(LISTAS_PRECIO[0].key);
  const [por, setPor] = useState<AgrupacionLista>("tipo");
  const [columnas, setColumnas] = useState<ColumnasLista>("todas");
  const [descargando, setDescargando] = useState(false);

  const descargar = async () => {
    setDescargando(true);
    try {
      const lista = LISTAS_PRECIO.find(l => l.key === listaKey)!;
      const { rows, fechaInventario } = await cargarLista(lista);
      if (!rows.length) { toast.error("No hay productos en esta lista"); return; }
      descargarListaPreciosPdf(rows, { lista, por, columnas, fechaInventario, usuario: profile?.full_name || user?.email || "usuario del CRM" });
      setOpen(false);
    } catch (e: any) {
      toast.error(`No se pudo generar la lista: ${e.message}`);
    } finally {
      setDescargando(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm" variant="outline"><FileText className="mr-1 h-4 w-4" /> Lista de precios PDF</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Descargar lista de precios</DialogTitle>
          <DialogDescription>Sale con los precios y la existencia de este momento. Es de uso interno.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Marca</Label>
            <Select value={listaKey} onValueChange={setListaKey}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{LISTAS_PRECIO.map(l => <SelectItem key={l.key} value={l.key}>{l.titulo}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label>Agrupada por</Label>
            <Select value={por} onValueChange={v => setPor(v as AgrupacionLista)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="tipo">Tipo de lubricante</SelectItem>
                <SelectItem value="presentacion">Presentación</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Precios</Label>
            <Select value={columnas} onValueChange={v => setColumnas(v as ColumnasLista)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Las seis columnas</SelectItem>
                <SelectItem value="UF">Solo usuario final (UF1 a UF3)</SelectItem>
                <SelectItem value="R">Solo revendedor (R1 a R3)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button className="w-full" onClick={descargar} disabled={descargando}>{descargando ? "Generando..." : "Descargar PDF"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
