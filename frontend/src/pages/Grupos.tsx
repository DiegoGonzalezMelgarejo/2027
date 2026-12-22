import { useState } from "react";
import { api } from "../api";
import { usePeriodo } from "../periodo";
import type { Catequista, Grupo, RolCatequista } from "../types";
import { NombreSacramento } from "../components/camino";
import { SelectorSacramento, useGrupos } from "../components/selectores";
import {
  Aviso, Campo, Cargando, Encabezado, Formulario, Modal, Vacio, nulo, numONulo, titulo, useAccion, useCargar,
} from "../components/ui";

export default function Grupos() {
  const { periodo } = usePeriodo();
  const grupos = useGrupos();
  const catequistas = useCargar(() => api.get<Catequista[]>("/catequistas"), [], []);
  const [sacramentoId, setSacramentoId] = useState<number | "">("");
  const [editando, setEditando] = useState<Grupo | "nuevo" | null>(null);
  const [asignando, setAsignando] = useState<Grupo | null>(null);
  const accion = useAccion();
  const cerrado = periodo?.estado === "CERRADO";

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
      <Encabezado titulo={`Grupos de ${periodo?.nombre ?? ""}`}>
        <SelectorSacramento valor={sacramentoId} onCambio={setSacramentoId} />
        <button disabled={!periodo || cerrado} onClick={() => setEditando("nuevo")}>Nuevo grupo</button>
      </Encabezado>
      <Aviso>{grupos.error || accion.error}</Aviso>
      <Cargando activo={grupos.cargando} />
      {!grupos.cargando && lista.length === 0 && <Vacio>No hay grupos en este periodo.</Vacio>}
      {lista.length > 0 && (
        <div className="tarjeta">
          <table>
            <thead><tr><th>Grupo</th><th>Sacramento</th><th>Horario</th><th>Aula</th><th>Cupo</th><th>Catequistas</th><th></th></tr></thead>
            <tbody>
              {lista.map((g) => (
                <tr key={g.id}>
                  <td><b>{g.nombre}</b></td>
                  <td><NombreSacramento nombre={g.sacramento} /></td>
                  <td>{[g.diaSemana, g.hora?.slice(0, 5)].filter(Boolean).join(" ") || "—"}</td>
                  <td>{g.aula ?? "—"}</td>
                  <td>{g.cupo ?? "—"}</td>
                  <td>
                    {g.catequistas.length === 0 && <span className="tenue">Sin asignar</span>}
                    {g.catequistas.map((c) => (
                      <span key={c.catequistaId} className="chip">
                        {c.nombres} <small>({titulo(c.rol)})</small>
                        {!cerrado && <button className="btn-icono" aria-label={`Quitar a ${c.nombres}`} onClick={() => quitar(g, c)}>×</button>}
                      </span>
                    ))}
                  </td>
                  <td className="derecha botones">
                    {!cerrado && <button className="btn-sec" onClick={() => setAsignando(g)}>Asignar catequista</button>}
                    {!cerrado && <button className="btn-sec" onClick={() => setEditando(g)}>Editar</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editando && periodo && (
        <FormGrupo
          periodoId={periodo.id}
          g={editando === "nuevo" ? null : editando}
          onCerrar={() => setEditando(null)}
          onGuardado={() => {
            setEditando(null);
            grupos.recargar();
          }}
        />
      )}
      {asignando && (
        <FormAsignar
          g={asignando}
          catequistas={catequistas.datos.filter((c) => c.activo && !asignando.catequistas.some((a) => a.catequistaId === c.id))}
          onCerrar={() => setAsignando(null)}
          onGuardado={() => {
            setAsignando(null);
            grupos.recargar();
          }}
        />
      )}
    </>
  );
}

const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

function FormGrupo({ periodoId, g, onCerrar, onGuardado }: { periodoId: number; g: Grupo | null; onCerrar: () => void; onGuardado: () => void }) {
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
        periodoId,
        sacramentoId: f.sacramentoId,
        nombre: f.nombre,
        diaSemana: nulo(f.diaSemana),
        hora: nulo(f.hora),
        aula: nulo(f.aula),
        cupo: numONulo(f.cupo),
      };
      if (g) await api.put(`/grupos/${g.id}`, cuerpo);
      else await api.post("/grupos", cuerpo);
    }).then((ok) => ok && onGuardado());

  return (
    <Modal titulo={g ? `Editar ${g.nombre}` : "Nuevo grupo"} onCerrar={onCerrar}>
      <Formulario onGuardar={guardar} onCancelar={onCerrar} error={error} ocupado={ocupado}>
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
    </Modal>
  );
}

function FormAsignar({ g, catequistas, onCerrar, onGuardado }: { g: Grupo; catequistas: Catequista[]; onCerrar: () => void; onGuardado: () => void }) {
  const [catequistaId, setCatequistaId] = useState("");
  const [rol, setRol] = useState<RolCatequista>(g.catequistas.length === 0 ? "TITULAR" : "AUXILIAR");
  const { error, ocupado, ejecutar } = useAccion();

  const guardar = () =>
    ejecutar(() => api.post(`/grupos/${g.id}/catequistas`, { catequistaId: Number(catequistaId), rol })).then((ok) => ok && onGuardado());

  return (
    <Modal titulo={`Asignar catequista a ${g.nombre}`} onCerrar={onCerrar}>
      <Formulario onGuardar={guardar} onCancelar={onCerrar} error={error} ocupado={ocupado} textoGuardar="Asignar">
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
    </Modal>
  );
}

