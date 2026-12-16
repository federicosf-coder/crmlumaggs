# Detalle del pago: mostrar aplicaciones recién registradas

## Qué encontré

El pago parcial sí está guardado y correcto. Revisé el pago de $200,000 (HSBC, referencia 001, 16 dic 2026) de Omar Fuentes González / Distribuidora Procar:

| Factura | Aplicado | Saldo que queda |
|---|---|---|
| TIJ3765 | $28,350.00 | $0.00 |
| TIJ3764 | $51,650.00 | $231,499.00 |
| TIJ3819 | $6,468.00 | $150,153.60 |
| TIJ3833 | $63,957.60 | $0.00 |
| TIJ3838 | $49,574.40 | $81,969.60 |

Las cinco aplicaciones están activas y suman exactamente $200,000; el pago queda sin disponible. No hay nada que corregir en los datos.

## Causa

La ventana «Detalle del pago» carga su lista de aplicaciones solo cuando se abre un pago distinto. La aplicación a TIJ3838 se registró después (con el botón Aplicar) y, al volver a abrir el mismo pago, la ventana siguió mostrando la lista anterior, sin esa factura. Recargando la página sí aparece.

## Cambio propuesto

1. Hacer que «Detalle del pago» vuelva a consultar sus aplicaciones cada vez que se abre, para que cualquier aplicación nueva (desde Aplicar, desde Comprobantes o desde otra pantalla) aparezca de inmediato.
2. Comprobar en la app: abrir el pago de $200,000 y confirmar que aparece TIJ3838 por $49,574.40 y que «Aplicado a Facturas» muestra $200,000.

No se modifican saldos, pagos ni facturas.

## Detalles técnicos

- `src/pages/cobranza/Cobranza.tsx`, `DetallePagoSheet`: agregar un efecto que llame `refetch()` de `useCobranzaAplicaciones` cuando `open` pase a `true`.
- Sin migraciones ni cambios en `saldo_pendiente_cobranza`.
- Typecheck con `bunx tsgo --noEmit -p tsconfig.app.json`.
