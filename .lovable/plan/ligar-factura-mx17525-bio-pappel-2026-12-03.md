# Ligar factura MX17525 (BIO PAPPEL)

## Qué encontré
- **Cliente:** «BIO PAPPEL» sí existe en el Directorio, pero no tiene RFC capturado. Por eso el sistema solo lo sugiere como «Nombre similar» y no lo liga solo.
- **Producto:** el código de la factura `NLLT0011 — LITROS 12/946 ML. FAMILY SUPER ATF` no existe en el catálogo. Solo existe `NLBT0011 — BOTELLA 946 ML. FAMILY SUPER ATF` (Galsa, precio $75–$90), que parece el mismo producto con otro código.

## Qué haré
1. Capturar el RFC `CDU820122JFA` en la empresa BIO PAPPEL, para que esta y futuras facturas se liguen automáticamente.
2. Dar de alta `NLLT0011 — LITROS 12/946 ML. FAMILY SUPER ATF` en el catálogo de Galsa copiando precios y costo de `NLBT0011` (el precio facturado de $75 coincide con ese producto), para que la línea empareje sola.
3. Revisar que la factura ya muestre cliente y producto emparejados; tú solo presionas **Importar**.

Sin cambios de pantallas ni de código; solo datos.
