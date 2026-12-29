CREATE OR REPLACE FUNCTION public.contabilidad_costos_aplicar(p_cambios jsonb, p_fuente text DEFAULT 'edicion'::text, p_recalcular boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE item jsonb; p public.productos; nuevo public.productos; margenes jsonb; costo numeric; precios jsonb; claves text[]:=ARRAY['UF1','UF2','UF3','UF4','R1','R2','R3','R4']; clave text; margen numeric; precio numeric; n integer:=0; lote uuid:=gen_random_uuid();
BEGIN
 IF NOT public.contabilidad_costos_permitido() THEN RAISE EXCEPTION 'Sin permiso para modificar costos' USING ERRCODE='42501'; END IF;
 IF jsonb_typeof(p_cambios)<>'array' OR jsonb_array_length(p_cambios)=0 OR jsonb_array_length(p_cambios)>5000 THEN RAISE EXCEPTION 'Selecciona entre 1 y 5000 productos'; END IF;
 IF (SELECT count(*) FROM jsonb_array_elements(p_cambios))<>(SELECT count(DISTINCT value->>'id') FROM jsonb_array_elements(p_cambios)) THEN RAISE EXCEPTION 'Productos repetidos'; END IF;
 PERFORM set_config('app.costos_fuente',CASE WHEN p_recalcular THEN 'recalculo' WHEN p_fuente='carga' THEN 'carga' ELSE 'edicion' END,true);
 PERFORM set_config('app.costos_lote',lote::text,true);
 FOR item IN SELECT value FROM jsonb_array_elements(p_cambios) ORDER BY value->>'id' LOOP
 SELECT * INTO p FROM public.productos WHERE id=(item->>'id')::uuid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Producto no encontrado'; END IF;
 IF NOT (item ? 'costo_anterior') OR (item->>'costo_anterior')::numeric IS DISTINCT FROM p.costo_actual THEN RAISE EXCEPTION 'El costo de % cambió; actualiza la lista antes de guardar',p.codigo; END IF;
 costo:=CASE WHEN p_recalcular THEN p.costo_actual ELSE (item->>'costo')::numeric END;
 IF costo IS NULL OR costo<0 OR costo::text IN ('NaN','Infinity','-Infinity') OR round(costo,2)<>costo THEN RAISE EXCEPTION 'Costo inválido para %',p.codigo; END IF;
 IF NOT p_recalcular AND costo IS NOT DISTINCT FROM p.costo_actual THEN CONTINUE; END IF;
 margenes:=NULL;
 SELECT to_jsonb(m) INTO margenes FROM public.precio_clasificaciones m WHERE m.id=p.precio_clasificacion_id AND m.activo AND m.margen_uf1>0;
 IF margenes IS NULL THEN SELECT to_jsonb(m) INTO margenes FROM public.producto_linea_margenes m WHERE m.linea_id=p.linea_id AND m.activo LIMIT 1; END IF;
 IF margenes IS NULL THEN SELECT to_jsonb(m) INTO margenes FROM public.producto_linea_margenes m WHERE m.linea_id IS NULL LIMIT 1; END IF;
 IF margenes IS NULL THEN SELECT to_jsonb(m) INTO margenes FROM public.precio_config_global m LIMIT 1; END IF;
 IF margenes IS NULL THEN RAISE EXCEPTION 'No hay reglas de precios para %',p.codigo; END IF;
 precios:='{}'::jsonb;
 FOREACH clave IN ARRAY claves LOOP
 margen:=COALESCE((margenes->>('margen_'||lower(clave)))::numeric,0);
 precio:=CASE WHEN margen>=100 THEN 0 ELSE ceil(round(costo/(1-margen/100),2)/5)*5 END;
 precios:=precios||jsonb_build_object(clave,precio);
 END LOOP;
 UPDATE public.productos SET costo_actual=costo,precio_base_uf1=(precios->>'UF1')::numeric,precio_uf2=(precios->>'UF2')::numeric,precio_uf3=(precios->>'UF3')::numeric,precio_uf4=(precios->>'UF4')::numeric,precio_r1=(precios->>'R1')::numeric,precio_r2=(precios->>'R2')::numeric,precio_r3=(precios->>'R3')::numeric,precio_r4=(precios->>'R4')::numeric WHERE id=p.id RETURNING * INTO nuevo;
 IF p.costo_actual IS DISTINCT FROM nuevo.costo_actual OR public.contabilidad_precios_snapshot(p) IS DISTINCT FROM public.contabilidad_precios_snapshot(nuevo) THEN n:=n+1; END IF;
 END LOOP;
 RETURN jsonb_build_object('actualizados',n,'lote_id',lote);
END; $function$;