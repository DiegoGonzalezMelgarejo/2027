import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { CalendarCheck } from "lucide-react";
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

const MARCAS: { estado: EstadoAsistencia; clase: string }[] = [
  { estado: "PRESENTE", clase: "m-presente" },
  { estado: "TARDE", clase: "m-tarde" },
  { estado: "FALTA", clase: "m-falta" },
  { estado: "JUSTIFICADA", clase: "m-justificada" },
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
        <h2>Sesiones</h2>
        {nueva && <Link className="boton btn-sec" to={nueva}>Otra fecha</Link>}
      </div>
      {datos.sesiones.length === 0 ? <Vacio>Todavía no hay sesiones.</Vacio> : (
        <p className="tenue">{pendientes === 0 ? "Todas las listas están al día." : pendientes === 1 ? "1 lista por completar." : `${pendientes} listas por completar.`}</p>
      )}
      <ul className="lista-sesiones" ref={tira}>
        {estados.map(({ s, estado }) => (
          <li key={s.id}>
            <button className={s.id === elegida ? "activa" : ""} aria-pressed={s.id === elegida} onClick={() => onElegir(s.id)}>
              <span className="sesion-fecha"><b>{s.fecha === hoy() ? "Hoy" : fechaConDia(s.fecha, true)}</b> <EstadoLista estado={estado} deHoy={s.fecha === hoy()} /></span>
              <span className="tenue">{[s.tipo === "CLASE" && s.tema ? null : titulo(s.tipo), s.tema].filter(Boolean).join(" · ")}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function EstadoLista({ estado, deHoy }: { estado: ReturnType<typeof estadoDeLista>; deHoy: boolean }) {
  if (estado === null) return null;
  if (estado === "programada") return <Insignia color="gris">Programada</Insignia>;
  if (estado === "sin lista") return <Insignia color={deHoy ? "ambar" : "rojo"}>Sin lista</Insignia>;
  if (estado > 0) return <Insignia color="ambar">{estado === 1 ? "Falta 1" : `Faltan ${estado}`}</Insignia>;
  return <Insignia color="verde">Completa</Insignia>;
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
  const cuenta = (n: number, uno: string, varios: string) => (n > 0 ? `${n} ${n === 1 ? uno : varios}` : null);

  return (
    <>
      <div className="tarjeta-titulo sesion-titulo">
        <div>
          <h2>{fechaConDia(sesion.fecha)}</h2>
          <p className="tenue">{titulo(sesion.tipo)} · {sesion.tema ?? "Sin tema"}</p>
        </div>
        {editable && (
          <div className="acciones">
            <Link className="boton btn-sec" to={`/asistencia/sesiones/${sesion.id}/editar?grupoId=${sesion.grupoId}`} aria-label="Editar sesión">Editar</Link>
            <button className="btn-peligro" disabled={ocupado} onClick={onBorrar} aria-label="Borrar sesión">Borrar</button>
          </div>
        )}
      </div>
      {lista.error && <Aviso onReintentar={lista.recargar}>{lista.error}</Aviso>}
      <Cargando activo={lista.cargando} />
      {!lista.cargando && !lista.error && lista.datos.length === 0 && <Vacio>El grupo no tiene alumnos inscritos.</Vacio>}
      {editable && lista.datos.length > 0 && (
        <div className="ayuda-lista">
          <span className="tenue">Para quitar una marca, tóquela otra vez.</span>
          <button className="btn-sec" disabled={sinMarcar === 0} onClick={marcarPresentes}>
            {sinMarcar === lista.datos.length ? "Marcar todos presentes" : "Marcar el resto presentes"}
          </button>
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
                {faltas > 0 && (
                  <span className="faltas"><Palotes n={faltas} alerta={faltas >= limite} /> {faltas === 1 ? "falta" : "faltas"} {faltas >= limite && <Insignia color="rojo">Alerta</Insignia>}</span>
                )}
                {!actual && inscritoDespues(f) && <span className="faltas">Se inscribió después, el {fecha(alumno?.inscrito)}</span>}
                {actual && (actual === "JUSTIFICADA" || observacion(f)) ? (
                  <input className="obs" placeholder="Observación" aria-label={`Observación de ${f.alumno}`} maxLength={300} value={observacion(f)} disabled={!editable}
                    onChange={(e) => { setGuardado(false); setObs({ ...obs, [f.inscripcionId]: e.target.value }); }} />
                ) : null}
              </div>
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
      {lista.datos.length > 0 && <p className="tenue nota-faltas">{editable && <span className="solo-celular">Para quitar una marca, tóquela otra vez. </span>}Con {limite} faltas sale la alerta. Las tardanzas y las justificadas no cuentan.</p>}
      {lista.datos.length > 0 && (
        <div className="pie-lista">
          <Aviso>{accion.error}</Aviso>
          <span className="tenue">
            {[
              cuenta(conteo("PRESENTE"), "presente", "presentes"),
              cuenta(conteo("TARDE"), "tarde", "tarde"),
              cuenta(conteo("FALTA"), "falta", "faltas"),
              cuenta(conteo("JUSTIFICADA"), "justificada", "justificadas"),
              cuenta(sinMarcar, "sin marcar", "sin marcar"),
            ].filter(Boolean).join(" · ")}
          </span>
          <span role="status">{guardado && <Insignia color="verde">Lista guardada</Insignia>}</span>
          {editable && (
            <button disabled={cambios.length === 0 || accion.ocupado} onClick={guardar}>
              {accion.ocupado ? "Guardando…" : `Guardar lista${cambios.length ? ` (${cambios.length})` : ""}`}
            </button>
          )}
        </div>
      )}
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
