import { useState } from "react";
import { api } from "../api";
import type { Catequista } from "../types";
import { Aviso, Campo, Cargando, Encabezado, Formulario, Insignia, Modal, fecha, nulo, useAccion, useCargar } from "../components/ui";

export default function Catequistas() {
  const lista = useCargar(() => api.get<Catequista[]>("/catequistas"), [], []);
  const [editando, setEditando] = useState<Catequista | "nuevo" | null>(null);
  const [filtro, setFiltro] = useState("");
  const visibles = lista.datos.filter((c) => c.nombres.toLowerCase().includes(filtro.toLowerCase()));

  return (
    <>
      <Encabezado titulo="Catequistas">
        <input type="search" placeholder="Buscar…" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
        <button onClick={() => setEditando("nuevo")}>Nuevo catequista</button>
      </Encabezado>
      <p className="tenue">Para que un catequista entre al sistema, créele un usuario en Usuarios. Los grupos se asignan en Grupos.</p>
      <Aviso onReintentar={lista.recargar}>{lista.error}</Aviso>
      <Cargando activo={lista.cargando} />
      <div className="tarjeta">
        <table>
          <thead><tr><th>Nombres</th><th>Documento</th><th>Teléfono</th><th>Correo</th><th>Ingreso</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            {visibles.map((c) => (
              <tr key={c.id}>
                <td><b>{c.nombres}</b></td>
                <td>{c.documento ?? "—"}</td>
                <td>{c.telefono ?? "—"}</td>
                <td>{c.correo ?? "—"}</td>
                <td>{fecha(c.fechaIngreso)}</td>
                <td>{c.activo ? <Insignia color="verde">Activo</Insignia> : <Insignia color="gris">Inactivo</Insignia>}</td>
                <td className="derecha"><button className="btn-sec" onClick={() => setEditando(c)}>Editar</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editando && (
        <FormCatequista
          c={editando === "nuevo" ? null : editando}
          onCerrar={() => setEditando(null)}
          onGuardado={() => {
            setEditando(null);
            lista.recargar();
          }}
        />
      )}
    </>
  );
}

function FormCatequista({ c, onCerrar, onGuardado }: { c: Catequista | null; onCerrar: () => void; onGuardado: () => void }) {
  const [f, setF] = useState({
    nombres: c?.nombres ?? "",
    documento: c?.documento ?? "",
    telefono: c?.telefono ?? "",
    correo: c?.correo ?? "",
    fechaIngreso: c?.fechaIngreso ?? "",
    activo: c?.activo ?? true,
  });
  const { error, ocupado, ejecutar } = useAccion();
  const set = (k: "nombres" | "documento" | "telefono" | "correo" | "fechaIngreso") => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF({ ...f, [k]: e.target.value });

  const guardar = () =>
    ejecutar(async () => {
      const cuerpo = {
        nombres: f.nombres,
        documento: nulo(f.documento),
        telefono: nulo(f.telefono),
        correo: nulo(f.correo),
        fechaIngreso: nulo(f.fechaIngreso),
        activo: f.activo,
      };
      if (c) await api.put(`/catequistas/${c.id}`, cuerpo);
      else await api.post("/catequistas", cuerpo);
    }).then((ok) => ok && onGuardado());

  return (
    <Modal titulo={c ? "Editar catequista" : "Nuevo catequista"} onCerrar={onCerrar}>
      <Formulario onGuardar={guardar} onCancelar={onCerrar} error={error} ocupado={ocupado}>
        <Campo etiqueta="Nombres completos"><input value={f.nombres} onChange={set("nombres")} required /></Campo>
        <Campo etiqueta="Documento"><input value={f.documento} onChange={set("documento")} /></Campo>
        <Campo etiqueta="Teléfono"><input value={f.telefono} onChange={set("telefono")} /></Campo>
        <Campo etiqueta="Correo"><input type="email" value={f.correo} onChange={set("correo")} /></Campo>
        <Campo etiqueta="Fecha de ingreso"><input type="date" value={f.fechaIngreso} onChange={set("fechaIngreso")} /></Campo>
        <label className="check"><input type="checkbox" checked={f.activo} onChange={(e) => setF({ ...f, activo: e.target.checked })} /> Activo</label>
      </Formulario>
    </Modal>
  );
}
