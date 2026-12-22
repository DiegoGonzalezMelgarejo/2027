import { useState } from "react";
import { api } from "../api";
import { usePeriodo } from "../periodo";
import type { Sacramento } from "../types";
import { NombreSacramento } from "../components/camino";
import { Campo, Encabezado, Formulario, Insignia, Modal, numONulo, useAccion } from "../components/ui";

export default function Sacramentos() {
  const { sacramentos, recargar } = usePeriodo();
  const [editando, setEditando] = useState<Sacramento | "nuevo" | null>(null);

  return (
    <>
      <Encabezado titulo="Sacramentos">
        <button onClick={() => setEditando("nuevo")}>Nuevo sacramento</button>
      </Encabezado>
      <div className="tarjeta">
        <table>
          <thead><tr><th>Nombre</th><th>Edad mínima</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            {sacramentos.map((s) => (
              <tr key={s.id}>
                <td><b><NombreSacramento nombre={s.nombre} /></b></td>
                <td>{s.edadMinima != null ? `${s.edadMinima} años` : "—"}</td>
                <td>{s.activo ? <Insignia color="verde">Activo</Insignia> : <Insignia color="gris">Inactivo</Insignia>}</td>
                <td className="derecha"><button className="btn-sec" onClick={() => setEditando(s)}>Editar</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editando && (
        <FormSacramento
          s={editando === "nuevo" ? null : editando}
          onCerrar={() => setEditando(null)}
          onGuardado={async () => {
            setEditando(null);
            await recargar();
          }}
        />
      )}
    </>
  );
}

function FormSacramento({ s, onCerrar, onGuardado }: { s: Sacramento | null; onCerrar: () => void; onGuardado: () => void }) {
  const [nombre, setNombre] = useState(s?.nombre ?? "");
  const [edad, setEdad] = useState(s?.edadMinima?.toString() ?? "");
  const [activo, setActivo] = useState(s?.activo ?? true);
  const { error, ocupado, ejecutar } = useAccion();

  const guardar = () =>
    ejecutar(async () => {
      const cuerpo = { nombre, edadMinima: numONulo(edad), activo };
      if (s) await api.put(`/sacramentos/${s.id}`, cuerpo);
      else await api.post("/sacramentos", cuerpo);
    }).then((ok) => ok && onGuardado());

  return (
    <Modal titulo={s ? `Editar ${s.nombre}` : "Nuevo sacramento"} onCerrar={onCerrar}>
      <Formulario onGuardar={guardar} onCancelar={onCerrar} error={error} ocupado={ocupado}>
        <Campo etiqueta="Nombre"><input value={nombre} onChange={(e) => setNombre(e.target.value)} required /></Campo>
        <Campo etiqueta="Edad mínima" ayuda="Solo genera un aviso al inscribir">
          <input type="number" min={0} value={edad} onChange={(e) => setEdad(e.target.value)} />
        </Campo>
        <label className="check"><input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} /> Activo</label>
      </Formulario>
    </Modal>
  );
}
