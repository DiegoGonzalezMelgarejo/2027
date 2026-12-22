import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { api } from "../api";
import { confirmarDescartar, useCambiosSinGuardar } from "../cambios";
import { useFiltroId } from "../filtros";
import { usePeriodo } from "../periodo";
import type { Nota, Trabajo } from "../types";
import { Esperar, Formulario, encontrar, useVolver } from "../components/Formulario";
import { SelectorGrupo, useGrupos } from "../components/selectores";
import {
  Aviso, Campo, Cargando, Encabezado, Insignia, Vacio, fecha, hoy, nulo, useAccion, useCargar,
} from "../components/ui";

interface Matriz {
  trabajos: Trabajo[];
  alumnos: { inscripcionId: number; alumno: string }[];
  notas: Record<string, number | null>; // clave "trabajoId:inscripcionId"
}

const clave = (t: number, i: number) => `${t}:${i}`;

/** Una nota válida es de 0 a 5 con un decimal. */
function validar(texto: string): number | null | "invalida" {
  const t = texto.trim().replace(",", ".");
  if (t === "") return null;
  if (!/^\d(\.\d)?$/.test(t)) return "invalida";
  const n = Number(t);
  return n >= 0 && n <= 5 ? n : "invalida";
}

/**
 * Promedio igual al del servidor: un trabajo obligatorio sin nota cuenta 0 si ya pasó su fecha
 * (o no tiene fecha); los opcionales solo cuentan si tienen nota.
 */
function promedio(trabajos: Trabajo[], notas: (t: Trabajo) => number | null) {
  const hoyIso = hoy();
  const valores: number[] = [];
  for (const t of trabajos) {
    const n = notas(t);
    if (n != null) valores.push(n);
    else if (t.obligatorio && (!t.fechaEntrega || t.fechaEntrega < hoyIso)) valores.push(0);
  }
  if (valores.length === 0) return null;
  return Math.round((valores.reduce((a, b) => a + b, 0) / valores.length) * 100) / 100;
}

export default function Trabajos() {
  const { periodo } = usePeriodo();
  const grupos = useGrupos();
  const [grupoId, setGrupoId] = useFiltroId("grupoId");
  const cerrado = periodo?.estado === "CERRADO";

  const matriz = useCargar<Matriz>(
    async () => {
      if (!grupoId) return { trabajos: [], alumnos: [], notas: {} };
      const trabajos = (await api.get<Trabajo[]>(`/grupos/${grupoId}/trabajos`)).sort((a, b) =>
        (a.fechaEntrega ?? "9999").localeCompare(b.fechaEntrega ?? "9999"),
      );
      const listas = await Promise.all(trabajos.map((t) => api.get<Nota[]>(`/trabajos/${t.id}/notas`)));
      const notas: Matriz["notas"] = {};
      const alumnos = new Map<number, string>();
      listas.forEach((l, i) =>
        l.forEach((n) => {
          alumnos.set(n.inscripcionId, n.alumno);
          notas[clave(trabajos[i].id, n.inscripcionId)] = n.nota;
        }),
      );
      return {
        trabajos,
        alumnos: [...alumnos.entries()].map(([inscripcionId, alumno]) => ({ inscripcionId, alumno })).sort((a, b) => a.alumno.localeCompare(b.alumno)),
        notas,
      };
    },
    [grupoId],
    { trabajos: [], alumnos: [], notas: {} },
  );

  // Notas que el catequista está escribiendo y todavía no se guardan.
  const [borrador, setBorrador] = useState<Record<string, string>>({});
  useEffect(() => setBorrador({}), [matriz.datos]);
  const accion = useAccion();
  const [guardado, setGuardado] = useState(false);

  const { trabajos, alumnos, notas } = matriz.datos;
  const valorCelda = (t: number, i: number) => borrador[clave(t, i)] ?? (notas[clave(t, i)]?.toString() ?? "");
  const notaActual = (t: number, i: number) => {
    const v = validar(valorCelda(t, i));
    return v === "invalida" ? null : v;
  };
  const cambios = Object.entries(borrador).filter(([k, v]) => {
    const original = notas[k];
    const nuevo = validar(v);
    return nuevo !== "invalida" && nuevo !== (original ?? null);
  });
  const invalidas = Object.values(borrador).filter((v) => validar(v) === "invalida").length;
  useCambiosSinGuardar(cambios.length > 0 || invalidas > 0);
  const minima = periodo?.notaMinima ?? 3;

  const guardar = () =>
    accion.ejecutar(async () => {
      const porTrabajo = new Map<number, { inscripcionId: number; nota: number | null; fecha: string | null }[]>();
      for (const [k, v] of cambios) {
        const [t, i] = k.split(":").map(Number);
        const nota = validar(v) as number | null;
        porTrabajo.set(t, [...(porTrabajo.get(t) ?? []), { inscripcionId: i, nota, fecha: nota == null ? null : hoy() }]);
      }
      await Promise.all([...porTrabajo].map(([t, lista]) => api.put(`/trabajos/${t}/notas`, { notas: lista })));
      await matriz.recargar();
      setGuardado(true);
    });

  return (
    <>
      <Encabezado titulo="Trabajos y notas">
        <SelectorGrupo grupos={grupos.datos} valor={grupoId} onCambio={(g) => confirmarDescartar() && setGrupoId(g)} autoElegir />
        {grupoId && !cerrado && <Link className="boton" to={`/trabajos/nuevo?grupoId=${grupoId}`}>Nuevo trabajo</Link>}
      </Encabezado>
      <p className="tenue">
        Notas de 0 a 5 con un decimal. Para ser apto el promedio debe ser al menos {minima}. Un trabajo obligatorio sin nota cuenta como 0
        cuando ya pasó su fecha de entrega; los opcionales solo cuentan si tienen nota.
      </p>
      <Aviso>{grupos.error || matriz.error || accion.error}</Aviso>
      {!grupos.cargando && grupos.datos.length === 0 && <Vacio>No hay grupos asignados en este periodo.</Vacio>}
      <Cargando activo={matriz.cargando} />
      {grupoId && !matriz.cargando && trabajos.length === 0 && <Vacio>Este grupo todavía no tiene trabajos.</Vacio>}

      {trabajos.length > 0 && (
        <div className="tarjeta desplazable">
          <table className="matriz">
            <thead>
              <tr>
                <th>Alumno</th>
                {trabajos.map((t) => (
                  <th key={t.id} className="col-trabajo">
                    {cerrado ? t.titulo : <Link to={`/trabajos/${t.id}/editar?grupoId=${grupoId}`} title={t.descripcion ?? undefined}>{t.titulo}</Link>}
                    <div className="tenue">{t.fechaEntrega ? fecha(t.fechaEntrega) : "Sin fecha"}{!t.obligatorio && " · opcional"}</div>
                  </th>
                ))}
                <th>Promedio</th>
              </tr>
            </thead>
            <tbody>
              {alumnos.map((a) => {
                const p = promedio(trabajos, (t) => notaActual(t.id, a.inscripcionId));
                return (
                  <tr key={a.inscripcionId}>
                    <td className="nombre">{a.alumno}</td>
                    {trabajos.map((t) => {
                      const k = clave(t.id, a.inscripcionId);
                      const v = valorCelda(t.id, a.inscripcionId);
                      const mala = validar(v) === "invalida";
                      return (
                        <td key={t.id}>
                          <input
                            aria-invalid={mala || undefined}
                            aria-label={`Nota de ${a.alumno} en ${t.titulo}`}
                            className={`nota ${mala ? "invalida" : ""} ${k in borrador && !mala ? "cambiada" : ""}`}
                            inputMode="decimal"
                            value={v}
                            disabled={cerrado}
                            placeholder="—"
                            onChange={(e) => {
                              setGuardado(false);
                              setBorrador({ ...borrador, [k]: e.target.value });
                            }}
                          />
                        </td>
                      );
                    })}
                    <td>
                      {p == null ? <span className="tenue">—</span> : (
                        <Insignia color={p >= minima ? "verde" : "rojo"}>{p.toFixed(2)}</Insignia>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="pie-lista">
            {invalidas > 0 && <span className="rojo">Hay {invalidas} nota(s) inválida(s): use valores de 0 a 5 con un decimal.</span>}
            <span role="status">{guardado && cambios.length === 0 && <Insignia color="verde">Notas guardadas</Insignia>}</span>
            {!cerrado && (
              <button disabled={cambios.length === 0 || invalidas > 0 || accion.ocupado} onClick={guardar}>
                {accion.ocupado ? "Guardando…" : `Guardar notas${cambios.length ? ` (${cambios.length})` : ""}`}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export function EditarTrabajo() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const grupoId = params.get("grupoId");
  const trabajo = useCargar<Trabajo | null>(async () => encontrar(await api.get<Trabajo[]>(`/grupos/${grupoId}/trabajos`), id), [grupoId, id], null);
  return <Esperar carga={trabajo}>{(t) => <FormTrabajo t={t} />}</Esperar>;
}

export function FormTrabajo({ t }: { t?: Trabajo }) {
  const [params] = useSearchParams();
  const grupoId = params.get("grupoId");
  const { volver, terminar } = useVolver(`/trabajos?grupoId=${grupoId}`);
  const [f, setF] = useState({
    titulo: t?.titulo ?? "",
    descripcion: t?.descripcion ?? "",
    fechaEntrega: t?.fechaEntrega ?? "",
    obligatorio: t?.obligatorio ?? true,
  });
  const { error, ocupado, ejecutar } = useAccion();
  const guardar = () =>
    ejecutar(async () => {
      const cuerpo = { titulo: f.titulo, descripcion: nulo(f.descripcion), fechaEntrega: nulo(f.fechaEntrega), obligatorio: f.obligatorio };
      if (t) await api.put(`/grupos/${grupoId}/trabajos/${t.id}`, cuerpo);
      else await api.post(`/grupos/${grupoId}/trabajos`, cuerpo);
    }).then((ok) => ok && terminar());
  return (
    <Formulario titulo={t ? "Editar trabajo" : "Nuevo trabajo"} onGuardar={guardar} onVolver={volver} error={error} ocupado={ocupado}>
      <Campo etiqueta="Título"><input value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} required /></Campo>
      <Campo etiqueta="Fecha de entrega"><input type="date" value={f.fechaEntrega} onChange={(e) => setF({ ...f, fechaEntrega: e.target.value })} /></Campo>
      <div className="columna-completa">
        <Campo etiqueta="Descripción"><input value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} /></Campo>
        <label className="check"><input type="checkbox" checked={f.obligatorio} onChange={(e) => setF({ ...f, obligatorio: e.target.checked })} /> Obligatorio (cuenta para el promedio)</label>
      </div>
    </Formulario>
  );
}
