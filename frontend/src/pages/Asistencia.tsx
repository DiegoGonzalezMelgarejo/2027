import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { api } from "../api";
import { confirmarDescartar, useCambiosSinGuardar } from "../cambios";
import { usePeriodo } from "../periodo";
import type { Aptitud, AsistenciaFila, EstadoAsistencia, Sesion, TipoSesion } from "../types";
import { SelectorGrupo, useGrupos } from "../components/selectores";
import {
  Aviso, Campo, Cargando, Encabezado, Formulario, Insignia, Modal, Vacio, fecha, hoy, nulo, titulo, useAccion, useCargar,
} from "../components/ui";

const MARCAS: { estado: EstadoAsistencia; corto: string; clase: string }[] = [
  { estado: "PRESENTE", corto: "P", clase: "m-presente" },
  { estado: "TARDE", corto: "T", clase: "m-tarde" },
  { estado: "FALTA", corto: "F", clase: "m-falta" },
  { estado: "JUSTIFICADA", corto: "J", clase: "m-justificada" },
];

export default function Asistencia() {
  const { periodo } = usePeriodo();
  const grupos = useGrupos();
  const [params] = useSearchParams();
  const [grupoId, setGrupoId] = useState<number | "">(Number(params.get("grupoId")) || "");
  const [sesionId, setSesionId] = useState<number | null>(null);
  const [creando, setCreando] = useState(false);
  const cerrado = periodo?.estado === "CERRADO";

  const sesiones = useCargar(
    () => (grupoId ? api.get<Sesion[]>(`/grupos/${grupoId}/sesiones`) : Promise.resolve([])),
    [grupoId],
    [],
  );
  const alertas = useCargar(
    () => (periodo && grupoId ? api.get<Aptitud[]>("/reportes/alertas-faltas", { periodoId: periodo.id, grupoId }) : Promise.resolve([])),
    [periodo?.id, grupoId],
    [],
  );

  // Al cambiar de grupo, abre la sesión más reciente.
  useEffect(() => {
    const orden = [...sesiones.datos].sort((a, b) => b.fecha.localeCompare(a.fecha));
    setSesionId((actual) => (orden.some((s) => s.id === actual) ? actual : orden[0]?.id ?? null));
  }, [sesiones.datos]);

  const conAlerta = useMemo(() => new Set(alertas.datos.map((a) => a.inscripcionId)), [alertas.datos]);
  const ordenadas = [...sesiones.datos].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const sesion = sesiones.datos.find((s) => s.id === sesionId) ?? null;

  return (
    <>
      <Encabezado titulo="Asistencia">
        <SelectorGrupo grupos={grupos.datos} valor={grupoId} onCambio={(g) => confirmarDescartar() && setGrupoId(g)} autoElegir />
      </Encabezado>
      <Aviso>{grupos.error || sesiones.error}</Aviso>
      {!grupos.cargando && grupos.datos.length === 0 && <Vacio>No hay grupos asignados en este periodo.</Vacio>}

      {alertas.datos.length > 0 && (
        <Aviso tipo="alerta">
          <b>Alerta de faltas</b> ({periodo?.faltasAlerta} o más sin justificar):{" "}
          {alertas.datos.map((a) => `${a.alumno} (${a.faltas})`).join(", ")}
        </Aviso>
      )}

      {grupoId && (
        <div className="dos-paneles asistencia">
          <div className="tarjeta panel-sesiones">
            <div className="tarjeta-titulo">
              <h2>Sesiones</h2>
              {!cerrado && <button onClick={() => confirmarDescartar() && setCreando(true)}>Nueva</button>}
            </div>
            <Cargando activo={sesiones.cargando} />
            {!sesiones.cargando && ordenadas.length === 0 && <Vacio>Todavía no hay sesiones.</Vacio>}
            <ul className="lista-sesiones">
              {ordenadas.map((s) => (
                <li key={s.id}>
                  <button className={s.id === sesionId ? "activa" : ""} aria-pressed={s.id === sesionId} onClick={() => s.id !== sesionId && confirmarDescartar() && setSesionId(s.id)}>
                    <b>{fecha(s.fecha)}</b> <Insignia color="gris">{titulo(s.tipo)}</Insignia>
                    <div className="tenue">{s.tema ?? "Sin tema"}</div>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="tarjeta">
            {sesion ? (
              <TomaLista
                key={sesion.id}
                sesion={sesion}
                editable={!cerrado}
                conAlerta={conAlerta}
                onGuardada={() => alertas.recargar()}
              />
            ) : (
              <Vacio>Elija o cree una sesión para tomar lista.</Vacio>
            )}
          </div>
        </div>
      )}

      {creando && grupoId && (
        <FormSesion
          grupoId={grupoId}
          onCerrar={() => setCreando(false)}
          onGuardado={async (s) => {
            setCreando(false);
            await sesiones.recargar();
            setSesionId(s.id);
          }}
        />
      )}
    </>
  );
}

function TomaLista({ sesion, editable, conAlerta, onGuardada }: {
  sesion: Sesion;
  editable: boolean;
  conAlerta: Set<number>;
  onGuardada: () => void;
}) {
  const lista = useCargar(() => api.get<AsistenciaFila[]>(`/sesiones/${sesion.id}/asistencia`), [sesion.id], []);
  const [marcas, setMarcas] = useState<Record<number, EstadoAsistencia | null>>({});
  const [obs, setObs] = useState<Record<number, string>>({});
  const accion = useAccion();
  const [guardado, setGuardado] = useState(false);

  useEffect(() => {
    setMarcas(Object.fromEntries(lista.datos.map((f) => [f.inscripcionId, f.estado])));
    setObs(Object.fromEntries(lista.datos.map((f) => [f.inscripcionId, f.observacion ?? ""])));
  }, [lista.datos]);

  const marcar = (id: number, e: EstadoAsistencia) => {
    setGuardado(false);
    setMarcas((m) => ({ ...m, [id]: e }));
  };

  const cambios = lista.datos.filter(
    (f) => marcas[f.inscripcionId] && (marcas[f.inscripcionId] !== f.estado || (obs[f.inscripcionId] ?? "") !== (f.observacion ?? "")),
  );
  useCambiosSinGuardar(cambios.length > 0);
  const sinMarcar = lista.datos.filter((f) => !marcas[f.inscripcionId]).length;

  const guardar = () =>
    accion.ejecutar(async () => {
      const r = await api.put<AsistenciaFila[]>(`/sesiones/${sesion.id}/asistencia`, {
        marcas: cambios.map((f) => ({
          inscripcionId: f.inscripcionId,
          estado: marcas[f.inscripcionId],
          observacion: nulo(obs[f.inscripcionId] ?? ""),
        })),
      });
      lista.setDatos(r);
      setGuardado(true);
      onGuardada();
    });

  const conteo = (e: EstadoAsistencia) => Object.values(marcas).filter((m) => m === e).length;

  return (
    <>
      <div className="tarjeta-titulo">
        <h2>{fecha(sesion.fecha)} · {sesion.tema ?? titulo(sesion.tipo)}</h2>
        {editable && (
          <button className="btn-sec" onClick={() => {
            setGuardado(false);
            setMarcas((m) => Object.fromEntries(lista.datos.map((f) => [f.inscripcionId, m[f.inscripcionId] ?? "PRESENTE"])));
          }}>
            Marcar el resto presentes
          </button>
        )}
      </div>
      <p className="leyenda tenue">
        {MARCAS.map((m) => <span key={m.estado}><i className={m.clase}>{m.corto}</i> {titulo(m.estado)}</span>)}
        <span>Las tardanzas y las justificadas no cuentan como falta.</span>
      </p>
      <Aviso>{lista.error || accion.error}</Aviso>
      <Cargando activo={lista.cargando} />
      {!lista.cargando && lista.datos.length === 0 && <Vacio>El grupo no tiene alumnos inscritos.</Vacio>}
      <ul className="toma-lista">
        {lista.datos.map((f) => (
          <li key={f.inscripcionId}>
            <div className="nombre">
              <span>{f.alumno} {conAlerta.has(f.inscripcionId) && <Insignia color="rojo">Alerta</Insignia>}</span>
              {marcas[f.inscripcionId] === "JUSTIFICADA" || obs[f.inscripcionId] ? (
                <input className="obs" placeholder="Observación" value={obs[f.inscripcionId] ?? ""} disabled={!editable}
                  onChange={(e) => { setGuardado(false); setObs({ ...obs, [f.inscripcionId]: e.target.value }); }} />
              ) : null}
            </div>
            <div className="marcas" role="group" aria-label={`Asistencia de ${f.alumno}`}>
              {MARCAS.map((m) => (
                <button
                  key={m.estado}
                  title={titulo(m.estado)}
                  aria-pressed={marcas[f.inscripcionId] === m.estado}
                  disabled={!editable}
                  className={`btn-marca ${m.clase} ${marcas[f.inscripcionId] === m.estado ? "elegida" : ""}`}
                  onClick={() => marcar(f.inscripcionId, m.estado)}
                >
                  {m.corto}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {lista.datos.length > 0 && (
        <div className="pie-lista">
          <span className="tenue">
            {[
              `${conteo("PRESENTE")} presentes`,
              `${conteo("FALTA")} faltas`,
              conteo("TARDE") > 0 ? `${conteo("TARDE")} tarde` : null,
              conteo("JUSTIFICADA") > 0 ? `${conteo("JUSTIFICADA")} justificadas` : null,
              sinMarcar > 0 ? `${sinMarcar} sin marcar` : null,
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

function FormSesion({ grupoId, onCerrar, onGuardado }: { grupoId: number; onCerrar: () => void; onGuardado: (s: Sesion) => void }) {
  const [f, setF] = useState({ fecha: hoy(), tema: "", tipo: "CLASE" as TipoSesion });
  const { error, ocupado, ejecutar } = useAccion();
  const guardar = () => {
    let s: Sesion;
    ejecutar(async () => {
      s = await api.post<Sesion>(`/grupos/${grupoId}/sesiones`, { fecha: f.fecha, tema: nulo(f.tema), tipo: f.tipo });
    }).then((ok) => ok && onGuardado(s));
  };
  return (
    <Modal titulo="Nueva sesión" onCerrar={onCerrar}>
      <Formulario onGuardar={guardar} onCancelar={onCerrar} error={error} ocupado={ocupado} textoGuardar="Crear">
        <Campo etiqueta="Fecha"><input type="date" value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} required /></Campo>
        <Campo etiqueta="Tipo">
          <select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value as TipoSesion })}>
            <option value="CLASE">Clase</option>
            <option value="MISA">Misa</option>
            <option value="RETIRO">Retiro</option>
            <option value="CONVIVENCIA">Convivencia</option>
          </select>
        </Campo>
        <div className="columna-completa"><Campo etiqueta="Tema"><input value={f.tema} onChange={(e) => setF({ ...f, tema: e.target.value })} /></Campo></div>
      </Formulario>
    </Modal>
  );
}
