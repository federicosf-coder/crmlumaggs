import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { ESCALAS_PRECIO } from "@/lib/escalasPrecio";

export type AgrupacionLista = "tipo" | "presentacion";
export type ColumnasLista = "todas" | "UF" | "R";
type RGB = [number, number, number];

/** Listas que se pueden descargar. Las marcas chicas de Galsa van juntas en una sola. */
export const LISTAS_PRECIO: { key: string; titulo: string; archivo: string; marcas: string[]; empresa: "lumaggs" | "galsa"; color: RGB; fondo: RGB }[] = [
  { key: "chevron", titulo: "Chevron", archivo: "chevron", marcas: ["Chevron"], empresa: "lumaggs", color: [31, 56, 100], fondo: [233, 239, 248] },
  { key: "phillips", titulo: "Phillips 66", archivo: "phillips-66", marcas: ["Phillips 66"], empresa: "galsa", color: [163, 22, 31], fondo: [251, 236, 237] },
  { key: "otras", titulo: "Gonher, Green World, Compass Blue y Pro One", archivo: "gonher-y-otras-marcas", marcas: ["Gonher", "Green World", "Compass Blue", "Pro One"], empresa: "galsa", color: [27, 107, 58], fondo: [232, 244, 236] },
];

export const GL1 = "Manual y diferencial (GL-1)";
const SERVICIO_PESADO = "Transmisión servicio pesado";

/** Tipos y subtipos de lubricante, en el orden en que salen en la lista. */
export const TIPOS_LISTA: Record<string, string[]> = {
  "Motor": ["Gasolina", "Diésel", "Motocicletas y 2 tiempos", "Gas natural"],
  "Transmisión": ["Automática (ATF y CVT)", "Manual", GL1, "Hidráulica TO-4 y tractor"],
  "Ejes y diferenciales": ["Mineral", "Sintético"],
  "Grasas": ["Automotriz y multipropósito", "Industrial", "Industrial y multipropósito", "Grado alimenticio"],
  "Hidráulicos": ["Antidesgaste (AW)", "Multigrado", "Especiales", "Grado alimenticio"],
  "Engranes industriales": ["Cerrados", "Abiertos"],
  "Compresores": ["Aire", "Refrigeración"],
  "Turbinas y circulación": ["Turbinas", "Circulación R&O"],
  "Especialidades industriales": ["Corte de metales", "Guías y correderas", "Transferencia de calor", "Dieléctrico", "Perforación neumática"],
  "Anticongelantes y DEF": ["Servicio pesado (diésel)", "Automotriz (servicio ligero)", "Automotriz y diésel", "DEF (urea)"],
  "Auxiliares automotrices": ["Líquido de frenos", "Dirección hidráulica", "Aditivos y limpiadores"],
};
const SIN_CLASIFICAR = "Sin clasificar";

const ORDEN_PRESENTACION = ["Granel", "Quarto", "Litro", "Pieza", "Galon", "PORRON 5L", "Caja", "Porron 20L", "Bidon", "Cubeta", "Tambor 45", "Tambor 54", "Tambor", "Contenedor"];
const rangoPresentacion = (p: string) => {
  const i = ORDEN_PRESENTACION.findIndex(k => p.startsWith(k));
  return i < 0 ? 99 : i;
};
const cmp = (a: string, b: string) => a.localeCompare(b, "es", { numeric: true, sensitivity: "base" });

export interface ProductoLista {
  codigo: string;
  nombre: string;
  marca: string;
  presentacion: string;
  tipo: string;
  subtipo: string;
  /** UF1, UF2, UF3, R1, R2, R3 */
  precios: number[];
  ultimaCompra: string;
  hayExistencia: boolean;
}

const ordenar = (rows: ProductoLista[]) =>
  [...rows].sort((a, b) =>
    cmp(a.nombre, b.nombre) || rangoPresentacion(a.presentacion) - rangoPresentacion(b.presentacion) || cmp(a.presentacion, b.presentacion) || cmp(a.codigo, b.codigo));

/** Meses transcurridos desde la última compra ("2026-11-13" → "1 m"). */
export function mesesDesde(fecha: string | null | undefined, hoy = new Date()): string {
  if (!fecha) return "–";
  const [y, m] = fecha.split("-").map(Number);
  const n = (hoy.getFullYear() - y) * 12 + hoy.getMonth() + 1 - m;
  return n <= 0 ? "<1 m" : `${n} m`;
}

export type GrupoLista = { titulo: string; subgrupos: { titulo: string | null; rows: ProductoLista[] }[] };

export function agruparLista(rows: ProductoLista[], por: AgrupacionLista): GrupoLista[] {
  if (por === "presentacion") {
    const pres = [...new Set(rows.map(r => r.presentacion))].sort((a, b) => rangoPresentacion(a) - rangoPresentacion(b) || cmp(a, b));
    return pres.map(p => ({ titulo: p, subgrupos: [{ titulo: null, rows: ordenar(rows.filter(r => r.presentacion === p)) }] }));
  }
  const enEjes = (r: ProductoLista): string | null => {
    if (r.tipo !== "Transmisión") return null;
    if (r.subtipo === GL1) return GL1;
    return /DELO SYN-TRANS|DELO SYNTHETIC ATF/i.test(r.nombre) ? SERVICIO_PESADO : null;
  };
  const conocido = (r: ProductoLista) => !!TIPOS_LISTA[r.tipo]?.includes(r.subtipo);
  const grupos = Object.entries(TIPOS_LISTA).map(([tipo, subtipos]) => ({
    titulo: tipo,
    subgrupos: [
      ...subtipos.map(s => ({ titulo: s, rows: ordenar(rows.filter(r => r.tipo === tipo && r.subtipo === s)) })),
      // GL-1 y los Delo de transmisión pesada también se buscan en Ejes y diferenciales.
      ...(tipo === "Ejes y diferenciales" ? [GL1, SERVICIO_PESADO].map(s => ({ titulo: s, rows: ordenar(rows.filter(r => enEjes(r) === s)) })) : []),
    ].filter(g => g.rows.length),
  }));
  const resto = rows.filter(r => !conocido(r));
  if (resto.length) grupos.push({ titulo: SIN_CLASIFICAR, subgrupos: [{ titulo: "Falta asignar tipo y subtipo", rows: ordenar(resto) }] });
  return grupos.filter(g => g.subgrupos.length);
}

export interface ListaPreciosOpciones {
  lista: (typeof LISTAS_PRECIO)[number];
  por: AgrupacionLista;
  columnas: ColumnasLista;
  usuario: string;
  fechaInventario?: string | null;
  hoy?: Date;
}

/** Dibuja la lista; si un título de grupo queda solo al pie de una página, la vuelve a armar pasándolo a la siguiente. */
export function buildListaPreciosPdf(rows: ProductoLista[], opciones: ListaPreciosOpciones) {
  const saltos: number[] = [];
  for (;;) {
    const { doc, tituloSuelto } = dibujarLista(rows, opciones, saltos);
    if (tituloSuelto === null || saltos.includes(tituloSuelto)) return doc;
    saltos.push(tituloSuelto);
  }
}

function dibujarLista(rows: ProductoLista[], { lista, por, columnas, usuario, fechaInventario, hoy = new Date() }: ListaPreciosOpciones, saltos: number[]) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "letter" });
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const mx = 10;
  const util = ancho - mx * 2;
  const gris: RGB = [77, 90, 107];
  const fecha = (d: Date) => d.toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });

  const escalas = ESCALAS_PRECIO.map((e, i) => ({ ...e, i, uf: e.v.startsWith("UF") })).filter(e => columnas === "todas" || (columnas === "UF") === e.uf);
  const nUF = escalas.filter(e => e.uf).length;
  const nR = escalas.length - nUF;
  const variasMarcas = lista.marcas.length > 1;
  const porTipo = por === "tipo";

  // Encabezado de la primera página
  doc.setFont("helvetica", "bold").setFontSize(17).setTextColor(...lista.color);
  const titulo = doc.splitTextToSize(`Lista de precios ${lista.titulo}`, util * 0.6) as string[];
  doc.text(titulo, mx, 17);
  const yTitulo = 17 + (titulo.length - 1) * 6.9;
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...gris);
  doc.text(porTipo ? "Por tipo de lubricante" : "Por presentación, en orden alfabético", mx, yTitulo + 5);
  doc.setFontSize(7.4);
  doc.text([
    `${fecha(hoy)} · ${rows.length} productos`,
    "Pesos, sin IVA. Rangos en cubetas equivalentes por mes",
    "Última compra en meses. Palomita = hay existencia",
    ...(fechaInventario ? [`Inventario al ${fecha(new Date(`${fechaInventario}T12:00:00`))}`] : []),
  ], ancho - mx, 13, { align: "right", lineHeightFactor: 1.45 });

  // Columnas
  const wCodigo = 20, wMarca = variasMarcas && !porTipo ? 23 : 0, wPres = porTipo ? 28 : 0, wPrecio = 12, wCompra = 12, wHay = 8.5;
  const wProducto = util - wCodigo - wMarca - wPres - wPrecio * escalas.length - wCompra - wHay;
  const anchos = [wCodigo, wProducto, ...(wMarca ? [wMarca] : []), ...(wPres ? [wPres] : []), ...escalas.map(() => wPrecio), wCompra, wHay];
  const iPrecio = anchos.length - 2 - escalas.length;
  const total = anchos.length;
  const columnStyles: Record<number, any> = {};
  anchos.forEach((cellWidth, i) => { columnStyles[i] = { cellWidth }; });
  columnStyles[0].textColor = gris;
  if (wPres) Object.assign(columnStyles[iPrecio - 1], { fontSize: 6.2, textColor: gris });
  if (wMarca) columnStyles[iPrecio - 1].textColor = gris;
  escalas.forEach((e, k) => Object.assign(columnStyles[iPrecio + k], { halign: "right", fillColor: e.uf ? lista.fondo : [239, 241, 243] }));
  Object.assign(columnStyles[total - 2], { halign: "center", textColor: gris });

  const banda = (content: string, colSpan: number, fillColor: RGB) => ({ content, colSpan, styles: { halign: "center", fillColor, textColor: 255 } });
  const head: any[] = [
    [
      { content: "", colSpan: iPrecio },
      ...(nUF ? [banda("Usuario final", nUF, lista.color)] : []),
      ...(nR ? [banda("Revendedor", nR, [74, 83, 97])] : []),
      { content: "", colSpan: 2 },
    ],
    [
      "Código", "Producto", ...(wMarca ? ["Marca"] : []), ...(wPres ? ["Presentación"] : []),
      ...escalas.map(e => ({ content: `${e.v}\n${e.rango}`, styles: { halign: "right", fontSize: 6.4, cellPadding: { top: 1.25, bottom: 1.25, left: 0, right: 1.6 } } })),
      { content: "Última\ncompra", styles: { halign: "center", cellPadding: { top: 1.25, bottom: 1.25, left: 0, right: 0 } } }, { content: "Hay", styles: { halign: "center" } },
    ],
  ];

  const fmt = (n: number) => Math.round(Number(n || 0)).toLocaleString("en-US");
  const body: any[] = [];
  const conExistencia = new Set<number>();
  for (const g of agruparLista(rows, por)) {
    body.push([{ content: g.titulo, colSpan: total, grupo: true, styles: { fontStyle: "bold", fontSize: 11.5, textColor: lista.color, fillColor: 255, cellPadding: { top: 4, bottom: 1.3, left: 1.6, right: 1.6 } } }]);
    for (const s of g.subgrupos) {
      if (s.titulo) body.push([{ content: s.titulo, colSpan: total, grupo: true, styles: { fontStyle: "bold", fontSize: 8.4, textColor: gris, fillColor: 255, cellPadding: { top: 2.2, bottom: 1, left: 1.6, right: 1.6 } } }]);
      for (const r of s.rows) {
        if (r.hayExistencia) conExistencia.add(body.length);
        body.push([
          r.codigo, variasMarcas && porTipo ? `${r.nombre} · ${r.marca}` : r.nombre, ...(wMarca ? [r.marca] : []), ...(wPres ? [r.presentacion] : []),
          ...escalas.map(e => fmt(r.precios[e.i])), r.ultimaCompra, "",
        ]);
      }
    }
  }
  const esGrupo = (i: number) => !!body[i]?.[0]?.grupo;

  const ultimaFila = new Map<number, number>();
  const cortes = [0, ...saltos, body.length];
  for (let c = 0; c < cortes.length - 1; c++) {
    const desde = cortes[c];
    if (c > 0) doc.addPage();
    autoTable(doc, {
      startY: c > 0 ? 11 : Math.max(yTitulo + 9, 28),
      margin: { left: mx, right: mx, top: 11, bottom: 14 },
      head, body: body.slice(desde, cortes[c + 1]), theme: "plain", showHead: "everyPage", rowPageBreak: "avoid",
      styles: { font: "helvetica", fontSize: 7.6, textColor: [27, 36, 48], cellPadding: { top: 1.25, bottom: 1.25, left: 1.6, right: 1.6 }, valign: "middle", lineColor: [225, 229, 234], lineWidth: { bottom: 0.14 } as any },
      headStyles: { fontStyle: "bold", fontSize: 7.4, textColor: [27, 36, 48], valign: "bottom", lineWidth: 0 },
      columnStyles,
      didDrawCell: d => {
        if (d.section === "head" && d.row.index === 1) {
          doc.setDrawColor(...lista.color).setLineWidth(0.5).line(d.cell.x, d.cell.y + d.cell.height, d.cell.x + d.cell.width, d.cell.y + d.cell.height);
        }
        if (d.section !== "body") return;
        const i = desde + d.row.index;
        ultimaFila.set(doc.getCurrentPageInfo().pageNumber, i);
        if (d.column.index === total - 1 && conExistencia.has(i)) {
          // Helvetica no trae la palomita: se dibuja.
          const cx = d.cell.x + d.cell.width / 2, cy = d.cell.y + d.cell.height / 2;
          doc.setDrawColor(27, 36, 48).setLineWidth(0.35).lines([[0.8, 0.9], [1.6, -2.1]], cx - 1.2, cy + 0.2);
        }
      },
    });
  }
  let tituloSuelto: number | null = null;
  for (const fin of [...ultimaFila.values()].sort((a, b) => a - b)) {
    let i = fin;
    while (i > 0 && esGrupo(i)) i--;
    if (i < fin) { tituloSuelto = i + 1; break; }
  }

  const paginas = doc.getNumberOfPages();
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(...gris);
    doc.text(`Uso interno. Descargada por ${usuario} el ${fecha(hoy)}`, mx, alto - 7);
    doc.text(`Página ${p} de ${paginas}`, ancho - mx, alto - 7, { align: "right" });
  }
  return { doc, tituloSuelto };
}

export function descargarListaPreciosPdf(rows: ProductoLista[], o: ListaPreciosOpciones) {
  const d = o.hoy ?? new Date();
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const cols = o.columnas === "todas" ? "" : `-${o.columnas.toLowerCase()}`;
  buildListaPreciosPdf(rows, o).save(`lista-${o.lista.archivo}-por-${o.por}${cols}-${iso}.pdf`);
}
