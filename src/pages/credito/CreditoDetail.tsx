import { relacionAvalMismaPersona, DIAS_CREDITO_DEFAULT } from "@/lib/creditoSolicitud";
import { descargarFormatoBlanco } from "@/lib/creditoFormatoBlanco";
import { useEffect, useMemo, useState } from "react";
import { useParams, Navigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { BackButton } from "@/components/BackButton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Loader2, Save, Send, FileUp, Plus, Trash2, Check, X, Copy, ExternalLink, MessageSquare, History, FileCheck, ShieldCheck, Pencil, FileText, IdCard, Home, ScrollText, Camera, MapPin, Landmark, BookOpen, Receipt, Building2, Paperclip, Wand2, Sparkles, AlertTriangle, CalendarClock, Briefcase, Phone, Mail, ChevronDown, ChevronUp, HelpCircle, Printer, Upload, PenSquare, Files, Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";
import { format } from "date-fns";
import { CREDITO_ESTADO_LABEL, CREDITO_ESTADO_COLOR, CREDITO_TIPO_LABEL, CREDITO_ESTADO_OPTIONS, CREDITO_TIPO_OPTIONS, CREDITO_FIRMAS, CREDITO_TIPO_PERSONA_OPTIONS } from "@/lib/credito";
import { AddressAutocompleteInput, emptyAddress, type AddressValue } from "@/components/AddressAutocompleteInput";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Badge } from "@/components/ui/badge";
import { useIndustriasCatalog } from "@/hooks/useIndustriasCatalog";
import { ContactFormDialog } from "@/components/ContactFormDialog";
import { CompanyFormDialog } from "@/components/CompanyFormDialog";
import { USO_CFDI_OPTS } from "@/components/CompanyFormDialog";
import { SendCreditoLinkDialog } from "@/components/credito/SendCreditoLinkDialog";
import { EnviarCescemexDialog } from "@/components/credito/EnviarCescemexDialog";
import { CreditoResponsablesPanel } from "@/components/credito/CreditoResponsablesPanel";
import { CreditoPaquetePanel } from "@/components/credito/CreditoPaquetePanel";

// Bandera temporal para ocultar visualmente las secciones de
// Beneficiario Controlador (LFPIORPI) sin eliminar el código.
const SHOW_BENEFICIARIO_CONTROLADOR = false;

type Req = any;

const DOC_PALETTE: Record<string, { icon: any; bg: string; border: string; iconBg: string; iconColor: string; btn: string }> = {
  "Constancia de Situación Fiscal (CSF)": { icon: FileText, bg: "bg-gradient-to-br from-blue-50 to-sky-50", border: "border-blue-200", iconBg: "bg-blue-100", iconColor: "text-blue-700", btn: "border-blue-300 text-blue-700 hover:bg-blue-100" },
  "Opinión de Cumplimiento SAT (32-D)": { icon: FileCheck, bg: "bg-gradient-to-br from-emerald-50 to-teal-50", border: "border-emerald-200", iconBg: "bg-emerald-100", iconColor: "text-emerald-700", btn: "border-emerald-300 text-emerald-700 hover:bg-emerald-100" },
  "Identificación oficial": { icon: IdCard, bg: "bg-gradient-to-br from-violet-50 to-purple-50", border: "border-violet-200", iconBg: "bg-violet-100", iconColor: "text-violet-700", btn: "border-violet-300 text-violet-700 hover:bg-violet-100" },
  "Comprobante de domicilio": { icon: Home, bg: "bg-gradient-to-br from-amber-50 to-yellow-50", border: "border-amber-200", iconBg: "bg-amber-100", iconColor: "text-amber-700", btn: "border-amber-300 text-amber-700 hover:bg-amber-100" },
  "Acta Constitutiva": { icon: ScrollText, bg: "bg-gradient-to-br from-indigo-50 to-blue-50", border: "border-indigo-200", iconBg: "bg-indigo-100", iconColor: "text-indigo-700", btn: "border-indigo-300 text-indigo-700 hover:bg-indigo-100" },
  "Poder del Representante Legal": { icon: BookOpen, bg: "bg-gradient-to-br from-rose-50 to-pink-50", border: "border-rose-200", iconBg: "bg-rose-100", iconColor: "text-rose-700", btn: "border-rose-300 text-rose-700 hover:bg-rose-100" },
  "Fotos del negocio": { icon: Camera, bg: "bg-gradient-to-br from-cyan-50 to-sky-50", border: "border-cyan-200", iconBg: "bg-cyan-100", iconColor: "text-cyan-700", btn: "border-cyan-300 text-cyan-700 hover:bg-cyan-100" },
  "Croquis Google Maps": { icon: MapPin, bg: "bg-gradient-to-br from-lime-50 to-green-50", border: "border-lime-200", iconBg: "bg-lime-100", iconColor: "text-lime-700", btn: "border-lime-300 text-lime-700 hover:bg-lime-100" },
  "Estado de cuenta bancario": { icon: Receipt, bg: "bg-gradient-to-br from-orange-50 to-amber-50", border: "border-orange-200", iconBg: "bg-orange-100", iconColor: "text-orange-700", btn: "border-orange-300 text-orange-700 hover:bg-orange-100" },
  "Registro Público de la Propiedad": { icon: Landmark, bg: "bg-gradient-to-br from-slate-50 to-gray-50", border: "border-slate-300", iconBg: "bg-slate-200", iconColor: "text-slate-700", btn: "border-slate-300 text-slate-700 hover:bg-slate-100" },
  __default: { icon: Building2, bg: "bg-gradient-to-br from-neutral-50 to-stone-50", border: "border-neutral-200", iconBg: "bg-neutral-100", iconColor: "text-neutral-700", btn: "border-neutral-300 text-neutral-700 hover:bg-neutral-100" },
};

function SecMark({ ok }: { ok: boolean }) {
  return ok ? (
    <Check className="h-3 w-3 text-emerald-600" />
  ) : (
    <span className="text-[9px] font-medium text-amber-600 whitespace-nowrap">Falta info</span>
  );
}

function Section({ title, children, complete }: { title: string; children: React.ReactNode; complete?: boolean }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <p className="text-[11px] uppercase tracking-wide font-medium text-muted-foreground">{title}</p>
        {complete === true && (
          <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-1.5 py-0.5">
            <Check className="h-2.5 w-2.5" />Completo
          </span>
        )}
        {complete === false && (
          <span className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-1.5 py-0.5">
            Falta información
          </span>
        )}
      </div>
      <div className="grid sm:grid-cols-2 gap-3">{children}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function BcStepHeader({ open, title, badge }: { open: boolean; title: string; badge: { label: string; variant: "pending" | "ok" | "muted" } }) {
  const badgeCls =
    badge.variant === "ok"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : badge.variant === "pending"
      ? "bg-amber-50 text-amber-700 border-amber-200"
      : "bg-slate-100 text-slate-600 border-slate-200";
  return (
    <div className="flex items-center justify-between w-full gap-3 px-3 py-2.5 rounded-md hover:bg-muted/50 transition-colors cursor-pointer">
      <div className="flex items-center gap-2 min-w-0">
        <ChevronDown className={`h-4 w-4 text-muted-foreground shrink-0 transition-transform duration-200 ${open ? "rotate-0" : "-rotate-90"}`} />
        <span className="text-sm font-medium truncate">{title}</span>
      </div>
      <span className={`text-[11px] px-2 py-0.5 rounded-full border ${badgeCls} shrink-0`}>{badge.label}</span>
    </div>
  );
}

function BeneficiarioControladorSteps({
  form,
  set,
  creditId,
  onSavedBc,
  onOpenInfo,
  uploadDoc,
  openDoc,
  docs,
}: {
  form: any;
  set: (k: string, v: any) => void;
  creditId: string;
  onSavedBc: () => void;
  onOpenInfo: () => void;
  uploadDoc: (file: File, docTypeId: string | null, displayName?: string, extra?: any) => Promise<void>;
  openDoc: (path: string) => void;
  docs: any[];
}) {
  const bcExiste: boolean | null =
    form.lfpiorpi_beneficiario_controlador == null ? null : !!form.lfpiorpi_beneficiario_controlador;
  const bcConfirmado = !!form.bc_confirmacion_no_existe;
  const rlIsBc: boolean | null =
    form.bc_es_representante_legal == null ? null : !!form.bc_es_representante_legal;
  const bcTipo: "fisica" | "moral" | null =
    form.bc_tipo_persona === "fisica" || form.bc_tipo_persona === "moral" ? form.bc_tipo_persona : null;
  const bcData: any = form.bc_data && typeof form.bc_data === "object" ? form.bc_data : {};
  const setBc = (k: string, v: any) => set("bc_data", { ...bcData, [k]: v });

  // Default-open Paso 1 cuando es indeterminado.
  const [step1Open, setStep1Open] = useState<boolean>(bcExiste === null);
  const [step2Open, setStep2Open] = useState<boolean>(bcExiste === true && rlIsBc === null);
  const [step3Open, setStep3Open] = useState<boolean>(bcExiste === true && rlIsBc === false);
  const [savingBc, setSavingBc] = useState(false);

  // Sincroniza estado de apertura cuando cambian los datos cargados.
  useEffect(() => {
    setStep1Open(bcExiste === null);
  }, [bcExiste]);
  useEffect(() => {
    if (bcExiste === true) setStep2Open(rlIsBc === null);
    else setStep2Open(false);
  }, [bcExiste, rlIsBc]);
  useEffect(() => {
    setStep3Open(bcExiste === true && rlIsBc === false);
  }, [bcExiste, rlIsBc]);

  const step1Badge = useMemo(() => {
    if (bcExiste === null) return { label: "Pendiente", variant: "pending" as const };
    if (bcExiste === false) {
      return bcConfirmado
        ? { label: "No aplica", variant: "muted" as const }
        : { label: "No existe", variant: "pending" as const };
    }
    return { label: "Sí existe", variant: "ok" as const };
  }, [bcExiste, bcConfirmado]);

  const step2Badge = useMemo(() => {
    if (rlIsBc === null) return { label: "Pendiente", variant: "pending" as const };
    return rlIsBc
      ? { label: "Es el Representante Legal", variant: "ok" as const }
      : { label: "Es otra persona", variant: "ok" as const };
  }, [rlIsBc]);

  const step3Badge = useMemo(() => {
    if (bcTipo === null) return { label: "Pendiente", variant: "pending" as const };
    return { label: bcTipo === "fisica" ? "Persona física" : "Persona moral", variant: "ok" as const };
  }, [bcTipo]);

  const setExiste = (v: boolean) => {
    set("lfpiorpi_beneficiario_controlador", v);
    if (!v) {
      set("bc_es_representante_legal", null);
    } else {
      set("bc_confirmacion_no_existe", false);
    }
  };

  const saveNoExiste = async () => {
    setSavingBc(true);
    const { error } = await supabase
      .from("credit_requests")
      .update({
        lfpiorpi_beneficiario_controlador: false,
        bc_confirmacion_no_existe: true,
        bc_es_representante_legal: null,
      })
      .eq("id", creditId);
    setSavingBc(false);
    if (error) { toast.error("No se pudo guardar: " + error.message); return; }
    toast.success("Guardado: no existe Beneficiario Controlador");
    set("bc_confirmacion_no_existe", true);
    setStep1Open(false);
    onSavedBc();
  };

  const setRlIsBc = (v: boolean) => {
    set("bc_es_representante_legal", v);
    // Auto-colapsa Paso 2 al elegir; Paso 3 (no implementado en este alcance) tomará el foco.
    setStep2Open(false);
  };

  // BC oculto temporalmente sin eliminar código.
  if (!SHOW_BENEFICIARIO_CONTROLADOR) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center" style={{ gap: "3mm" }}>
        <p className="text-[11px] uppercase tracking-wide font-medium text-muted-foreground">
          Beneficiario Controlador
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 text-[11px] gap-1 border-violet-300 text-violet-700 hover:bg-violet-50"
          onClick={onOpenInfo}
        >
          <HelpCircle className="h-3.5 w-3.5" />
          Conoce más
        </Button>
      </div>

      {/* Paso 1 */}
      <Collapsible open={step1Open} onOpenChange={setStep1Open} className="rounded-lg border bg-card transition-all duration-200">
        <CollapsibleTrigger asChild>
          <button type="button" className="w-full text-left">
            <BcStepHeader open={step1Open} title="Beneficiario Controlador" badge={step1Badge} />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent className="transition-all duration-200 data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
          <div className="px-3 pb-3 pt-1 space-y-3 border-t">
            <p className="text-xs text-muted-foreground">
              Conforme al Art. 18 de la Ley de Beneficiario Controlador es necesario identificar si existe un Beneficiario Controlador en esta operación.
            </p>
            <RadioGroup
              value={bcExiste === null ? "" : bcExiste ? "si" : "no"}
              onValueChange={(v) => setExiste(v === "si")}
              className="gap-2"
            >
              <label
                htmlFor="bc-existe-si"
                className={`flex items-start gap-3 rounded-md border p-3 cursor-pointer hover:bg-muted/40 transition-colors ${bcExiste === true ? "border-violet-300 bg-violet-50/40" : ""}`}
              >
                <RadioGroupItem value="si" id="bc-existe-si" className="mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">Sí existe</p>
                  <p className="text-xs text-muted-foreground">Hay una persona física o persona moral que controla o se beneficia de esta operación</p>
                </div>
              </label>
              <label
                htmlFor="bc-existe-no"
                className={`flex items-start gap-3 rounded-md border p-3 cursor-pointer hover:bg-muted/40 transition-colors ${bcExiste === false ? "border-violet-300 bg-violet-50/40" : ""}`}
              >
                <RadioGroupItem value="no" id="bc-existe-no" className="mt-0.5" />
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">No existe</p>
                  <p className="text-xs text-muted-foreground">La operación no tiene Beneficiario Controlador identificable</p>
                </div>
              </label>
            </RadioGroup>

            {bcExiste === false && (
              <div className="rounded-md border bg-muted/30 p-3 space-y-3">
                <label className="flex items-start gap-2 cursor-pointer">
                  <Checkbox
                    id="bc-confirma"
                    checked={bcConfirmado}
                    onCheckedChange={(v) => set("bc_confirmacion_no_existe", !!v)}
                    className="mt-0.5"
                  />
                  <span className="text-xs">
                    Confirmo bajo protesta de decir verdad que no existe Beneficiario Controlador
                  </span>
                </label>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    disabled={!bcConfirmado || savingBc}
                    onClick={saveNoExiste}
                  >
                    {savingBc ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Save className="h-3.5 w-3.5 mr-1.5" />}
                    Guardar
                  </Button>
                </div>
              </div>
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>

      {/* Paso 2 */}
      {bcExiste === true && (
        <Collapsible open={step2Open} onOpenChange={setStep2Open} className="rounded-lg border bg-card transition-all duration-200">
          <CollapsibleTrigger asChild>
            <button type="button" className="w-full text-left">
              <BcStepHeader open={step2Open} title="Representante Legal como BC" badge={step2Badge} />
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent className="transition-all duration-200 data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
            <div className="px-3 pb-3 pt-1 space-y-3 border-t">
              <p className="text-xs text-muted-foreground">
                ¿El Representante Legal de la solicitud es también el Beneficiario Controlador?
              </p>
              <div className="rounded-md border bg-muted/40 px-3 py-2 text-xs">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground mb-1">Representante Legal</p>
                <p className="truncate">
                  {[form.rep_legal_nombre || "—", form.rep_legal_rfc || "—", form.rep_legal_curp || "—"].join(" · ")}
                </p>
              </div>
              <RadioGroup
                value={rlIsBc === null ? "" : rlIsBc ? "si" : "no"}
                onValueChange={(v) => setRlIsBc(v === "si")}
                className="gap-2"
              >
                <label
                  htmlFor="bc-rl-si"
                  className={`flex items-start gap-3 rounded-md border p-3 cursor-pointer hover:bg-muted/40 transition-colors ${rlIsBc === true ? "border-violet-300 bg-violet-50/40" : ""}`}
                >
                  <RadioGroupItem value="si" id="bc-rl-si" className="mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium">Sí, es el mismo</p>
                    <p className="text-xs text-muted-foreground">Se usarán sus datos para prellenar el formulario</p>
                  </div>
                </label>
                <label
                  htmlFor="bc-rl-no"
                  className={`flex items-start gap-3 rounded-md border p-3 cursor-pointer hover:bg-muted/40 transition-colors ${rlIsBc === false ? "border-violet-300 bg-violet-50/40" : ""}`}
                >
                  <RadioGroupItem value="no" id="bc-rl-no" className="mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium">No, es otra persona o empresa</p>
                    <p className="text-xs text-muted-foreground">Se llenará el formulario con datos distintos</p>
                  </div>
                </label>
              </RadioGroup>
            </div>
          </CollapsibleContent>
        </Collapsible>
      )}

      {/* Paso 3 - Datos del BC (cuando es otra persona/empresa) */}
      {bcExiste === true && rlIsBc === false && (
        <Collapsible open={step3Open} onOpenChange={setStep3Open} className="rounded-lg border bg-card transition-all duration-200">
          <CollapsibleTrigger asChild>
            <button type="button" className="w-full text-left">
              <BcStepHeader open={step3Open} title="Datos del Beneficiario Controlador" badge={step3Badge} />
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent className="transition-all duration-200 data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
            <div className="px-3 pb-3 pt-1 space-y-4 border-t">
              <p className="text-[11px] uppercase tracking-wide font-medium text-muted-foreground">
                Tipo de Beneficiario Controlador
              </p>
              <RadioGroup
                value={bcTipo ?? ""}
                onValueChange={(v) => set("bc_tipo_persona", v)}
                className="grid sm:grid-cols-2 gap-2"
              >
                <label
                  htmlFor="bc-tipo-fisica"
                  className={`flex items-start gap-3 rounded-md border p-3 cursor-pointer hover:bg-muted/40 transition-colors ${bcTipo === "fisica" ? "border-violet-300 bg-violet-50/40" : ""}`}
                >
                  <RadioGroupItem value="fisica" id="bc-tipo-fisica" className="mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium">Persona física</p>
                    <p className="text-xs text-muted-foreground">Individuo (Anexo 3)</p>
                  </div>
                </label>
                <label
                  htmlFor="bc-tipo-moral"
                  className={`flex items-start gap-3 rounded-md border p-3 cursor-pointer hover:bg-muted/40 transition-colors ${bcTipo === "moral" ? "border-violet-300 bg-violet-50/40" : ""}`}
                >
                  <RadioGroupItem value="moral" id="bc-tipo-moral" className="mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium">Persona moral</p>
                    <p className="text-xs text-muted-foreground">Empresa / entidad (Anexo 4)</p>
                  </div>
                </label>
              </RadioGroup>

              {bcTipo === "fisica" && (
                <BcPersonaFisicaForm
                  bcData={bcData}
                  setBc={setBc}
                  uploadDoc={uploadDoc}
                  openDoc={openDoc}
                  docs={docs}
                  creditId={creditId}
                />
              )}
              {bcTipo === "moral" && (
                <BcPersonaMoralForm
                  bcData={bcData}
                  setBc={setBc}
                  uploadDoc={uploadDoc}
                  openDoc={openDoc}
                  docs={docs}
                  creditId={creditId}
                />
              )}
            </div>
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
}

function BcField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function BcDomicilioField({ bcData, setBc, label }: { bcData: any; setBc: (k: string, v: any) => void; label: string }) {
  const value = {
    direccion_completa: bcData?.domicilio || "",
    latitud: bcData?.domicilio_lat ?? null,
    longitud: bcData?.domicilio_lng ?? null,
    ciudad: bcData?.domicilio_ciudad ?? null,
    estado: bcData?.domicilio_estado ?? null,
    pais: bcData?.domicilio_pais ?? null,
    codigo_postal: bcData?.domicilio_cp ?? null,
    codigo_google: bcData?.domicilio_place_id ?? null,
  };
  return (
    <AddressAutocompleteInput
      label={label}
      value={value}
      showCoords={false}
      showLocateButton
      onChange={(v) => {
        setBc("domicilio", v.direccion_completa);
        setBc("domicilio_lat", v.latitud);
        setBc("domicilio_lng", v.longitud);
        setBc("domicilio_ciudad", v.ciudad);
        setBc("domicilio_estado", v.estado);
        setBc("domicilio_pais", v.pais);
        setBc("domicilio_cp", v.codigo_postal);
        setBc("domicilio_place_id", v.codigo_google);
      }}
    />
  );
}

function BcDocUploader({
  docKey,
  label,
  uploadDoc,
  openDoc,
  docs,
  creditId,
  autofillKind,
  onParsed,
}: {
  docKey: string;
  label: string;
  uploadDoc: (file: File, docTypeId: string | null, displayName?: string, extra?: any) => Promise<void>;
  openDoc: (path: string) => void;
  docs: any[];
  creditId?: string;
  autofillKind?: string;
  onParsed?: (parsed: any) => number;
}) {
  const [uploading, setUploading] = useState(false);
  const items = (docs || []).filter((d: any) => d?.metadata?.bc_doc === docKey);
  const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.currentTarget.value = "";
    if (!f) return;
    if (f.size > 15 * 1024 * 1024) { toast.error("El archivo supera 15 MB"); return; }
    setUploading(true);
    try {
      if (autofillKind && creditId && onParsed) {
        const tid = `bcdoc-${docKey}`;
        toast.loading(`Leyendo ${label}...`, { id: tid });
        try {
          const b64: string = await new Promise((resolve, reject) => {
            const r = new FileReader();
            r.onload = () => { const s = String(r.result || ""); const i = s.indexOf(","); resolve(i >= 0 ? s.slice(i + 1) : s); };
            r.onerror = () => reject(r.error);
            r.readAsDataURL(f);
          });
          const { data, error } = await supabase.functions.invoke("credito-autofill", {
            body: { request_id: creditId, kind: autofillKind, file_b64: b64, mime: f.type || "image/jpeg", skip_db_update: true },
          });
          if (error) throw error;
          if ((data as any)?.error) throw new Error((data as any).error);
          const parsed: any = (data as any)?.parsed || {};
          const filled = onParsed(parsed) || 0;
          toast.success(filled > 0 ? `${label}: ${filled} campos autocompletados` : `${label} guardado (sin campos nuevos)`, { id: tid });
        } catch (err: any) {
          toast.error(err?.message || `No se pudo leer ${label}`, { id: tid });
        }
      }
      await uploadDoc(f, null, `BC - ${label}`, { metadata: { bc_doc: docKey, bc_doc_label: label } });
    } finally {
      setUploading(false);
    }
  };
  return (
    <div className="rounded-md border bg-muted/20 p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium">{label}</p>
        <label className="inline-flex">
          <input type="file" className="hidden" onChange={onChange} disabled={uploading} accept="image/*,application/pdf" />
          <span className="inline-flex items-center gap-1.5 h-7 px-2 rounded-md border border-violet-300 text-violet-700 hover:bg-violet-50 text-[11px] cursor-pointer">
            {uploading ? <Loader2 className="h-3 w-3 animate-spin" /> : (autofillKind ? <Wand2 className="h-3 w-3" /> : <FileUp className="h-3 w-3" />)}
            {items.length > 0 ? (autofillKind ? "Subir y extraer otro" : "Agregar otro") : (autofillKind ? "Subir y extraer" : "Subir")}
          </span>
        </label>
      </div>
      {items.length > 0 && (
        <ul className="space-y-1">
          {items.map((it: any) => (
            <li key={it.id} className="flex items-center justify-between gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => openDoc(it.url_archivo)}
                className="truncate text-violet-700 hover:underline text-left"
                title={it.nombre_archivo}
              >
                <Paperclip className="h-3 w-3 inline mr-1" />
                {it.nombre_archivo}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function BcPersonaFisicaForm({ bcData, setBc, uploadDoc, openDoc, docs, creditId }: any) {
  const setIfEmpty = (key: string, val: any) => {
    if (val === null || val === undefined || val === "") return 0;
    if (bcData?.[key]) return 0;
    setBc(key, val);
    return 1;
  };
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-[11px] uppercase tracking-wide font-medium text-muted-foreground">Documentos</p>
        <div className="grid sm:grid-cols-2 gap-2">
          <BcDocUploader docKey="bc_pf_id" label="Identificación oficial" uploadDoc={uploadDoc} openDoc={openDoc} docs={docs}
            creditId={creditId} autofillKind="ine_full"
            onParsed={(p) => {
              let n = 0;
              n += setIfEmpty("nombre", p.nombre_completo);
              n += setIfEmpty("curp", p.curp ? String(p.curp).toUpperCase() : null);
              n += setIfEmpty("fecha_nacimiento", p.fecha_nacimiento);
              n += setIfEmpty("pais_nacimiento", p.pais_nacimiento);
              n += setIfEmpty("nacionalidad", p.nacionalidad);
              n += setIfEmpty("id_tipo", p.tipo_documento === "pasaporte" ? "Pasaporte" : "INE");
              n += setIfEmpty("id_numero", p.numero_identificacion || p.cic);
              return n;
            }} />
          <BcDocUploader docKey="bc_pf_curp" label="CURP" uploadDoc={uploadDoc} openDoc={openDoc} docs={docs}
            creditId={creditId} autofillKind="curp"
            onParsed={(p) => {
              let n = 0;
              n += setIfEmpty("curp", p.curp ? String(p.curp).toUpperCase() : null);
              n += setIfEmpty("nombre", p.nombre_completo);
              n += setIfEmpty("fecha_nacimiento", p.fecha_nacimiento);
              n += setIfEmpty("pais_nacimiento", p.pais_nacimiento);
              n += setIfEmpty("nacionalidad", p.nacionalidad);
              return n;
            }} />
          <BcDocUploader docKey="bc_pf_csf" label="Cédula fiscal (CSF)" uploadDoc={uploadDoc} openDoc={openDoc} docs={docs}
            creditId={creditId} autofillKind="csf"
            onParsed={(p) => {
              let n = 0;
              n += setIfEmpty("rfc", p.rfc ? String(p.rfc).toUpperCase() : null);
              n += setIfEmpty("nombre", p.nombre_completo || p.razon_social);
              n += setIfEmpty("domicilio", p.domicilio);
              return n;
            }} />
          <BcDocUploader docKey="bc_pf_domicilio" label="Comprobante de domicilio" uploadDoc={uploadDoc} openDoc={openDoc} docs={docs}
            creditId={creditId} autofillKind="comprobante_domicilio"
            onParsed={(p) => setIfEmpty("domicilio", p.domicilio)} />
        </div>
      </div>

      <div className="space-y-3">
        <p className="text-[11px] uppercase tracking-wide font-medium text-muted-foreground">Datos personales (Anexo 3)</p>
        <div className="grid sm:grid-cols-2 gap-3">
          <BcField label="Nombre completo"><Input value={bcData.nombre || ""} onChange={(e) => setBc("nombre", e.target.value)} /></BcField>
          <BcField label="Fecha de nacimiento"><Input type="date" value={bcData.fecha_nacimiento || ""} onChange={(e) => setBc("fecha_nacimiento", e.target.value)} /></BcField>
          <BcField label="País de nacimiento"><Input value={bcData.pais_nacimiento || ""} onChange={(e) => setBc("pais_nacimiento", e.target.value)} /></BcField>
          <BcField label="Nacionalidad"><Input value={bcData.nacionalidad || ""} onChange={(e) => setBc("nacionalidad", e.target.value)} /></BcField>
          <BcField label="CURP"><Input value={bcData.curp || ""} onChange={(e) => setBc("curp", e.target.value.toUpperCase())} /></BcField>
          <BcField label="RFC"><Input value={bcData.rfc || ""} onChange={(e) => setBc("rfc", e.target.value.toUpperCase())} /></BcField>
          <BcField label="Teléfono"><Input value={bcData.telefono || ""} onChange={(e) => setBc("telefono", e.target.value)} /></BcField>
          <BcField label="Correo"><Input type="email" value={bcData.correo || ""} onChange={(e) => setBc("correo", e.target.value)} /></BcField>
        </div>
        <BcDomicilioField bcData={bcData} setBc={setBc} label="Domicilio completo" />
        <div className="grid sm:grid-cols-2 gap-3">
          <BcField label="Tipo de identificación oficial"><Input placeholder="INE, Pasaporte..." value={bcData.id_tipo || ""} onChange={(e) => setBc("id_tipo", e.target.value)} /></BcField>
          <BcField label="Número de identificación"><Input value={bcData.id_numero || ""} onChange={(e) => setBc("id_numero", e.target.value)} /></BcField>
        </div>
      </div>
    </div>
  );
}

function BcRlIneUploader({
  creditId,
  setBc,
  uploadDoc,
  openDoc,
  docs,
}: {
  creditId: string;
  setBc: (k: string, v: any) => void;
  uploadDoc: (file: File, docTypeId: string | null, displayName?: string, extra?: any) => Promise<void>;
  openDoc: (path: string) => void;
  docs: any[];
}) {
  const [busy, setBusy] = useState(false);
  const items = (docs || []).filter((d: any) => d?.metadata?.bc_doc === "bc_pm_rl_ine");
  const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.currentTarget.value = "";
    if (!f) return;
    if (f.size > 15 * 1024 * 1024) { toast.error("El archivo supera 15 MB"); return; }
    setBusy(true);
    toast.loading("Leyendo Identificación del Representante Legal...", { id: "bcrl-ine" });
    try {
      const b64: string = await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => { const s = String(r.result || ""); const i = s.indexOf(","); resolve(i >= 0 ? s.slice(i + 1) : s); };
        r.onerror = () => reject(r.error);
        r.readAsDataURL(f);
      });
      const { data, error } = await supabase.functions.invoke("credito-autofill", {
        body: { request_id: creditId, kind: "ine_full", file_b64: b64, mime: f.type || "image/jpeg" },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      const parsed: any = (data as any)?.parsed || {};
      let filled = 0;
      if (parsed.nombre_completo) { setBc("rl_nombre", parsed.nombre_completo); filled++; }
      if (parsed.curp) { setBc("rl_curp", String(parsed.curp).toUpperCase()); filled++; }
      if (parsed.rfc) { setBc("rl_rfc", String(parsed.rfc).toUpperCase()); filled++; }
      await uploadDoc(f, null, "BC - Identificación Representante Legal", {
        metadata: { bc_doc: "bc_pm_rl_ine", bc_doc_label: "Identificación Representante Legal" },
      });
      toast.success(filled > 0 ? `Identificación leída: ${filled} campos autocompletados` : "Identificación guardada (sin campos nuevos)", { id: "bcrl-ine" });
    } catch (err: any) {
      toast.error(err?.message || "No se pudo leer la Identificación", { id: "bcrl-ine" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="rounded-md border border-violet-200 bg-violet-50/40 p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium">Identificación oficial del Representante Legal</p>
          <p className="text-[10px] text-muted-foreground">Sube INE o Pasaporte y se extraerán Nombre, CURP y RFC automáticamente.</p>
        </div>
        <label className="inline-flex shrink-0">
          <input type="file" className="hidden" onChange={onChange} disabled={busy} accept="image/*,application/pdf" />
          <span className="inline-flex items-center gap-1.5 h-7 px-2 rounded-md border border-violet-300 text-violet-700 hover:bg-violet-100 text-[11px] cursor-pointer">
            {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Wand2 className="h-3 w-3" />}
            {items.length > 0 ? "Subir otra" : "Subir y extraer"}
          </span>
        </label>
      </div>
      {items.length > 0 && (
        <ul className="space-y-1">
          {items.map((it: any) => (
            <li key={it.id} className="flex items-center justify-between gap-2 text-[11px]">
              <button type="button" onClick={() => openDoc(it.url_archivo)} className="truncate text-violet-700 hover:underline text-left" title={it.nombre_archivo}>
                <Paperclip className="h-3 w-3 inline mr-1" />{it.nombre_archivo}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function BcPersonaMoralForm({ bcData, setBc, uploadDoc, openDoc, docs, creditId }: any) {
  const setIfEmpty = (key: string, val: any) => {
    if (val === null || val === undefined || val === "") return 0;
    if (bcData?.[key]) return 0;
    setBc(key, val);
    return 1;
  };
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-[11px] uppercase tracking-wide font-medium text-muted-foreground">Documentos</p>
        <div className="grid sm:grid-cols-2 gap-2">
          <BcDocUploader docKey="bc_pm_acta" label="Acta constitutiva" uploadDoc={uploadDoc} openDoc={openDoc} docs={docs}
            creditId={creditId} autofillKind="acta_constitutiva"
            onParsed={(p) => {
              let n = 0;
              n += setIfEmpty("razon_social", p.razon_social);
              n += setIfEmpty("fecha_constitucion", p.fecha_constitucion);
              n += setIfEmpty("rl_nombre", p.administrador_presidente);
              return n;
            }} />
          <BcDocUploader docKey="bc_pm_csf" label="Cédula fiscal (CSF)" uploadDoc={uploadDoc} openDoc={openDoc} docs={docs}
            creditId={creditId} autofillKind="csf"
            onParsed={(p) => {
              let n = 0;
              n += setIfEmpty("razon_social", p.razon_social || p.nombre_completo);
              n += setIfEmpty("rfc", p.rfc ? String(p.rfc).toUpperCase() : null);
              n += setIfEmpty("domicilio", p.domicilio);
              return n;
            }} />
          <BcDocUploader docKey="bc_pm_domicilio" label="Comprobante de domicilio" uploadDoc={uploadDoc} openDoc={openDoc} docs={docs}
            creditId={creditId} autofillKind="comprobante_domicilio"
            onParsed={(p) => setIfEmpty("domicilio", p.domicilio)} />
          <BcDocUploader docKey="bc_pm_poderes" label="Poderes del representante legal" uploadDoc={uploadDoc} openDoc={openDoc} docs={docs}
            creditId={creditId} autofillKind="poderes"
            onParsed={(p) => {
              let n = 0;
              n += setIfEmpty("rl_nombre", p.rl_nombre);
              n += setIfEmpty("rl_curp", p.rl_curp ? String(p.rl_curp).toUpperCase() : null);
              n += setIfEmpty("rl_rfc", p.rl_rfc ? String(p.rl_rfc).toUpperCase() : null);
              return n;
            }} />
        </div>
      </div>

      <div className="space-y-3">
        <p className="text-[11px] uppercase tracking-wide font-medium text-muted-foreground">Datos de la empresa (Anexo 4)</p>
        <div className="grid sm:grid-cols-2 gap-3">
          <BcField label="Razón social"><Input value={bcData.razon_social || ""} onChange={(e) => setBc("razon_social", e.target.value)} /></BcField>
          <BcField label="RFC"><Input value={bcData.rfc || ""} onChange={(e) => setBc("rfc", e.target.value.toUpperCase())} /></BcField>
          <BcField label="Fecha de constitución"><Input type="date" value={bcData.fecha_constitucion || ""} onChange={(e) => setBc("fecha_constitucion", e.target.value)} /></BcField>
          <BcField label="País"><Input value={bcData.pais || ""} onChange={(e) => setBc("pais", e.target.value)} /></BcField>
          <BcField label="Teléfono"><Input value={bcData.telefono || ""} onChange={(e) => setBc("telefono", e.target.value)} /></BcField>
          <BcField label="Correo"><Input type="email" value={bcData.correo || ""} onChange={(e) => setBc("correo", e.target.value)} /></BcField>
        </div>
        <BcDomicilioField bcData={bcData} setBc={setBc} label="Domicilio" />
      </div>

      <div className="space-y-3">
        <p className="text-[11px] uppercase tracking-wide font-medium text-muted-foreground">Representante legal</p>
        <BcRlIneUploader creditId={creditId} setBc={setBc} uploadDoc={uploadDoc} openDoc={openDoc} docs={docs} />
        <div className="grid sm:grid-cols-3 gap-3">
          <BcField label="Nombre"><Input value={bcData.rl_nombre || ""} onChange={(e) => setBc("rl_nombre", e.target.value)} /></BcField>
          <BcField label="CURP"><Input value={bcData.rl_curp || ""} onChange={(e) => setBc("rl_curp", e.target.value.toUpperCase())} /></BcField>
          <BcField label="RFC"><Input value={bcData.rl_rfc || ""} onChange={(e) => setBc("rl_rfc", e.target.value.toUpperCase())} /></BcField>
        </div>
      </div>
    </div>
  );
}

export default function CreditoDetail() {
  const { id } = useParams<{ id: string }>();
  const { user, profile, hasAnyRole } = useAuth();
  const qc = useQueryClient();
  const isInternal = hasAnyRole(["admin", "manager", "customer_service", "accounting", "sales"]);
  const isAdminMgr = hasAnyRole(["admin", "manager"]);
  const { data: industriasCatalog = [] } = useIndustriasCatalog();

  const [form, setForm] = useState<Req | null>(null);
  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState("expediente");
  const [formTab, setFormTab] = useState("empresa");
  const [shareOpen, setShareOpen] = useState(false);
  const [sendEmailOpen, setSendEmailOpen] = useState(false);
  const [cescemexOpen, setCescemexOpen] = useState(false);
  const [newCommentText, setNewCommentText] = useState("");
  const [newCommentVis, setNewCommentVis] = useState<"interna" | "publica">("interna");
  const [uploadCtx, setUploadCtx] = useState<{ docTypeId: string | null; docTypeName: string } | null>(null);
  const [uploadName, setUploadName] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [autofilling, setAutofilling] = useState<string | null>(null);
  const [editFechaDoc, setEditFechaDoc] = useState<any | null>(null);
  const [contactDialogOpen, setContactDialogOpen] = useState(false);
  const [editContactData, setEditContactData] = useState<any | null>(null);
  const [companyDialogOpen, setCompanyDialogOpen] = useState(false);
  const [autofillCollapsed, setAutofillCollapsed] = useState(true);
  const [bcInfoOpen, setBcInfoOpen] = useState(false);
  const [editFechaValue, setEditFechaValue] = useState<string>("");
  const [verifyDoc, setVerifyDoc] = useState<any | null>(null);
  const [multiFirmaPicker, setMultiFirmaPicker] = useState<File[] | null>(null);
  const [multiFirmaMap, setMultiFirmaMap] = useState<Record<number, string>>({});

  const { data: req, isLoading } = useQuery({
    queryKey: ["credit_request", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("credit_requests")
        .select("*, companies(id, name, razon_social, industrias, plaza_id, uso_cfdi)")
        .eq("id", id!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  useEffect(() => { if (req) setForm(req); }, [req]);

  const companyId = (req?.companies as any)?.id || (req as any)?.company_id || null;

  const { data: plazas = [] } = useQuery({
    queryKey: ["plazas-credito"],
    queryFn: async () => {
      const { data } = await supabase.from("plazas").select("id, nombre").order("nombre");
      return data || [];
    },
  });

  const { data: companyContacts = [] } = useQuery({
    queryKey: ["credit-company-contacts", companyId],
    enabled: !!companyId,
    queryFn: async () => {
      const { data } = await supabase
        .from("contacts")
        .select("id, first_name, last_name, job_title, email, phone, mobile, whatsapp_phone")
        .eq("company_id", companyId)
        .eq("is_active", true)
        .order("first_name");
      return data || [];
    },
  });

  // Responsable(s) del trámite (para correo Cescemex)
  const { data: cescemexEjecutivo = "" } = useQuery({
    queryKey: ["credito-responsables-nombre", id],
    enabled: !!id,
    queryFn: async () => {
      const { data: ce } = await (supabase as any).from("credit_request_responsables").select("user_id").eq("credit_request_id", id);
      const ids = (ce || []).map((r: any) => r.user_id);
      if (!ids.length) return "";
      const { data: profs } = await supabase.from("profiles").select("full_name, email").in("user_id", ids);
      return (profs || []).map((p: any) => (p.full_name || p.email || "").trim()).filter(Boolean).join(", ");
    },
  });

  // Auto-extraer teléfono del contacto vinculado si el campo está vacío
  useEffect(() => {
    if (!id || !form?.contact_id) return;
    if (form.telefono && String(form.telefono).trim() !== "") return;
    const cc = (companyContacts as any[]).find((c) => c.id === form.contact_id);
    const tel = cc?.whatsapp_phone || cc?.mobile || cc?.phone;
    if (!tel) return;
    set("telefono", tel);
    supabase.from("credit_requests").update({ telefono: tel }).eq("id", id);
  }, [companyContacts, form?.contact_id, form?.telefono, id]);

  // Auto-extraer nombre comercial de la empresa vinculada si el campo está vacío
  useEffect(() => {
    if (!id) return;
    if (form?.nombre_comercial && String(form.nombre_comercial).trim() !== "") return;
    const compName = (req?.companies as any)?.name;
    if (!compName) return;
    set("nombre_comercial", compName);
    supabase.from("credit_requests").update({ nombre_comercial: compName }).eq("id", id);
  }, [req, form?.nombre_comercial, id]);

  const { data: docTypes = [] } = useQuery({
    queryKey: ["credit_doc_types_active"],
    queryFn: async () => {
      const { data } = await supabase.from("credit_doc_types").select("*").eq("is_active", true).order("sort_order");
      return data || [];
    },
  });

  const { data: docs = [], refetch: refetchDocs } = useQuery({
    queryKey: ["credit_request_docs", id],
    queryFn: async () => {
      const { data } = await supabase.from("credit_request_docs").select("*").eq("credit_request_id", id!).order("created_at", { ascending: false });
      return data || [];
    },
    enabled: !!id,
  });

  const { data: history = [] } = useQuery({
    queryKey: ["credit_request_history", id],
    queryFn: async () => {
      const { data } = await supabase.from("credit_request_history").select("*").eq("credit_request_id", id!).order("created_at", { ascending: false });
      return data || [];
    },
    enabled: !!id,
  });

  const { data: comments = [], refetch: refetchComments } = useQuery({
    queryKey: ["credit_request_comments", id],
    queryFn: async () => {
      const { data } = await supabase.from("credit_request_comments").select("*").eq("credit_request_id", id!).order("created_at", { ascending: false });
      return data || [];
    },
    enabled: !!id,
  });

  const { data: completeness } = useQuery({
    queryKey: ["credit_completeness", id, req?.updated_at, docs.length],
    queryFn: async () => {
      const { data } = await supabase.rpc("credit_request_completeness", { req_id: id! });
      return data as any;
    },
    enabled: !!id,
  });

  if (!isInternal) return <Navigate to="/" replace />;

  if (isLoading || !form) {
    return (
      <div className="container mx-auto py-10 text-center text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin inline mr-2" />Cargando solicitud...
      </div>
    );
  }

  const handleSave = async () => {
    setSaving(true);
    const { id: _id, created_at, updated_at, companies, folio, client_token,
      portal_password_hash, portal_temp_password, portal_must_change, portal_failed_attempts, portal_locked_until, portal_password_changed_at,
      ...payload } = form;
    const { error } = await supabase.from("credit_requests").update(payload).eq("id", id!);
    setSaving(false);
    if (error) { toast.error("Error: " + error.message); return; }
    toast.success("Cambios guardados");
    qc.invalidateQueries({ queryKey: ["credit_request", id] });
  };

  const changeEstado = async (nuevo: string) => {
    if (!nuevo || nuevo === form.estado) return;
    const anterior = form.estado;
    const { error } = await supabase.from("credit_requests").update({ estado: nuevo as any }).eq("id", id!);
    if (error) { toast.error("No se pudo cambiar el estado"); return; }
    await supabase.from("credit_request_history").insert({
      credit_request_id: id!, estado_anterior: anterior as any, estado_nuevo: nuevo as any, user_id: user?.id,
    });
    toast.success("Estado actualizado");
    qc.invalidateQueries({ queryKey: ["credit_request", id] });
    qc.invalidateQueries({ queryKey: ["credit_request_history", id] });
  };

  const uploadDoc = async (
    file: File,
    docTypeId: string | null,
    displayName?: string,
    extra?: { fecha_emision?: string | null; fecha_vencimiento?: string | null; metadata?: any },
  ) => {
    const path = `${id}/${crypto.randomUUID()}_${file.name.replace(/[^\w.\-]+/g, "_")}`;
    const { error: upErr } = await supabase.storage.from("credit-docs").upload(path, file, { contentType: file.type, upsert: false });
    if (upErr) { toast.error("Upload: " + upErr.message); return; }
    const ext = file.name.includes(".") ? file.name.slice(file.name.lastIndexOf(".")) : "";
    const finalName = (displayName?.trim() ? (displayName.trim().toLowerCase().endsWith(ext.toLowerCase()) ? displayName.trim() : displayName.trim() + ext) : file.name);
    const payload: any = {
      credit_request_id: id!, doc_type_id: docTypeId, url_archivo: path, nombre_archivo: finalName,
      tipo_archivo: file.type, estado: "recibido", visibilidad: "publica", subido_por: user?.id,
    };
    if (extra?.fecha_emision) payload.fecha_emision = extra.fecha_emision;
    if (extra?.fecha_vencimiento) payload.fecha_vencimiento = extra.fecha_vencimiento;
    if (extra?.metadata) payload.metadata = extra.metadata;
    const { error: insErr } = await supabase.from("credit_request_docs").insert(payload);
    if (insErr) { toast.error(insErr.message); return; }
    toast.success("Documento subido");
    refetchDocs();
  };

  const openUploadDialog = (docTypeId: string | null, docTypeName: string) => {
    setUploadCtx({ docTypeId, docTypeName });
    setUploadName(docTypeName === "Otro" ? "" : docTypeName);
    setUploadFile(null);
  };

  const confirmUpload = async () => {
    if (!uploadFile) { toast.error("Selecciona un archivo"); return; }
    if (!uploadName.trim()) { toast.error("Escribe un nombre para el documento"); return; }
    setUploadingDoc(true);
    await uploadDoc(uploadFile, uploadCtx?.docTypeId ?? null, uploadName);
    setUploadingDoc(false);
    setUploadCtx(null);
    setUploadName("");
    setUploadFile(null);
  };

  const fileToB64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => {
        const s = String(r.result || "");
        const i = s.indexOf(",");
        resolve(i >= 0 ? s.slice(i + 1) : s);
      };
      r.onerror = () => reject(r.error);
      r.readAsDataURL(file);
    });

  const autofillFromFile = async (file: File, kind: string, label: string) => {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) { toast.error("El archivo supera 15 MB"); return; }
    setAutofilling(kind);
    toast.loading(`Leyendo ${label}...`, { id: "af" });
    try {
      const b64 = await fileToB64(file);
      const { data, error } = await supabase.functions.invoke("credito-autofill", {
        body: { request_id: id, kind, file_b64: b64, mime: file.type || "image/jpeg" },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      const filled = Object.keys((data as any)?.updated || {}).length;
      // También guardar el archivo en la sección Documentos
      const matchType = (pred: (n: string) => boolean) =>
        (docTypes || []).find((t: any) => pred((t.nombre || "").toLowerCase()))?.id ?? null;
      let docTypeId: string | null = null;
      if (kind === "csf") docTypeId = matchType((n) => n.includes("csf") || n.includes("situación fiscal"));
      else if (kind === "comprobante_domicilio") docTypeId = matchType((n) => n.includes("comprobante de domicilio") && !n.includes("aval"));
      else if (kind.startsWith("ine") || kind === "passport") docTypeId = matchType((n) => n.startsWith("identificación oficial") && !n.includes("aval"));
      else if (kind === "acta_constitutiva") docTypeId = matchType((n) => n.includes("acta constitutiva"));
      else if (kind === "aval_comprobante_domicilio") docTypeId = matchType((n) => n.includes("comprobante de domicilio") && n.includes("aval"));
      else if (kind.startsWith("aval_ine") || kind === "aval_passport") docTypeId = matchType((n) => n.includes("identificación") && n.includes("aval"));
      // Para comprobante: guardar el domicilio extraído en metadata para verificación posterior
      const meta: any = {};
      const parsed = (data as any)?.parsed || {};
      if (kind === "comprobante_domicilio") {
        meta.domicilio_extraido = parsed.domicilio || null;
        meta.ciudad_extraida = parsed.municipio || parsed.ciudad || null;
        meta.cp_extraido = parsed.codigo_postal || null;
        meta.titular_extraido = parsed.titular || null;
        meta.proveedor = parsed.proveedor || null;
        meta.requiere_verificacion = true;
      }
      await uploadDoc(file, docTypeId, label, {
        fecha_emision: (data as any)?.fecha_emision || null,
        fecha_vencimiento: (data as any)?.fecha_vencimiento || null,
        metadata: Object.keys(meta).length ? meta : undefined,
      });
      toast.success(filled > 0 ? `${label}: ${filled} campos autocompletados y archivo guardado` : `${label} guardada (sin campos nuevos)`, { id: "af" });
      qc.invalidateQueries({ queryKey: ["credit_request", id] });
    } catch (e: any) {
      toast.error(e?.message || `No se pudo leer ${label}`, { id: "af" });
    } finally {
      setAutofilling(null);
    }
  };

  // Re-ejecutar extracción IA sobre un documento ya subido
  const extractFromDoc = async (doc: any, kind: string, label: string) => {
    if (!doc?.url_archivo) return;
    setAutofilling(kind);
    toast.loading(`Leyendo ${label}...`, { id: "af-re" });
    try {
      const { data: blob, error: dlErr } = await supabase.storage.from("credit-docs").download(doc.url_archivo);
      if (dlErr || !blob) throw new Error(dlErr?.message || "No se pudo descargar el archivo");
      const buf = new Uint8Array(await blob.arrayBuffer());
      let bin = ""; for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
      const b64 = btoa(bin);
      const mime = doc.tipo_archivo || blob.type || "application/pdf";
      const { data, error } = await supabase.functions.invoke("credito-autofill", {
        body: { request_id: id, kind, file_b64: b64, mime },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      const filled = Object.keys((data as any)?.updated || {}).length;
      toast.success(filled > 0 ? `${label}: ${filled} campos autocompletados` : `${label}: sin campos nuevos`, { id: "af-re" });
      qc.invalidateQueries({ queryKey: ["credit_request", id] });
    } catch (e: any) {
      toast.error(e?.message || `No se pudo leer ${label}`, { id: "af-re" });
    } finally {
      setAutofilling(null);
    }
  };

  // Inferir el "kind" de autofill a partir del nombre del tipo de documento
  const kindForDocTypeName = (dtNombre: string): string | null => {
    const n = (dtNombre || "").toLowerCase();
    const isAval = n.includes("aval");
    if (n.includes("csf") || n.includes("situación fiscal") || n.includes("situacion fiscal")) return "csf";
    if (n.includes("comprobante de domicilio")) return isAval ? "aval_comprobante_domicilio" : "comprobante_domicilio";
    if (n.includes("identificación") || n.includes("identificacion") || n.includes("ine") || n.includes("pasaporte")) {
      return isAval ? "aval_ine_full" : "ine_full";
    }
    if (n.includes("acta constitutiva")) return "acta_constitutiva";
    if (n.includes("curp")) return "curp";
    if (n.includes("poderes")) return "poderes";
    return null;
  };

  const openDoc = async (path: string) => {
    const { data } = await supabase.storage.from("credit-docs").createSignedUrl(path, 600);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
  };

  const setDocEstado = async (docId: string, estado: string, notas?: string) => {
    const payload: any = { estado, aprobado_por: user?.id, aprobado_fecha: new Date().toISOString() };
    if (notas !== undefined) payload.notas_rechazo = notas;
    const { error } = await supabase.from("credit_request_docs").update(payload).eq("id", docId);
    if (error) { toast.error(error.message); return; }
    refetchDocs();
  };

  // Compute fecha_vencimiento from fecha_emision and doc_type rules
  const computeVencimiento = (emision: string | null, dt: any | null): string | null => {
    if (!emision || !dt) return null;
    if (dt.validez_tipo === "fin_mes_emision") {
      const d = new Date(emision + "T00:00:00Z");
      const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
      return end.toISOString().slice(0, 10);
    }
    if (dt.vigencia_dias) {
      const d = new Date(emision + "T00:00:00Z");
      d.setUTCDate(d.getUTCDate() + Number(dt.vigencia_dias));
      return d.toISOString().slice(0, 10);
    }
    return null;
  };

  const vencStatus = (venc: string | null) => {
    if (!venc) return null;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const v = new Date(venc + "T00:00:00");
    const days = Math.round((v.getTime() - today.getTime()) / 86400000);
    if (days < 0) return { label: "Vencido", days, cls: "bg-red-50 text-red-700 border-red-200" };
    if (days <= 7) return { label: `Vence en ${days}d`, days, cls: "bg-amber-50 text-amber-700 border-amber-200" };
    return { label: `Vigente (${days}d)`, days, cls: "bg-emerald-50 text-emerald-700 border-emerald-200" };
  };

  const openEditFecha = (doc: any) => {
    setEditFechaDoc(doc);
    setEditFechaValue(doc.fecha_emision || "");
  };

  // Resolve docType id given an autofill "kind"
  const docTypeIdForKind = (kind: string): string | null => {
    const find = (pred: (n: string) => boolean) =>
      (docTypes as any[]).find((t) => pred((t.nombre || "").toLowerCase()))?.id ?? null;
    if (kind === "csf") return find((n) => n.includes("csf") || n.includes("situación fiscal"));
    if (kind === "comprobante_domicilio") return find((n) => n.includes("comprobante de domicilio") && !n.includes("aval"));
    if (kind.startsWith("ine") || kind === "passport") return find((n) => n.startsWith("identificación oficial") && !n.includes("aval"));
    if (kind === "acta_constitutiva") return find((n) => n.includes("acta constitutiva"));
    if (kind === "aval_comprobante_domicilio") return find((n) => n.includes("comprobante de domicilio") && n.includes("aval"));
    if (kind.startsWith("aval_ine") || kind === "aval_passport") return find((n) => n.includes("identificación") && n.includes("aval"));
    return null;
  };
  const docsForKind = (kind: string): any[] => {
    const tid = docTypeIdForKind(kind);
    if (!tid) return [];
    return (docs as any[]).filter((d) => d.doc_type_id === tid);
  };

  const saveEditFecha = async () => {
    if (!editFechaDoc) return;
    const dt = (docTypes as any[]).find((t) => t.id === editFechaDoc.doc_type_id);
    const vencimiento = computeVencimiento(editFechaValue || null, dt);
    const { error } = await supabase.from("credit_request_docs").update({
      fecha_emision: editFechaValue || null,
      fecha_vencimiento: vencimiento,
    }).eq("id", editFechaDoc.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Fechas actualizadas");
    setEditFechaDoc(null);
    refetchDocs();
  };

  const approveVerificacion = async () => {
    if (!verifyDoc) return;
    const meta = { ...(verifyDoc.metadata || {}), requiere_verificacion: false, verificado_por: user?.id, verificado_fecha: new Date().toISOString() };
    const { error } = await supabase.from("credit_request_docs").update({
      metadata: meta,
      estado: "recibido",
      aprobado_por: user?.id,
      aprobado_fecha: new Date().toISOString(),
    }).eq("id", verifyDoc.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Comprobante verificado y aprobado");
    setVerifyDoc(null);
    refetchDocs();
  };

  const deleteDoc = async (docId: string, path: string | null) => {
    if (!confirm("¿Eliminar este documento?")) return;
    if (path) await supabase.storage.from("credit-docs").remove([path]);
    await supabase.from("credit_request_docs").delete().eq("id", docId);
    refetchDocs();
  };

  const addComment = async () => {
    if (!newCommentText.trim()) return;
    const { error } = await supabase.from("credit_request_comments").insert({
      credit_request_id: id!, user_id: user?.id, contenido: newCommentText.trim(), visibilidad: newCommentVis as any,
    });
    if (error) { toast.error(error.message); return; }
    setNewCommentText(""); refetchComments();
  };

  const openFirmaPdf = (key: { key: string }) => {
    window.open(`/credito/${id}/imprimir/${key.key}`, "_blank", "noopener");
  };

  const uploadFirmaDoc = async (key: { key: string; label: string; fechaCol: string; nombreCol: string }, file: File) => {
    const nombre =
      prompt(`Nombre de quien firmó "${key.label}":`, (form as any)[key.nombreCol] || "") || "";
    if (!nombre.trim()) { toast.error("Captura el nombre del firmante"); return; }
    const path = `${id}/${crypto.randomUUID()}_${file.name.replace(/[^\w.\-]+/g, "_")}`;
    const { error: upErr } = await supabase.storage.from("credit-docs").upload(path, file, {
      contentType: file.type, upsert: false,
    });
    if (upErr) { toast.error("Upload: " + upErr.message); return; }
    const docPayload: any = {
      credit_request_id: id!,
      doc_type_id: null,
      url_archivo: path,
      nombre_archivo: file.name,
      tipo_archivo: file.type,
      estado: "recibido",
      visibilidad: "publica",
      subido_por: user?.id,
      metadata: { firma_key: key.key, firma_label: key.label },
    };
    const { data: docRow, error: insErr } = await supabase
      .from("credit_request_docs")
      .insert(docPayload)
      .select("id")
      .single();
    if (insErr || !docRow) { toast.error(insErr?.message || "Error al registrar"); return; }
    const docIdCol = `${key.fechaCol.replace("_fecha", "")}_doc_id`;
    const upd: any = {
      [key.fechaCol]: new Date().toISOString(),
      [key.nombreCol]: nombre.trim(),
      [docIdCol]: docRow.id,
    };
    const { error } = await supabase.from("credit_requests").update(upd).eq("id", id!);
    if (error) { toast.error(error.message); return; }
    toast.success(`${key.label}: firma registrada y archivo guardado`);
    qc.invalidateQueries({ queryKey: ["credit_request", id] });
    refetchDocs();
  };

  const clearFirma = async (key: { fechaCol: string; nombreCol: string }) => {
    if (!confirm("¿Limpiar esta firma?")) return;
    const docIdCol = `${key.fechaCol.replace("_fecha", "")}_doc_id`;
    const upd: any = { [key.fechaCol]: null, [key.nombreCol]: null, [docIdCol]: null };
    await supabase.from("credit_requests").update(upd).eq("id", id!);
    qc.invalidateQueries({ queryKey: ["credit_request", id] });
  };

  // === Multi-PDF firma uploader ===
  const computeAllFirmas = () => {
    const tp = form.tipo_persona ?? form.csf_tipo_persona ?? "moral";
    const base = CREDITO_FIRMAS.filter((f) => {
      if (f.key === "solicitud") return false;
      return !(f.personaMoralOnly && tp !== "moral");
    });
    const solicitudEntries: any[] = [];
    if ((form as any).solicita_lumaggs) {
      solicitudEntries.push({
        key: "solicitud-lumaggs",
        label: "Solicitud de crédito · Lumaggs (Chevron)",
        fechaCol: "firma_solicitud_lumaggs_fecha",
        nombreCol: "firma_solicitud_lumaggs_nombre",
        personaMoralOnly: false,
      });
    }
    if ((form as any).solicita_galsa) {
      solicitudEntries.push({
        key: "solicitud-galsa",
        label: "Solicitud de crédito · Galsa (Phillips 66)",
        fechaCol: "firma_solicitud_galsa_fecha",
        nombreCol: "firma_solicitud_galsa_nombre",
        personaMoralOnly: false,
      });
    }
    return [...solicitudEntries, ...base];
  };

  const classifyFirmaByFilename = (name: string, validKeys: string[]): string | null => {
    const n = name.toLowerCase();
    const rules: Array<[RegExp, string]> = [
      [/(galsa|phillips)/, "solicitud-galsa"],
      [/(lumaggs|chevron)/, "solicitud-lumaggs"],
      [/(buro|bur[oó])/, "buro"],
      [/(confidencial)/, "confidencialidad"],
      [/(subsistencia|poderes)/, "subsistencia"],
      [/(licita|l[ií]cita|lfpiorpi|procedencia)/, "lfpiorpi"],
      [/(solicitud)/, "solicitud"],
    ];
    for (const [rx, key] of rules) {
      if (rx.test(n) && validKeys.includes(key)) return key;
    }
    return null;
  };

  const startMultiFirmaUpload = (files: File[]) => {
    const all = computeAllFirmas();
    const validKeys = all.map((f) => f.key);
    const initial: Record<number, string> = {};
    files.forEach((file, idx) => {
      const guess = classifyFirmaByFilename(file.name, validKeys);
      if (guess) initial[idx] = guess;
    });
    setMultiFirmaPicker(files);
    setMultiFirmaMap(initial);
  };

  const confirmMultiFirmaUpload = async () => {
    if (!multiFirmaPicker) return;
    const all = computeAllFirmas();
    let ok = 0;
    for (let idx = 0; idx < multiFirmaPicker.length; idx++) {
      const key = multiFirmaMap[idx];
      if (!key) continue;
      const firma = all.find((x) => x.key === key);
      if (!firma) continue;
      const file = multiFirmaPicker[idx];
      const nombre = (form as any)[firma.nombreCol] || form.rep_legal_nombre || form.razon_social || "Firmante";
      try {
        const path = `${id}/${firma.key}_${Date.now()}_${file.name.replace(/[^\w.\-]+/g, "_")}`;
        const { error: upErr } = await supabase.storage.from("credit-docs").upload(path, file, { contentType: file.type, upsert: false });
        if (upErr) throw upErr;
        const { data: docRow, error: insErr } = await supabase.from("credit_request_docs").insert({
          credit_request_id: id!,
          doc_type_id: null,
          url_archivo: path,
          nombre_archivo: file.name,
          tipo_archivo: file.type,
          estado: "recibido",
          visibilidad: "publica",
          subido_por: user?.id,
          metadata: { firma_key: firma.key, firma_label: firma.label },
        }).select("id").single();
        if (insErr || !docRow) throw insErr || new Error("insert_error");
        const docIdCol = `${firma.fechaCol.replace("_fecha", "")}_doc_id`;
        const upd: any = {
          [firma.fechaCol]: new Date().toISOString(),
          [firma.nombreCol]: nombre,
          [docIdCol]: docRow.id,
        };
        const { error: updErr } = await supabase.from("credit_requests").update(upd).eq("id", id!);
        if (updErr) throw updErr;
        ok++;
      } catch (e: any) {
        toast.error(`${firma.label}: ${e?.message || "error"}`);
      }
    }
    if (ok > 0) toast.success(`${ok} documento(s) clasificados y subidos`);
    setMultiFirmaPicker(null);
    setMultiFirmaMap({});
    qc.invalidateQueries({ queryKey: ["credit_request", id] });
    refetchDocs();
  };

  // Liga pública del portal: SIEMPRE sobre el dominio publicado.
  const PORTAL_BASE = "https://portal.lumaggs.com.mx";
  const portalUrl = form.short_code
    ? `${PORTAL_BASE}/p/${form.short_code}`
    : `${PORTAL_BASE}/portal/credito/${form.client_token}`;

  const updateCompany = async (patch: any) => {
    if (!companyId) return;
    const { error } = await supabase.from("companies").update(patch).eq("id", companyId);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["credit_request", id] });
  };

  const company = (form.companies || {}) as any;
  const companyIndustrias: string[] = company.industrias || [];
  const removeIndustria = async (val: string) => {
    const next = companyIndustrias.filter((i) => i !== val);
    await updateCompany({ industrias: next });
    const joined = next.join(", ");
    set("giro_comercial", joined);
    await supabase.from("credit_requests").update({ giro_comercial: joined || null }).eq("id", id!);
  };
  const addIndustria = async (val: string) => {
    if (!val || companyIndustrias.includes(val)) return;
    await updateCompany({ industrias: [...companyIndustrias, val] });
    // mantener compatibilidad con credit_requests.giro_comercial
    const joined = [...companyIndustrias, val].join(", ");
    set("giro_comercial", joined);
    await supabase.from("credit_requests").update({ giro_comercial: joined }).eq("id", id!);
  };

  const setContact = async (contactId: string) => {
    const cc = (companyContacts as any[]).find((c) => c.id === contactId);
    set("contact_id", contactId);
    const upd: any = { contact_id: contactId };
    if (cc) {
      const fullName = `${cc.first_name || ""} ${cc.last_name || ""}`.trim();
      if (cc.email) { upd.correo_contacto = cc.email; set("correo_contacto", cc.email); }
      // Jerarquía: WhatsApp → Celular → Teléfono fijo
      const t = cc.whatsapp_phone || cc.mobile || cc.phone;
      if (t) { upd.telefono = t; set("telefono", t); }
      if (fullName) { upd.client_nombre_contacto = fullName; set("client_nombre_contacto", fullName); }
    }
    await supabase.from("credit_requests").update(upd).eq("id", id!);
    qc.invalidateQueries({ queryKey: ["credit_request", id] });
  };

  const sendToPortal = async () => {
    if (form.estado === "borrador") {
      await supabase.from("credit_requests").update({ estado: "portal_enviado" }).eq("id", id!);
      await supabase.from("credit_request_history").insert({
        credit_request_id: id!, estado_anterior: "borrador" as any, estado_nuevo: "portal_enviado" as any, user_id: user?.id,
        nota: "Liga del portal generada y compartida con el cliente",
      });
      qc.invalidateQueries({ queryKey: ["credit_request", id] });
    }
    setShareOpen(true);
  };

  const c = CREDITO_ESTADO_COLOR[form.estado] || "bg-slate-50 text-slate-700 border-slate-200";

  // Completitud por sección — mismo criterio que credit_request_completeness
  const secEmpresaOk = !!(
    form.razon_social && form.rfc && form.telefono && form.correo_contacto &&
    form.domicilio_fiscal && form.domicilio_comercial && form.giro_comercial &&
    String(form.antiguedad || "").trim() && Number(form.dias_credito) > 0
  );
  const secRepOk = !!(
    form.rep_legal_nombre && form.rep_legal_rfc &&
    (form.requiere_aval === false || !form.aval_es_distinto || form.aval_nombre)
  );
  const secFinOk =
    ((form.referencias_comerciales || []).length >= 2) &&
    ((form.datos_bancarios || []).length >= 1);

  return (
    <div className="container mx-auto py-6 space-y-4">
      <BackButton fallback="/credito" />

      {/* Header */}
      <Card className="overflow-hidden border-border/60 shadow-sm">
        <CardHeader className="pb-3 bg-gradient-to-br from-violet-50 to-blue-50 border-b border-border/40">
          <div className="flex items-start justify-between flex-wrap gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <CardTitle className="text-xl font-light tracking-tight">{(form.companies as any)?.name || "Sin cliente"}</CardTitle>
                {companyId && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setCompanyDialogOpen(true)}
                    title="Editar empresa"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                )}
                <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{form.folio}</span>
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-widest border ${c}`}>
                  {CREDITO_ESTADO_LABEL[form.estado] || form.estado}
                </span>
                {form.tipo && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-widest border bg-blue-50 text-blue-700 border-blue-200">
                    {CREDITO_TIPO_LABEL[form.tipo]}
                  </span>
                )}
              </div>
              {company?.razon_social && company.razon_social !== company.name && (
                <p className="text-xs font-light text-muted-foreground mt-1">{company.razon_social}</p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCescemexOpen(true)}
                className="border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 text-amber-800 hover:from-amber-100 hover:to-orange-100 text-[10px] font-semibold uppercase tracking-widest"
              >
                <Send className="h-3.5 w-3.5 mr-1.5" />Enviar Solicitud Cescemex
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={sendToPortal}
                className="border-violet-200 bg-gradient-to-r from-violet-50 to-blue-50 text-violet-700 hover:from-violet-100 hover:to-blue-100 hover:text-violet-800 text-[10px] font-semibold uppercase tracking-widest"
              >
                <Send className="h-3.5 w-3.5 mr-1.5" />Enviar al cliente
              </Button>
              <Button
                size="sm"
                onClick={handleSave}
                disabled={saving}
                className="bg-gradient-to-br from-violet-500 to-fuchsia-600 hover:from-violet-600 hover:to-fuchsia-700 text-white shadow-md text-[10px] font-semibold uppercase tracking-widest"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Save className="h-3.5 w-3.5 mr-1.5" />}
                Guardar
              </Button>
            </div>
          </div>

          {/* Progress */}
          {completeness && (
            (() => {
              // Recalcular docs requeridos descontando los opt-in apagados
              const poderReq = form.poder_representante_requerido === true;
              const registroReq = form.registro_publico_requerido === true;
              const estadoReq = form.estado_cuenta_requerido === true;
              const optInOff = (n: string) =>
                (n === "Poder del Representante Legal" && !poderReq) ||
                (n === "Registro Público de la Propiedad" && !registroReq) ||
                (n === "Estado de cuenta bancario" && !estadoReq);
              const visibleDocTypes = (docTypes as any[]).filter((dt) => {
                if (form.tipo === "cescemex" && !dt.aplica_cescemex) return false;
                if (form.tipo === "directo" && !dt.aplica_directo) return false;
                if (dt.aplica_si_aval_distinto && (form.requiere_aval === false || !form.aval_es_distinto)) return false;
                const tp = form.tipo_persona ?? form.csf_tipo_persona ?? "moral";
                if (tp === "moral" && dt.aplica_moral === false) return false;
                if (tp === "fisica" && dt.aplica_fisica === false) return false;
                return true;
              });
              const requeridosLocal = visibleDocTypes.filter((dt) => dt.requerido && !optInOff(dt.nombre));
              const totalDocs = requeridosLocal.length;
              const recibidosDocs = requeridosLocal.filter((dt) =>
                (docs as any[]).some((d) => d.doc_type_id === dt.id)
              ).length;
              const docsPct = totalDocs > 0 ? Math.round((recibidosDocs / totalDocs) * 100) : 0;
              return (
            <div className="grid grid-cols-3 gap-3 pt-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Formulario</p>
                <Progress value={completeness.form_pct || 0} className="h-2 mt-1" />
                <p className="text-xs font-light mt-0.5">{completeness.form_pct || 0}%</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Documentos</p>
                <Progress value={docsPct} className="h-2 mt-1" />
                <p className="text-xs font-light mt-0.5">{recibidosDocs}/{totalDocs}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Firmas</p>
                <Progress value={completeness.sigs_pct || 0} className="h-2 mt-1" />
                <p className="text-xs font-light mt-0.5">{completeness.sigs_done}/{completeness.sigs_required}</p>
              </div>
            </div>
              );
            })()
          )}

          {id && <CreditoResponsablesPanel creditId={id} />}
        </CardHeader>
      </Card>

      {/* Información rápida — sincronizada con Directorio */}
      <Card>
        <CardHeader className="pb-2 bg-gradient-to-br from-violet-50 to-blue-50 border-b">
          <CardTitle className="text-[11px] uppercase tracking-wide font-medium text-muted-foreground">
            Información rápida
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {/* Tipo de Persona */}
            <div className="space-y-1">
              <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">Tipo de persona</Label>
              <Select
                value={form.tipo_persona ?? form.csf_tipo_persona ?? "moral"}
                onValueChange={async (v) => {
                  set("tipo_persona", v);
                  await supabase.from("credit_requests").update({ tipo_persona: v }).eq("id", id!);
                }}
              >
                <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CREDITO_TIPO_PERSONA_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Empresas solicitantes (Lumaggs / Galsa) con su monto */}
            <div className="space-y-1 sm:col-span-2 lg:col-span-2">
              <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">
                Crédito solicitado por empresa
              </Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {([
                  { key: "lumaggs", label: "Lumaggs (Chevron)", flagCol: "solicita_lumaggs", montoCol: "monto_solicitado_lumaggs" },
                  { key: "galsa",   label: "Galsa (Phillips 66)", flagCol: "solicita_galsa",   montoCol: "monto_solicitado_galsa" },
                ] as const).map((e) => {
                  const activo = !!(form as any)[e.flagCol];
                  const monto = (form as any)[e.montoCol];
                  return (
                    <div
                      key={e.key}
                      className={`rounded-md border p-2 flex flex-col gap-1.5 transition-colors ${
                        activo ? "border-violet-300 bg-violet-50/60" : "border-slate-200 bg-slate-50/60"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium">{e.label}</span>
                        <Switch
                          checked={activo}
                          onCheckedChange={async (checked) => {
                            const otroFlag = e.key === "lumaggs" ? "solicita_galsa" : "solicita_lumaggs";
                            const otroActivo = !!(form as any)[otroFlag];
                            if (!checked && !otroActivo) {
                              toast.error("Debe haber al menos una empresa activa");
                              return;
                            }
                            set(e.flagCol as any, checked);
                            const upd: any = { [e.flagCol]: checked };
                            if (!checked) { upd[e.montoCol] = null; set(e.montoCol as any, null); }
                            await (supabase as any).from("credit_requests").update(upd).eq("id", id!);
                          }}
                        />
                      </div>
                      <Input
                        type="number"
                        className="h-8 text-right"
                        placeholder="Monto solicitado"
                        disabled={!activo}
                        value={monto ?? ""}
                        onChange={(ev) => set(e.montoCol as any, ev.target.value ? Number(ev.target.value) : null)}
                        onBlur={async (ev) => {
                          const v = ev.target.value ? Number(ev.target.value) : null;
                          await (supabase as any).from("credit_requests").update({ [e.montoCol]: v }).eq("id", id!);
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Días de crédito */}
            <div className="space-y-1">
              <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">Días de crédito <span className="text-destructive">*</span></Label>
              <Input
                type="number"
                className="h-9"
                placeholder="30"
                required
                min={1}
                value={form.dias_credito ?? ""}
                onChange={(e) => set("dias_credito", e.target.value ? Number(e.target.value) : null)}
                onBlur={async (e) => {
                  const v = Number(e.target.value) > 0 ? Number(e.target.value) : DIAS_CREDITO_DEFAULT;
                  set("dias_credito", v);
                  await supabase.from("credit_requests").update({ dias_credito: v }).eq("id", id!);
                }}
              />
            </div>

            {/* Promedio Unidades Mensuales */}
            <div className="space-y-1">
              <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">Promedio unidades mensuales</Label>
              <Input
                type="number"
                className="h-9"
                placeholder="0"
                value={(form as any).promedio_unidades_mensuales ?? ""}
                onChange={(e) => set("promedio_unidades_mensuales" as any, e.target.value ? Number(e.target.value) : null)}
                onBlur={async (e) => {
                  const v = e.target.value ? Number(e.target.value) : null;
                  await (supabase as any).from("credit_requests").update({ promedio_unidades_mensuales: v }).eq("id", id!);
                }}
              />
            </div>

            {/* Uso de CFDI (sincronizado con la Empresa) */}
            <div className="space-y-1">
              <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">Uso de CFDI</Label>
              <Select
                value={company.uso_cfdi || ""}
                onValueChange={(v) => updateCompany({ uso_cfdi: v || null })}
              >
                <SelectTrigger className="h-9"><SelectValue placeholder="Sin uso de CFDI" /></SelectTrigger>
                <SelectContent>
                  {USO_CFDI_OPTS.map((o: any) => (
                    <SelectItem key={o.v} value={o.v}>{o.l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Plaza (sincronizada con la Empresa del directorio) */}
            <div className="space-y-1">
              <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">Plaza</Label>
              <Select
                value={company.plaza_id || ""}
                onValueChange={(v) => updateCompany({ plaza_id: v || null })}
              >
                <SelectTrigger className="h-9"><SelectValue placeholder="Sin plaza" /></SelectTrigger>
                <SelectContent>
                  {(plazas as any[]).map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.nombre}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Giro Comercial (Industrias, multi) — sincronizado con la Empresa */}
            <div className="space-y-1">
              <Label className="text-[11px] uppercase tracking-wide text-muted-foreground inline-flex items-center gap-1">
                <Briefcase className="h-3 w-3" /> Giro comercial (Industrias)
              </Label>
              <div className="flex flex-wrap gap-1 min-h-[28px]">
                {companyIndustrias.length === 0 && (
                  <span className="text-xs text-muted-foreground">Sin industrias asignadas.</span>
                )}
                {companyIndustrias.map((i) => (
                  <Badge key={i} variant="secondary" className="text-xs gap-1">
                    {industriasCatalog.find(c => c.clave === i)?.etiqueta || i}
                    <button type="button" onClick={() => removeIndustria(i)} className="hover:text-destructive">
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
              <Select value="" onValueChange={addIndustria}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Agregar industria..." /></SelectTrigger>
                <SelectContent>
                  {industriasCatalog
                    .filter((o) => !companyIndustrias.includes(o.clave))
                    .map((o) => (
                      <SelectItem key={o.clave} value={o.clave}>{o.etiqueta}</SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            {/* Contacto para seguimiento */}
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">Contacto para seguimiento</Label>
                {form.contact_id && (
                  <a
                    href={`/directory?tab=contacts&select=${form.contact_id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-primary hover:underline px-2 h-6"
                  >
                    <ExternalLink className="h-3 w-3" /> Ver
                  </a>
                )}
              </div>
              <div className="flex gap-1">
                <div className="flex-1">
                  <SearchableSelect
                    value={form.contact_id || ""}
                    onValueChange={setContact}
                    options={(companyContacts as any[]).map((c) => ({
                      value: c.id,
                      label: `${c.first_name || ""} ${c.last_name || ""}`.trim() + (c.job_title ? ` — ${c.job_title}` : ""),
                    }))}
                    placeholder="Seleccionar contacto..."
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-9 w-9 shrink-0"
                  disabled={!companyId}
                  title={companyId ? "Agregar contacto a la empresa" : "Primero vincula una empresa"}
                  onClick={() => { setEditContactData(null); setContactDialogOpen(true); }}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Correo Electrónico Contacto */}
            <div className="space-y-1">
              <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">Correo electrónico contacto</Label>
              <Input
                type="email"
                className="h-9"
                disabled={!form.contact_id}
                placeholder={form.contact_id ? "correo@dominio.com" : "Selecciona un contacto primero"}
                value={(() => {
                  const cc = (companyContacts as any[]).find((c) => c.id === form.contact_id);
                  return cc?.email ?? "";
                })()}
                onChange={(e) => {
                  const val = e.target.value;
                  qc.setQueryData(["credit-company-contacts", companyId], (old: any) =>
                    Array.isArray(old) ? old.map((c: any) => c.id === form.contact_id ? { ...c, email: val } : c) : old
                  );
                }}
                onBlur={async (e) => {
                  if (!form.contact_id) return;
                  const val = e.target.value || null;
                  const { error } = await supabase.from("contacts").update({ email: val }).eq("id", form.contact_id);
                  if (error) toast.error(error.message);
                  else qc.invalidateQueries({ queryKey: ["credit-company-contacts", companyId] });
                }}
              />
            </div>

            {/* Teléfono de Contacto */}
            <div className="space-y-1">
              <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">Teléfono de contacto</Label>
              <Input
                type="tel"
                className="h-9"
                disabled={!form.contact_id}
                placeholder={form.contact_id ? "10 dígitos" : "Selecciona un contacto primero"}
                value={(() => {
                  const cc = (companyContacts as any[]).find((c) => c.id === form.contact_id);
                  // Jerarquía: WhatsApp → Celular → Teléfono fijo
                  return cc?.whatsapp_phone || cc?.mobile || cc?.phone || "";
                })()}
                onChange={(e) => {
                  const val = e.target.value;
                  qc.setQueryData(["credit-company-contacts", companyId], (old: any) =>
                    Array.isArray(old) ? old.map((c: any) => {
                      if (c.id !== form.contact_id) return c;
                      const field = c.whatsapp_phone ? "whatsapp_phone" : (c.mobile ? "mobile" : "phone");
                      return { ...c, [field]: val };
                    }) : old
                  );
                  set("telefono", val);
                }}
                onBlur={async (e) => {
                  if (!form.contact_id) return;
                  const val = e.target.value || null;
                  const cc = (companyContacts as any[]).find((c) => c.id === form.contact_id);
                  const field: "whatsapp_phone" | "mobile" | "phone" =
                    cc?.whatsapp_phone ? "whatsapp_phone" : (cc?.mobile ? "mobile" : "phone");
                  const { error } = await (supabase as any).from("contacts").update({ [field]: val }).eq("id", form.contact_id);
                  if (error) toast.error(error.message);
                  else qc.invalidateQueries({ queryKey: ["credit-company-contacts", companyId] });
                  if (id) await supabase.from("credit_requests").update({ telefono: val }).eq("id", id);
                }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid grid-cols-5 w-full sm:w-auto bg-gradient-to-r from-violet-50 via-blue-50 to-emerald-50 p-1 h-auto gap-1 border border-violet-100">
          <TabsTrigger value="expediente" className="data-[state=active]:bg-gradient-to-br data-[state=active]:from-violet-500 data-[state=active]:to-fuchsia-600 data-[state=active]:text-white data-[state=active]:shadow-md text-violet-700 text-[10px] sm:text-xs px-1 sm:px-2 py-1.5 leading-tight text-center whitespace-normal break-words min-w-0 h-auto">
            Documentos y Formulario
          </TabsTrigger>
          <TabsTrigger value="firmas" className="data-[state=active]:bg-gradient-to-br data-[state=active]:from-emerald-500 data-[state=active]:to-teal-600 data-[state=active]:text-white data-[state=active]:shadow-md text-emerald-700 text-[10px] sm:text-xs px-1 sm:px-2 py-1.5 leading-tight text-center whitespace-normal break-words min-w-0 h-auto">
            <span className="sm:hidden">Formatos<br/>y Firmas</span><span className="hidden sm:inline">Formatos y Firmas</span>
          </TabsTrigger>
          <TabsTrigger value="seguimiento" className="data-[state=active]:bg-gradient-to-br data-[state=active]:from-amber-500 data-[state=active]:to-orange-600 data-[state=active]:text-white data-[state=active]:shadow-md text-amber-700 text-[10px] sm:text-xs px-1 sm:px-2 py-1.5 leading-tight text-center whitespace-normal break-words min-w-0 h-auto">
            Seguimiento
          </TabsTrigger>
          <TabsTrigger value="analisis" className="data-[state=active]:bg-gradient-to-br data-[state=active]:from-slate-600 data-[state=active]:to-slate-800 data-[state=active]:text-white data-[state=active]:shadow-md text-slate-700 text-[10px] sm:text-xs px-1 sm:px-2 py-1.5 leading-tight text-center whitespace-normal break-words min-w-0 h-auto">
            Análisis<br className="sm:hidden"/> Interno
          </TabsTrigger>
          <TabsTrigger value="comentarios" className="data-[state=active]:bg-gradient-to-br data-[state=active]:from-rose-500 data-[state=active]:to-pink-600 data-[state=active]:text-white data-[state=active]:shadow-md text-rose-700 text-[10px] sm:text-xs px-1 sm:px-2 py-1.5 leading-tight text-center whitespace-normal break-words min-w-0 h-auto">
            Comentarios
          </TabsTrigger>
        </TabsList>

        {/* ============ FORMULARIO ============ */}
        <TabsContent value="expediente" className="mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-[400px_minmax(0,1fr)] gap-4 items-start">
          <div className="min-w-0 space-y-6">
          <Card><CardContent className="pt-6 space-y-6">
            <Tabs value={formTab} onValueChange={setFormTab}>
              <TabsList className="grid grid-cols-3 w-full bg-gradient-to-r from-blue-50 to-indigo-50 p-1 h-auto gap-1 border border-blue-100">
                <TabsTrigger value="empresa" className="data-[state=active]:bg-white data-[state=active]:shadow-sm text-blue-700 text-[10px] sm:text-xs h-auto whitespace-normal break-words min-w-0 leading-tight flex-col sm:flex-row items-center gap-0.5 sm:gap-1.5 py-1.5">
                  <Building2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" /><span>Empresa</span><SecMark ok={secEmpresaOk} />
                </TabsTrigger>
                <TabsTrigger value="representacion" className="data-[state=active]:bg-white data-[state=active]:shadow-sm text-violet-700 text-[10px] sm:text-xs h-auto whitespace-normal break-words min-w-0 leading-tight flex-col sm:flex-row items-center gap-0.5 sm:gap-1.5 py-1.5">
                  <IdCard className="h-3 w-3 sm:h-3.5 sm:w-3.5" /><span>Representación</span><SecMark ok={secRepOk} />
                </TabsTrigger>
                <TabsTrigger value="financiero" className="data-[state=active]:bg-white data-[state=active]:shadow-sm text-emerald-700 text-[10px] sm:text-xs h-auto whitespace-normal break-words min-w-0 leading-tight flex-col sm:flex-row items-center gap-0.5 sm:gap-1.5 py-1.5">
                  <Landmark className="h-3 w-3 sm:h-3.5 sm:w-3.5" /><span>Financiero</span><SecMark ok={secFinOk} />
                </TabsTrigger>
              </TabsList>

              {/* Autocompletar con documentos (opcional) — visible en todas las pestañas internas */}
              {(() => {
                const palCsf  = DOC_PALETTE["Constancia de Situación Fiscal (CSF)"];
                const palIne  = DOC_PALETTE["Identificación oficial"];
                const palDom  = DOC_PALETTE["Comprobante de domicilio"];
                const palActa = DOC_PALETTE["Acta Constitutiva"];
                 const cardCls = (has: boolean, p: any) =>
                   `rounded-lg border-2 ${has ? "border-emerald-300" : p.border} bg-transparent p-3 flex flex-col gap-2 relative`;
                const badge = (has: boolean) =>
                  `absolute -top-2 right-3 inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${has ? "bg-emerald-500 text-white border-emerald-600" : "bg-slate-200 text-slate-700 border-slate-300"}`;
                const hasCsf  = docsForKind("csf").length > 0;
                const hasIne  = docsForKind("ine_front").length > 0;
                const hasDom  = docsForKind("comprobante_domicilio").length > 0;
                const hasActa = docsForKind("acta_constitutiva").length > 0;
                return (
                  <Card className="border-violet-200 bg-gradient-to-br from-violet-50 via-white to-blue-50 mt-4">
                    <CardContent className="pt-3 pb-3 space-y-2">
                      <div className="flex items-start gap-2.5">
                        <div className="h-7 w-7 rounded-md bg-violet-100 flex items-center justify-center shrink-0">
                          <Wand2 className="h-4 w-4 text-violet-700" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-semibold flex items-center gap-1.5 leading-tight">
                            Autocompletar con documentos
                            <span className="inline-flex items-center gap-1 text-[9px] uppercase tracking-wide bg-violet-100 text-violet-700 px-1.5 py-0.5 rounded">
                              <Sparkles className="h-3 w-3" /> Opcional
                            </span>
                          </p>
                          <p className="text-[11px] text-muted-foreground leading-snug">
                            Sube los documentos del solicitante y se autocompletarán los datos posibles del formulario. Es opcional pero ahorra mucha captura.
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8 border-violet-300 text-violet-700 hover:bg-violet-100"
                            onClick={() => setAutofillCollapsed(v => !v)}
                            title={autofillCollapsed ? "Mostrar documentos" : "Ocultar documentos"}
                          >
                            {autofillCollapsed ? (
                              <><ChevronDown className="h-3.5 w-3.5 mr-1" />Mostrar</>
                            ) : (
                              <><ChevronUp className="h-3.5 w-3.5 mr-1" />Ocultar</>
                            )}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            className="h-8"
                            onClick={handleSave}
                            disabled={saving}
                          >
                            {saving ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Save className="h-3.5 w-3.5 mr-1" />}
                            Guardar
                          </Button>
                        </div>
                      </div>
                      {!autofillCollapsed && (<>
                      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                        {/* CSF */}
                        <div className={cardCls(hasCsf, palCsf)}>
                          <span className={badge(hasCsf)}>
                            {hasCsf ? (<><Check className="h-2.5 w-2.5" />Subido</>) : "Opcional"}
                          </span>
                          <div className="flex items-start gap-2.5 min-w-0 pr-20">
                            <div className={`h-9 w-9 rounded-md flex items-center justify-center shrink-0 ${palCsf.iconBg}`}>
                              <FileText className={`h-4 w-4 ${palCsf.iconColor}`} />
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-sm leading-tight">Constancia de Situación Fiscal</p>
                            </div>
                          </div>
                          <label className="cursor-pointer block">
                            <input type="file" accept="application/pdf,image/*" className="hidden"
                              disabled={autofilling !== null}
                              onChange={(e) => { const f = e.target.files?.[0]; if (f) autofillFromFile(f, "csf", "CSF"); e.currentTarget.value = ""; }} />
                            <span className={`inline-flex items-center justify-center gap-1 w-full text-xs px-3 py-1.5 rounded-md border bg-white ${palCsf.btn}`}>
                              {autofilling === "csf" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
                              {hasCsf ? "Reemplazar CSF" : "Subir CSF"}
                            </span>
                          </label>
                          {docsForKind("csf").map((it) => (
                            <div key={it.id} className="flex items-center gap-1 w-full">
                              <button onClick={() => openDoc(it.url_archivo)} className="flex items-center gap-1 text-[10px] text-blue-700 hover:underline truncate flex-1 min-w-0">
                                <Paperclip className="h-2.5 w-2.5 shrink-0" /><span className="truncate">{it.nombre_archivo}</span>
                              </button>
                              <button type="button" disabled={autofilling !== null} onClick={() => extractFromDoc(it, "csf", "CSF")} title="Extraer datos" className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded border border-blue-300 text-blue-700 bg-white hover:bg-blue-50 disabled:opacity-50">
                                {autofilling === "csf" ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : <Wand2 className="h-2.5 w-2.5" />}
                                Extraer
                              </button>
                            </div>
                          ))}
                        </div>
                        {/* INE / Pasaporte */}
                        <div className={cardCls(hasIne, palIne)}>
                          <span className={badge(hasIne)}>
                            {hasIne ? (<><Check className="h-2.5 w-2.5" />Subido</>) : "Opcional"}
                          </span>
                          <div className="flex items-start gap-2.5 min-w-0 pr-20">
                            <div className={`h-9 w-9 rounded-md flex items-center justify-center shrink-0 ${palIne.iconBg}`}>
                              <IdCard className={`h-4 w-4 ${palIne.iconColor}`} />
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-sm leading-tight">INE / Pasaporte del Representante</p>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <label className="cursor-pointer">
                              <input type="file" accept="image/*,application/pdf" className="hidden"
                                disabled={autofilling !== null}
                                onChange={(e) => { const f = e.target.files?.[0]; if (f) autofillFromFile(f, "ine_front", "INE frente"); e.currentTarget.value = ""; }} />
                              <span className={`inline-flex items-center justify-center gap-1 w-full text-[11px] px-2 py-1.5 rounded-md border bg-white ${palIne.btn}`}>
                                {autofilling === "ine_front" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Camera className="h-3 w-3" />}
                                Frente
                              </span>
                            </label>
                            <label className="cursor-pointer">
                              <input type="file" accept="image/*,application/pdf" className="hidden"
                                disabled={autofilling !== null}
                                onChange={(e) => { const f = e.target.files?.[0]; if (f) autofillFromFile(f, "ine_back", "INE reverso"); e.currentTarget.value = ""; }} />
                              <span className={`inline-flex items-center justify-center gap-1 w-full text-[11px] px-2 py-1.5 rounded-md border bg-white ${palIne.btn}`}>
                                {autofilling === "ine_back" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Camera className="h-3 w-3" />}
                                Reverso
                              </span>
                            </label>
                            <label className="cursor-pointer">
                              <input type="file" accept="application/pdf,image/*" className="hidden"
                                disabled={autofilling !== null}
                                onChange={(e) => { const f = e.target.files?.[0]; if (f) autofillFromFile(f, "ine_full", "INE completa"); e.currentTarget.value = ""; }} />
                              <span className={`inline-flex items-center justify-center gap-1 w-full text-[11px] px-2 py-1.5 rounded-md border bg-white ${palIne.btn}`}>
                                {autofilling === "ine_full" ? <Loader2 className="h-3 w-3 animate-spin" /> : <FileUp className="h-3 w-3" />}
                                PDF INE
                              </span>
                            </label>
                            <label className="cursor-pointer">
                              <input type="file" accept="image/*,application/pdf" className="hidden"
                                disabled={autofilling !== null}
                                onChange={(e) => { const f = e.target.files?.[0]; if (f) autofillFromFile(f, "passport", "Pasaporte"); e.currentTarget.value = ""; }} />
                              <span className={`inline-flex items-center justify-center gap-1 w-full text-[11px] px-2 py-1.5 rounded-md border bg-white ${palIne.btn}`}>
                                {autofilling === "passport" ? <Loader2 className="h-3 w-3 animate-spin" /> : <FileUp className="h-3 w-3" />}
                                Pasaporte
                              </span>
                            </label>
                          </div>
                          {docsForKind("ine_front").map((it) => (
                            <div key={it.id} className="flex items-center gap-1 w-full">
                              <button onClick={() => openDoc(it.url_archivo)} className="flex items-center gap-1 text-[10px] text-violet-700 hover:underline truncate flex-1 min-w-0">
                                <Paperclip className="h-2.5 w-2.5 shrink-0" /><span className="truncate">{it.nombre_archivo}</span>
                              </button>
                              <button type="button" disabled={autofilling !== null} onClick={() => extractFromDoc(it, "ine_full", "INE / Pasaporte")} title="Extraer datos" className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded border border-violet-300 text-violet-700 bg-white hover:bg-violet-50 disabled:opacity-50">
                                {autofilling === "ine_full" ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : <Wand2 className="h-2.5 w-2.5" />}
                                Extraer
                              </button>
                            </div>
                          ))}
                        </div>
                        {/* Comprobante */}
                        <div className={cardCls(hasDom, palDom)}>
                          <span className={badge(hasDom)}>
                            {hasDom ? (<><Check className="h-2.5 w-2.5" />Subido</>) : "Opcional"}
                          </span>
                          <div className="flex items-start gap-2.5 min-w-0 pr-20">
                            <div className={`h-9 w-9 rounded-md flex items-center justify-center shrink-0 ${palDom.iconBg}`}>
                              <Home className={`h-4 w-4 ${palDom.iconColor}`} />
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-sm leading-tight">Comprobante de domicilio</p>
                            </div>
                          </div>
                          <label className="cursor-pointer block">
                            <input type="file" accept="application/pdf,image/*" className="hidden"
                              disabled={autofilling !== null}
                              onChange={(e) => { const f = e.target.files?.[0]; if (f) autofillFromFile(f, "comprobante_domicilio", "Comprobante"); e.currentTarget.value = ""; }} />
                            <span className={`inline-flex items-center justify-center gap-1 w-full text-xs px-3 py-1.5 rounded-md border bg-white ${palDom.btn}`}>
                              {autofilling === "comprobante_domicilio" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
                              {hasDom ? "Reemplazar comprobante" : "Subir comprobante"}
                            </span>
                          </label>
                          {docsForKind("comprobante_domicilio").map((it) => (
                            <div key={it.id} className="flex items-center gap-1 w-full">
                              <button onClick={() => openDoc(it.url_archivo)} className="flex items-center gap-1 text-[10px] text-amber-700 hover:underline truncate flex-1 min-w-0">
                                <Paperclip className="h-2.5 w-2.5 shrink-0" /><span className="truncate">{it.nombre_archivo}</span>
                              </button>
                              <button type="button" disabled={autofilling !== null} onClick={() => extractFromDoc(it, "comprobante_domicilio", "Comprobante")} title="Extraer datos" className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded border border-amber-300 text-amber-700 bg-white hover:bg-amber-50 disabled:opacity-50">
                                {autofilling === "comprobante_domicilio" ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : <Wand2 className="h-2.5 w-2.5" />}
                                Extraer
                              </button>
                            </div>
                          ))}
                        </div>
                        {/* Acta Constitutiva */}
                        {(form.tipo_persona ?? form.csf_tipo_persona ?? "moral") === "moral" && (
                          <div className={cardCls(hasActa, palActa)}>
                            <span className={badge(hasActa)}>
                              {hasActa ? (<><Check className="h-2.5 w-2.5" />Subido</>) : "Opcional"}
                            </span>
                            <div className="flex items-start gap-2.5 min-w-0 pr-20">
                              <div className={`h-9 w-9 rounded-md flex items-center justify-center shrink-0 ${palActa.iconBg}`}>
                                <ScrollText className={`h-4 w-4 ${palActa.iconColor}`} />
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-sm leading-tight">Acta Constitutiva</p>
                              </div>
                            </div>
                            <label className="cursor-pointer block">
                              <input type="file" accept="application/pdf,image/*" className="hidden"
                                disabled={autofilling !== null}
                                onChange={(e) => { const f = e.target.files?.[0]; if (f) autofillFromFile(f, "acta_constitutiva", "Acta Constitutiva"); e.currentTarget.value = ""; }} />
                              <span className={`inline-flex items-center justify-center gap-1 w-full text-xs px-3 py-1.5 rounded-md border bg-white ${palActa.btn}`}>
                                {autofilling === "acta_constitutiva" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
                                {hasActa ? "Reemplazar acta" : "Subir acta"}
                              </span>
                            </label>
                            {docsForKind("acta_constitutiva").map((it) => (
                              <div key={it.id} className="flex items-center gap-1 w-full">
                                <button onClick={() => openDoc(it.url_archivo)} className="flex items-center gap-1 text-[10px] text-indigo-700 hover:underline truncate flex-1 min-w-0">
                                  <Paperclip className="h-2.5 w-2.5 shrink-0" /><span className="truncate">{it.nombre_archivo}</span>
                                </button>
                                <button type="button" disabled={autofilling !== null} onClick={() => extractFromDoc(it, "acta_constitutiva", "Acta Constitutiva")} title="Extraer datos" className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded border border-indigo-300 text-indigo-700 bg-white hover:bg-indigo-50 disabled:opacity-50">
                                  {autofilling === "acta_constitutiva" ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : <Wand2 className="h-2.5 w-2.5" />}
                                  Extraer
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      <p className="text-[10px] text-muted-foreground pt-1">
                        Solo se llenarán los campos que estén vacíos; los datos ya capturados no se sobrescriben.
                      </p>
                      </>)}
                    </CardContent>
                  </Card>
                );
              })()}

              <TabsContent value="empresa" className="space-y-6 mt-5">
            <Section title="Datos generales" complete={!!(form.razon_social && form.rfc && form.telefono && form.correo_contacto && form.giro_comercial)}>
              <Field label="Razón social"><Input value={form.razon_social || ""} onChange={(e) => set("razon_social", e.target.value)} /></Field>
              <Field label="Nombre comercial"><Input value={form.nombre_comercial || ""} onChange={(e) => set("nombre_comercial", e.target.value)} /></Field>
              <Field label="RFC"><Input value={form.rfc || ""} onChange={(e) => set("rfc", e.target.value.toUpperCase())} /></Field>
              <Field label="Teléfono">
                {(() => {
                  const cc = (companyContacts as any[]).find((c) => c.id === form.contact_id);
                  const syncContact = form.sync_telefono_contacto === true;
                  const contactTel = cc?.whatsapp_phone || cc?.mobile || cc?.phone || "";
                  return (
                    <div className="space-y-1">
                      <Input
                        value={form.telefono || ""}
                        onChange={(e) => set("telefono", e.target.value)}
                        onBlur={async (e) => {
                          const val = e.target.value.trim();
                          if (syncContact && cc && val && val !== contactTel) {
                            const field: "whatsapp_phone" | "mobile" | "phone" = cc.whatsapp_phone ? "whatsapp_phone" : (cc.mobile ? "mobile" : "phone");
                            const { error } = await (supabase as any).from("contacts").update({ [field]: val }).eq("id", cc.id);
                            if (error) toast.error("No se pudo actualizar el contacto");
                            else { toast.success("Teléfono actualizado también en el contacto"); qc.invalidateQueries({ queryKey: ["credit-company-contacts", companyId] }); }
                          }
                        }}
                      />
                      {cc && (
                        <label className="inline-flex items-center gap-1.5 cursor-pointer text-[10px] text-muted-foreground">
                          <Switch
                            checked={syncContact}
                            onCheckedChange={(v) => { set("sync_telefono_contacto", v); supabase.from("credit_requests").update({ sync_telefono_contacto: v }).eq("id", id!); }}
                            className="scale-75"
                          />
                          <span>Al editar, actualizar también el contacto</span>
                        </label>
                      )}
                    </div>
                  );
                })()}
              </Field>
              <Field label="Correo de contacto">
                {(() => {
                  const cc = (companyContacts as any[]).find((c) => c.id === form.contact_id);
                  const syncContact = form.sync_correo_contacto === true;
                  return (
                    <div className="space-y-1">
                      <div className="flex gap-1">
                        <Input
                          value={form.correo_contacto || ""}
                          onChange={(e) => set("correo_contacto", e.target.value)}
                          onBlur={async (e) => {
                            const val = e.target.value.trim();
                            if (syncContact && cc && val && val !== (cc.email || "")) {
                              const { error } = await supabase.from("contacts").update({ email: val }).eq("id", cc.id);
                              if (error) toast.error("No se pudo actualizar el contacto");
                              else { toast.success("Correo actualizado también en el contacto"); qc.invalidateQueries({ queryKey: ["credit-company-contacts", companyId] }); }
                            }
                          }}
                        />
                        {cc?.email && (
                          <Button type="button" variant="outline" size="sm" className="h-8 px-2 text-xs whitespace-nowrap"
                            onClick={() => { set("correo_contacto", cc.email); supabase.from("credit_requests").update({ correo_contacto: cc.email }).eq("id", id!); }}
                            title={`Extraer de ${cc.first_name || ""} ${cc.last_name || ""}`.trim()}
                          >
                            Extraer del contacto
                          </Button>
                        )}
                      </div>
                      {cc && (
                        <label className="inline-flex items-center gap-1.5 cursor-pointer text-[10px] text-muted-foreground">
                          <Switch
                            checked={syncContact}
                            onCheckedChange={(v) => { set("sync_correo_contacto", v); supabase.from("credit_requests").update({ sync_correo_contacto: v }).eq("id", id!); }}
                            className="scale-75"
                          />
                          <span>Al editar, actualizar también el contacto</span>
                        </label>
                      )}
                    </div>
                  );
                })()}
              </Field>
              <Field label="Antigüedad *"><Input required placeholder="Ej. 15 años" className={!String(form.antiguedad || "").trim() ? "border-amber-400" : ""} value={form.antiguedad || ""} onChange={(e) => set("antiguedad", e.target.value)} /></Field>
            </Section>
            <Section title="Domicilio fiscal" complete={!!form.domicilio_fiscal}>
              <div className="sm:col-span-2">
                <Field label="Domicilio">
                  <AddressAutocompleteInput
                    label=""
                    showCoords={false}
                    showLocateButton={false}
                    placeholder="Buscar dirección en Google Maps..."
                    value={{
                      ...emptyAddress,
                      direccion_completa: form.domicilio_fiscal || "",
                      ciudad: form.ciudad_fiscal || null,
                      estado: form.estado_fiscal || null,
                    }}
                    onChange={(v: AddressValue) => {
                      setForm((f: any) => ({
                        ...f,
                        domicilio_fiscal: v.direccion_completa || "",
                        ciudad_fiscal: v.ciudad ?? f.ciudad_fiscal,
                        estado_fiscal: v.estado ?? f.estado_fiscal,
                      }));
                    }}
                  />
                </Field>
              </div>
              <Field label="Ciudad"><Input value={form.ciudad_fiscal || ""} onChange={(e) => set("ciudad_fiscal", e.target.value)} /></Field>
              <Field label="Estado"><Input value={form.estado_fiscal || ""} onChange={(e) => set("estado_fiscal", e.target.value)} /></Field>
            </Section>
            <Section title="Domicilio comercial" complete={!!form.domicilio_comercial}>
              <div className="sm:col-span-2">
                <Field label="Domicilio">
                  <AddressAutocompleteInput
                    label=""
                    showCoords={false}
                    showLocateButton={false}
                    placeholder="Buscar dirección en Google Maps..."
                    value={{
                      ...emptyAddress,
                      direccion_completa: form.domicilio_comercial || "",
                      ciudad: form.ciudad_comercial || null,
                    }}
                    onChange={(v: AddressValue) => {
                      setForm((f: any) => ({
                        ...f,
                        domicilio_comercial: v.direccion_completa || "",
                        ciudad_comercial: v.ciudad ?? f.ciudad_comercial,
                      }));
                    }}
                  />
                </Field>
              </div>
              <Field label="Ciudad"><Input value={form.ciudad_comercial || ""} onChange={(e) => set("ciudad_comercial", e.target.value)} /></Field>
            </Section>
            {(form.tipo_persona ?? form.csf_tipo_persona ?? "moral") === "moral" && (
              <Section title="Persona moral">
                <Field label="Escritura constitutiva"><Input value={form.escritura_constitutiva || ""} onChange={(e) => set("escritura_constitutiva", e.target.value)} /></Field>
                <Field label="Datos de registro"><Input value={form.datos_registro || ""} onChange={(e) => set("datos_registro", e.target.value)} /></Field>
                <Field label="Última asamblea"><Input value={form.ultima_asamblea || ""} onChange={(e) => set("ultima_asamblea", e.target.value)} /></Field>
                <Field label="Administrador / Presidente"><Input value={form.administrador_presidente || ""} onChange={(e) => set("administrador_presidente", e.target.value)} /></Field>
              </Section>
            )}
              </TabsContent>

              <TabsContent value="representacion" className="space-y-6 mt-5">
            <Section title="Representante legal" complete={!!(form.rep_legal_nombre && form.rep_legal_rfc)}>
              <Field label="Nombre"><Input value={form.rep_legal_nombre || ""} onChange={(e) => set("rep_legal_nombre", e.target.value)} /></Field>
              <Field label="CURP"><Input value={form.rep_legal_curp || ""} onChange={(e) => set("rep_legal_curp", e.target.value.toUpperCase())} /></Field>
              <Field label="RFC"><Input value={form.rep_legal_rfc || ""} onChange={(e) => set("rep_legal_rfc", e.target.value.toUpperCase())} /></Field>
              <Field label="Tipo ID"><Input value={form.rep_legal_tipo_id || ""} onChange={(e) => set("rep_legal_tipo_id", e.target.value)} /></Field>
              <Field label="Núm. ID"><Input value={form.rep_legal_num_id || ""} onChange={(e) => set("rep_legal_num_id", e.target.value)} /></Field>
              <Field label="Vencimiento ID"><Input type="date" value={form.rep_legal_vencimiento_id || ""} onChange={(e) => set("rep_legal_vencimiento_id", e.target.value || null)} /></Field>
              <Field label="Fecha nacimiento"><Input type="date" value={form.rep_legal_fecha_nacimiento || ""} onChange={(e) => set("rep_legal_fecha_nacimiento", e.target.value || null)} /></Field>
              <Field label="País nacimiento"><Input value={form.rep_legal_pais_nacimiento || ""} onChange={(e) => set("rep_legal_pais_nacimiento", e.target.value)} /></Field>
            </Section>
            <Section title="Aval / Obligado solidario" complete={form.requiere_aval === false || !form.aval_es_distinto || !!form.aval_nombre}>
              <div className="sm:col-span-2">
                <Field label="¿Esta solicitud requiere aval?">
                  <div className="flex items-center gap-2 h-9">
                    <Switch checked={form.requiere_aval !== false} onCheckedChange={(v) => set("requiere_aval", v)} />
                    <span className="text-sm">{form.requiere_aval !== false ? "Sí, requiere aval y su identificación" : "No requiere aval (se ocultan sus datos y documentos)"}</span>
                  </div>
                </Field>
              </div>
              {form.requiere_aval !== false && (<>
              <div className="sm:col-span-2 rounded-md border border-amber-200 bg-amber-50/60 px-3 py-2 text-[11px] text-amber-900 leading-snug">
                <span className="font-medium">Importante:</span> En el caso de <span className="font-medium">Persona Moral</span>, el <span className="font-medium">representante legal</span> puede ser el aval. Si el aval es otra persona, se requiere también su identificación oficial y comprobante de domicilio. <span className="font-medium">En caso de no contar con aval, contacte a su ejecutivo.</span>
              </div>
              <div className="sm:col-span-2">
                <Field label="¿El aval es una persona distinta?">
                  <div className="flex items-center gap-2 h-9">
                    <Switch checked={!!form.aval_es_distinto} onCheckedChange={(v) => set("aval_es_distinto", v)} />
                    <span className="text-sm">{form.aval_es_distinto ? "Sí, es otra persona" : "No, es el mismo representante legal / solicitante"}</span>
                  </div>
                </Field>
              </div>
              {(
                <>
                  {form.aval_es_distinto && (() => {
                    const palIne = DOC_PALETTE["Identificación oficial"];
                    const palDom = DOC_PALETTE["Comprobante de domicilio"];
                    const hasIne = docsForKind("aval_ine_front").length > 0;
                    const hasDom = docsForKind("aval_comprobante_domicilio").length > 0;
                     const cardCls = (has: boolean, p: any) =>
                       `rounded-lg border-2 ${has ? "border-emerald-300" : p.border} bg-transparent p-3 flex flex-col gap-2 relative`;
                    const badge = (has: boolean) =>
                      `absolute -top-2 right-3 inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${has ? "bg-emerald-500 text-white border-emerald-600" : "bg-slate-200 text-slate-700 border-slate-300"}`;
                    return (
                      <div className="sm:col-span-2 grid sm:grid-cols-2 gap-3">
                        {/* INE / Pasaporte del Aval */}
                        <div className={cardCls(hasIne, palIne)}>
                          <span className={badge(hasIne)}>
                            {hasIne ? (<><Check className="h-2.5 w-2.5" />Subido</>) : "Opcional"}
                          </span>
                          <div className="flex items-start gap-2.5 min-w-0 pr-20">
                            <div className={`h-9 w-9 rounded-md flex items-center justify-center shrink-0 ${palIne.iconBg}`}>
                              <IdCard className={`h-4 w-4 ${palIne.iconColor}`} />
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-sm leading-tight">INE / Pasaporte del Aval</p>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <label className="cursor-pointer">
                              <input type="file" accept="image/*,application/pdf" className="hidden"
                                disabled={autofilling !== null}
                                onChange={(e) => { const f = e.target.files?.[0]; if (f) autofillFromFile(f, "aval_ine_front", "INE Aval frente"); e.currentTarget.value = ""; }} />
                              <span className={`inline-flex items-center justify-center gap-1 w-full text-[11px] px-2 py-1.5 rounded-md border bg-white ${palIne.btn}`}>
                                {autofilling === "aval_ine_front" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Camera className="h-3 w-3" />}
                                Frente
                              </span>
                            </label>
                            <label className="cursor-pointer">
                              <input type="file" accept="image/*,application/pdf" className="hidden"
                                disabled={autofilling !== null}
                                onChange={(e) => { const f = e.target.files?.[0]; if (f) autofillFromFile(f, "aval_ine_back", "INE Aval reverso"); e.currentTarget.value = ""; }} />
                              <span className={`inline-flex items-center justify-center gap-1 w-full text-[11px] px-2 py-1.5 rounded-md border bg-white ${palIne.btn}`}>
                                {autofilling === "aval_ine_back" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Camera className="h-3 w-3" />}
                                Reverso
                              </span>
                            </label>
                            <label className="cursor-pointer">
                              <input type="file" accept="application/pdf,image/*" className="hidden"
                                disabled={autofilling !== null}
                                onChange={(e) => { const f = e.target.files?.[0]; if (f) autofillFromFile(f, "aval_ine_full", "INE Aval completa"); e.currentTarget.value = ""; }} />
                              <span className={`inline-flex items-center justify-center gap-1 w-full text-[11px] px-2 py-1.5 rounded-md border bg-white ${palIne.btn}`}>
                                {autofilling === "aval_ine_full" ? <Loader2 className="h-3 w-3 animate-spin" /> : <FileUp className="h-3 w-3" />}
                                PDF INE
                              </span>
                            </label>
                            <label className="cursor-pointer">
                              <input type="file" accept="image/*,application/pdf" className="hidden"
                                disabled={autofilling !== null}
                                onChange={(e) => { const f = e.target.files?.[0]; if (f) autofillFromFile(f, "aval_passport", "Pasaporte Aval"); e.currentTarget.value = ""; }} />
                              <span className={`inline-flex items-center justify-center gap-1 w-full text-[11px] px-2 py-1.5 rounded-md border bg-white ${palIne.btn}`}>
                                {autofilling === "aval_passport" ? <Loader2 className="h-3 w-3 animate-spin" /> : <FileUp className="h-3 w-3" />}
                                Pasaporte
                              </span>
                            </label>
                          </div>
                          {docsForKind("aval_ine_front").map((it) => (
                            <div key={it.id} className="flex items-center gap-1 w-full">
                              <button onClick={() => openDoc(it.url_archivo)} className="flex items-center gap-1 text-[10px] text-violet-700 hover:underline truncate flex-1 min-w-0">
                                <Paperclip className="h-2.5 w-2.5 shrink-0" /><span className="truncate">{it.nombre_archivo}</span>
                              </button>
                              <button type="button" disabled={autofilling !== null} onClick={() => extractFromDoc(it, "aval_ine_full", "INE Aval")} title="Extraer datos" className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded border border-violet-300 text-violet-700 bg-white hover:bg-violet-50 disabled:opacity-50">
                                {autofilling === "aval_ine_full" ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : <Wand2 className="h-2.5 w-2.5" />}
                                Extraer
                              </button>
                            </div>
                          ))}
                        </div>
                        {/* Comprobante de domicilio del Aval */}
                        <div className={cardCls(hasDom, palDom)}>
                          <span className={badge(hasDom)}>
                            {hasDom ? (<><Check className="h-2.5 w-2.5" />Subido</>) : "Opcional"}
                          </span>
                          <div className="flex items-start gap-2.5 min-w-0 pr-20">
                            <div className={`h-9 w-9 rounded-md flex items-center justify-center shrink-0 ${palDom.iconBg}`}>
                              <Home className={`h-4 w-4 ${palDom.iconColor}`} />
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-sm leading-tight">Comprobante de domicilio del Aval</p>
                            </div>
                          </div>
                          <label className="cursor-pointer block">
                            <input type="file" accept="application/pdf,image/*" className="hidden"
                              disabled={autofilling !== null}
                              onChange={(e) => { const f = e.target.files?.[0]; if (f) autofillFromFile(f, "aval_comprobante_domicilio", "Comprobante Aval"); e.currentTarget.value = ""; }} />
                            <span className={`inline-flex items-center justify-center gap-1 w-full text-xs px-3 py-1.5 rounded-md border bg-white ${palDom.btn}`}>
                              {autofilling === "aval_comprobante_domicilio" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
                              {hasDom ? "Reemplazar comprobante" : "Subir comprobante"}
                            </span>
                          </label>
                          {docsForKind("aval_comprobante_domicilio").map((it) => (
                            <div key={it.id} className="flex items-center gap-1 w-full">
                              <button onClick={() => openDoc(it.url_archivo)} className="flex items-center gap-1 text-[10px] text-amber-700 hover:underline truncate flex-1 min-w-0">
                                <Paperclip className="h-2.5 w-2.5 shrink-0" /><span className="truncate">{it.nombre_archivo}</span>
                              </button>
                              <button type="button" disabled={autofilling !== null} onClick={() => extractFromDoc(it, "aval_comprobante_domicilio", "Comprobante Aval")} title="Extraer datos" className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded border border-amber-300 text-amber-700 bg-white hover:bg-amber-50 disabled:opacity-50">
                                {autofilling === "aval_comprobante_domicilio" ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : <Wand2 className="h-2.5 w-2.5" />}
                                Extraer
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                  {form.aval_es_distinto ? (
                    <>
                      <Field label="Nombre"><Input value={form.aval_nombre || ""} onChange={(e) => set("aval_nombre", e.target.value)} /></Field>
                      <Field label="Relación"><Input value={form.aval_relacion || ""} onChange={(e) => set("aval_relacion", e.target.value)} /></Field>
                    </>
                  ) : (
                    <>
                      <Field label="Nombre (se toma del representante legal)"><Input readOnly disabled value={form.rep_legal_nombre || form.razon_social || ""} /></Field>
                      <Field label="Relación"><Input readOnly disabled value={relacionAvalMismaPersona(form)} /></Field>
                      <p className="sm:col-span-2 text-[11px] text-muted-foreground">Capture su dirección particular y régimen conyugal para que aparezcan en la solicitud impresa.</p>
                    </>
                  )}
                  <div className="sm:col-span-2">
                    <Field label="Dirección">
                      <AddressAutocompleteInput
                        label=""
                        showCoords={false}
                        showLocateButton={false}
                        placeholder="Buscar dirección en Google Maps..."
                        value={{
                          ...emptyAddress,
                          direccion_completa: form.aval_direccion || "",
                          ciudad: form.aval_ciudad || null,
                        }}
                        onChange={(v: AddressValue) => {
                          setForm((f: any) => ({
                            ...f,
                            aval_direccion: v.direccion_completa || "",
                            aval_ciudad: v.ciudad ?? f.aval_ciudad,
                          }));
                        }}
                      />
                    </Field>
                  </div>
                  <Field label="Régimen conyugal">
                    <Select value={form.aval_regimen_conyugal || ""} onValueChange={(v) => set("aval_regimen_conyugal", v)}>
                      <SelectTrigger><SelectValue placeholder="Selecciona régimen" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Sociedad conyugal">Sociedad conyugal</SelectItem>
                        <SelectItem value="Separación de bienes">Separación de bienes</SelectItem>
                        <SelectItem value="Sociedad legal">Sociedad legal</SelectItem>
                        <SelectItem value="Soltero(a)">Soltero(a)</SelectItem>
                        <SelectItem value="No aplica">No aplica</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                </>
              )}
            </>)}
            </Section>
              </TabsContent>

              <TabsContent value="financiero" className="space-y-6 mt-5">
            <Repeater
              title="Accionistas"
              value={form.accionistas || []}
              onChange={(v) => set("accionistas", v)}
              fields={[
                { key: "nombre", label: "Nombre accionista" },
                { key: "acciones", label: "Número de acciones", type: "number" },
              ]}
            />
            <Repeater
              title="Datos bancarios"
              value={form.datos_bancarios || []}
              onChange={(v) => set("datos_bancarios", v)}
              fields={[
                { key: "banco", label: "Banco" },
                { key: "cuenta", label: "Número de cuenta" },
                { key: "clabe", label: "CLABE interbancaria" },
              ]}
            />
            <Repeater
              title="Referencias comerciales"
              value={form.referencias_comerciales || []}
              onChange={(v) => set("referencias_comerciales", v)}
              fields={[
                { key: "empresa", label: "Empresa" },
                { key: "contacto", label: "Contacto" },
                { key: "telefono", label: "Teléfono" },
              ]}
              minRequired={3}
            />
              </TabsContent>

            </Tabs>
          </CardContent></Card>
          <div className="flex justify-end">
            <Button onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
              Guardar
            </Button>
          </div>
          </div>

        {/* ============ DOCUMENTOS ============ */}
        <div className="order-first space-y-4 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto pr-1">
          <Card><CardContent className="pt-6 space-y-4">
            <CreditoPaquetePanel creditId={id!} docTypes={docTypes as any[]} docs={docs as any[]} onDocsChanged={() => refetchDocs()} />
            {docTypes.length === 0 ? (
              <p className="text-muted-foreground text-sm">No hay tipos de documento configurados.</p>
            ) : (
              (() => {
                const poderRequerido = form.poder_representante_requerido === true;
                const registroRequerido = form.registro_publico_requerido === true;
                const estadoCuentaRequerido = form.estado_cuenta_requerido === true;
                const OPT_IN_DOC_COLS: Record<string, string> = {
                  "Poder del Representante Legal": "poder_representante_requerido",
                  "Registro Público de la Propiedad": "registro_publico_requerido",
                  "Estado de cuenta bancario": "estado_cuenta_requerido",
                };
                const isOptInDoc = (nombre: string) => nombre in OPT_IN_DOC_COLS;
                const optInChecked = (nombre: string) => {
                  if (nombre === "Poder del Representante Legal") return poderRequerido;
                  if (nombre === "Registro Público de la Propiedad") return registroRequerido;
                  if (nombre === "Estado de cuenta bancario") return estadoCuentaRequerido;
                  return false;
                };
                const isRequerido = (dt: any) => {
                  if (!dt.requerido) return false;
                  if (isOptInDoc(dt.nombre)) return optInChecked(dt.nombre);
                  return true;
                };
                const visible = (docTypes as any[]).filter((dt) => {
                  if (form.tipo === "cescemex" && !dt.aplica_cescemex) return false;
                  if (form.tipo === "directo" && !dt.aplica_directo) return false;
                  if (dt.aplica_si_aval_distinto && (form.requiere_aval === false || !form.aval_es_distinto)) return false;
                  const tp = form.tipo_persona ?? form.csf_tipo_persona ?? "moral";
                  if (tp === "moral" && dt.aplica_moral === false) return false;
                  if (tp === "fisica" && dt.aplica_fisica === false) return false;
                  return true;
                });
                const hasDocs = (dt: any) => (docs as any[]).some((d) => d.doc_type_id === dt.id);
                const GROUP_COLOR: Record<string, string> = {
                  fiscal: "text-blue-700",
                  identidad: "text-violet-700",
                  domicilio: "text-amber-700",
                  legal: "text-indigo-700",
                  negocio: "text-cyan-700",
                  bancario: "text-orange-700",
                  aval: "text-rose-700",
                  otros: "text-slate-700",
                };
                 const docLabel = (dt: any): string => {
                   const n = (dt.nombre || "").toLowerCase();
                   if (n.includes("identificación oficial")) {
                     const tpl = form.tipo_persona ?? form.csf_tipo_persona ?? "moral";
                     return tpl === "fisica" ? "Identificación oficial del solicitante" : "Identidad del representante legal";
                   }
                   return dt.nombre;
                 };
                 const groupFor = (dt: any): { key: string; label: string } => {
                  const n = (dt.nombre || "").toLowerCase();
                  if (dt.aplica_si_aval_distinto || n.includes("aval")) return { key: "aval", label: "Aval / Obligado solidario" };
                  if (n.includes("csf") || n.includes("situación fiscal") || n.includes("opinión") || n.includes("32-d")) return { key: "fiscal", label: "Documentos fiscales" };
                  if (n.includes("identificación") || n.includes("pasaporte") || n.includes("ine")) return { key: "identidad", label: "Identidad del representante" };
                  if (n.includes("comprobante de domicilio")) return { key: "domicilio", label: "Domicilio" };
                  if (n.includes("acta") || n.includes("poder") || n.includes("registro público")) return { key: "legal", label: "Sociedad y legal" };
                  if (n.includes("foto") || n.includes("croquis") || n.includes("maps")) return { key: "negocio", label: "Negocio" };
                  if (n.includes("bancario") || n.includes("cuenta")) return { key: "bancario", label: "Bancarios" };
                  return { key: "otros", label: "Otros" };
                };
                const order = ["fiscal", "identidad", "domicilio", "legal", "negocio", "bancario", "aval", "otros"];
                const groups: Record<string, { label: string; items: any[] }> = {};
                for (const dt of visible) {
                  const g = groupFor(dt);
                  if (!groups[g.key]) groups[g.key] = { label: g.label, items: [] };
                  groups[g.key].items.push(dt);
                }
                const totalReq = visible.filter((d) => isRequerido(d)).length;
                const doneReq = visible.filter((d) => isRequerido(d) && hasDocs(d)).length;
                const pct = totalReq > 0 ? Math.round((doneReq / totalReq) * 100) : 0;
                const toggleDocRequerido = async (nombre: string) => {
                  const col = OPT_IN_DOC_COLS[nombre];
                  if (!col) return;
                  const actual = (form as any)[col] === true;
                  const nuevo = !actual;
                  set(col as any, nuevo);
                  await (supabase as any).from("credit_requests").update({ [col]: nuevo }).eq("id", id!);
                  toast.success(nuevo ? `${nombre} marcado como requerido` : `${nombre} marcado como no requerido`);
                };
                return (
                  <TooltipProvider delayDuration={150}>
                  <div className="space-y-5">
                    {/* Progreso global */}
                    <div className="rounded-lg border border-blue-200 bg-gradient-to-r from-blue-50 to-violet-50 p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-blue-900">Progreso del expediente</span>
                        <span className="text-blue-700 font-semibold">{doneReq} de {totalReq} requeridos · {pct}%</span>
                      </div>
                      <Progress value={pct} className="h-2" />
                    </div>
                    {order.filter((k) => groups[k]).map((k) => {
                      const g = groups[k];
                      const isLegalGroup = k === "legal";
                      const reqCount = g.items.filter((d) => isRequerido(d)).length;
                      const reqDone = g.items.filter((d) => isRequerido(d) && hasDocs(d)).length;
                      const allDone = g.items.every((d) => !isRequerido(d) || hasDocs(d));
                      return (
                        <div key={k} className="space-y-2">
                          <div className="flex items-center justify-between gap-2 border-b pb-1.5">
                            <div className="flex items-center gap-2">
                              <h3 className={`text-sm font-semibold uppercase tracking-wide ${GROUP_COLOR[k] || "text-slate-700"}`}>{g.label}</h3>
                            </div>
                            {reqCount > 0 && (
                              <span className={`text-[11px] px-2 py-0.5 rounded-full border ${allDone ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"}`}>
                                {reqDone}/{reqCount} requeridos
                              </span>
                            )}
                          </div>
                          <div className="rounded-lg border border-border/60 divide-y divide-border/50 overflow-hidden bg-background/60">
                            {g.items.map((dt) => {
                              const items = (docs as any[]).filter((d) => d.doc_type_id === dt.id);
                              const palette = DOC_PALETTE[dt.nombre] || DOC_PALETTE.__default;
                              const Icon = palette.icon;
                              const canAdd = dt.permite_multiples || items.length === 0;
                              const hasItems = items.length > 0;
                              return (
                      <div key={dt.id} className={`px-2 py-1.5 ${hasItems ? "bg-emerald-50/50" : (isRequerido(dt) ? "bg-amber-50/40" : "")}`}>
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`h-5 w-5 rounded flex items-center justify-center shrink-0 ${palette.iconBg}`}>
                            <Icon className={`h-3 w-3 ${palette.iconColor}`} />
                          </div>
                           <p className="text-xs font-medium leading-tight truncate flex-1 min-w-0" title={docLabel(dt)}>
                             {docLabel(dt)} {isRequerido(dt) && <span className="text-red-600">*</span>}
                          </p>
                          {dt.instrucciones_cliente && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <button
                                  type="button"
                                  aria-label={`Información de ${dt.nombre}`}
                                  className="h-3.5 w-3.5 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-600 flex items-center justify-center shrink-0 cursor-help transition-colors"
                                >
                                  <Info className="h-2.5 w-2.5" />
                                </button>
                              </TooltipTrigger>
                              <TooltipContent side="bottom" align="start" className="max-w-[260px] text-[11px] leading-snug p-2.5">
                                <p className="font-semibold mb-0.5">{docLabel(dt)}</p>
                                <p className="font-normal text-muted-foreground">{dt.instrucciones_cliente}</p>
                              </TooltipContent>
                            </Tooltip>
                          )}
                          {isOptInDoc(dt.nombre) && (
                            <Switch
                              checked={optInChecked(dt.nombre)}
                              onCheckedChange={() => toggleDocRequerido(dt.nombre)}
                              className="scale-[0.6] shrink-0"
                            />
                          )}
                          <span className={`shrink-0 text-[9px] font-semibold px-1.5 py-0.5 rounded-full border ${hasItems ? "bg-emerald-500 text-white border-emerald-600" : (isRequerido(dt) ? "bg-amber-500 text-white border-amber-600" : "bg-slate-200 text-slate-700 border-slate-300")}`}>
                            {hasItems ? `OK${items.length > 1 ? ` ${items.length}` : ""}` : (isRequerido(dt) ? "Req" : "Opc")}
                          </span>
                          {canAdd && (
                            <Button size="icon" variant="ghost" className="h-6 w-6 shrink-0" title={items.length > 0 ? "Agregar otro" : "Subir documento"} onClick={() => openUploadDialog(dt.id, dt.nombre)}>
                              <FileUp className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                        {items.length > 0 && (
                          <div className="mt-1 space-y-0.5 pl-7">
                            {items.map((it: any) => (
                              (() => {
                                const vs = vencStatus(it.fecha_vencimiento);
                                const requiereVerif = it.metadata?.requiere_verificacion;
                                const extractKind = kindForDocTypeName(dt.nombre);
                                return (
                                  <div key={it.id} className="flex items-center gap-1 text-[11px] min-w-0">
                                    <button onClick={() => openDoc(it.url_archivo)} className="truncate text-left hover:underline flex-1 min-w-0">{it.nombre_archivo}</button>
                                    <button onClick={() => openEditFecha(it)} className="hidden sm:inline-flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground shrink-0" title="Fecha de emisión">
                                      <CalendarClock className="h-3 w-3" />
                                      {it.fecha_emision ? format(new Date(it.fecha_emision + "T00:00:00"), "dd/MM/yy") : "—"}
                                    </button>
                                    {vs && <span className={`shrink-0 px-1 py-0.5 rounded border text-[9px] ${vs.cls}`}>{vs.label}</span>}
                                    <span className={`shrink-0 px-1 py-0.5 rounded text-[9px] border ${
                                      it.estado === "recibido" ? "bg-blue-50 text-blue-700 border-blue-200" :
                                      it.estado === "rechazado" ? "bg-red-50 text-red-700 border-red-200" :
                                      it.estado === "vencido" ? "bg-amber-50 text-amber-700 border-amber-200" :
                                      "bg-slate-50 text-slate-700 border-slate-200"
                                    }`}>{it.estado}</span>
                                    {extractKind && (
                                      <Button size="icon" variant="ghost" disabled={autofilling !== null} className="h-5 w-5 shrink-0 text-violet-700" title="Extraer datos con IA" onClick={() => extractFromDoc(it, extractKind, dt.nombre)}>
                                        {autofilling === extractKind ? <Loader2 className="h-3 w-3 animate-spin" /> : <Wand2 className="h-3 w-3" />}
                                      </Button>
                                    )}
                                    {requiereVerif && (
                                      <Button size="icon" variant="ghost" className="h-5 w-5 shrink-0 text-amber-700" title="Verificar" onClick={() => setVerifyDoc(it)}>
                                        <AlertTriangle className="h-3 w-3" />
                                      </Button>
                                    )}
                                    {it.estado !== "recibido" && (
                                      <Button size="icon" variant="ghost" className="h-5 w-5 shrink-0" title="Aprobar" onClick={() => setDocEstado(it.id, "recibido")}><Check className="h-3 w-3" /></Button>
                                    )}
                                    <Button size="icon" variant="ghost" className="h-5 w-5 shrink-0" title="Rechazar" onClick={() => { const m = prompt("Motivo de rechazo:"); if (m) setDocEstado(it.id, "rechazado", m); }}><X className="h-3 w-3" /></Button>
                                    <Button size="icon" variant="ghost" className="h-5 w-5 shrink-0 text-destructive" title="Eliminar" onClick={() => deleteDoc(it.id, it.url_archivo)}><Trash2 className="h-3 w-3" /></Button>
                                  </div>
                                );
                              })()
                            ))}
                          </div>
                        )}
                      </div>
                              );
                             })}
                           </div>
                         </div>
                       );
                     })}
                   </div>
                   </TooltipProvider>
                 );
              })()
            )}

            {/* Documentos adicionales (sin tipo) */}
            <div className="rounded-lg border border-fuchsia-200 bg-gradient-to-br from-fuchsia-50 to-pink-50 p-3">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-md bg-fuchsia-100 flex items-center justify-center">
                    <Paperclip className="h-4 w-4 text-fuchsia-700" />
                  </div>
                  <p className="text-sm font-medium">Otros documentos</p>
                </div>
                <Button size="sm" variant="outline" className="h-7 px-2 text-xs border-fuchsia-300 text-fuchsia-700 hover:bg-fuchsia-100" onClick={() => openUploadDialog(null, "Otro")}>
                  <Plus className="h-3.5 w-3.5 mr-1" />Adjuntar archivo
                </Button>
              </div>
              <div className="space-y-1">
                {(docs as any[]).filter((d) => !d.doc_type_id).map((it: any) => (
                  <div key={it.id} className="flex items-center justify-between gap-2 text-xs bg-white/70 rounded px-2 py-1.5 border border-white">
                    <button onClick={() => openDoc(it.url_archivo)} className="truncate text-left hover:underline flex-1">{it.nombre_archivo}</button>
                    <Button size="icon" variant="ghost" className="h-6 w-6 text-destructive" onClick={() => deleteDoc(it.id, it.url_archivo)}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                ))}
              </div>
            </div>
          </CardContent></Card>
        </div>
          </div>
        </TabsContent>

        {/* ============ FIRMAS ============ */}
        <TabsContent value="firmas" className="space-y-4 mt-4">
          <Card><CardContent className="pt-6 space-y-3 p-0 sm:p-0">
            {(() => {
              const tp = form.tipo_persona ?? form.csf_tipo_persona ?? "moral";
              const base = CREDITO_FIRMAS.filter((f) => {
                if (f.key === "lfpiorpi" && !SHOW_BENEFICIARIO_CONTROLADOR) {
                  // mantener visible: lfpiorpi ahora es "Recursos de Procedencia Lícita"
                }
                if (f.key === "solicitud") return false; // se reemplaza por entrada por empresa
                return !(f.personaMoralOnly && tp !== "moral");
              });
              const solicitudEntries: any[] = [];
              if ((form as any).solicita_lumaggs) {
                solicitudEntries.push({
                  key: "solicitud-lumaggs",
                  label: "Solicitud de crédito · Lumaggs (Chevron)",
                  fechaCol: "firma_solicitud_lumaggs_fecha",
                  nombreCol: "firma_solicitud_lumaggs_nombre",
                  personaMoralOnly: false,
                });
              }
              if ((form as any).solicita_galsa) {
                solicitudEntries.push({
                  key: "solicitud-galsa",
                  label: "Solicitud de crédito · Galsa (Phillips 66)",
                  fechaCol: "firma_solicitud_galsa_fecha",
                  nombreCol: "firma_solicitud_galsa_nombre",
                  personaMoralOnly: false,
                });
              }
              const all = [...solicitudEntries, ...base];
              return (
                <div className="space-y-3 p-4 sm:p-6">
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-violet-200 bg-gradient-to-r from-violet-50 to-blue-50 text-violet-700 hover:from-violet-100 hover:to-blue-100 hover:text-violet-800 text-[10px] font-semibold uppercase tracking-widest"
                      onClick={() => {
                        if (all.length === 0) return;
                        const joined = all.map((f) => f.key).join(",");
                        const w = window.open(`/credito/${id}/imprimir/${joined}`, "_blank");
                        if (!w) {
                          toast.error(
                            "Tu navegador bloqueó la ventana emergente. Permite pop-ups para este sitio y vuelve a intentar."
                          );
                        } else {
                          toast.success(`Generando ${all.length} documento(s) en una sola vista`);
                        }
                      }}
                    >
                      <Printer className="h-3.5 w-3.5 mr-1.5" />Generar Todos
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-[10px] font-semibold uppercase tracking-widest"
                      onClick={() => descargarFormatoBlanco()}
                    >
                      Descargar formato en blanco
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-blue-200 bg-gradient-to-r from-blue-50 to-cyan-50 text-blue-700 hover:from-blue-100 hover:to-cyan-100 hover:text-blue-800 text-[10px] font-semibold uppercase tracking-widest"
                      asChild
                    >
                      <label className="cursor-pointer">
                        <Files className="h-3.5 w-3.5 mr-1.5" />Subir varios PDFs
                        <input
                          type="file"
                          accept="application/pdf"
                          multiple
                          className="hidden"
                          onChange={(e) => {
                            const files = Array.from(e.target.files || []);
                            e.currentTarget.value = "";
                            if (files.length > 0) startMultiFirmaUpload(files);
                          }}
                        />
                      </label>
                    </Button>
                  </div>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Documento</TableHead>
                        <TableHead>Estado</TableHead>
                        <TableHead className="text-right">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {all.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={3} className="text-center text-muted-foreground py-8">
                            Sin documentos para firmar.
                          </TableCell>
                        </TableRow>
                      ) : all.map((f) => {
                        const fecha = (form as any)[f.fechaCol];
                        const nombre = (form as any)[f.nombreCol];
                        const docIdCol = `${f.fechaCol.replace("_fecha", "")}_doc_id`;
                        const docId = (form as any)[docIdCol];
                        const doc = (docs as any[] | undefined)?.find((d) => d.id === docId);
                        return (
                          <TableRow key={f.key}>
                            <TableCell>
                              <div className="flex items-start gap-2 min-w-0">
                                <ShieldCheck className={`h-4 w-4 mt-0.5 shrink-0 ${fecha ? "text-emerald-600" : "text-muted-foreground/40"}`} />
                                <span className="font-medium">{f.label}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              {fecha ? (
                                <div className="flex flex-col gap-0.5">
                                  <Badge variant="outline" className="w-fit border-emerald-300 text-emerald-700">Firmado</Badge>
                                  <span className="text-xs text-muted-foreground">
                                    {nombre} · {format(new Date(fecha), "dd/MM/yyyy HH:mm")}
                                  </span>
                                  {doc?.url_archivo && (
                                    <button
                                      type="button"
                                      className="text-xs text-emerald-700 hover:underline w-fit"
                                      onClick={() => openDoc(doc.url_archivo)}
                                    >
                                      Ver documento firmado
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <Badge variant="secondary">Pendiente de firmar</Badge>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex flex-wrap gap-1.5 justify-end">
                                <Button size="icon" variant="ghost" onClick={() => openFirmaPdf(f)} title="Generar PDF">
                                  <Printer className="h-4 w-4" />
                                </Button>
                                <Button size="icon" variant="ghost" asChild title={fecha ? "Reemplazar firmado" : "Subir firmado"} className="h-auto py-1">
                                  <label className="cursor-pointer flex flex-col items-center justify-center gap-0.5">
                                    <Upload className="h-4 w-4" />
                                    <span className="text-[9px] leading-none font-medium">Subir</span>
                                    <input
                                      type="file"
                                      accept="application/pdf,image/*"
                                      className="hidden"
                                      onChange={async (e) => {
                                        const file = e.target.files?.[0];
                                        e.currentTarget.value = "";
                                        if (file) await uploadFirmaDoc(f, file);
                                      }}
                                    />
                                  </label>
                                </Button>
                                <Button size="icon" variant="ghost" disabled title="Firmar en línea (próximamente)">
                                  <PenSquare className="h-4 w-4" />
                                </Button>
                                {fecha && (
                                  <Button size="icon" variant="ghost" onClick={() => clearFirma(f)} title="Limpiar">
                                    <X className="h-4 w-4" />
                                  </Button>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                  <p className="text-xs text-muted-foreground pt-2">
                    Genera el PDF, imprime y firma físicamente, luego sube el documento escaneado. La firma en línea estará disponible próximamente.
                  </p>
                </div>
              );
            })()}
          </CardContent></Card>
        </TabsContent>

        {/* ============ SEGUIMIENTO ============ */}
        <TabsContent value="seguimiento" className="space-y-4 mt-4">
          <Card><CardContent className="pt-6 space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Estado">
                <Select value={form.estado} onValueChange={changeEstado} disabled={!isAdminMgr && !hasAnyRole(["customer_service","accounting"])}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CREDITO_ESTADO_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Tipo de crédito">
                <Select value={form.tipo || ""} onValueChange={(v) => set("tipo", v)}>
                  <SelectTrigger><SelectValue placeholder="Selecciona..." /></SelectTrigger>
                  <SelectContent>
                    {CREDITO_TIPO_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Fecha límite"><Input type="date" value={form.fecha_limite || ""} onChange={(e) => set("fecha_limite", e.target.value || null)} /></Field>
              <Field label="Motivo de rechazo"><Input value={form.motivo_rechazo || ""} onChange={(e) => set("motivo_rechazo", e.target.value)} /></Field>
            </div>

            <div className="border rounded-md p-3 space-y-2">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Aprobaciones internas</p>
              <div className="grid sm:grid-cols-3 gap-3">
                <div className="flex items-center gap-2">
                  <Switch checked={!!form.direccion_aprobo} onCheckedChange={(v) => set("direccion_aprobo", v)} />
                  <span className="text-sm">Aprobado Dirección</span>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={!!form.lista_69_ok} onCheckedChange={(v) => set("lista_69_ok", v)} />
                  <span className="text-sm">Lista 69 OK</span>
                </div>
                <Field label="Resultado Cescemex">
                  <Input value={form.cescemex_resultado || ""} onChange={(e) => set("cescemex_resultado", e.target.value)} />
                </Field>
              </div>
            </div>

            {/* Historial */}
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground mb-2 flex items-center gap-1"><History className="h-3.5 w-3.5" />Historial</p>
              {history.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sin movimientos.</p>
              ) : (
                <div className="space-y-1">
                  {(history as any[]).map((h) => (
                    <div key={h.id} className="text-xs flex items-center gap-2 border-l-2 border-primary/40 pl-2 py-1">
                      <span className="text-muted-foreground">{format(new Date(h.created_at), "dd/MM/yyyy HH:mm")}</span>
                      <span>{CREDITO_ESTADO_LABEL[h.estado_anterior || ""] || "—"} → <strong>{CREDITO_ESTADO_LABEL[h.estado_nuevo] || h.estado_nuevo}</strong></span>
                      {h.nota && <span className="text-muted-foreground">· {h.nota}</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent></Card>
        </TabsContent>

        {/* ============ ANÁLISIS INTERNO ============ */}
        <TabsContent value="analisis" className="space-y-4 mt-4">
          <AnalisisInternoSection
            form={form}
            set={set}
            creditId={id!}
            isInternal={isInternal}
            onPersisted={() => qc.invalidateQueries({ queryKey: ["credit_request", id] })}
            userId={user?.id || null}
          />
        </TabsContent>

        {/* ============ COMENTARIOS ============ */}
        <TabsContent value="comentarios" className="space-y-4 mt-4">
          <Card><CardContent className="pt-6 space-y-4">
            <div className="space-y-2">
              <Textarea value={newCommentText} onChange={(e) => setNewCommentText(e.target.value)} placeholder="Escribe un comentario..." rows={3} />
              <div className="flex items-center justify-between">
                <Select value={newCommentVis} onValueChange={(v) => setNewCommentVis(v as any)}>
                  <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="interna">Interna</SelectItem>
                    <SelectItem value="publica">Visible al cliente</SelectItem>
                  </SelectContent>
                </Select>
                <Button onClick={addComment} disabled={!newCommentText.trim()}>
                  <MessageSquare className="h-4 w-4 mr-2" />Publicar
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              {comments.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">Aún no hay comentarios.</p>
              ) : (
                (comments as any[]).map((c) => (
                  <div key={c.id} className="border rounded-md p-3 text-sm">
                    <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                      <span>{format(new Date(c.created_at), "dd/MM/yyyy HH:mm")}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] border ${c.visibilidad === "publica" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-50 text-slate-700 border-slate-200"}`}>
                        {c.visibilidad === "publica" ? "Cliente" : "Interna"}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap">{c.contenido}</p>
                  </div>
                ))
              )}
            </div>
          </CardContent></Card>
        </TabsContent>
      </Tabs>

      {/* Share portal dialog */}
      <Dialog open={shareOpen} onOpenChange={setShareOpen}>
        <DialogContent className="sm:max-w-md p-0 gap-0 overflow-hidden">
          <DialogHeader className="bg-gradient-to-br from-violet-50 to-blue-50 px-6 py-4 border-b">
            <DialogTitle className="text-base font-semibold tracking-tight">Enviar al cliente</DialogTitle>
            <DialogDescription className="text-xs">Comparte esta liga y la contraseña con el cliente. El portal pide contraseña para entrar.</DialogDescription>
          </DialogHeader>
          <div className="px-6 py-5 space-y-3 font-light">
            <div className="bg-muted rounded-md p-2 text-xs break-all font-mono">{portalUrl}</div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="flex-1" onClick={() => { navigator.clipboard.writeText(portalUrl); toast.success("Copiado"); }}>
                <Copy className="h-4 w-4 mr-2" />Copiar
              </Button>
              <Button size="sm" variant="outline" className="flex-1" onClick={() => window.open(portalUrl, "_blank")}>
                <ExternalLink className="h-4 w-4 mr-2" />Abrir
              </Button>
            </div>
            <div className="rounded-md border border-violet-200 bg-gradient-to-br from-violet-50 to-blue-50 p-3 space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Contraseña del portal</p>
              {(form as any).portal_must_change && (form as any).portal_temp_password ? (
                <>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm tracking-widest">{(form as any).portal_temp_password}</span>
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { navigator.clipboard.writeText((form as any).portal_temp_password); toast.success("Clave copiada"); }}>
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">Clave temporal. El cliente deberá crear su propia contraseña en el primer acceso.</p>
                </>
              ) : (
                <p className="text-xs text-muted-foreground">El cliente ya creó su contraseña personal.</p>
              )}
              <Button
                size="sm"
                variant="outline"
                className="w-full text-[10px] font-semibold uppercase tracking-widest"
                onClick={async () => {
                  const nueva = Array.from(crypto.getRandomValues(new Uint8Array(8))).map((b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");
                  const { error } = await supabase.from("credit_requests").update({
                    portal_temp_password: nueva, portal_password_hash: null, portal_must_change: true,
                    portal_failed_attempts: 0, portal_locked_until: null, portal_password_changed_at: new Date().toISOString(),
                  } as any).eq("id", id!);
                  if (error) { toast.error(error.message); return; }
                  setForm((f: any) => ({ ...f, portal_temp_password: nueva, portal_must_change: true, portal_password_hash: null }));
                  toast.success("Nueva clave temporal generada");
                }}
              >
                Restablecer contraseña
              </Button>
            </div>
            <Button
              size="sm"
              className="w-full"
              onClick={() => { setShareOpen(false); setSendEmailOpen(true); }}
            >
              <Send className="h-4 w-4 mr-2" />Enviar por correo o WhatsApp
            </Button>
          </div>
          <DialogFooter className="bg-muted/40 px-6 py-3 border-t">
            <Button variant="outline" onClick={() => setShareOpen(false)}>Cerrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <SendCreditoLinkDialog
        open={sendEmailOpen}
        onOpenChange={setSendEmailOpen}
        portalUrl={portalUrl}
        folio={form.folio || ""}
        empresa={(form.companies as any)?.name || ""}
        contactoNombre={(form as any).client_nombre_contacto || ""}
        contactoEmail={form.correo_contacto || ""}
        creditRequestId={id!}
        avisoUrl={form.client_token ? `${PORTAL_BASE}/portal/aviso/${form.client_token}` : ""}
        tempPassword={(form as any).portal_must_change ? ((form as any).portal_temp_password || "") : ""}
      />

      {id && (
        <EnviarCescemexDialog
          open={cescemexOpen}
          onOpenChange={setCescemexOpen}
          creditRequestId={id}
          folio={form.folio || ""}
          companyName={(form.companies as any)?.name || ""}
          razonSocial={form.razon_social || (form as any).csf_razon_social || (form.companies as any)?.razon_social || ""}
          nombreComercial={form.nombre_comercial || (form.companies as any)?.name || ""}
          ejecutivoNombre={cescemexEjecutivo}
          repLegalNombre={form.rep_legal_nombre || ""}
          contactoNombre={(() => {
            const cc = (companyContacts as any[]).find((c) => c.id === form.contact_id);
            if (!cc) return "";
            return `${cc.first_name || ""} ${cc.last_name || ""}`.trim();
          })()}
          contactEmail={(() => {
            const cc = (companyContacts as any[]).find((c) => c.id === form.contact_id);
            return cc?.email || form.correo_contacto || "";
          })()}
          contactPhone={(() => {
            const cc = (companyContacts as any[]).find((c) => c.id === form.contact_id);
            return cc?.whatsapp_phone || cc?.mobile || cc?.phone || form.telefono || "";
          })()}
          montosSolicitados={([
            { key: "lumaggs", label: "Lumaggs (Chevron)", flagCol: "solicita_lumaggs", montoCol: "monto_solicitado_lumaggs" },
            { key: "galsa", label: "Galsa (Phillips 66)", flagCol: "solicita_galsa", montoCol: "monto_solicitado_galsa" },
          ] as const)
            .filter((e) => !!(form as any)[e.flagCol])
            .map((e) => ({ label: e.label, monto: (form as any)[e.montoCol] }))}
          promedioUnidades={(form as any).promedio_unidades_mensuales ?? null}
          giroComercialLabels={(() => {
            const arr: string[] = Array.isArray((form.companies as any)?.industrias)
              ? (form.companies as any).industrias
              : [];
            return arr.map((i) => (industriasCatalog as any[]).find((c) => c.clave === i)?.etiqueta || i);
          })()}
          usoCfdiLabel={(() => {
            const v = (form.companies as any)?.uso_cfdi;
            if (!v) return "";
            const opt = (USO_CFDI_OPTS as any[]).find((o) => o.v === v);
            return opt ? `${opt.v} - ${opt.l}` : v;
          })()}
          remitenteNombre={profile?.full_name || profile?.email || user?.email || ""}
          ccDefault={(() => {
            const list: string[] = [];
            const me = profile?.email || user?.email || "";
            if (me) list.push(me);
            const fixed = "f.sarinanaf@lumaggs.com.mx";
            if (!list.some((e) => e.toLowerCase() === fixed.toLowerCase())) list.push(fixed);
            return list.join(", ");
          })()}
          docs={(docs as any[]).map((d) => ({ nombre_archivo: d.nombre_archivo || "archivo", url_archivo: d.url_archivo || "" })).filter((d) => d.url_archivo)}
        />
      )}

      {/* Upload dialog */}
      <Dialog open={!!uploadCtx} onOpenChange={(o) => { if (!o) { setUploadCtx(null); setUploadFile(null); setUploadName(""); } }}>
        <DialogContent className="sm:max-w-md p-0 gap-0 overflow-hidden">
          <DialogHeader className="bg-gradient-to-br from-violet-50 to-blue-50 px-6 py-4 border-b">
            <DialogTitle className="text-base font-semibold tracking-tight">Subir documento</DialogTitle>
            <DialogDescription className="text-xs">{uploadCtx?.docTypeName}</DialogDescription>
          </DialogHeader>
          <div className="px-6 py-5 space-y-4 font-light">
            <div className="space-y-1.5">
              <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">Nombre del documento</Label>
              <Input value={uploadName} onChange={(e) => setUploadName(e.target.value)} placeholder="Ej. INE Juan Pérez, Predial 2025..." />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[11px] uppercase tracking-wide text-muted-foreground">Archivo</Label>
              <label
                onDragOver={(e) => { e.preventDefault(); e.currentTarget.dataset.drag = "1"; }}
                onDragLeave={(e) => { delete e.currentTarget.dataset.drag; }}
                onDrop={(e) => { e.preventDefault(); delete e.currentTarget.dataset.drag; const f = e.dataTransfer.files?.[0]; if (f) setUploadFile(f); }}
                className="flex flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-border bg-muted/30 px-4 py-6 text-center cursor-pointer transition-colors hover:border-primary/60 hover:bg-primary/5 data-[drag]:border-primary data-[drag]:bg-primary/10"
              >
                <Upload className="h-6 w-6 text-muted-foreground" />
                {uploadFile ? (
                  <>
                    <p className="text-sm font-medium truncate max-w-full">{uploadFile.name}</p>
                    <p className="text-xs text-muted-foreground">{(uploadFile.size / 1024).toFixed(0)} KB · clic o arrastra para cambiar</p>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-light">Arrastra y suelta el archivo aquí</p>
                    <p className="text-xs text-muted-foreground">o haz clic para seleccionarlo</p>
                  </>
                )}
                <input type="file" className="hidden" onChange={(e) => setUploadFile(e.target.files?.[0] || null)} />
              </label>
            </div>
          </div>
          <DialogFooter className="bg-muted/40 px-6 py-3 border-t">
            <Button variant="outline" onClick={() => { setUploadCtx(null); setUploadFile(null); setUploadName(""); }}>Cancelar</Button>
            <Button onClick={confirmUpload} disabled={uploadingDoc || !uploadFile || !uploadName.trim()}>
              {uploadingDoc ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <FileUp className="h-4 w-4 mr-2" />}
              Subir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Multi-PDF firma picker */}
      <Dialog open={!!multiFirmaPicker} onOpenChange={(o) => { if (!o) { setMultiFirmaPicker(null); setMultiFirmaMap({}); } }}>
        <DialogContent className="sm:max-w-2xl p-0 gap-0 overflow-hidden">
          <DialogHeader className="bg-gradient-to-br from-violet-50 to-blue-50 px-6 py-4 border-b">
            <DialogTitle className="text-base font-semibold tracking-tight">Clasificar PDFs</DialogTitle>
            <DialogDescription className="text-xs">
              Confirma a qué formato corresponde cada archivo. Los que dejes sin asignar se ignorarán.
            </DialogDescription>
          </DialogHeader>
          <div className="px-6 py-5 space-y-2 max-h-[60vh] overflow-y-auto">
            {(multiFirmaPicker || []).map((file, idx) => {
              const all = computeAllFirmas();
              return (
                <div key={idx} className="flex items-center gap-2 border rounded p-2">
                  <Paperclip className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="text-xs flex-1 truncate" title={file.name}>{file.name}</span>
                  <Select
                    value={multiFirmaMap[idx] || ""}
                    onValueChange={(v) => setMultiFirmaMap((m) => ({ ...m, [idx]: v }))}
                  >
                    <SelectTrigger className="w-[260px] h-8 text-xs">
                      <SelectValue placeholder="Selecciona documento..." />
                    </SelectTrigger>
                    <SelectContent>
                      {all.map((f: any) => (
                        <SelectItem key={f.key} value={f.key} className="text-xs">{f.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              );
            })}
          </div>
          <DialogFooter className="bg-muted/40 px-6 py-3 border-t">
            <Button variant="outline" onClick={() => { setMultiFirmaPicker(null); setMultiFirmaMap({}); }}>Cancelar</Button>
            <Button onClick={confirmMultiFirmaUpload}>
              <Upload className="h-4 w-4 mr-2" />Subir clasificados
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit fecha emisión dialog */}
      <Dialog open={!!editFechaDoc} onOpenChange={(o) => { if (!o) setEditFechaDoc(null); }}>
        <DialogContent className="sm:max-w-sm p-0 gap-0 overflow-hidden">
          <DialogHeader className="bg-gradient-to-br from-violet-50 to-blue-50 px-5 py-4 border-b">
            <DialogTitle className="text-base font-semibold tracking-tight">Fecha de emisión</DialogTitle>
            <DialogDescription className="text-xs">{editFechaDoc?.nombre_archivo}</DialogDescription>
          </DialogHeader>
          <div className="px-5 py-5 space-y-3 font-light">
            <Field label="Fecha de emisión del documento">
              <Input type="date" value={editFechaValue} onChange={(e) => setEditFechaValue(e.target.value)} />
            </Field>
            {(() => {
              const dt = (docTypes as any[]).find((t) => t.id === editFechaDoc?.doc_type_id);
              const venc = computeVencimiento(editFechaValue || null, dt);
              if (!dt) return null;
              return (
                <p className="text-[11px] text-muted-foreground">
                  Validez: {dt.validez_tipo === "fin_mes_emision" ? "hasta el último día del mes de emisión" : (dt.vigencia_dias ? `${dt.vigencia_dias} días desde la emisión` : "sin caducidad configurada")}
                  {venc && ` · Vencerá el ${format(new Date(venc + "T00:00:00"), "dd/MM/yyyy")}`}
                </p>
              );
            })()}
          </div>
          <DialogFooter className="bg-muted/40 px-5 py-3 border-t">
            <Button variant="outline" onClick={() => setEditFechaDoc(null)}>Cancelar</Button>
            <Button onClick={saveEditFecha}><Save className="h-4 w-4 mr-2" />Guardar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Verify comprobante dialog */}
      <Dialog open={!!verifyDoc} onOpenChange={(o) => { if (!o) setVerifyDoc(null); }}>
        <DialogContent className="sm:max-w-lg p-0 gap-0 overflow-hidden">
          <DialogHeader className="bg-gradient-to-br from-amber-50 to-yellow-50 px-5 py-4 border-b">
            <DialogTitle className="text-base font-semibold tracking-tight flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-700" />Verificar comprobante de domicilio
            </DialogTitle>
            <DialogDescription className="text-xs">Compara el domicilio extraído del comprobante con el domicilio comercial de la CSF. Pueden existir ligeras variaciones.</DialogDescription>
          </DialogHeader>
          <div className="px-5 py-5 space-y-4 font-light">
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="rounded-md border border-blue-200 bg-blue-50/50 p-3 space-y-1">
                <p className="text-[10px] uppercase tracking-wide text-blue-700 font-medium">Domicilio comercial (CSF)</p>
                <p className="text-sm">{form.domicilio_comercial || <span className="text-muted-foreground italic">No capturado</span>}</p>
                {form.ciudad_comercial && <p className="text-xs text-muted-foreground">{form.ciudad_comercial}</p>}
              </div>
              <div className="rounded-md border border-amber-200 bg-amber-50/50 p-3 space-y-1">
                <p className="text-[10px] uppercase tracking-wide text-amber-700 font-medium">Extraído del comprobante</p>
                <p className="text-sm">{verifyDoc?.metadata?.domicilio_extraido || <span className="text-muted-foreground italic">No detectado</span>}</p>
                <div className="text-xs text-muted-foreground space-x-2">
                  {verifyDoc?.metadata?.ciudad_extraida && <span>{verifyDoc.metadata.ciudad_extraida}</span>}
                  {verifyDoc?.metadata?.cp_extraido && <span>· CP {verifyDoc.metadata.cp_extraido}</span>}
                </div>
                {verifyDoc?.metadata?.titular_extraido && (
                  <p className="text-[11px] text-muted-foreground">Titular: {verifyDoc.metadata.titular_extraido}</p>
                )}
                {verifyDoc?.metadata?.proveedor && (
                  <p className="text-[11px] text-muted-foreground">Proveedor: {verifyDoc.metadata.proveedor}</p>
                )}
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Si las direcciones coinciden razonablemente (mismas calle, colonia y CP), apruébalo. Si no, rechaza el documento e indica al cliente subir uno correcto.
            </p>
          </div>
          <DialogFooter className="bg-muted/40 px-5 py-3 border-t gap-2">
            <Button variant="outline" onClick={() => setVerifyDoc(null)}>Cerrar</Button>
            <Button variant="outline" className="border-red-300 text-red-700 hover:bg-red-50" onClick={() => {
              const m = prompt("Motivo de rechazo:"); if (!m) return;
              setDocEstado(verifyDoc.id, "rechazado", m);
              setVerifyDoc(null);
            }}><X className="h-4 w-4 mr-1" />Rechazar</Button>
            <Button className="bg-emerald-600 hover:bg-emerald-700 text-white" onClick={approveVerificacion}>
              <Check className="h-4 w-4 mr-1" />Aprobar coincidencia
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ContactFormDialog
        open={contactDialogOpen}
        onOpenChange={(o) => { setContactDialogOpen(o); if (!o) setEditContactData(null); }}
        defaultCompanyId={companyId || undefined}
        editData={editContactData}
        onCreated={async (newId) => {
          await qc.invalidateQueries({ queryKey: ["credit-company-contacts", companyId] });
          if (!editContactData) setContact(newId);
        }}
      />
      <CompanyFormDialog
        open={companyDialogOpen}
        onOpenChange={setCompanyDialogOpen}
        editData={companyId ? ({ id: companyId, ...company } as any) : null}
        onCreated={() => {
          qc.invalidateQueries({ queryKey: ["credit_request", id] });
        }}
      />
      {SHOW_BENEFICIARIO_CONTROLADOR && (
      <Dialog open={bcInfoOpen} onOpenChange={setBcInfoOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto p-0">
          <DialogHeader className="px-6 py-4 bg-gradient-to-br from-violet-50 to-blue-50 border-b">
            <DialogTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-5 w-5 text-violet-700" />
              Beneficiario Controlador en México (SAT)
            </DialogTitle>
            <DialogDescription className="text-xs">
              Información de referencia sobre el concepto y obligaciones aplicables.
            </DialogDescription>
          </DialogHeader>
          <div className="px-6 py-5 space-y-5 text-sm font-light leading-relaxed">
            <p>
              El <strong>beneficiario controlador</strong> es la persona física que,
              de manera directa o indirecta, ejerce control sobre una persona moral,
              fideicomiso u otra figura jurídica, o que se beneficia económicamente
              de ellas.
            </p>

            <section className="space-y-1.5 rounded-md border border-violet-100 bg-violet-50/50 p-3">
              <h4 className="text-[11px] uppercase tracking-wide font-medium text-violet-900">¿Por qué se solicita?</h4>
              <p>
                El <strong>artículo 17 de la Ley de Beneficiario Controlador</strong> incluye como Actividad Vulnerable:
              </p>
              <blockquote className="border-l-2 border-violet-300 pl-3 italic text-muted-foreground">
                "La comercialización o distribución de hidrocarburos, petrolíferos o petroquímicos."
              </blockquote>
              <p>
                Los combustibles (gasolina, diésel, turbosina) son <strong>petrolíferos</strong> conforme
                a la <strong>Ley de Hidrocarburos</strong>. Si la empresa matriz comercializa combustibles,
                cae directamente en esta categoría y está obligada a identificar a su Beneficiario Controlador.
              </p>
            </section>

            <section className="space-y-1.5">
              <h4 className="text-[11px] uppercase tracking-wide font-medium text-muted-foreground">Base legal</h4>
              <p>
                Surge de las reformas al <strong>Código Fiscal de la Federación (CFF)</strong>,
                artículos <strong>32-B Ter</strong>, <strong>32-B Quáter</strong> y <strong>32-B Quinquies</strong>,
                vigentes desde enero de 2022, en cumplimiento de estándares internacionales
                del <strong>GAFI</strong> (Grupo de Acción Financiera Internacional).
              </p>
            </section>

            <section className="space-y-2">
              <h4 className="text-[11px] uppercase tracking-wide font-medium text-muted-foreground">¿Quién es considerado beneficiario controlador?</h4>
              <p>Se considera como tal a quien cumpla alguno de estos criterios:</p>

              <div className="rounded-md border border-violet-100 bg-violet-50/50 p-3 space-y-1.5">
                <p className="font-medium text-violet-900">Por control directo o indirecto</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Posee el <strong>25% o más</strong> de acciones, partes sociales o derechos de voto.</li>
                  <li>Ejerce control sobre la administración, estrategia o políticas de la entidad.</li>
                  <li>Obtiene el <strong>25% o más</strong> de los beneficios o rendimientos.</li>
                </ul>
              </div>

              <div className="rounded-md border border-blue-100 bg-blue-50/50 p-3 space-y-1.5">
                <p className="font-medium text-blue-900">Por control de hecho</p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Toma decisiones clave aunque no aparezca formalmente en documentos.</li>
                  <li>Es el <em>"dueño real"</em> detrás de la estructura jurídica.</li>
                </ul>
              </div>
            </section>

            <section className="space-y-2">
              <h4 className="text-[11px] uppercase tracking-wide font-medium text-muted-foreground">Obligaciones para personas morales y figuras jurídicas</h4>
              <ol className="list-decimal pl-5 space-y-1">
                <li>Identificar a su(s) beneficiario(s) controlador(es).</li>
                <li>Obtener y conservar información actualizada (nombre, RFC, CURP, domicilio, participación, etc.).</li>
                <li>Proporcionar la información al <strong>SAT</strong> cuando sea requerida.</li>
                <li>Actualizar los datos ante cualquier cambio.</li>
              </ol>
            </section>
          </div>
          <DialogFooter className="px-6 py-3 bg-muted/40 border-t">
            <Button variant="outline" onClick={() => setBcInfoOpen(false)}>Cerrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      )}
    </div>
  );
}

// Generic JSONB array editor
function Repeater({ title, value, onChange, fields, minRequired }: {
  title: string;
  value: any[];
  onChange: (v: any[]) => void;
  fields: { key: string; label: string; type?: string }[];
  minRequired?: number;
}) {
  const list = Array.isArray(value) ? value : [];
  const faltan = minRequired ? Math.max(0, minRequired - list.length) : 0;
  const cumple = !minRequired || list.length >= minRequired;
  const update = (i: number, k: string, v: any) => {
    const next = list.slice();
    next[i] = { ...next[i], [k]: v };
    onChange(next);
  };
  const add = () => onChange([...list, {}]);
  const remove = (i: number) => onChange(list.filter((_, idx) => idx !== i));
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <p className="text-[11px] uppercase tracking-wide font-medium text-muted-foreground">{title}</p>
          {minRequired ? (
            <p className={`text-[11px] ${cumple ? "text-emerald-700" : "text-amber-700"}`}>
              {cumple
                ? `Mínimo cumplido (${list.length}/${minRequired}).`
                : `Mínimo ${minRequired} requeridas — faltan ${faltan} (${list.length}/${minRequired}).`}
            </p>
          ) : null}
        </div>
        <Button size="sm" variant="outline" onClick={add}><Plus className="h-3 w-3 mr-1" />Agregar</Button>
      </div>
      {list.length === 0 ? (
        <p className="text-xs text-muted-foreground italic">Sin registros.</p>
      ) : (
        <div className="space-y-2">
          {list.map((row, i) => (
            <div
              key={i}
              className={`grid gap-2 items-end border rounded-md p-2 ${
                fields.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3"
              }`}
            >
              {fields.map((f) => (
                <div key={f.key} className="space-y-1">
                  <Label className="text-[10px] text-muted-foreground">{f.label}</Label>
                  <Input
                    type={f.type || "text"}
                    inputMode={f.type === "number" ? "numeric" : undefined}
                    min={f.type === "number" ? 0 : undefined}
                    step={f.type === "number" ? 1 : undefined}
                    value={row?.[f.key] ?? ""}
                    onChange={(e) => update(i, f.key, f.type === "number" ? (e.target.value ? Number(e.target.value) : null) : e.target.value)}
                  />
                </div>
              ))}
              <div className={`flex justify-end ${fields.length === 2 ? "sm:col-span-2" : "sm:col-span-3"}`}>
                <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(i)}>
                  <Trash2 className="h-3.5 w-3.5 mr-1" />Eliminar
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// =========================================================================
// ANÁLISIS INTERNO — RPP (Solicitante / Aval) + Resumen de Empresa con IA
// Esta sección es SOLO interna. La página completa ya está protegida por
// `isInternal`, por lo que estos componentes no se exponen al cliente.
// =========================================================================

const RPP_FIELDS: Array<{ key: string; label: string; long?: boolean }> = [
  { key: "partida", label: "Partida" },
  { key: "fecha_partida", label: "Fecha de partida" },
  { key: "seccion", label: "Sección" },
  { key: "volante", label: "Volante" },
  { key: "recibo_oficial", label: "Recibo oficial" },
  { key: "fecha", label: "Fecha" },
  { key: "hora", label: "Hora" },
  { key: "monto", label: "Monto" },
  { key: "analista", label: "Analista" },
  { key: "acto", label: "Acto", long: true },
  { key: "tipo_contrato", label: "Tipo de contrato" },
  { key: "vendedor", label: "Vendedor(es)", long: true },
  { key: "comprador", label: "Comprador(es)", long: true },
  { key: "folio_real", label: "Folio real" },
  { key: "tipo_predio", label: "Tipo de predio" },
  { key: "lote", label: "Lote" },
  { key: "manzana", label: "Manzana" },
  { key: "colonia", label: "Colonia" },
  { key: "municipio", label: "Municipio" },
  { key: "superficie", label: "Superficie" },
  { key: "medidas_colindancias", label: "Medidas y colindancias", long: true },
  { key: "valor_operacion", label: "Valor de operación" },
  { key: "valor_avaluo", label: "Valor de avalúo" },
  { key: "clave_catastral", label: "Clave catastral" },
  { key: "antecedentes", label: "Antecedentes", long: true },
];

function RppPanel({
  who,
  creditId,
  encontrado,
  data,
  docPath,
  onChange,
}: {
  who: "solicitante" | "aval";
  creditId: string;
  encontrado: boolean | null;
  data: any;
  docPath: string | null;
  onChange: () => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [local, setLocal] = useState<any>(data || {});
  useEffect(() => { setLocal(data || {}); }, [data]);

  const colEnc = who === "solicitante" ? "rpp_solicitante_encontrado" : "rpp_aval_encontrado";
  const colDoc = who === "solicitante" ? "rpp_solicitante_doc_path" : "rpp_aval_doc_path";
  const colData = who === "solicitante" ? "rpp_solicitante_data" : "rpp_aval_data";

  const setEncontrado = async (v: boolean) => {
    const { error } = await supabase.from("credit_requests").update({ [colEnc]: v } as any).eq("id", creditId);
    if (error) { toast.error(error.message); return; }
    toast.success("Actualizado");
    onChange();
  };

  const uploadComprobante = async (file: File) => {
    setUploading(true);
    try {
      const path = `${creditId}/rpp_${who}_${crypto.randomUUID()}_${file.name.replace(/[^\w.\-]+/g, "_")}`;
      const { error } = await supabase.storage.from("credit-docs").upload(path, file, { contentType: file.type });
      if (error) throw error;
      // remove previous if any
      if (docPath) await supabase.storage.from("credit-docs").remove([docPath]);
      const { error: upErr } = await supabase.from("credit_requests").update({ [colDoc]: path } as any).eq("id", creditId);
      if (upErr) throw upErr;
      toast.success("Comprobante subido");
      // Auto-extracción con IA
      setExtracting(true);
      try {
        const b64: string = await new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => {
            const s = String(r.result || "");
            const i = s.indexOf(",");
            resolve(i >= 0 ? s.slice(i + 1) : s);
          };
          r.onerror = () => reject(r.error);
          r.readAsDataURL(file);
        });
        const { data: ex, error: exErr } = await supabase.functions.invoke("credito-rpp-extract", {
          body: { request_id: creditId, who, file_b64: b64, mime: file.type || "application/pdf" },
        });
        if (exErr) throw exErr;
        if ((ex as any)?.error) throw new Error((ex as any).error);
        const merged = (ex as any)?.merged || {};
        setLocal(merged);
        const count = Object.values((ex as any)?.parsed || {}).filter((v) => v !== null && v !== undefined && String(v).trim() !== "").length;
        toast.success(`Autocompletado: ${count} campos detectados`);
      } catch (e: any) {
        toast.error(`No se pudo autocompletar: ${e?.message || "error"}`);
      } finally {
        setExtracting(false);
      }
      onChange();
    } catch (e: any) {
      toast.error(e?.message || "Error al subir");
    } finally {
      setUploading(false);
    }
  };

  const openDoc = async () => {
    if (!docPath) return;
    const { data: s } = await supabase.storage.from("credit-docs").createSignedUrl(docPath, 600);
    if (s?.signedUrl) window.open(s.signedUrl, "_blank");
  };

  const removeDoc = async () => {
    if (!docPath) return;
    if (!confirm("¿Eliminar comprobante?")) return;
    await supabase.storage.from("credit-docs").remove([docPath]);
    await supabase.from("credit_requests").update({ [colDoc]: null } as any).eq("id", creditId);
    onChange();
  };

  const saveData = async () => {
    setSaving(true);
    const { error } = await supabase.from("credit_requests").update({ [colData]: local } as any).eq("id", creditId);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Datos del RPP guardados");
    onChange();
  };

  const regenerarResumen = async () => {
    if (!docPath) { toast.error("Sube primero el comprobante"); return; }
    setExtracting(true);
    try {
      const { data: ex, error: exErr } = await supabase.functions.invoke("credito-rpp-extract", {
        body: { request_id: creditId, who },
      });
      if (exErr) throw exErr;
      if ((ex as any)?.error) throw new Error((ex as any).error);
      const merged = (ex as any)?.merged || {};
      setLocal(merged);
      toast.success("Resumen autogenerado");
      onChange();
    } catch (e: any) {
      toast.error(`No se pudo autogenerar: ${e?.message || "error"}`);
    } finally {
      setExtracting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground uppercase tracking-wide">¿Se encontraron propiedades?</span>
        <Button
          size="sm"
          variant={encontrado === true ? "default" : "outline"}
          className={encontrado === true ? "bg-emerald-600 hover:bg-emerald-700" : ""}
          onClick={() => setEncontrado(true)}
        >
          <Check className="h-3.5 w-3.5 mr-1" />Sí se encontraron
        </Button>
        <Button
          size="sm"
          variant={encontrado === false ? "default" : "outline"}
          className={encontrado === false ? "bg-rose-600 hover:bg-rose-700" : ""}
          onClick={() => setEncontrado(false)}
        >
          <X className="h-3.5 w-3.5 mr-1" />No se encontraron
        </Button>
      </div>

      {encontrado === true && (
        <div className="space-y-4 border-t pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs uppercase tracking-wide text-muted-foreground flex-1">Comprobante del Registro Público de la Propiedad</p>
            {docPath ? (
              <>
                <Button size="sm" variant="outline" onClick={openDoc}><ExternalLink className="h-3.5 w-3.5 mr-1" />Ver</Button>
                <Button size="sm" variant="ghost" className="text-destructive" onClick={removeDoc}><Trash2 className="h-3.5 w-3.5" /></Button>
              </>
            ) : null}
            <label className="cursor-pointer inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded-md border bg-background hover:bg-accent">
              {uploading || extracting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {extracting ? "Analizando con IA..." : uploading ? "Subiendo..." : (docPath ? "Reemplazar y autocompletar" : "Subir y autocompletar")}
              <input
                type="file"
                className="hidden"
                accept="application/pdf,image/*"
                disabled={uploading || extracting}
                onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadComprobante(f); e.currentTarget.value = ""; }}
              />
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <Label className="text-xs text-muted-foreground uppercase tracking-wide">Resumen de la propiedad</Label>
              <Button
                size="sm"
                variant="outline"
                onClick={regenerarResumen}
                disabled={extracting || !docPath}
                title={!docPath ? "Sube primero el comprobante" : "Autogenerar resumen con IA"}
              >
                {extracting ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Wand2 className="h-3.5 w-3.5 mr-1" />}
                Autogenerar con IA
              </Button>
            </div>
            <Textarea
              rows={10}
              value={local.resumen || ""}
              onChange={(e) => setLocal({ ...local, resumen: e.target.value })}
              placeholder="Escribe el resumen de la propiedad o autogenéralo a partir del comprobante subido…"
              className="font-light text-sm"
            />
            {local.resumen_generated_at && (
              <p className="text-[11px] text-muted-foreground">
                Última generación con IA: {format(new Date(local.resumen_generated_at), "dd/MM/yyyy HH:mm")}
              </p>
            )}
          </div>

          <div className="flex justify-end">
            <Button onClick={saveData} disabled={saving} size="sm">
              {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
              Guardar resumen
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function AnalisisInternoSection({
  form,
  set,
  creditId,
  isInternal,
  onPersisted,
  userId,
}: {
  form: any;
  set: (k: string, v: any) => void;
  creditId: string;
  isInternal: boolean;
  onPersisted: () => void;
  userId: string | null;
}) {
  const [whoTab, setWhoTab] = useState<"solicitante" | "aval">("solicitante");
  const [generating, setGenerating] = useState(false);
  const [savingResumen, setSavingResumen] = useState(false);
  const [resumenLocal, setResumenLocal] = useState<string>(form.resumen_empresa || "");
  const [hallazgos, setHallazgos] = useState<string[]>(form.resumen_empresa_data?.hallazgos || []);
  const [fuentes, setFuentes] = useState<string[]>(form.resumen_empresa_data?.fuentes_consultadas || []);

  useEffect(() => { setResumenLocal(form.resumen_empresa || ""); }, [form.resumen_empresa]);
  useEffect(() => {
    setHallazgos(form.resumen_empresa_data?.hallazgos || []);
    setFuentes(form.resumen_empresa_data?.fuentes_consultadas || []);
  }, [form.resumen_empresa_data]);

  if (!isInternal) return null;

  const generarResumen = async () => {
    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("credito-resumen-empresa", {
        body: { request_id: creditId },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      const r = (data as any)?.resumen as string;
      if (r) {
        setResumenLocal(r);
        set("resumen_empresa", r);
        const h = (data as any)?.hallazgos || [];
        const f = (data as any)?.fuentes_consultadas || [];
        setHallazgos(h);
        setFuentes(f);
        set("resumen_empresa_data", { hallazgos: h, fuentes_consultadas: f });
        toast.success("Perfil generado");
        onPersisted();
      }
    } catch (e: any) {
      toast.error(e?.message || "Error al generar resumen");
    } finally {
      setGenerating(false);
    }
  };

  const guardarResumen = async () => {
    setSavingResumen(true);
    const { error } = await supabase.from("credit_requests").update({
      resumen_empresa: resumenLocal,
      resumen_empresa_generated_at: new Date().toISOString(),
      resumen_empresa_generated_by: userId,
    } as any).eq("id", creditId);
    setSavingResumen(false);
    if (error) { toast.error(error.message); return; }
    set("resumen_empresa", resumenLocal);
    toast.success("Resumen guardado");
    onPersisted();
  };

  return (
    <>
      {/* Resumen Empresa IA */}
      <Card className="border-slate-300">
        <CardHeader className="bg-gradient-to-br from-violet-50 to-blue-50 border-b py-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <CardTitle className="text-sm font-semibold tracking-tight flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-violet-700" />
              Perfil de la Empresa
            </CardTitle>
            <Badge variant="outline" className="text-[10px] bg-slate-100 border-slate-300 text-slate-700">Solo interno</Badge>
          </div>
        </CardHeader>
        <CardContent className="pt-5 space-y-3">
          <p className="text-xs text-muted-foreground">
            Investigación de la empresa para contexto comercial. La IA busca en línea (sitio web, LinkedIn, directorios, noticias) y devuelve un perfil informativo. Puedes editarlo a mano o regenerarlo.
          </p>
          <Textarea
            rows={10}
            value={resumenLocal}
            onChange={(e) => setResumenLocal(e.target.value)}
            placeholder="Escribe o autogenera el perfil de la empresa..."
            className="font-light text-sm"
          />
          {resumenLocal && (
            <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50/60 p-3">
              <div className="space-y-2">
                {resumenLocal.split(/\n\s*\n/).filter(Boolean).map((para, i) => (
                  <p key={i} className="text-sm font-light leading-relaxed text-slate-700">{para.trim()}</p>
                ))}
              </div>
              {hallazgos.length > 0 && (
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-slate-500 font-medium mb-1">Lo que encontramos</p>
                  <ul className="list-disc pl-5 space-y-1">
                    {hallazgos.map((h, i) => (
                      <li key={i} className="text-xs font-light text-slate-700">{h}</li>
                    ))}
                  </ul>
                </div>
              )}
              {fuentes.length > 0 && (
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-slate-500 font-medium mb-1">Fuentes</p>
                  <div className="flex flex-wrap gap-1">
                    {fuentes.map((f, i) => {
                      const isUrl = /^https?:\/\//i.test(f);
                      return isUrl ? (
                        <a key={i} href={f} target="_blank" rel="noreferrer" className="text-[10px] bg-slate-200/70 hover:bg-slate-300 text-slate-700 px-2 py-0.5 rounded-full truncate max-w-[220px]">
                          {f.replace(/^https?:\/\//, '').replace(/\/.*$/, '')}
                        </a>
                      ) : (
                        <span key={i} className="text-[10px] bg-slate-200/70 text-slate-700 px-2 py-0.5 rounded-full">{f}</span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
          <div className="flex items-center justify-between flex-wrap gap-2">
            <p className="text-[11px] text-muted-foreground">
              {form.resumen_empresa_generated_at
                ? `Última actualización: ${format(new Date(form.resumen_empresa_generated_at), "dd/MM/yyyy HH:mm")}`
                : "Sin generar"}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled title="Temporalmente desactivado">
                <Wand2 className="h-4 w-4 mr-2" />
                {form.resumen_empresa_generated_at ? "Re-analizar con IA" : "Autogenerar con IA"}
              </Button>
              <Button size="sm" onClick={guardarResumen} disabled={savingResumen || resumenLocal === (form.resumen_empresa || "")}>
                {savingResumen ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                Guardar
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* RPP */}
      <Card className="border-slate-300">
        <CardHeader className="bg-gradient-to-br from-violet-50 to-blue-50 border-b py-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <CardTitle className="text-sm font-semibold tracking-tight flex items-center gap-2">
              <Landmark className="h-4 w-4 text-slate-700" />
              Propiedades en RPP
            </CardTitle>
            <Badge variant="outline" className="text-[10px] bg-slate-100 border-slate-300 text-slate-700">Solo interno</Badge>
          </div>
        </CardHeader>
        <CardContent className="pt-5 space-y-4">
          <Tabs value={whoTab} onValueChange={(v) => setWhoTab(v as any)}>
            <TabsList className="grid grid-cols-2 w-full sm:w-72">
              <TabsTrigger value="solicitante">Solicitante</TabsTrigger>
              <TabsTrigger value="aval">Aval</TabsTrigger>
            </TabsList>
            <TabsContent value="solicitante" className="mt-4">
              <RppPanel
                who="solicitante"
                creditId={creditId}
                encontrado={form.rpp_solicitante_encontrado ?? null}
                data={form.rpp_solicitante_data || {}}
                docPath={form.rpp_solicitante_doc_path || null}
                onChange={onPersisted}
              />
            </TabsContent>
            <TabsContent value="aval" className="mt-4">
              <RppPanel
                who="aval"
                creditId={creditId}
                encontrado={form.rpp_aval_encontrado ?? null}
                data={form.rpp_aval_data || {}}
                docPath={form.rpp_aval_doc_path || null}
                onChange={onPersisted}
              />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </>
  );
}
