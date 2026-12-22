import { useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "../api";
import { usePeriodo } from "../periodo";
import type { TipoSacramento } from "../types";
import { NombreSacramento } from "../components/camino";
import { Formulario, useVolver } from "../components/Formulario";
import { Aviso, Campo, Encabezado, Insignia, numONulo, useAccion } from "../components/ui";

const TIPOS: [TipoSacramento, string][] = [
  ["BAUTISMO", "Bautismo"], ["COMUNION", "Primera Comunión"], ["CONFIRMACION", "Confirmación"], ["MATRIMONIO", "Matrimonio"], ["OTRO", "Otro"],
];

export default function Sacramentos() {
  const { sacramentos } = usePeriodo();

  return (
    <>
      <Encabezado titulo="Sacramentos">
        <Link className="boton" to="/sacramentos/nuevo">Nuevo sacramento</Link>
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
                <td className="derecha"><Link className="boton btn-sec" to={`/sacramentos/${s.id}/editar`}>Editar</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** Crear (sin id en la dirección) o editar un sacramento. */
export function FormSacramento() {
  const { id } = useParams();
  const { sacramentos, recargar } = usePeriodo();
  const s = sacramentos.find((x) => x.id === Number(id));
  const { volver, terminar } = useVolver("/sacramentos");
  const [nombre, setNombre] = useState(s?.nombre ?? "");
  const [edad, setEdad] = useState(s?.edadMinima?.toString() ?? "");
  const [tipo, setTipo] = useState<TipoSacramento>(s?.tipo ?? "OTRO");
  const [activo, setActivo] = useState(s?.activo ?? true);
  const { error, ocupado, ejecutar } = useAccion();

  const guardar = () =>
    ejecutar(async () => {
      const cuerpo = { nombre, edadMinima: numONulo(edad), tipo, activo };
      if (s) await api.put(`/sacramentos/${s.id}`, cuerpo);
      else await api.post("/sacramentos", cuerpo);
    }).then((ok) => {
      if (!ok) return;
      terminar();
      recargar().catch(() => {});
    });

  if (id && !s) return <Aviso>No se encontró el sacramento.</Aviso>;
  return (
    <Formulario titulo={s ? `Editar ${s.nombre}` : "Nuevo sacramento"} onGuardar={guardar} onVolver={volver} error={error} ocupado={ocupado}>
      <Campo etiqueta="Nombre"><input value={nombre} onChange={(e) => setNombre(e.target.value)} required /></Campo>
      <Campo etiqueta="Edad mínima" ayuda="Solo genera un aviso al inscribir">
        <input type="number" min={0} value={edad} onChange={(e) => setEdad(e.target.value)} />
      </Campo>
      <Campo etiqueta="Tipo" ayuda="Define los datos de la ficha y el orden: el alumno va al grupo del sacramento mayor">
        <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoSacramento)}>
          {TIPOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
      </Campo>
      <label className="check"><input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} /> Activo</label>
    </Formulario>
  );
}
