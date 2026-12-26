import { useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { api } from "../api";
import { useAuth } from "../auth";
import { useFiltroId } from "../filtros";
import { usePeriodo } from "../periodo";
import type { Catequista, Grupo, RolCatequista } from "../types";
import { NombreSacramento } from "../components/camino";
import { Esperar, Formulario, useVolver } from "../components/Formulario";
import { SelectorSacramento, useGrupos } from "../components/selectores";
import {
  Aviso, Campo, Cargando, Encabezado, Vacio, nulo, numONulo, titulo, useAccion, useCargar,
} from "../components/ui";

/** El coordinador administra todos los grupos; el catequista consulta los suyos. */
export default function Grupos() {
  const { puede } = useAuth();
  const coordina = puede("COORDINADOR");
  const { periodo } = usePeriodo();
  const grupos = useGrupos();
  const [sacramentoId, setSacramentoId] = useFiltroId("sacramentoId");
  const accion = useAccion();
  const navegar = useNavigate();
  const editable = coordina && !!periodo && periodo.estado !== "CERRADO";

  // Lo normal es que el catequista tenga un solo grupo: se abre directamente.
  if (!coordina && !grupos.cargando && grupos.datos.length === 1) return <Navigate to={`/grupos/${grupos.datos[0].id}`} replace />;

  const lista = sacramentoId ? grupos.datos.filter((g) => g.sacramentoId === sacramentoId) : grupos.datos;

  const quitar = (g: Grupo, c: Grupo["catequistas"][number]) => {
    if (!confirm(`¿Quitar a ${c.nombres} de ${g.nombre}?`)) return;
    accion.ejecutar(async () => {
      await api.del(`/grupos/${g.id}/catequistas/${c.catequistaId}`);
      await grupos.recargar();
    });
  };

  return (
    <>
      <Encabezado titulo={coordina ? `Grupos de ${periodo?.nombre ?? ""}` : grupos.datos.length > 1 ? "Mis grupos" : "Mi grupo"}>
        {coordina && <SelectorSacramento valor={sacramentoId} onCambio={setSacramentoId} />}
        {editable && <Link className="boton" to="/grupos/nuevo">Nuevo grupo</Link>}
      </Encabezado>
      <Aviso>{grupos.error || accion.error}</Aviso>
      <Cargando activo={grupos.cargando} />
      {!grupos.cargando && !grupos.error && lista.length === 0 && (
        <Vacio>{coordina ? "No hay grupos en este periodo." : "No tiene un grupo asignado en este periodo. Pida al coordinador que se lo asigne."}</Vacio>
      )}
      {lista.length > 0 && (
        <div className="tarjeta">
          <table className="clicable">
            <thead><tr><th>Grupo</th><th>Sacramento</th><th>Horario</th><th>Aula</th><th>Cupo</th><th>Catequistas</th>{editable && <th></th>}</tr></thead>
            <tbody>
              {lista.map((g) => (
                <tr key={g.id} onClick={(e) => !(e.target as HTMLElement).closest("a, button") && navegar(`/grupos/${g.id}`)}>
                  <td><Link className="fila-enlace" to={`/grupos/${g.id}`}>{g.nombre}</Link></td>
                  <td><NombreSacramento nombre={g.sacramento} /></td>
                  <td>{[g.diaSemana, g.hora?.slice(0, 5)].filter(Boolean).join(" ") || "—"}</td>
                  <td>{g.aula ?? "—"}</td>
                  <td>{g.cupo ?? "—"}</td>
                  <td>
                    {g.catequistas.length === 0 && <span className="tenue">Sin asignar</span>}
                    {g.catequistas.map((c) => (
                      <span key={c.catequistaId} className="chip">
                        {c.nombres} <small>({titulo(c.rol)})</small>
                        {editable && <button className="btn-icono" aria-label={`Quitar a ${c.nombres}`} onClick={() => quitar(g, c)}>×</button>}
                      </span>
                    ))}
                  </td>
                  {editable && (
                    <td className="derecha botones">
                      <Link className="boton btn-sec" to={`/grupos/${g.id}/catequistas/nuevo`}>Asignar catequista</Link>
                      <Link className="boton btn-sec" to={`/grupos/${g.id}/editar`}>Editar</Link>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export function EditarGrupo() {
  const { id } = useParams();
  const grupo = useCargar<Grupo | null>(() => api.get<Grupo>(`/grupos/${id}`), [id], null);
  return <Esperar carga={grupo}>{(g) => <FormGrupo g={g} />}</Esperar>;
}

export function FormGrupo({ g }: { g?: Grupo }) {
  const { periodo } = usePeriodo();
  const { volver, terminar } = useVolver("/grupos");
  const [f, setF] = useState({
    sacramentoId: (g?.sacramentoId ?? "") as number | "",
    nombre: g?.nombre ?? "",
    diaSemana: g?.diaSemana ?? "",
    hora: g?.hora?.slice(0, 5) ?? "",
    aula: g?.aula ?? "",
    cupo: g?.cupo?.toString() ?? "",
  });
  const { error, ocupado, ejecutar } = useAccion();

  const guardar = () =>
    ejecutar(async () => {
      const cuerpo = {
        periodoId: g?.periodoId ?? periodo?.id,
        sacramentoId: f.sacramentoId,
        nombre: f.nombre,
        diaSemana: nulo(f.diaSemana),
        hora: nulo(f.hora),
        aula: nulo(f.aula),
        cupo: numONulo(f.cupo),
      };
      if (g) await api.put(`/grupos/${g.id}`, cuerpo);
      else await api.post("/grupos", cuerpo);
    }).then((ok) => ok && terminar());

  return (
    <Formulario titulo={g ? `Editar ${g.nombre}` : "Nuevo grupo"} onGuardar={guardar} onVolver={volver} error={error} ocupado={ocupado}>
      <Campo etiqueta="Sacramento"><SelectorSacramento valor={f.sacramentoId} onCambio={(v) => setF({ ...f, sacramentoId: v })} todos={false} /></Campo>
      <Campo etiqueta="Nombre"><input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} required placeholder="Grupo A" /></Campo>
      <Campo etiqueta="Día">
        <select value={f.diaSemana} onChange={(e) => setF({ ...f, diaSemana: e.target.value })}>
          <option value="">—</option>
          {DIAS.map((d) => <option key={d}>{d}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Hora"><input type="time" value={f.hora} onChange={(e) => setF({ ...f, hora: e.target.value })} /></Campo>
      <Campo etiqueta="Aula"><input value={f.aula} onChange={(e) => setF({ ...f, aula: e.target.value })} /></Campo>
      <Campo etiqueta="Cupo" ayuda="Solo genera un aviso al superarlo"><input type="number" min={1} value={f.cupo} onChange={(e) => setF({ ...f, cupo: e.target.value })} /></Campo>
    </Formulario>
  );
}

export function AsignarCatequista() {
  const { id } = useParams();
  const datos = useCargar<{ g: Grupo; libres: Catequista[] } | null>(async () => {
    const [g, catequistas] = await Promise.all([api.get<Grupo>(`/grupos/${id}`), api.get<Catequista[]>("/catequistas")]);
    return { g, libres: catequistas.filter((c) => c.activo && !g.catequistas.some((a) => a.catequistaId === c.id)) };
  }, [id], null);
  return <Esperar carga={datos}>{({ g, libres }) => <FormAsignar g={g} catequistas={libres} />}</Esperar>;
}

function FormAsignar({ g, catequistas }: { g: Grupo; catequistas: Catequista[] }) {
  const { volver, terminar } = useVolver("/grupos");
  const [catequistaId, setCatequistaId] = useState("");
  const [rol, setRol] = useState<RolCatequista>(g.catequistas.length === 0 ? "TITULAR" : "AUXILIAR");
  const { error, ocupado, ejecutar } = useAccion();

  const guardar = () =>
    ejecutar(() => api.post(`/grupos/${g.id}/catequistas`, { catequistaId: Number(catequistaId), rol })).then((ok) => ok && terminar());

  return (
    <Formulario titulo={`Asignar catequista a ${g.nombre}`} onGuardar={guardar} onVolver={volver} error={error} ocupado={ocupado} textoGuardar="Asignar">
      <Campo etiqueta="Catequista">
        <select value={catequistaId} onChange={(e) => setCatequistaId(e.target.value)} required>
          <option value="">Elija…</option>
          {catequistas.map((c) => <option key={c.id} value={c.id}>{c.nombres}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Rol en el grupo">
        <select value={rol} onChange={(e) => setRol(e.target.value as RolCatequista)}>
          <option value="TITULAR">Titular</option>
          <option value="AUXILIAR">Auxiliar</option>
        </select>
      </Campo>
    </Formulario>
  );
}

