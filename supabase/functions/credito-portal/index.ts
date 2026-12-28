import { createClient } from 'npm:@supabase/supabase-js@2'
import { extractText, getDocumentProxy } from 'npm:unpdf@0.12.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
)

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })

const toHex = (b: Uint8Array) => Array.from(b).map((x) => x.toString(16).padStart(2, '0')).join('')
const fromHex = (h: string) => new Uint8Array(h.match(/.{2}/g)!.map((x) => parseInt(x, 16)))
const sha256Hex = async (s: string) => toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))))

// Cambiar la versión cada vez que se modifique el texto: obliga a una nueva firma.
const AVISO_VERSION = '2026-10-v1'
const AVISO_TEXTO = `AVISO DE PRIVACIDAD Y CONVENIO DE CONFIDENCIALIDAD

1. RESPONSABLE. Lumaggs (distribuidor Chevron) y/o Galsa (distribuidor Phillips 66), según la marca con la que se solicite el crédito (en adelante "el Responsable"), con domicilio en Baja California, México, es responsable del tratamiento de sus datos personales conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP), su Reglamento y los Lineamientos del Aviso de Privacidad.

2. DATOS QUE SE RECABAN. Datos de identificación y contacto; datos fiscales (RFC, Constancia de Situación Fiscal); datos de representantes legales, socios, avales y obligados solidarios; documentos de identificación oficial y comprobantes de domicilio; datos patrimoniales y financieros (estados financieros, referencias bancarias y comerciales, historial crediticio). Se tratarán datos patrimoniales y financieros, para lo cual se requiere su consentimiento expreso.

3. FINALIDADES. Primarias: (a) evaluar y, en su caso, otorgar una línea de crédito comercial; (b) integrar y conservar el expediente de crédito; (c) verificar la identidad y la información proporcionada, incluyendo consulta a sociedades de información crediticia y referencias; (d) administrar la relación comercial, facturación y cobranza; (e) cumplir obligaciones legales. Secundarias: envío de información comercial. Puede oponerse a las finalidades secundarias escribiendo al correo de privacidad indicado abajo.

4. TRANSFERENCIAS. Sus datos podrán compartirse con: sociedades de información crediticia; aseguradoras o empresas de garantía de crédito (por ejemplo, para el aseguramiento de la cartera); proveedores y marcas representadas (Chevron, Phillips 66) cuando sea necesario para la relación comercial; y autoridades competentes cuando la ley lo requiera. Las transferencias que requieran consentimiento se entienden autorizadas con la firma de este aviso.

5. DERECHOS ARCO. Usted puede ejercer sus derechos de Acceso, Rectificación, Cancelación y Oposición, así como revocar su consentimiento o limitar el uso de sus datos, mediante solicitud a su ejecutivo o al correo facturas@correo.lumaggs.com.mx, indicando nombre, documento de identidad, la descripción de los datos y el derecho que desea ejercer. Se responderá en un plazo máximo de 20 días hábiles.

6. CONFIDENCIALIDAD. Ambas partes se obligan a mantener en estricta confidencialidad la información fiscal, legal, financiera y comercial intercambiada con motivo de la solicitud de crédito, a utilizarla únicamente para los fines aquí señalados y a no divulgarla a terceros salvo en los supuestos del punto 4 o por mandato de autoridad. Esta obligación subsiste aun cuando no se otorgue el crédito o termine la relación comercial.

7. CONSERVACIÓN Y SEGURIDAD. La información se resguarda con medidas de seguridad administrativas, técnicas y físicas, y se conservará durante el tiempo necesario para las finalidades y los plazos legales aplicables.

8. CAMBIOS. Cualquier modificación a este aviso se le comunicará a través del portal de crédito y requerirá nueva aceptación.

9. CONSENTIMIENTO Y FIRMA ELECTRÓNICA. Al firmar electrónicamente, el firmante declara tener facultades para obligar a la empresa solicitante, otorga su consentimiento expreso para el tratamiento de los datos personales, patrimoniales y financieros descritos, y acepta el convenio de confidencialidad. Las partes reconocen esta firma electrónica como medio válido de manifestación de la voluntad conforme a los artículos 89 a 114 del Código de Comercio y 1803 y 1834 bis del Código Civil Federal. Se registran como evidencia: nombre, trazo de firma, fecha y hora (UTC), dirección IP, navegador/dispositivo y la huella digital (SHA-256) de este texto.`
async function pbkdf2(pwd: string, salt: Uint8Array, iter: number) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pwd), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, key, 256)
  return new Uint8Array(bits)
}
async function hashPassword(pwd: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iter = 100000
  return `pbkdf2$${iter}$${toHex(salt)}$${toHex(await pbkdf2(pwd, salt, iter))}`
}
async function verifyPassword(pwd: string, stored: string) {
  const [, it, s, h] = stored.split('$')
  if (!it || !s || !h) return false
  const got = toHex(await pbkdf2(pwd, fromHex(s), Number(it)))
  let diff = got.length ^ h.length
  for (let i = 0; i < Math.min(got.length, h.length); i++) diff |= got.charCodeAt(i) ^ h.charCodeAt(i)
  return diff === 0
}

// Validate token → returns { requestId, partyId? }
async function resolveToken(token: string): Promise<{ requestId: string; partyId: string | null } | null> {
  if (!token) return null
  const { data: req } = await supabase
    .from('credit_requests')
    .select('id')
    .eq('client_token', token)
    .maybeSingle()
  if (req) return { requestId: req.id, partyId: null }
  const { data: party } = await supabase
    .from('credit_request_parties')
    .select('id, credit_request_id')
    .eq('client_token', token)
    .maybeSingle()
  if (party) return { requestId: party.credit_request_id, partyId: party.id }
  return null
}

const FORM_FIELDS = [
  'tipo_persona',
  'razon_social','nombre_comercial','rfc','telefono','correo_contacto','client_nombre_contacto',
  'domicilio_fiscal','ciudad_fiscal','estado_fiscal','antiguedad',
  'domicilio_comercial','ciudad_comercial','estado_comercial','giro_comercial',
  'monto_solicitado','dias_credito','monto_solicitado_lumaggs','monto_solicitado_galsa',
  'accionistas','escritura_constitutiva','datos_registro','ultima_asamblea','administrador_presidente',
  'datos_bancarios','referencias_comerciales',
  'aval_nombre','aval_direccion','aval_ciudad','aval_relacion','aval_regimen_conyugal','aval_es_distinto',
  'rep_legal_nombre','rep_legal_curp','rep_legal_rfc','rep_legal_tipo_id','rep_legal_num_id',
  'rep_legal_fecha_nacimiento','rep_legal_pais_nacimiento','rep_legal_vencimiento_id',
  'lfpiorpi_beneficiario_controlador','lfpiorpi_tiene_documentacion',
  'lfpiorpi_fecha_firma','lfpiorpi_lugar_firma',
  'bc_data','bc_es_representante_legal','bc_confirmacion_no_existe','bc_tipo_persona',
  'poder_representante_requerido','registro_publico_requerido','estado_cuenta_requerido',
] as const

const SIGN_MAP: Record<string, { fechaCol: string; nombreCol: string }> = {
  solicitud:        { fechaCol: 'firma_solicitud_fecha',        nombreCol: 'firma_solicitud_nombre' },
  buro:             { fechaCol: 'firma_buro_fecha',             nombreCol: 'firma_buro_nombre' },
  confidencialidad: { fechaCol: 'firma_confidencialidad_fecha', nombreCol: 'firma_confidencialidad_nombre' },
  subsistencia:     { fechaCol: 'firma_subsistencia_fecha',     nombreCol: 'firma_subsistencia_nombre' },
  lfpiorpi:         { fechaCol: 'firma_lfpiorpi_fecha',         nombreCol: 'firma_lfpiorpi_nombre' },
  'solicitud-lumaggs': { fechaCol: 'firma_solicitud_lumaggs_fecha', nombreCol: 'firma_solicitud_lumaggs_nombre' },
  'solicitud-galsa':   { fechaCol: 'firma_solicitud_galsa_fecha',   nombreCol: 'firma_solicitud_galsa_nombre' },
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

// ---- CSF (Constancia de Situación Fiscal) parser ----
function norm(s: string) {
  return s.replace(/\u00A0/g, ' ').replace(/[ \t]+/g, ' ').replace(/\r/g, '').trim()
}
function pick(text: string, re: RegExp): string | null {
  const m = text.match(re); return m && m[1] ? norm(m[1]) : null
}
function parseCsfText(raw: string) {
  const t = raw.replace(/\u00A0/g, ' ')
  // RFC: 12 (moral) or 13 (fisica) alphanumeric
  const rfc = pick(t, /\bRFC\s*:?\s*([A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3})\b/i)
  const razon =
    pick(t, /Denominaci[oó]n\s*\/?\s*Raz[oó]n\s+Social\s*:?\s*([^\n]+?)(?=\s*(?:R[eé]gimen|Nombre|R\.F\.C|Fecha\b))/i) ||
    pick(t, /Nombre\s*\(s\)\s*:?\s*([^\n]+?)(?=\s*(?:Primer|Apellido|R\.F\.C|R[eé]gimen|Fecha))/i)
  const regimen = pick(t, /R[eé]gimen\s*:?\s*([^\n]+?)(?=\s*(?:Fecha|Estatus|$))/i)
  const cp = pick(t, /C[oó]digo\s+Postal\s*:?\s*(\d{5})/i)
  const fechaIni = pick(t, /Fecha\s+de\s+inicio\s+de\s+operaciones\s*:?\s*(\d{2}\/\d{2}\/\d{4})/i)
  const actividad = pick(t, /Actividad\s+Econ[oó]mica\s*[:\n]+\s*([^\n]+)/i)
  // Build domicilio from common fields
  const calle = pick(t, /Nombre\s+de\s+(?:la\s+)?[Vv]ialidad\s*:?\s*([^\n]+?)(?=\s*(?:N[uú]mero|Colonia|C[oó]digo))/i)
  const numExt = pick(t, /N[uú]mero\s+Exterior\s*:?\s*([^\n]+?)(?=\s*(?:N[uú]mero\s+Interior|Colonia|C[oó]digo))/i)
  const numInt = pick(t, /N[uú]mero\s+Interior\s*:?\s*([^\n]+?)(?=\s*(?:Colonia|C[oó]digo))/i)
  const colonia = pick(t, /(?:Nombre\s+de\s+(?:la\s+)?)?Colonia\s*:?\s*([^\n]+?)(?=\s*(?:Municipio|Delegaci[oó]n|C[oó]digo|Entidad))/i)
  const municipio = pick(t, /(?:Municipio|Delegaci[oó]n)\s*(?:\/Delegaci[oó]n)?\s*:?\s*([^\n]+?)(?=\s*(?:Entidad|C[oó]digo))/i)
  const entidad = pick(t, /Entidad\s+Federativa\s*:?\s*([^\n]+?)(?=\s*(?:Entre\b|C[oó]digo|Tel[eé]fono|$))/i)
  const domParts = [calle, numExt ? `#${numExt}` : null, numInt ? `Int. ${numInt}` : null, colonia ? `Col. ${colonia}` : null]
    .filter(Boolean).join(' ')
  // Tipo de persona: RFC 12 → moral, 13 → física
  const tipoPersona = rfc ? (rfc.length === 12 ? 'moral' : 'fisica') : null
  // Parse date dd/mm/yyyy → ISO
  let fechaIso: string | null = null
  if (fechaIni) {
    const [d, m, y] = fechaIni.split('/')
    if (d && m && y) fechaIso = `${y}-${m}-${d}`
  }
  return {
    csf_rfc: rfc,
    csf_razon_social: razon,
    csf_regimen_fiscal: regimen,
    csf_cp: cp,
    csf_domicilio: domParts || null,
    csf_actividad_economica: actividad,
    csf_fecha_inicio_operaciones: fechaIso,
    csf_tipo_persona: tipoPersona,
    _municipio: municipio,
    _entidad: entidad,
  }
}
async function extractPdfText(bytes: Uint8Array): Promise<string> {
  const pdf = await getDocumentProxy(bytes)
  const { text } = await extractText(pdf, { mergePages: true })
  return Array.isArray(text) ? text.join('\n') : String(text || '')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })

  let body: any
  try { body = await req.json() } catch { return json({ error: 'invalid_json' }, 400) }

  const { action, token } = body || {}
  if (!action || !token) return json({ error: 'missing_action_or_token' }, 400)

  // Public share for Cescemex: independent of client_token flow
  if (action === 'cescemex_docs') {
    try {
      const { data: reqRow } = await supabase
        .from('credit_requests')
        .select('id, folio, cescemex_share_expires_at, companies(name)')
        .eq('cescemex_share_token', String(token))
        .maybeSingle()
      if (!reqRow) return json({ error: 'invalid_or_expired_token' }, 401)
      const expiresAt = reqRow.cescemex_share_expires_at ? new Date(reqRow.cescemex_share_expires_at).getTime() : 0
      const nowMs = Date.now()
      if (!expiresAt || expiresAt <= nowMs) return json({ error: 'invalid_or_expired_token' }, 401)
      const remainingSec = Math.min(604800, Math.max(60, Math.floor((expiresAt - nowMs) / 1000)))
      const { data: docsRows } = await supabase
        .from('credit_request_docs')
        .select('id, nombre_archivo, url_archivo')
        .eq('credit_request_id', reqRow.id)
        .order('created_at', { ascending: true })
      const out: any[] = []
      for (const d of docsRows || []) {
        if (!d.url_archivo) continue
        const { data: signed } = await supabase.storage
          .from('credit-docs')
          .createSignedUrl(d.url_archivo, remainingSec)
        if (signed?.signedUrl) {
          out.push({ nombre_archivo: d.nombre_archivo || 'archivo', signed_url: signed.signedUrl })
        }
      }
      return json({
        company_name: (reqRow as any).companies?.name || '',
        folio: reqRow.folio || '',
        docs: out,
      })
    } catch (e: any) {
      console.error('cescemex_docs error', e)
      return json({ error: 'server_error' }, 500)
    }
  }

  const ctx = await resolveToken(String(token))
  if (!ctx) return json({ error: 'invalid_token' }, 401)

  // ---------------- Candado con contraseña ----------------
  const { data: lock } = await supabase
    .from('credit_requests')
    .select('folio, razon_social, portal_password_hash, portal_temp_password, portal_must_change, portal_failed_attempts, portal_locked_until, portal_password_changed_at, companies(name)')
    .eq('id', ctx.requestId)
    .maybeSingle()
  if (!lock) return json({ error: 'invalid_token' }, 401)

  const newSession = async (passwordOk: boolean) => {
    const { data } = await supabase.from('credit_portal_sessions')
      .insert({ credit_request_id: ctx.requestId, password_ok: passwordOk })
      .select('session_token').single()
    return data?.session_token as string
  }

  if (action === 'status') {
    return json({
      folio: lock.folio || '',
      razon_social: lock.razon_social || (lock as any).companies?.name || '',
    })
  }

  if (action === 'login') {
    const pwd = String(body.password || '').trim()
    if (!pwd || pwd.length > 128) return json({ error: 'Contraseña inválida' }, 400)
    if (lock.portal_locked_until && new Date(lock.portal_locked_until).getTime() > Date.now()) {
      return json({ error: 'Demasiados intentos. Intenta de nuevo en 15 minutos.' }, 429)
    }
    let ok = false
    let mustChange = false
    if (lock.portal_password_hash) ok = await verifyPassword(pwd, lock.portal_password_hash)
    if (!ok && lock.portal_must_change && lock.portal_temp_password) {
      ok = pwd.toUpperCase() === String(lock.portal_temp_password).toUpperCase()
      mustChange = ok
    }
    if (!ok) {
      const fails = (lock.portal_failed_attempts || 0) + 1
      await supabase.from('credit_requests').update({
        portal_failed_attempts: fails >= 5 ? 0 : fails,
        portal_locked_until: fails >= 5 ? new Date(Date.now() + 15 * 60_000).toISOString() : null,
      }).eq('id', ctx.requestId)
      return json({ error: 'Contraseña incorrecta' }, 401)
    }
    await supabase.from('credit_requests').update({ portal_failed_attempts: 0, portal_locked_until: null }).eq('id', ctx.requestId)
    const session = await newSession(!mustChange)
    return json({ session, must_change: mustChange })
  }

  // ---------------- Paso 0: Aviso de privacidad (solo bloquea al cliente en el portal) ----------------
  const avisoHash = await sha256Hex(AVISO_TEXTO)
  const { data: consent } = await supabase.from('credit_privacy_consents')
    .select('id, signed_at, firmante_nombre, aviso_version')
    .eq('credit_request_id', ctx.requestId).eq('aviso_version', AVISO_VERSION)
    .order('signed_at', { ascending: false }).limit(1).maybeSingle()

  if (action === 'privacy_status') {
    return json({ signed: !!consent, consent, version: AVISO_VERSION, texto: AVISO_TEXTO, hash: avisoHash })
  }

  if (action === 'privacy_sign') {
    if (consent) return json({ ok: true, consent })
    const nombre = String(body.nombre || '').trim().slice(0, 200)
    const puesto = String(body.puesto || '').trim().slice(0, 200)
    const email = String(body.email || '').trim().slice(0, 200)
    const trazo = String(body.firma || '')
    if (nombre.length < 3) return json({ error: 'Escribe tu nombre completo' }, 400)
    if (!body.acepta) return json({ error: 'Debes aceptar el aviso' }, 400)
    if (!trazo.startsWith('data:image/png;base64,') || trazo.length > 600_000) return json({ error: 'Firma inválida' }, 400)
    if (String(body.hash || '') !== avisoHash) return json({ error: 'El aviso cambió, recarga la página' }, 409)
    const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || req.headers.get('cf-connecting-ip') || req.headers.get('x-real-ip') || ''
    const ua = (req.headers.get('user-agent') || '').slice(0, 500)
    const signedAt = new Date().toISOString()
    const firmaHash = await sha256Hex(trazo)
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<ConstanciaConsentimiento version="1.0" xmlns="urn:lumaggs:credito:consentimiento">
  <Documento tipo="AvisoPrivacidadYConfidencialidad" version="${esc(AVISO_VERSION)}" algoritmo="SHA-256" hash="${avisoHash}"/>
  <Solicitud id="${ctx.requestId}" folio="${esc(lock.folio || '')}" razonSocial="${esc(lock.razon_social || (lock as any).companies?.name || '')}"/>
  <Firmante nombre="${esc(nombre)}" puesto="${esc(puesto)}" correo="${esc(email)}"/>
  <Firma tipo="FirmaElectronicaSimple" medio="TrazoAutografoDigital" hashTrazo="${firmaHash}"/>
  <Evidencias ip="${esc(ip)}" userAgent="${esc(ua)}" fechaHoraUTC="${signedAt}" aceptacionExpresa="true" sesionPortal="${esc(String(body.session || 'sin-sesion'))}"/>
  <TextoAviso><![CDATA[${AVISO_TEXTO}]]></TextoAviso>
</ConstanciaConsentimiento>`
    const evidenciaHash = await sha256Hex(xml)
    const { data: ins, error } = await supabase.from('credit_privacy_consents').insert({
      credit_request_id: ctx.requestId, aviso_version: AVISO_VERSION, aviso_hash: avisoHash,
      firmante_nombre: nombre, firmante_puesto: puesto || null, firmante_email: email || null,
      firma_trazo: trazo, ip, user_agent: ua, signed_at: signedAt, evidencia_xml: xml, evidencia_hash: evidenciaHash,
    }).select('id, signed_at, firmante_nombre, aviso_version').single()
    if (error) return json({ error: error.message }, 500)
    const { data: est } = await supabase.from('credit_requests').select('estado').eq('id', ctx.requestId).maybeSingle()
    if (est) await supabase.from('credit_request_history').insert({
      credit_request_id: ctx.requestId, estado_anterior: est.estado, estado_nuevo: est.estado,
      nota: `Aviso de privacidad y confidencialidad firmado electrónicamente por ${nombre} (IP ${ip || 'desconocida'}, ${signedAt}). Hash evidencia: ${evidenciaHash}`,
    })
    return json({ ok: true, consent: ins })
  }

  // Validar sesión para cualquier otra acción
  const sessionToken = String(body.session || '')
  if (!/^[0-9a-f-]{36}$/i.test(sessionToken)) return json({ error: 'auth_required' }, 401)
  const { data: sess } = await supabase.from('credit_portal_sessions')
    .select('password_ok, created_at, expires_at')
    .eq('session_token', sessionToken).eq('credit_request_id', ctx.requestId).maybeSingle()
  if (!sess || new Date(sess.expires_at).getTime() < Date.now()
    || new Date(sess.created_at).getTime() < new Date(lock.portal_password_changed_at).getTime() - 1000) {
    return json({ error: 'auth_required' }, 401)
  }

  if (action === 'change_password') {
    const np = String(body.new_password || '')
    if (np.length < 8 || np.length > 64 || !/[A-Za-z]/.test(np) || !/\d/.test(np) || !/^[A-Za-z0-9]+$/.test(np)) {
      return json({ error: 'La contraseña debe tener mínimo 8 caracteres, solo letras y números, con al menos una letra y un número.' }, 400)
    }
    const hash = await hashPassword(np)
    await supabase.from('credit_requests').update({
      portal_password_hash: hash, portal_temp_password: null, portal_must_change: false,
      portal_password_changed_at: new Date().toISOString(),
    }).eq('id', ctx.requestId)
    await new Promise((r) => setTimeout(r, 1100))
    const session = await newSession(true)
    return json({ session })
  }

  if (!sess.password_ok) return json({ error: 'must_change_password' }, 403)
  if (action === 'ping') return json({ ok: true })

  if (!consent) return json({ error: 'privacy_required' }, 403)

  try {
    if (action === 'get') {
      const [{ data: request }, { data: parties }, { data: docTypes }, { data: docs }, { data: paquetes }] = await Promise.all([
        supabase.from('credit_requests').select('*, companies(id, name, uso_cfdi, industrias)').eq('id', ctx.requestId).maybeSingle(),
        supabase.from('credit_request_parties').select('*').eq('credit_request_id', ctx.requestId),
        supabase.from('credit_doc_types').select('*').eq('is_active', true).order('sort_order'),
        supabase.from('credit_request_docs').select('*').eq('credit_request_id', ctx.requestId).eq('visibilidad', 'publica'),
        supabase.from('credito_docs_intake').select('id, nombre_archivo, created_at')
          .eq('credit_request_id', ctx.requestId)
          .eq('origen', 'paquete_cliente')
          .eq('estatus', 'pendiente')
          .order('created_at', { ascending: false }),
      ])
      const { data: completeness } = await supabase.rpc('credit_request_completeness', { req_id: ctx.requestId })
      const { data: industrias } = await supabase
        .from('industrias_catalog').select('clave, etiqueta').eq('is_active', true).order('ordering').order('etiqueta')
      if (request) for (const k of ['portal_password_hash','portal_temp_password','portal_failed_attempts','portal_locked_until']) delete (request as any)[k]
      return json({ request, parties: parties || [], docTypes: docTypes || [], docs: docs || [], paquetes: paquetes || [], completeness, industrias: industrias || [], ctx })
    }

    if (action === 'update_form') {
      const updates: Record<string, any> = {}
      for (const k of FORM_FIELDS) if (k in (body.fields || {})) updates[k] = body.fields[k]
      if (Object.keys(updates).length === 0) return json({ ok: true })
      const { error } = await supabase.from('credit_requests').update(updates).eq('id', ctx.requestId)
      if (error) return json({ error: error.message }, 500)
      // mark state as llenando if still in earlier stage
      await supabase.from('credit_requests')
        .update({ estado: 'llenando_formulario' })
        .eq('id', ctx.requestId)
        .in('estado', ['borrador', 'portal_enviado'])
      return json({ ok: true })
    }

    if (action === 'update_company') {
      const { data: req } = await supabase
        .from('credit_requests').select('company_id').eq('id', ctx.requestId).maybeSingle()
      if (!req?.company_id) return json({ error: 'no_company' }, 400)
      const updates: Record<string, any> = {}
      if ('uso_cfdi' in (body.fields || {})) updates.uso_cfdi = body.fields.uso_cfdi || null
      if ('industrias' in (body.fields || {})) updates.industrias = body.fields.industrias || []
      if (Object.keys(updates).length === 0) return json({ ok: true })
      const { error } = await supabase.from('companies').update(updates).eq('id', req.company_id)
      if (error) return json({ error: error.message }, 500)
      return json({ ok: true })
    }

    if (action === 'sign') {
      const map = SIGN_MAP[String(body.tipo || '')]
      const nombre = String(body.nombre || '').trim()
      if (!map || !nombre) return json({ error: 'invalid_sign' }, 400)
      const updates: Record<string, any> = {
        [map.fechaCol]: new Date().toISOString(),
        [map.nombreCol]: nombre,
      }
      const { error } = await supabase.from('credit_requests').update(updates).eq('id', ctx.requestId)
      if (error) return json({ error: error.message }, 500)
      return json({ ok: true })
    }

    if (action === 'upload_firma') {
      const tipo = String(body.tipo || '')
      const map = SIGN_MAP[tipo]
      if (!map) return json({ error: 'invalid_firma_key' }, 400)
      const nombre = String(body.nombre || '').trim()
      if (!nombre) return json({ error: 'missing_nombre' }, 400)
      const filename = String(body.filename || 'firma.pdf').replace(/[^\w.\-]+/g, '_')
      const mime = String(body.mime || 'application/pdf')
      const b64 = String(body.file_b64 || '')
      if (!b64) return json({ error: 'missing_file' }, 400)
      const bytes = b64ToBytes(b64)
      if (bytes.length > 15 * 1024 * 1024) return json({ error: 'file_too_large' }, 400)
      const path = `${ctx.requestId}/${tipo}_${Date.now()}_${filename}`
      const { error: upErr } = await supabase.storage.from('credit-docs').upload(path, bytes, { contentType: mime, upsert: false })
      if (upErr) return json({ error: upErr.message }, 500)
      const { data: docRow, error: insErr } = await supabase.from('credit_request_docs').insert({
        credit_request_id: ctx.requestId,
        doc_type_id: null,
        party_id: ctx.partyId,
        url_archivo: path,
        nombre_archivo: filename,
        tipo_archivo: mime,
        estado: 'recibido',
        visibilidad: 'publica',
        subido_por_cliente: true,
        metadata: { firma_key: tipo, firma_nombre: nombre },
      }).select('id').single()
      if (insErr || !docRow) return json({ error: insErr?.message || 'insert_error' }, 500)
      const docIdCol = `${map.fechaCol.replace('_fecha', '')}_doc_id`
      const updates: Record<string, any> = {
        [map.fechaCol]: new Date().toISOString(),
        [map.nombreCol]: nombre,
        [docIdCol]: docRow.id,
      }
      const { error: updErr } = await supabase.from('credit_requests').update(updates).eq('id', ctx.requestId)
      if (updErr) return json({ error: updErr.message }, 500)
      return json({ ok: true, doc_id: docRow.id, path })
    }

    if (action === 'upload_doc') {
      const docTypeId = body.doc_type_id || null
      const filename = String(body.filename || 'archivo.pdf').replace(/[^\w.\-]+/g, '_')
      const mime = String(body.mime || 'application/octet-stream')
      const b64 = String(body.file_b64 || '')
      if (!b64) return json({ error: 'missing_file' }, 400)
      const bytes = b64ToBytes(b64)
      if (bytes.length > 15 * 1024 * 1024) return json({ error: 'file_too_large' }, 400)
      const path = `${ctx.requestId}/${crypto.randomUUID()}_${filename}`
      const { error: upErr } = await supabase.storage.from('credit-docs').upload(path, bytes, { contentType: mime, upsert: false })
      if (upErr) return json({ error: upErr.message }, 500)
      const { error: insErr } = await supabase.from('credit_request_docs').insert({
        credit_request_id: ctx.requestId,
        doc_type_id: docTypeId,
        party_id: ctx.partyId,
        nombre_personalizado: body.nombre_personalizado || null,
        url_archivo: path,
        nombre_archivo: filename,
        tipo_archivo: mime,
        estado: 'recibido',
        visibilidad: 'publica',
        subido_por_cliente: true,
      })
      if (insErr) return json({ error: insErr.message }, 500)
      return json({ ok: true, path })
    }

    if (action === 'upload_paquete') {
      const filename = String(body.filename || 'expediente.pdf').replace(/[^\w.\-]+/g, '_')
      const mime = String(body.mime || '')
      const isPdf = mime === 'application/pdf' || /\.pdf$/i.test(filename)
      if (!isPdf) return json({ error: 'solo_pdf' }, 400)
      const b64 = String(body.file_b64 || '')
      if (!b64) return json({ error: 'missing_file' }, 400)
      const bytes = b64ToBytes(b64)
      if (bytes.length > 15 * 1024 * 1024) return json({ error: 'file_too_large' }, 400)
      const path = `${ctx.requestId}/paquetes/${crypto.randomUUID()}_${filename}`
      const { error: upErr } = await supabase.storage.from('credit-docs').upload(path, bytes, { contentType: 'application/pdf', upsert: false })
      if (upErr) return json({ error: upErr.message }, 500)
      const { error: insErr } = await supabase.from('credito_docs_intake').insert({
        credit_request_id: ctx.requestId,
        storage_path: path,
        nombre_archivo: filename,
        mime_type: 'application/pdf',
        origen: 'paquete_cliente',
        estatus: 'pendiente',
      })
      if (insErr) return json({ error: insErr.message }, 500)
      return json({ ok: true })
    }

    if (action === 'delete_doc') {
      const { data: doc } = await supabase.from('credit_request_docs').select('*').eq('id', body.doc_id).maybeSingle()
      if (!doc || doc.credit_request_id !== ctx.requestId || !doc.subido_por_cliente) {
        return json({ error: 'not_allowed' }, 403)
      }
      if (doc.url_archivo) await supabase.storage.from('credit-docs').remove([doc.url_archivo])
      await supabase.from('credit_request_docs').delete().eq('id', doc.id)
      return json({ ok: true })
    }

    if (action === 'signed_url') {
      const docId = body.doc_id
      const { data: doc } = await supabase.from('credit_request_docs').select('url_archivo, visibilidad, credit_request_id').eq('id', docId).maybeSingle()
      if (!doc || doc.credit_request_id !== ctx.requestId || doc.visibilidad !== 'publica' || !doc.url_archivo) {
        return json({ error: 'not_found' }, 404)
      }
      const { data: signed, error } = await supabase.storage.from('credit-docs').createSignedUrl(doc.url_archivo, 600)
      if (error || !signed) return json({ error: error?.message || 'sign_error' }, 500)
      return json({ url: signed.signedUrl })
    }

    // Formato en blanco: el bucket es privado; solo se entrega con sesión válida del portal.
    if (action === 'formato_blanco') {
      const { data: files, error: lErr } = await supabase.storage.from('credito-formatos').list('', { limit: 50 })
      if (lErr) return json({ error: 'list_error' }, 500)
      const f = (files || [])
        .filter((o) => o.name.startsWith('formato-solicitud-credito'))
        .sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')))[0]
      if (!f) return json({ error: 'not_found' }, 404)
      const ext = f.name.split('.').pop()
      const { data: signed, error } = await supabase.storage.from('credito-formatos')
        .createSignedUrl(f.name, 600, { download: `Solicitud_de_Credito_formato.${ext}` })
      if (error || !signed) return json({ error: 'sign_error' }, 500)
      return json({ url: signed.signedUrl })
    }

    if (action === 'notify_ejecutivo') {
      const nota = String(body.mensaje || '').slice(0, 1000)
      const { data: r } = await supabase.from('credit_requests')
        .select('id, folio, estado, created_by, razon_social, client_nombre_contacto, companies(name)').eq('id', ctx.requestId).maybeSingle()
      if (!r) return json({ error: 'not_found' }, 404)
      const { data: resp } = await supabase.from('credit_request_responsables').select('user_id').eq('credit_request_id', r.id)
      const ids = Array.from(new Set([r.created_by, ...(resp || []).map((x: any) => x.user_id)].filter(Boolean)))
      const { data: profs } = ids.length ? await supabase.from('profiles').select('email').in('id', ids) : { data: [] as any[] }
      const emails = Array.from(new Set((profs || []).map((p: any) => p.email).filter(Boolean)))
      const empresa = r.razon_social || (r as any).companies?.name || ''
      const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
      const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#222">
        <p>El cliente <b>${esc(empresa)}</b> indicó que terminó de llenar y firmar su solicitud de crédito <b>${esc(r.folio || '')}</b>.</p>
        ${r.client_nombre_contacto ? `<p>Contacto: ${esc(r.client_nombre_contacto)}</p>` : ''}
        ${nota ? `<p>Mensaje del cliente:<br/>${esc(nota).replace(/\n/g, '<br/>')}</p>` : ''}
        <p>Revisa la solicitud en el portal: https://portal.lumaggs.com.mx/credito/${r.id}</p></div>`
      for (const e of emails) {
        await supabase.functions.invoke('send-transactional-email', { body: {
          templateName: 'raw-html', recipientEmail: e,
          subjectOverride: `Solicitud de crédito lista para revisión ${r.folio || ''}`.trim(),
          htmlOverride: html, idempotencyKey: `credito-notify-${r.id}-${e}-${Date.now()}`,
        } }).catch((err) => console.error('notify email', err))
      }
      await supabase.from('credit_request_history').insert({
        credit_request_id: r.id, estado_anterior: r.estado, estado_nuevo: r.estado,
        nota: `El cliente notificó al ejecutivo que terminó la solicitud${nota ? ': ' + nota : ''}`,
      })
      return json({ ok: true, enviados: emails.length })
    }

    if (action === 'print_data') {
      const keysRaw = Array.isArray(body.keys) ? body.keys : []
      const keys: string[] = keysRaw.map((k: any) => String(k))
      const tplKeys = Array.from(new Set(keys.map((k) => k.startsWith('solicitud-') ? 'solicitud' : k)))
      const [{ data: request }, { data: templates }] = await Promise.all([
        supabase.from('credit_requests').select('*, companies(*)').eq('id', ctx.requestId).maybeSingle(),
        tplKeys.length > 0
          ? supabase.from('credit_doc_templates').select('*').in('key', tplKeys).eq('activo', true)
          : Promise.resolve({ data: [] } as any),
      ])
      if (!request) return json({ error: 'not_found' }, 404)
      if (keys.some((k) => k === 'solicitud' || k.startsWith('solicitud-'))) {
        const r: any = request
        const has = (v: any) => v !== null && v !== undefined && String(v).trim() !== ''
        const arr = (v: any) => (Array.isArray(v) ? v : [])
        const f: string[] = []
        if (!has(r.razon_social)) f.push('razón social')
        if (!has(r.rfc)) f.push('RFC')
        if (!has(r.antiguedad)) f.push('antigüedad')
        if (!(Number(r.dias_credito) > 0)) f.push('días de crédito')
        if (!has(r.telefono)) f.push('teléfono')
        if (!has(r.correo_contacto)) f.push('correo de contacto')
        if (!has(r.domicilio_fiscal)) f.push('domicilio fiscal')
        if (!has(r.domicilio_comercial)) f.push('domicilio comercial')
        if (!has(r.giro_comercial)) f.push('giro comercial')
        if (!has(r.rep_legal_nombre)) f.push('nombre del representante legal')
        if (!has(r.rep_legal_rfc)) f.push('RFC del representante legal')
        if (arr(r.referencias_comerciales).length < 2) f.push('al menos 2 referencias comerciales')
        if ((r.aval_es_distinto ?? true) && !has(r.aval_nombre)) f.push('datos del aval')
        if (arr(r.datos_bancarios).length < 1) f.push('al menos 1 cuenta bancaria')
        if (f.length > 0) return json({ error: `La solicitud aún no está completa y no puede imprimirse. Falta: ${f.join(', ')}. Si prefiere llenarla a mano, use "Descargar formato en blanco".` })
      }
      for (const k of ['portal_password_hash','portal_temp_password','portal_failed_attempts','portal_locked_until']) delete (request as any)[k]
      return json({ request, templates: templates || [] })
    }

    if (action === 'parse_csf') {
      const filename = String(body.filename || 'csf.pdf').replace(/[^\w.\-]+/g, '_')
      const mime = String(body.mime || 'application/pdf')
      const b64 = String(body.file_b64 || '')
      if (!b64) return json({ error: 'missing_file' }, 400)
      const bytes = b64ToBytes(b64)
      if (bytes.length > 15 * 1024 * 1024) return json({ error: 'file_too_large' }, 400)
      let parsed: any
      try {
        const text = await extractPdfText(bytes)
        parsed = parseCsfText(text)
      } catch (e: any) {
        return json({ error: 'pdf_parse_failed', detail: e?.message }, 400)
      }
      if (!parsed.csf_rfc) return json({ error: 'csf_no_rfc', parsed }, 400)
      // Upload original PDF for audit
      const path = `${ctx.requestId}/${crypto.randomUUID()}_${filename}`
      const { error: upErr } = await supabase.storage.from('credit-docs')
        .upload(path, bytes, { contentType: mime, upsert: false })
      if (upErr) return json({ error: upErr.message }, 500)
      await supabase.from('credit_request_docs').insert({
        credit_request_id: ctx.requestId,
        doc_type_id: null,
        party_id: ctx.partyId,
        nombre_personalizado: 'Constancia de Situación Fiscal (autocompletada)',
        url_archivo: path,
        nombre_archivo: filename,
        tipo_archivo: mime,
        estado: 'recibido',
        visibilidad: 'publica',
        subido_por_cliente: true,
      })
      // Save CSF fields + autocompletar campos vacíos de la solicitud
      const { data: cur } = await supabase.from('credit_requests')
        .select('rfc,razon_social,domicilio_fiscal,ciudad_fiscal,estado_fiscal')
        .eq('id', ctx.requestId).maybeSingle()
      const updates: Record<string, any> = {
        csf_rfc: parsed.csf_rfc,
        csf_razon_social: parsed.csf_razon_social,
        csf_regimen_fiscal: parsed.csf_regimen_fiscal,
        csf_cp: parsed.csf_cp,
        csf_domicilio: parsed.csf_domicilio,
        csf_actividad_economica: parsed.csf_actividad_economica,
        csf_fecha_inicio_operaciones: parsed.csf_fecha_inicio_operaciones,
        csf_tipo_persona: parsed.csf_tipo_persona,
        csf_parseado: true,
      }
      if (cur && !cur.rfc && parsed.csf_rfc) updates.rfc = parsed.csf_rfc
      if (cur && !cur.razon_social && parsed.csf_razon_social) updates.razon_social = parsed.csf_razon_social
      if (cur && !cur.domicilio_fiscal && parsed.csf_domicilio) updates.domicilio_fiscal = parsed.csf_domicilio
      if (cur && !cur.ciudad_fiscal && parsed._municipio) updates.ciudad_fiscal = parsed._municipio
      if (cur && !cur.estado_fiscal && parsed._entidad) updates.estado_fiscal = parsed._entidad
      const { error: updErr } = await supabase.from('credit_requests').update(updates).eq('id', ctx.requestId)
      if (updErr) return json({ error: updErr.message }, 500)
      return json({ ok: true, parsed })
    }

    return json({ error: 'unknown_action' }, 400)
  } catch (e: any) {
    console.error('credito-portal error', e)
    return json({ error: e?.message || 'server_error' }, 500)
  }
})
