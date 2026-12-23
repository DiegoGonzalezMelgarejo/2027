import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { CalendarCheck, Check, CheckCheck, Pencil, Plus, Trash2 } from "lucide-react";
import { api } from "../api";
import { confirmarDescartar, olvidarCambios, useCambiosSinGuardar } from "../cambios";
import { useFiltroId } from "../filtros";
import { usePeriodo } from "../periodo";
import { dejarRecado, useRecado } from "../recado";
import type { AsistenciaFila, AsistenciaGrupo, EstadoAsistencia, Grupo, Periodo, Sesion, TipoSesion } from "../types";
import { Palotes } from "../components/camino";
import { Esperar, Formulario, encontrar, useVolver } from "../components/Formulario";
import { SelectorGrupo, useGrupos } from "../components/selectores";
import {
  Aviso, Campo, Cargando, Encabezado, Insignia, Vacio, fecha, fechaConDia, hoy, nulo, titulo, useAccion, useCargar,
} from "../components/ui";

const MARCAS: { estado: EstadoAsistencia; clase: string; varios: string }[] = [
  { estado: "PRESENTE", clase: "m-presente", varios: "Presentes" },
  { estado: "TARDE", clase: "m-tarde", varios: "Tarde" },
  { estado: "FALTA", clase: "m-falta", varios: "Faltas" },
  { estado: "JUSTIFICADA", clase: "m-justificada", varios: "Justificadas" },
];

type AlumnoGrupo = AsistenciaGrupo["alumnos"][number];

export default function Asistencia() {
  const { periodo } = usePeriodo();
  const grupos = useGrupos();
  const [grupoId, setGrupoId] = useFiltroId("grupoId");
  // Al volver de crear o corregir una sesión se abre esa.
  const [sesionId, setSesionId] = useState<number | null>(useRecado().sesionId ?? null);
  const cerrado = periodo?.estado === "CERRADO";
  const accion = useAccion();

  const carga = useCargar<(AsistenciaGrupo & { grupoId: number }) | null>(
    async () => (grupoId ? { grupoId, ...(await api.get<AsistenciaGrupo>(`/grupos/${grupoId}/asistencia`)) } : null),
    [grupoId],
    null,
  );
  // Mientras llega el grupo recién elegido no se muestra el anterior.
  const datos = carga.datos?.grupoId === grupoId ? carga.datos : null;
  const sesiones = datos?.sesiones ?? [];
  const sesion = sesiones.find((s) => s.id === sesionId) ?? sesionInicial(sesiones);
  const grupo = grupos.datos.find((g) => g.id === grupoId);

  const abrir = (id: number) => id !== sesion?.id && confirmarDescartar() && setSesionId(id);

  const tomarListaDeHoy = () => {
    const deHoy = sesiones.find((s) => s.fecha === hoy());
    if (deHoy) return abrir(deHoy.id);
    const duda = dudaDeHoy(grupo, periodo);
    if (duda && !confirm(`${duda} ¿Crear la sesión de hoy de todos modos?`)) return;
    if (!confirmarDescartar()) return;
    accion.ejecutar(async () => {
      const s = await api.post<Sesion>(`/grupos/${grupoId}/sesiones`, { fecha: hoy(), tema: null, tipo: "CLASE" });
      await carga.recargar();
      setSesionId(s.id);
    });
  };

  const borrar = (s: Sesion) => {
    const marcas = datos?.marcas.filter((m) => m.sesionId === s.id).length ?? 0;
    const lista = marcas > 0 ? ` También se borra su lista, con ${marcas} ${marcas === 1 ? "marca" : "marcas"}.` : "";
    if (!confirm(`¿Borrar la sesión del ${fecha(s.fecha)}?${lista} No se puede deshacer.`)) return;
    accion.ejecutar(async () => {
      await api.del(`/sesiones/${s.id}`);
      olvidarCambios();
      await carga.recargar();
    });
  };

  return (
    <>
      <Encabezado titulo="Asistencia">
        <SelectorGrupo grupos={grupos.datos} valor={grupoId} onCambio={(g) => confirmarDescartar() && setGrupoId(g)} autoElegir />
        {datos && !cerrado && sesion?.fecha !== hoy() && (
          <button className="lista-hoy" disabled={accion.ocupado} onClick={tomarListaDeHoy}><CalendarCheck size={18} aria-hidden="true" />Tomar lista de hoy</button>
        )}
      </Encabezado>
      <Aviso>{grupos.error || accion.error}</Aviso>
      {carga.error && <Aviso onReintentar={carga.recargar}>{carga.error}</Aviso>}
      {!grupos.cargando && !grupos.error && grupos.datos.length === 0 && <Vacio>No hay grupos asignados en este periodo.</Vacio>}
      {grupoId && !datos && !carga.error && <Cargando activo />}

      {datos && (
        <div className="dos-paneles asistencia">
          <Sesiones datos={datos} elegida={sesion?.id} onElegir={abrir} nueva={cerrado ? null : `/asistencia/sesiones/nueva?grupoId=${grupoId}`} />
          <div className="tarjeta">
            {sesion ? (
              <TomaLista
                key={sesion.id}
                sesion={sesion}
                alumnos={datos.alumnos}
                limite={periodo?.faltasAlerta ?? 3}
                editable={!cerrado}
                ocupado={accion.ocupado}
                onGuardada={carga.recargar}
                onBorrar={() => borrar(sesion)}
              />
            ) : (
              <Vacio>{cerrado ? "Este grupo no tuvo sesiones." : "Para empezar, pulse «Tomar lista de hoy»."}</Vacio>
            )}
          </div>
        </div>
      )}
    </>
  );
}

/** La de hoy; si no hay, la última que ya pasó; si todas están por venir, la más próxima. Vienen de la más reciente a la más antigua. */
const sesionInicial = (sesiones: Sesion[]): Sesion | undefined => sesiones.find((s) => s.fecha <= hoy()) ?? sesiones.at(-1);

/** Motivo para dudar de que hoy haya encuentro, o null. */
function dudaDeHoy(grupo: Grupo | undefined, periodo: Periodo | null | undefined) {
  if (periodo && (hoy() < periodo.fechaInicio || hoy() > periodo.fechaFin)) {
    return `Hoy está fuera del periodo ${periodo.nombre} (${fecha(periodo.fechaInicio)} a ${fecha(periodo.fechaFin)}).`;
  }
  const dia = new Date().toLocaleDateString("es", { weekday: "long" });
  if (grupo?.diaSemana && grupo.diaSemana.toLowerCase() !== dia) return `Hoy es ${dia} y el día del grupo es ${grupo.diaSemana.toLowerCase()}.`;
  return null;
}

/** Cómo va la lista de una sesión. No se espera la marca de quien se inscribió después de esa fecha. */
function estadoDeLista(s: Sesion, { alumnos, marcas }: AsistenciaGrupo): number | "programada" | "sin lista" | null {
  if (alumnos.length === 0) return null;
  const marcados = new Set(marcas.filter((m) => m.sesionId === s.id).map((m) => m.inscripcionId));
  if (marcados.size === 0) return s.fecha > hoy() ? "programada" : "sin lista";
  return alumnos.filter((a) => !marcados.has(a.inscripcionId) && a.inscrito <= s.fecha).length;
}

function Sesiones({ datos, elegida, onElegir, nueva }: {
  datos: AsistenciaGrupo;
  elegida: number | undefined;
  onElegir: (id: number) => void;
  /** Dirección para crear una sesión, o null si el periodo está cerrado. */
  nueva: string | null;
}) {
  const estados = datos.sesiones.map((s) => ({ s, estado: estadoDeLista(s, datos) }));
  const pendientes = estados.filter(({ estado }) => estado === "sin lista" || (typeof estado === "number" && estado > 0)).length;

  // En el celular las sesiones van en una tira: la elegida queda a la vista.
  const tira = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const boton = tira.current?.querySelector<HTMLElement>(".activa");
    if (boton) tira.current!.scrollLeft = boton.offsetLeft - tira.current!.offsetLeft - 16;
  }, [elegida]);

  return (
    <div className="tarjeta panel-sesiones">
      <div className="tarjeta-titulo">
        <div>
          <h2>Sesiones</h2>
          {datos.sesiones.length > 0 && <small>{pendientes === 0 ? "Listas al día" : `${pendientes} por completar`}</small>}
        </div>
        {nueva && <Link className="boton btn-plano" to={nueva}><Plus size={16} aria-hidden="true" />Otra fecha</Link>}
      </div>
      {datos.sesiones.length === 0 && <Vacio>Todavía no hay sesiones.</Vacio>}
      <ul className="lista-sesiones" ref={tira}>
        {estados.map(({ s, estado }) => {
          const [, numero, mes, anio] = fechaConDia(s.fecha, true).split(" ");
          return (
            <li key={s.id}>
              <button className={s.id === elegida ? "activa" : ""} aria-pressed={s.id === elegida} onClick={() => onElegir(s.id)}>
                <span className="dia"><b>{numero}</b>{mes}</span>
                <span className="sesion-tema">
                  <b>{s.tema ?? titulo(s.tipo)}</b>
                  <small>{[s.fecha === hoy() ? "Hoy" : fechaConDia(s.fecha).split(" ")[0], anio, s.tema && s.tipo !== "CLASE" ? titulo(s.tipo) : null].filter(Boolean).join(" · ")}</small>
                </span>
                <EstadoLista estado={estado} deHoy={s.fecha === hoy()} />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function EstadoLista({ estado, deHoy }: { estado: ReturnType<typeof estadoDeLista>; deHoy: boolean }) {
  if (estado === null) return null;
  if (estado === "programada") return <small>Programada</small>;
  if (estado === "sin lista") return <small className={deHoy ? "azul" : "coral"}>Sin lista</small>;
  if (estado > 0) return <small className="azul">{estado === 1 ? "Falta 1" : `Faltan ${estado}`}</small>;
  return <span className="lista-completa" title="Completa"><Check size={12} strokeWidth={3} aria-hidden="true" /><span className="solo-lector">Completa</span></span>;
}

function TomaLista({ sesion, alumnos, limite, editable, ocupado, onGuardada, onBorrar }: {
  sesion: Sesion;
  alumnos: AlumnoGrupo[];
  /** Faltas sin justificar que encienden la alerta. */
  limite: number;
  editable: boolean;
  ocupado: boolean;
  onGuardada: () => void;
  onBorrar: () => void;
}) {
  const lista = useCargar(() => api.get<AsistenciaFila[]>(`/sesiones/${sesion.id}/asistencia`), [sesion.id], []);
  // Solo lo que se ha cambiado desde lo guardado.
  const [marcas, setMarcas] = useState<Record<number, EstadoAsistencia | null>>({});
  const [obs, setObs] = useState<Record<number, string>>({});
  const accion = useAccion();
  const [guardado, setGuardado] = useState(false);

  const marca = (f: AsistenciaFila) => (f.inscripcionId in marcas ? marcas[f.inscripcionId] : f.estado);
  const observacion = (f: AsistenciaFila) => obs[f.inscripcionId] ?? f.observacion ?? "";
  const cambios = lista.datos.filter((f) => marca(f) !== f.estado || (marca(f) && observacion(f) !== (f.observacion ?? "")));
  useCambiosSinGuardar(cambios.length > 0);

  /** Tocar la marca elegida la quita. */
  const marcar = (f: AsistenciaFila, e: EstadoAsistencia) => {
    setGuardado(false);
    setMarcas({ ...marcas, [f.inscripcionId]: marca(f) === e ? null : e });
  };

  const guardar = () =>
    accion.ejecutar(async () => {
      const r = await api.put<AsistenciaFila[]>(`/sesiones/${sesion.id}/asistencia`, {
        marcas: cambios.map((f) => ({
          inscripcionId: f.inscripcionId,
          estado: marca(f),
          observacion: marca(f) && nulo(observacion(f)),
        })),
      });
      lista.setDatos(r);
      setMarcas({});
      setObs({});
      setGuardado(true);
      onGuardada();
    });

  const conteo = (e: EstadoAsistencia | null) => lista.datos.filter((f) => marca(f) === e).length;
  const sinMarcar = conteo(null);
  // "Presentes" no incluye a quien todavía no estaba inscrito ese día, salvo que solo queden ellos por marcar.
  const inscritoDespues = (f: AsistenciaFila) => (alumnos.find((a) => a.inscripcionId === f.inscripcionId)?.inscrito ?? "") > sesion.fecha;
  const marcarPresentes = () => {
    const libres = lista.datos.filter((f) => !marca(f));
    const esperados = libres.filter((f) => !inscritoDespues(f));
    setGuardado(false);
    setMarcas({ ...marcas, ...Object.fromEntries((esperados.length > 0 ? esperados : libres).map((f) => [f.inscripcionId, "PRESENTE"])) });
  };

  return (
    <>
      <div className="sesion-titulo">
        <div>
          <h2>{fechaConDia(sesion.fecha)}</h2>
          <p className="tenue">{titulo(sesion.tipo)} · {sesion.tema ?? "Sin tema"}</p>
        </div>
        {editable && (
          <div className="acciones">
            <Link className="boton btn-icono" to={`/asistencia/sesiones/${sesion.id}/editar?grupoId=${sesion.grupoId}`} aria-label="Editar sesión" title="Editar sesión"><Pencil size={17} strokeWidth={1.75} aria-hidden="true" /></Link>
            <button className="btn-icono borrar" disabled={ocupado} onClick={onBorrar} aria-label="Borrar sesión" title="Borrar sesión"><Trash2 size={17} strokeWidth={1.75} aria-hidden="true" /></button>
          </div>
        )}
      </div>
      {lista.error && <Aviso onReintentar={lista.recargar}>{lista.error}</Aviso>}
      <Cargando activo={lista.cargando} />
      {!lista.cargando && !lista.error && lista.datos.length === 0 && <Vacio>El grupo no tiene alumnos inscritos.</Vacio>}
      {lista.datos.length > 0 && (
        <>
          <dl className="reparto">
            {MARCAS.map((m) => <div key={m.estado} className={m.clase}><dt>{m.varios}</dt><dd>{conteo(m.estado)}</dd></div>)}
          </dl>
          <div className="reparto-barra" aria-hidden="true">
            {MARCAS.map((m) => <i key={m.estado} className={m.clase} style={{ flexGrow: conteo(m.estado) }} />)}
            <i style={{ flexGrow: sinMarcar }} />
          </div>
        </>
      )}
      {sinMarcar > 0 && (
        <div className="por-marcar">
          <span>{sinMarcar} sin marcar</span>
          {editable && (
            <button className="btn-plano" onClick={marcarPresentes}>
              <CheckCheck size={17} aria-hidden="true" />{sinMarcar === lista.datos.length ? "Marcar todos presentes" : "Marcar el resto presentes"}
            </button>
          )}
        </div>
      )}
      <ul className="toma-lista">
        {lista.datos.map((f) => {
          const actual = marca(f);
          const alumno = alumnos.find((a) => a.inscripcionId === f.inscripcionId);
          // Las del periodo, contando ya lo que se acaba de marcar aquí.
          const faltas = (alumno?.faltas ?? 0) - Number(f.estado === "FALTA") + Number(actual === "FALTA");
          return (
            <li key={f.inscripcionId}>
              <div className="nombre">
                <span>{f.alumno}</span>
                {!actual && inscritoDespues(f) && <small>Se inscribió después, el {fecha(alumno?.inscrito)}</small>}
                {actual && (actual === "JUSTIFICADA" || observacion(f)) ? (
                  <input className="obs" placeholder="Observación" aria-label={`Observación de ${f.alumno}`} maxLength={300} value={observacion(f)} disabled={!editable}
                    onChange={(e) => { setGuardado(false); setObs({ ...obs, [f.inscripcionId]: e.target.value }); }} />
                ) : null}
              </div>
              {faltas > 0 && (
                <span className="faltas">{faltas >= limite && <Insignia color="rojo">Alerta</Insignia>} <Palotes n={faltas} alerta={faltas >= limite} /> {faltas === 1 ? "falta" : "faltas"}</span>
              )}
              <div className="marcas" role="group" aria-label={`Asistencia de ${f.alumno}`}>
                {MARCAS.map((m) => (
                  <button
                    key={m.estado}
                    aria-pressed={actual === m.estado}
                    disabled={!editable || accion.ocupado}
                    className={`btn-marca ${m.clase} ${actual === m.estado ? "elegida" : ""}`}
                    onClick={() => marcar(f, m.estado)}
                  >
                    {titulo(m.estado)}
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
      {lista.datos.length > 0 && <p className="nota-faltas">{editable && "Para quitar una marca, tóquela otra vez. "}Con {limite} faltas sale la alerta; las tardanzas y las justificadas no cuentan.</p>}
      {/* Solo aparece cuando hay algo que guardar o que confirmar. */}
      <div role="status" className={cambios.length > 0 || guardado ? "pie-lista" : undefined}>
        {cambios.length > 0 ? (
          <>
            <Aviso>{accion.error}</Aviso>
            <span className="tenue">Cambios sin guardar</span>
            <button disabled={accion.ocupado} onClick={guardar}>{accion.ocupado ? "Guardando…" : `Guardar lista (${cambios.length})`}</button>
          </>
        ) : guardado ? (
          <span className="lista-guardada"><span className="lista-completa"><Check size={12} strokeWidth={3} aria-hidden="true" /></span>Lista guardada</span>
        ) : null}
      </div>
    </>
  );
}

export function EditarSesion() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const grupoId = Number(params.get("grupoId"));
  const carga = useCargar<Sesion | null>(async () => encontrar(await api.get<Sesion[]>(`/grupos/${grupoId}/sesiones`), id), [grupoId, id], null);
  return <Esperar carga={carga}>{(s) => <FormSesion inicial={s} />}</Esperar>;
}

export function FormSesion({ inicial }: { inicial?: Sesion }) {
  const [params] = useSearchParams();
  const grupoId = Number(params.get("grupoId"));
  const { volver, terminar } = useVolver(`/asistencia?grupoId=${grupoId}`);
  const [f, setF] = useState({ fecha: inicial?.fecha ?? hoy(), tema: inicial?.tema ?? "", tipo: inicial?.tipo ?? ("CLASE" as TipoSesion) });
  const { error, ocupado, ejecutar } = useAccion();
  const guardar = () =>
    ejecutar(async () => {
      const cuerpo = { fecha: f.fecha, tema: nulo(f.tema), tipo: f.tipo };
      const s = inicial
        ? await api.put<Sesion>(`/grupos/${grupoId}/sesiones/${inicial.id}`, cuerpo)
        : await api.post<Sesion>(`/grupos/${grupoId}/sesiones`, cuerpo);
      dejarRecado({ sesionId: s.id });
    }).then((ok) => ok && terminar());
  // Al cancelar se vuelve a la misma sesión.
  const cancelar = () => {
    if (inicial) dejarRecado({ sesionId: inicial.id });
    volver();
  };
  return (
    <Formulario titulo={inicial ? "Editar sesión" : "Nueva sesión"} onGuardar={guardar} onVolver={cancelar} error={error} ocupado={ocupado} textoGuardar={inicial ? "Guardar" : "Crear"}>
      <Campo etiqueta="Fecha"><input type="date" value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} required /></Campo>
      <Campo etiqueta="Tipo">
        <select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value as TipoSesion })}>
          <option value="CLASE">Clase</option>
          <option value="MISA">Misa</option>
          <option value="RETIRO">Retiro</option>
          <option value="CONVIVENCIA">Convivencia</option>
        </select>
      </Campo>
      <div className="columna-completa"><Campo etiqueta="Tema"><input value={f.tema} maxLength={200} onChange={(e) => setF({ ...f, tema: e.target.value })} /></Campo></div>
    </Formulario>
  );
}
