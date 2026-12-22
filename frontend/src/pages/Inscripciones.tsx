import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth";
import { useFiltro, useFiltroId } from "../filtros";
import { usePeriodo } from "../periodo";
import type { Alumno, EstadoInscripcion, Ficha, Grupo, Inscripcion, Sacramento, TipoSacramento } from "../types";
import { Esperar, Formulario, useVolver } from "../components/Formulario";
import { SelectorGrupo, SelectorSacramento, useGrupos } from "../components/selectores";
import {
  Aviso, Campo, Cargando, Encabezado, Insignia, Vacio, fecha, nulo, titulo, useAccion, useCargar,
} from "../components/ui";
import { NombreSacramento } from "../components/camino";
import { PanelDocumentos } from "../components/PanelDocumentos";
import { PanelEstadoCuenta } from "../components/PanelEstadoCuenta";
import { PanelAptitud } from "../components/PanelAptitud";

/** Igual que en la API: el alumno va al grupo del sacramento mayor de los que prepara. */
const ORDEN: TipoSacramento[] = ["OTRO", "BAUTISMO", "COMUNION", "CONFIRMACION", "MATRIMONIO"];
const mayor = (lista: Sacramento[]) =>
  lista.reduce<Sacramento | null>((m, s) => (!m || ORDEN.indexOf(s.tipo) > ORDEN.indexOf(m.tipo) || (s.tipo === m.tipo && s.id > m.id) ? s : m), null);

const COLOR: Record<EstadoInscripcion, "verde" | "rojo" | "gris" | "azul" | "ambar"> = {
  ACTIVO: "azul", RETIRADO: "gris", APTO: "verde", NO_APTO: "rojo", RECIBIO_SACRAMENTO: "verde",
};

export function InsigniaEstado({ estado }: { estado: EstadoInscripcion }) {
  return <Insignia color={COLOR[estado]}>{estado === "RECIBIO_SACRAMENTO" ? "Recibió el sacramento" : titulo(estado)}</Insignia>;
}

export default function Inscripciones() {
  const { periodo } = usePeriodo();
  const grupos = useGrupos();
  const [sacramentoId, setSacramentoId] = useFiltroId("sacramentoId");
  const [grupoId, setGrupoId] = useFiltroId("grupoId");
  const [estado, setEstado] = useFiltro<EstadoInscripcion | "">("estado");
  const [texto, setTexto] = useFiltro("q");
  const navegar = useNavigate();

  const lista = useCargar(
    () =>
      periodo
        ? api.get<Inscripcion[]>("/inscripciones", { periodoId: periodo.id, sacramentoId, grupoId })
        : Promise.resolve([]),
    [periodo?.id, sacramentoId, grupoId],
    [],
  );

  const visibles = lista.datos.filter(
    (i) => (!estado || i.estado === estado) && i.alumno.toLowerCase().includes(texto.toLowerCase()),
  );
  const cerrado = periodo?.estado === "CERRADO";

  return (
    <>
      <Encabezado titulo={`Inscripciones ${periodo?.nombre ?? ""}`}>
        {periodo && !cerrado && <Link className="boton" to="/inscripciones/nueva">Nueva inscripción</Link>}
      </Encabezado>
      <div className="filtros barra-filtros">
        <input type="search" placeholder="Buscar alumno…" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <SelectorSacramento valor={sacramentoId} onCambio={setSacramentoId} />
        <SelectorGrupo grupos={grupos.datos} valor={grupoId} onCambio={setGrupoId} sacramentoId={sacramentoId} />
        <select value={estado} onChange={(e) => setEstado(e.target.value as EstadoInscripcion | "")}>
          <option value="">Todos los estados</option>
          {(Object.keys(COLOR) as EstadoInscripcion[]).map((e) => <option key={e} value={e}>{titulo(e)}</option>)}
        </select>
        <span className="tenue">{visibles.length} inscripciones</span>
      </div>
      <Aviso onReintentar={lista.recargar}>{lista.error}</Aviso>
      <Cargando activo={lista.cargando} />
      {!lista.cargando && visibles.length === 0 && <Vacio>No hay inscripciones con estos filtros.</Vacio>}
      {visibles.length > 0 && (
        <div className="tarjeta">
          <table className="clicable">
            <thead><tr><th>Alumno</th><th>Sacramento</th><th>Grupo</th><th>Fecha</th><th>Estado</th></tr></thead>
            <tbody>
              {visibles.map((i) => (
                <tr key={i.id} onClick={() => navegar(`/inscripciones/${i.id}`)}>
                  <td><Link className="fila-enlace" to={`/inscripciones/${i.id}`} onClick={(e) => e.stopPropagation()}>{i.alumno}</Link></td>
                  <td><NombreSacramento nombre={i.sacramento} /></td>
                  <td>{i.grupo ?? <Insignia color="ambar">Sin grupo</Insignia>}</td>
                  <td>{fecha(i.fecha)}</td>
                  <td><InsigniaEstado estado={i.estado} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function FormInscripcion() {
  const { periodo, sacramentos } = usePeriodo();
  const grupos = useGrupos();
  const [params] = useSearchParams();
  const alumnoId = Number(params.get("alumnoId")) || null;
  const { volver, terminar } = useVolver("/inscripciones");
  const [alumno, setAlumno] = useState<Alumno | null>(null);
  const [q, setQ] = useState("");
  const [resultados, setResultados] = useState<Alumno[] | null>(null);
  const [elegidos, setElegidos] = useState<number[]>([]);
  const [grupoId, setGrupoId] = useState<number | "">("");
  const [observaciones, setObservaciones] = useState("");
  const { error, ocupado, ejecutar } = useAccion();

  useEffect(() => {
    if (alumnoId) api.get<Alumno>(`/alumnos/${alumnoId}`).then(setAlumno).catch(() => {});
  }, [alumnoId]);

  const buscar = async () => setResultados(await api.get<Alumno[]>("/alumnos", { q }));

  // Lo que ya recibió o ya prepara no se puede volver a elegir, pero cuenta para saber su grupo.
  const previo = useCargar<{ inscripciones: Inscripcion[]; fichas: Ficha[] }>(async () => {
    if (!alumno) return { inscripciones: [], fichas: [] };
    const [inscripciones, fichas] = await Promise.all([
      api.get<Inscripcion[]>(`/alumnos/${alumno.id}/inscripciones`),
      api.get<Ficha[]>(`/alumnos/${alumno.id}/fichas`),
    ]);
    return { inscripciones: inscripciones.filter((i) => i.periodoId === periodo?.id && i.estado !== "RETIRADO"), fichas };
  }, [alumno?.id, periodo?.id], { inscripciones: [], fichas: [] });
  const impedimento = (s: Sacramento) =>
    previo.datos.fichas.some((f) => f.sacramentoId === s.id && f.recibido) ? "ya lo recibió"
      : previo.datos.inscripciones.some((i) => i.sacramentoId === s.id) ? `ya inscrito en ${periodo?.nombre}` : null;
  const nuevos = sacramentos.filter((s) => elegidos.includes(s.id) && !impedimento(s));
  const delGrupo = mayor([...nuevos, ...sacramentos.filter((s) => previo.datos.inscripciones.some((i) => i.sacramentoId === s.id))]);
  const grupoActual = previo.datos.inscripciones.find((i) => i.grupoId && i.grupoSacramentoId === delGrupo?.id);
  const elegir = (id: number, si: boolean) => {
    setElegidos(si ? [...elegidos, id] : elegidos.filter((x) => x !== id));
    setGrupoId("");
  };

  const guardar = () => {
    let r: Inscripcion;
    ejecutar(async () => {
      if (!alumno) throw new Error("Elija el alumno");
      if (nuevos.length === 0) throw new Error("Elija al menos un sacramento");
      r = await api.post<Inscripcion>("/inscripciones", {
        alumnoId: alumno.id, periodoId: periodo?.id, sacramentoIds: nuevos.map((s) => s.id), grupoId: grupoId || null, observaciones: nulo(observaciones),
      });
    }).then((ok) => ok && terminar(`/inscripciones/${r.id}`, { avisos: r.avisos }));
  };

  return (
    <Formulario titulo="Nueva inscripción" onGuardar={guardar} onVolver={volver} error={error} ocupado={ocupado} textoGuardar="Inscribir">
      <div className="columna-completa">
        <Campo etiqueta="Alumno">
          {alumno ? (
            <div className="elegido">
              <span><b>{alumno.apellidos}, {alumno.nombres}</b> {alumno.familia && <span className="tenue">· Familia {alumno.familia}</span>}</span>
              <button type="button" className="btn-sec" onClick={() => setAlumno(null)}>Cambiar</button>
            </div>
          ) : (
            <div>
              <div className="filtros">
                <input placeholder="Nombre, apellido o documento" value={q} onChange={(e) => setQ(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); buscar(); } }} />
                <button type="button" className="btn-sec" onClick={buscar}>Buscar</button>
              </div>
              {resultados && (
                <ul className="resultados">
                  {resultados.length === 0 && <li className="tenue">Sin resultados. Registre primero al alumno en <Link to="/alumnos/nuevo">Nuevo alumno</Link>.</li>}
                  {resultados.map((a) => (
                    <li key={a.id}>
                      <button type="button" className="enlace" onClick={() => setAlumno(a)}>{a.apellidos}, {a.nombres}</button>
                      <span className="tenue"> {a.documento ?? ""}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Campo>
      </div>
      <fieldset className="columna-completa opciones">
        <legend>Sacramentos que va a preparar</legend>
        <Aviso onReintentar={previo.recargar}>{previo.error}</Aviso>
        {sacramentos.filter((s) => s.activo).map((s) => {
          const motivo = impedimento(s);
          return (
            <label key={s.id} className="check">
              <input type="checkbox" checked={!motivo && elegidos.includes(s.id)} disabled={!!motivo} onChange={(e) => elegir(s.id, e.target.checked)} />
              <NombreSacramento nombre={s.nombre} />{motivo && <span className="tenue">({motivo})</span>}
            </label>
          );
        })}
      </fieldset>
      <div className="columna-completa">
        <Campo etiqueta="Grupo" ayuda={delGrupo ? `Le corresponde un grupo de ${delGrupo.nombre}, el sacramento mayor de los que prepara. Puede asignarse después` : "Elija primero los sacramentos"}>
          {grupoActual ? <span>{grupoActual.grupo} (sigue en su grupo)</span> : (
            <SelectorGrupo grupos={delGrupo ? grupos.datos : []} valor={grupoId} onCambio={setGrupoId} sacramentoId={delGrupo?.id} textoVacio="Sin grupo por ahora" />
          )}
        </Campo>
      </div>
      <div className="columna-completa">
        <Campo etiqueta="Observaciones"><input value={observaciones} onChange={(e) => setObservaciones(e.target.value)} /></Campo>
        <p className="tenue">Cada sacramento queda con su ficha, sus documentos pendientes y sus cobros.</p>
      </div>
    </Formulario>
  );
}

type Pestana = "documentos" | "pagos" | "aptitud";

export function DetalleInscripcion() {
  const { id } = useParams();
  const { puede } = useAuth();
  const { periodos } = usePeriodo();
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const ins = useCargar<Inscripcion | null>(() => api.get<Inscripcion>(`/inscripciones/${id}`), [id], null);
  const grupos = useCargar(
    () => (ins.datos ? api.get<Grupo[]>("/grupos", { periodoId: ins.datos.periodoId }) : Promise.resolve([])),
    [ins.datos?.periodoId],
    [],
  );
  // Los sacramentos que prepara en el mismo periodo, cada uno con su inscripción.
  const historial = useCargar(
    () => (ins.datos ? api.get<Inscripcion[]>(`/alumnos/${ins.datos.alumnoId}/inscripciones`) : Promise.resolve([])),
    [ins.datos?.alumnoId, ins.datos?.id],
    [],
  );
  const [pestana, setPestana] = useFiltro<Pestana>("pestana", "documentos");
  // Avisos que no bloquean (edad mínima, cupo del grupo) devueltos al inscribir o al cambiar de grupo.
  const [avisos, setAvisos] = useState<string[]>(() => (ubicacion.state as { avisos?: string[] } | null)?.avisos ?? []);
  const accion = useAccion();
  const i = ins.datos;
  const juntas = historial.datos.filter((h) => h.periodoId === i?.periodoId && h.estado !== "RETIRADO");
  const periodoCerrado = periodos.find((p) => p.id === i?.periodoId)?.estado === "CERRADO";
  const editable = !!i && i.estado !== "RETIRADO" && !periodoCerrado;

  const cambiarGrupo = (gid: number | "") => {
    if (!gid || !i) return;
    accion.ejecutar(async () => {
      const r = await api.put<Inscripcion>(`/inscripciones/${i.id}/grupo`, { grupoId: gid });
      ins.setDatos(r);
      setAvisos(r.avisos);
    });
  };

  return (
    <>
      <button className="volver" onClick={() => navegar(-1)}><ArrowLeft size={16} aria-hidden="true" />Volver</button>
      <Aviso>{ins.error || accion.error}</Aviso>
      {i && (
        <>
          <Encabezado titulo={i.alumno}>
            <Link className="boton btn-sec" to={`/alumnos/${i.alumnoId}`}>Ficha del alumno</Link>
            {editable && <Link className="boton btn-peligro" to={`/inscripciones/${i.id}/retirar`}>Retirar</Link>}
          </Encabezado>
          {avisos.length > 0 && <Aviso tipo="alerta">{avisos.map((a) => <div key={a}>{a}</div>)}</Aviso>}
          {juntas.length > 1 && i.estado !== "RETIRADO" && (
            <nav className="segmentos otros-sacramentos" aria-label="Sacramentos que prepara">
              {[...juntas].sort((a, b) => a.sacramentoId - b.sacramentoId).map((h) => (
                <Link key={h.id} replace className={h.id === i.id ? "activa" : ""} aria-current={h.id === i.id ? "page" : undefined} to={`/inscripciones/${h.id}?pestana=${pestana}`}>
                  <NombreSacramento nombre={h.sacramento} />
                </Link>
              ))}
            </nav>
          )}
          <div className="tarjeta">
            <dl className="datos">
              <div><dt>Periodo</dt><dd>{i.periodo}</dd></div>
              <div><dt>Sacramento</dt><dd><NombreSacramento nombre={i.sacramento} /></dd></div>
              <div>
                <dt>Grupo</dt>
                <dd>
                  {editable ? (
                    <SelectorGrupo
                      grupos={grupos.datos}
                      valor={i.grupoId ?? ""}
                      onCambio={cambiarGrupo}
                      sacramentoId={i.grupoSacramentoId}
                      textoVacio="Sin grupo"
                    />
                  ) : i.grupo ?? "—"}
                </dd>
              </div>
              <div><dt>Inscrito el</dt><dd>{fecha(i.fecha)}</dd></div>
              <div><dt>Estado</dt><dd><InsigniaEstado estado={i.estado} /></dd></div>
              {i.observaciones && <div><dt>Observaciones</dt><dd>{i.observaciones}</dd></div>}
            </dl>
          </div>
          <div className="pestanas">
            <button className={pestana === "documentos" ? "activa" : ""} onClick={() => setPestana("documentos")}>Documentos</button>
            <button className={pestana === "pagos" ? "activa" : ""} onClick={() => setPestana("pagos")}>Estado de cuenta</button>
            <button className={pestana === "aptitud" ? "activa" : ""} onClick={() => setPestana("aptitud")}>Estado de apto</button>
          </div>
          {pestana === "documentos" && <PanelDocumentos key={i.id} inscripcionId={i.id} editable={editable} />}
          {pestana === "pagos" && <PanelEstadoCuenta key={i.id} inscripcionId={i.id} editable={editable} />}
          {pestana === "aptitud" && <PanelAptitud inscripcionId={i.id} puedeForzar={puede("COORDINADOR") && editable} />}
        </>
      )}
    </>
  );
}

export function RetirarInscripcion() {
  const { id } = useParams();
  const ins = useCargar<Inscripcion | null>(() => api.get<Inscripcion>(`/inscripciones/${id}`), [id], null);
  return <Esperar carga={ins}>{(i) => <FormRetiro i={i} />}</Esperar>;
}

function FormRetiro({ i }: { i: Inscripcion }) {
  const { volver, terminar } = useVolver(`/inscripciones/${i.id}`);
  const [motivo, setMotivo] = useState("");
  const { error, ocupado, ejecutar } = useAccion();
  const guardar = () =>
    ejecutar(() => api.post(`/inscripciones/${i.id}/retiro`, { motivo: nulo(motivo) })).then((ok) => ok && terminar());
  return (
    <Formulario titulo={`Retirar a ${i.alumno} de ${i.sacramento}`} onGuardar={guardar} onVolver={volver} error={error} ocupado={ocupado} textoGuardar="Retirar">
      <p className="columna-completa">La inscripción queda como retirada; no se borra nada de su historial. Si prepara otros sacramentos, sigue inscrito en ellos.</p>
      <Campo etiqueta="Motivo"><input value={motivo} onChange={(e) => setMotivo(e.target.value)} /></Campo>
    </Formulario>
  );
}
