import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api } from "../api";
import { useFiltro } from "../filtros";
import type { Catequista } from "../types";
import { Esperar, Formulario, encontrar, useVolver } from "../components/Formulario";
import { Aviso, Campo, Cargando, Encabezado, Insignia, fecha, nulo, useAccion, useCargar } from "../components/ui";

export default function Catequistas() {
  const lista = useCargar(() => api.get<Catequista[]>("/catequistas"), [], []);
  const navegar = useNavigate();
  const [filtro, setFiltro] = useFiltro("q");
  const visibles = lista.datos.filter((c) => c.nombres.toLowerCase().includes(filtro.toLowerCase()));

  return (
    <>
      <Encabezado titulo="Catequistas">
        <input type="search" placeholder="Buscar…" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
        <Link className="boton" to="/catequistas/nuevo">Nuevo catequista</Link>
      </Encabezado>
      <p className="tenue">Para que un catequista entre al sistema, créele un usuario en Usuarios. Los grupos se asignan en Grupos.</p>
      <Aviso onReintentar={lista.recargar}>{lista.error}</Aviso>
      <Cargando activo={lista.cargando} />
      <div className="tarjeta">
        <table className="clicable">
          <thead><tr><th>Nombres</th><th>Documento</th><th>Teléfono</th><th>Correo</th><th>Ingreso</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            {visibles.map((c) => (
              <tr key={c.id} onClick={(e) => !(e.target as HTMLElement).closest("a, button") && navegar(`/catequistas/${c.id}`)}>
                <td><Link className="fila-enlace" to={`/catequistas/${c.id}`}>{c.nombres}</Link></td>
                <td>{c.documento ?? "—"}</td>
                <td>{c.telefono ?? "—"}</td>
                <td>{c.correo ?? "—"}</td>
                <td>{fecha(c.fechaIngreso)}</td>
                <td>{c.activo ? <Insignia color="verde">Activo</Insignia> : <Insignia color="gris">Inactivo</Insignia>}</td>
                <td className="derecha"><Link className="boton btn-sec" to={`/catequistas/${c.id}/editar`}>Editar</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function EditarCatequista() {
  const { id } = useParams();
  const catequista = useCargar<Catequista | null>(async () => encontrar(await api.get<Catequista[]>("/catequistas"), id), [id], null);
  return <Esperar carga={catequista}>{(c) => <FormCatequista c={c} />}</Esperar>;
}

export function FormCatequista({ c }: { c?: Catequista }) {
  const { volver, terminar } = useVolver("/catequistas");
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
    }).then((ok) => ok && terminar());

  return (
    <Formulario titulo={c ? "Editar catequista" : "Nuevo catequista"} onGuardar={guardar} onVolver={volver} error={error} ocupado={ocupado}>
      <Campo etiqueta="Nombres completos"><input value={f.nombres} onChange={set("nombres")} required /></Campo>
      <Campo etiqueta="Documento"><input value={f.documento} onChange={set("documento")} /></Campo>
      <Campo etiqueta="Teléfono"><input value={f.telefono} onChange={set("telefono")} /></Campo>
      <Campo etiqueta="Correo"><input type="email" value={f.correo} onChange={set("correo")} /></Campo>
      <Campo etiqueta="Fecha de ingreso"><input type="date" value={f.fechaIngreso} onChange={set("fechaIngreso")} /></Campo>
      <label className="check"><input type="checkbox" checked={f.activo} onChange={(e) => setF({ ...f, activo: e.target.checked })} /> Activo</label>
    </Formulario>
  );
}
