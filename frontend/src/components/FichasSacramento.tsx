import { useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "../api";
import type { Ficha, Padrino, TipoPadrino, TipoSacramento } from "../types";
import { Simbolo } from "./camino";
import { Esperar, Formulario, useVolver } from "./Formulario";
import { Aviso, Campo, Cargando, Insignia, fecha, hoy, nulo, titulo, useAccion, useCargar } from "./ui";

// Una ficha por sacramento del alumno, con los datos que piden los libros parroquiales.

const CON_PADRINOS: TipoSacramento[] = ["BAUTISMO", "COMUNION", "CONFIRMACION"];

export function FichasSacramento({ alumnoId }: { alumnoId: number }) {
  const fichas = useCargar(() => api.get<Ficha[]>(`/alumnos/${alumnoId}/fichas`), [alumnoId], []);
  return (
    <section aria-label="Fichas por sacramento">
      <h2>Fichas por sacramento</h2>
      <Aviso onReintentar={fichas.recargar}>{fichas.error}</Aviso>
      <Cargando activo={fichas.cargando} />
      <div className="lista-tarjetas fichas">
        {fichas.datos.map((f) => <Tarjeta key={f.sacramentoId} f={f} />)}
      </div>
    </section>
  );
}

function Tarjeta({ f }: { f: Ficha }) {
  const registro = [f.libro && `Libro ${f.libro}`, f.folio && `folio ${f.folio}`, f.numero && `n.º ${f.numero}`].filter(Boolean).join(", ");
  const datos: [string, string | null][] = [
    [f.recibido ? "Fecha" : "Fecha programada", f.fecha && fecha(f.fecha)],
    ["Parroquia", [f.parroquia, f.ciudad, f.diocesis].filter(Boolean).join(", ") || null],
    ["Ministro", f.ministro],
    ["Registro", registro || null],
    ...f.padrinos.map((p): [string, string] => [titulo(p.tipo), p.nombres]),
    ["Confesión", f.fechaConfesion && fecha(f.fechaConfesion)],
    ["Aviso a la parroquia de bautismo", f.fechaAvisoBautismo && fecha(f.fechaAvisoBautismo)],
    ["Observaciones", f.observaciones],
  ];
  const conDatos = datos.filter(([, v]) => v);
  return (
    <article className="tarjeta ficha" aria-label={`Ficha de ${f.sacramento}`}>
      <header>
        <Simbolo sacramento={f.sacramento} grande />
        <div>
          <h3>{f.sacramento}</h3>
          {f.recibido ? <Insignia color="verde">Recibido</Insignia>
            : f.inscripcionId ? <Insignia color="azul">Se prepara en {f.periodo}</Insignia>
              : <Insignia color="gris">No recibido</Insignia>}
        </div>
      </header>
      {conDatos.length > 0 && (
        <dl>
          {conDatos.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
        </dl>
      )}
      {f.faltantes.length > 0 && <p className="faltantes"><b>Falta:</b> {f.faltantes.join(", ")}</p>}
      {f.avisos.length > 0 && <Aviso tipo="alerta">{f.avisos.map((a) => <div key={a}>{a}</div>)}</Aviso>}
      <Link className="boton btn-sec" to={`/alumnos/${f.alumnoId}/fichas/${f.sacramentoId}`}>
        {conDatos.length > 0 || f.recibido ? "Editar ficha" : "Llenar ficha"}<span className="solo-lector"> de {f.sacramento}</span>
      </Link>
    </article>
  );
}

export function EditarFicha() {
  const { id, sacramentoId } = useParams();
  const ficha = useCargar<Ficha | null>(async () => {
    const f = (await api.get<Ficha[]>(`/alumnos/${id}/fichas`)).find((x) => x.sacramentoId === Number(sacramentoId));
    if (!f) throw new Error("No se encontró la ficha de ese sacramento.");
    return f;
  }, [id, sacramentoId], null);
  return <Esperar carga={ficha}>{(f) => <FormFicha f={f} />}</Esperar>;
}

interface DatosPadrino { nombres: string; documento: string; telefono: string; fechaNacimiento: string; confirmado: boolean }

const datosDe = (p?: Padrino): DatosPadrino => ({
  nombres: p?.nombres ?? "", documento: p?.documento ?? "", telefono: p?.telefono ?? "",
  fechaNacimiento: p?.fechaNacimiento ?? "", confirmado: p?.confirmado ?? false,
});

function FormFicha({ f }: { f: Ficha }) {
  const { volver, terminar } = useVolver(`/alumnos/${f.alumnoId}`);
  const [recibido, setRecibido] = useState(f.recibido);
  const [d, setD] = useState({
    fecha: f.fecha ?? "", parroquia: f.parroquia ?? "", ciudad: f.ciudad ?? "", diocesis: f.diocesis ?? "",
    ministro: f.ministro ?? "", libro: f.libro ?? "", folio: f.folio ?? "", numero: f.numero ?? "",
    fechaConfesion: f.fechaConfesion ?? "", fechaAvisoBautismo: f.fechaAvisoBautismo ?? "", observaciones: f.observaciones ?? "",
  });
  const [padrinos, setPadrinos] = useState<Record<TipoPadrino, DatosPadrino>>({
    PADRINO: datosDe(f.padrinos.find((p) => p.tipo === "PADRINO")),
    MADRINA: datosDe(f.padrinos.find((p) => p.tipo === "MADRINA")),
  });
  const { error, ocupado, ejecutar } = useAccion();
  const campo = (k: keyof typeof d) => ({ value: d[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setD({ ...d, [k]: e.target.value }) });

  const guardar = () =>
    ejecutar(() =>
      api.put(`/alumnos/${f.alumnoId}/fichas/${f.sacramentoId}`, {
        recibido,
        ...Object.fromEntries(Object.entries(d).map(([k, v]) => [k, nulo(v)])),
        padrinos: (["PADRINO", "MADRINA"] as const).filter((t) => padrinos[t].nombres.trim()).map((t) => {
          const p = padrinos[t];
          return { tipo: t, nombres: p.nombres.trim(), documento: nulo(p.documento), telefono: nulo(p.telefono), fechaNacimiento: nulo(p.fechaNacimiento), confirmado: p.confirmado };
        }),
      }),
    ).then((ok) => ok && terminar());

  return (
    <Formulario titulo={`Ficha de ${f.sacramento}`} onGuardar={guardar} onVolver={volver} error={error} ocupado={ocupado}>
      <label className="check"><input type="checkbox" checked={recibido} onChange={(e) => setRecibido(e.target.checked)} /> Ya recibió este sacramento</label>
      <Campo etiqueta={recibido ? "Fecha en que lo recibió" : "Fecha programada"}><input type="date" max={recibido ? hoy() : undefined} {...campo("fecha")} /></Campo>
      <Campo etiqueta="Ministro" ayuda="Obispo, sacerdote o diácono que lo celebra"><input maxLength={150} {...campo("ministro")} /></Campo>
      <Campo etiqueta="Parroquia"><input maxLength={150} {...campo("parroquia")} /></Campo>
      <Campo etiqueta="Ciudad"><input maxLength={100} {...campo("ciudad")} /></Campo>
      <Campo etiqueta="Diócesis"><input maxLength={100} {...campo("diocesis")} /></Campo>
      <div className="tres-campos">
        <Campo etiqueta="Libro"><input maxLength={20} {...campo("libro")} /></Campo>
        <Campo etiqueta="Folio"><input maxLength={20} {...campo("folio")} /></Campo>
        <Campo etiqueta="Número"><input maxLength={20} {...campo("numero")} /></Campo>
      </div>
      {f.tipo === "COMUNION" && <Campo etiqueta="Fecha de la confesión"><input type="date" {...campo("fechaConfesion")} /></Campo>}
      {f.tipo === "CONFIRMACION" && (
        <Campo etiqueta="Aviso a la parroquia de bautismo" ayuda="Cuándo se le informó para anotarlo en su libro"><input type="date" {...campo("fechaAvisoBautismo")} /></Campo>
      )}
      {CON_PADRINOS.includes(f.tipo) && (["PADRINO", "MADRINA"] as const).map((t) => (
        <CamposPadrino key={t} tipo={t} opcional={f.tipo === "COMUNION"} p={padrinos[t]} onCambio={(p) => setPadrinos({ ...padrinos, [t]: p })} />
      ))}
      <div className="columna-completa"><Campo etiqueta="Observaciones"><input maxLength={1000} {...campo("observaciones")} /></Campo></div>
    </Formulario>
  );
}

function CamposPadrino({ tipo, opcional, p, onCambio }: { tipo: TipoPadrino; opcional: boolean; p: DatosPadrino; onCambio: (p: DatosPadrino) => void }) {
  const algo = !!(p.documento || p.telefono || p.fechaNacimiento || p.confirmado);
  const campo = (k: "nombres" | "documento" | "telefono" | "fechaNacimiento") => ({
    value: p[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => onCambio({ ...p, [k]: e.target.value }),
  });
  return (
    <fieldset className="columna-completa">
      <legend>{titulo(tipo)}{opcional && <span className="tenue"> (opcional)</span>}</legend>
      <div className="rejilla">
        <Campo etiqueta="Nombre completo"><input maxLength={150} required={algo} {...campo("nombres")} /></Campo>
        <Campo etiqueta="Documento"><input maxLength={30} {...campo("documento")} /></Campo>
        <Campo etiqueta="Teléfono"><input maxLength={30} {...campo("telefono")} /></Campo>
        <Campo etiqueta="Fecha de nacimiento" ayuda="Debe tener 16 años cumplidos"><input type="date" max={hoy()} {...campo("fechaNacimiento")} /></Campo>
        <label className="check"><input type="checkbox" checked={p.confirmado} onChange={(e) => onCambio({ ...p, confirmado: e.target.checked })} /> Está confirmado</label>
      </div>
    </fieldset>
  );
}
