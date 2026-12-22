import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth";
import { usePeriodo } from "../periodo";
import type { Alumno, EstadoInscripcion, Grupo, Inscripcion } from "../types";
import { SelectorGrupo, SelectorSacramento, useGrupos } from "../components/selectores";
import {
  Aviso, Campo, Cargando, Encabezado, Formulario, Insignia, Modal, Vacio, fecha, nulo, titulo, useAccion, useCargar,
} from "../components/ui";
import { NombreSacramento } from "../components/camino";
import { PanelDocumentos } from "../components/PanelDocumentos";
import { PanelEstadoCuenta } from "../components/PanelEstadoCuenta";
import { PanelAptitud } from "../components/PanelAptitud";

const COLOR: Record<EstadoInscripcion, "verde" | "rojo" | "gris" | "azul" | "ambar"> = {
  ACTIVO: "azul", RETIRADO: "gris", APTO: "verde", NO_APTO: "rojo", RECIBIO_SACRAMENTO: "verde",
};

export function InsigniaEstado({ estado }: { estado: EstadoInscripcion }) {
  return <Insignia color={COLOR[estado]}>{estado === "RECIBIO_SACRAMENTO" ? "Recibió el sacramento" : titulo(estado)}</Insignia>;
}

export default function Inscripciones() {
  const { periodo } = usePeriodo();
  const grupos = useGrupos();
  const [params, setParams] = useSearchParams();
  const [sacramentoId, setSacramentoId] = useState<number | "">("");
  const [grupoId, setGrupoId] = useState<number | "">("");
  const [estado, setEstado] = useState<EstadoInscripcion | "">("");
  const [texto, setTexto] = useState("");
  const alumnoInicial = Number(params.get("alumnoId")) || null;
  const [creando, setCreando] = useState(!!alumnoInicial);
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
        <button disabled={!periodo || cerrado} onClick={() => setCreando(true)}>Nueva inscripción</button>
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
      {creando && periodo && (
        <FormInscripcion
          periodoId={periodo.id}
          grupos={grupos.datos}
          alumnoId={alumnoInicial}
          onCerrar={() => {
            setCreando(false);
            if (alumnoInicial) setParams({});
          }}
          onGuardado={(i) => navegar(`/inscripciones/${i.id}`, { state: { avisos: i.avisos } })}
        />
      )}
    </>
  );
}

function FormInscripcion({ periodoId, grupos, alumnoId, onCerrar, onGuardado }: {
  periodoId: number;
  grupos: Grupo[];
  alumnoId: number | null;
  onCerrar: () => void;
  onGuardado: (i: Inscripcion) => void;
}) {
  const [alumno, setAlumno] = useState<Alumno | null>(null);
  const [q, setQ] = useState("");
  const [resultados, setResultados] = useState<Alumno[] | null>(null);
  const [sacramentoId, setSacramentoId] = useState<number | "">("");
  const [grupoId, setGrupoId] = useState<number | "">("");
  const [observaciones, setObservaciones] = useState("");
  const { error, ocupado, ejecutar } = useAccion();

  useEffect(() => {
    if (alumnoId) api.get<Alumno>(`/alumnos/${alumnoId}`).then(setAlumno).catch(() => {});
  }, [alumnoId]);

  const buscar = async () => setResultados(await api.get<Alumno[]>("/alumnos", { q }));

  const guardar = () => {
    let r: Inscripcion;
    ejecutar(async () => {
      if (!alumno) throw new Error("Elija el alumno");
      r = await api.post<Inscripcion>("/inscripciones", {
        alumnoId: alumno.id, periodoId, sacramentoId, grupoId: grupoId || null, observaciones: nulo(observaciones),
      });
    }).then((ok) => ok && onGuardado(r));
  };

  return (
    <Modal titulo="Nueva inscripción" onCerrar={onCerrar} ancho>
      <Formulario onGuardar={guardar} onCancelar={onCerrar} error={error} ocupado={ocupado} textoGuardar="Inscribir">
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
                  <input placeholder="Nombre, apellido o documento" value={q} autoFocus onChange={(e) => setQ(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); buscar(); } }} />
                  <button type="button" className="btn-sec" onClick={buscar}>Buscar</button>
                </div>
                {resultados && (
                  <ul className="resultados">
                    {resultados.length === 0 && <li className="tenue">Sin resultados. Registre primero al alumno en <Link to="/alumnos">Alumnos</Link>.</li>}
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
        <Campo etiqueta="Sacramento"><SelectorSacramento valor={sacramentoId} onCambio={(v) => { setSacramentoId(v); setGrupoId(""); }} todos={false} /></Campo>
        <Campo etiqueta="Grupo" ayuda="Puede asignarse después">
          <SelectorGrupo grupos={grupos} valor={grupoId} onCambio={setGrupoId} sacramentoId={sacramentoId} textoVacio="Sin grupo por ahora" />
        </Campo>
        <div className="columna-completa">
          <Campo etiqueta="Observaciones"><input value={observaciones} onChange={(e) => setObservaciones(e.target.value)} /></Campo>
          <p className="tenue">Al inscribir se crean solos los documentos pendientes y un cargo por cada cuota de los conceptos de pago.</p>
        </div>
      </Formulario>
    </Modal>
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
  const [pestana, setPestana] = useState<Pestana>("documentos");
  // Avisos que no bloquean (edad mínima, cupo del grupo) devueltos al inscribir o al cambiar de grupo.
  const [avisos, setAvisos] = useState<string[]>(() => (ubicacion.state as { avisos?: string[] } | null)?.avisos ?? []);
  const [retirando, setRetirando] = useState(false);
  const accion = useAccion();
  const i = ins.datos;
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
            {editable && <button className="btn-peligro" onClick={() => setRetirando(true)}>Retirar</button>}
          </Encabezado>
          {avisos.length > 0 && <Aviso tipo="alerta">{avisos.map((a) => <div key={a}>{a}</div>)}</Aviso>}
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
                      sacramentoId={i.sacramentoId}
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
          {pestana === "documentos" && <PanelDocumentos inscripcionId={i.id} editable={editable} />}
          {pestana === "pagos" && <PanelEstadoCuenta inscripcionId={i.id} editable={editable} />}
          {pestana === "aptitud" && <PanelAptitud inscripcionId={i.id} puedeForzar={puede("COORDINADOR") && editable} />}
          {retirando && (
            <FormRetiro
              i={i}
              onCerrar={() => setRetirando(false)}
              onGuardado={(r) => {
                setRetirando(false);
                ins.setDatos(r);
              }}
            />
          )}
        </>
      )}
    </>
  );
}

function FormRetiro({ i, onCerrar, onGuardado }: { i: Inscripcion; onCerrar: () => void; onGuardado: (r: Inscripcion) => void }) {
  const [motivo, setMotivo] = useState("");
  const { error, ocupado, ejecutar } = useAccion();
  const guardar = () => {
    let r: Inscripcion;
    ejecutar(async () => {
      r = await api.post<Inscripcion>(`/inscripciones/${i.id}/retiro`, { motivo: nulo(motivo) });
    }).then((ok) => ok && onGuardado(r));
  };
  return (
    <Modal titulo={`Retirar a ${i.alumno}`} onCerrar={onCerrar}>
      <Formulario onGuardar={guardar} onCancelar={onCerrar} error={error} ocupado={ocupado} textoGuardar="Retirar">
        <p className="columna-completa">La inscripción queda como retirada; no se borra nada de su historial.</p>
        <Campo etiqueta="Motivo"><input value={motivo} onChange={(e) => setMotivo(e.target.value)} /></Campo>
      </Formulario>
    </Modal>
  );
}
