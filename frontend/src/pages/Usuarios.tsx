import { useState } from "react";
import { Link } from "react-router";
import { api } from "../api";
import type { Catequista, Rol, Usuario } from "../types";
import { Esperar, Formulario, useVolver } from "../components/Formulario";
import { Aviso, Campo, Encabezado, Insignia, titulo, useAccion, useCargar } from "../components/ui";

export default function Usuarios() {
  const usuarios = useCargar(() => api.get<Usuario[]>("/usuarios"), [], []);
  const catequistas = useCargar(() => api.get<Catequista[]>("/catequistas"), [], []);
  const accion = useAccion();

  const nombreCatequista = (id: number | null) => catequistas.datos.find((c) => c.id === id)?.nombres ?? "—";

  const cambiarActivo = (u: Usuario) =>
    accion.ejecutar(async () => {
      await api.put(`/usuarios/${u.id}/activo`, undefined, { activo: !u.activo });
      await usuarios.recargar();
    });

  return (
    <>
      <Encabezado titulo="Usuarios">
        <Link className="boton" to="/usuarios/nuevo">Nuevo usuario</Link>
      </Encabezado>
      <Aviso>{usuarios.error || accion.error}</Aviso>
      <div className="tarjeta">
        <table>
          <thead><tr><th>Usuario</th><th>Nombre</th><th>Rol</th><th>Catequista</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            {usuarios.datos.map((u) => (
              <tr key={u.id}>
                <td><b>{u.nombreUsuario}</b></td>
                <td>{u.nombreCompleto}</td>
                <td>{titulo(u.rol)}</td>
                <td>{u.rol === "CATEQUISTA" ? nombreCatequista(u.catequistaId) : "—"}</td>
                <td>{u.activo ? <Insignia color="verde">Activo</Insignia> : <Insignia color="gris">Desactivado</Insignia>}</td>
                <td className="derecha">
                  <button className="btn-sec" onClick={() => cambiarActivo(u)}>{u.activo ? "Desactivar" : "Activar"}</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function NuevoUsuario() {
  // Solo se ofrecen los catequistas activos que todavía no tienen usuario.
  const libres = useCargar<Catequista[] | null>(async () => {
    const [catequistas, usuarios] = await Promise.all([api.get<Catequista[]>("/catequistas"), api.get<Usuario[]>("/usuarios")]);
    return catequistas.filter((c) => c.activo && !usuarios.some((u) => u.catequistaId === c.id));
  }, [], null);
  return <Esperar carga={libres}>{(catequistas) => <FormUsuario catequistas={catequistas} />}</Esperar>;
}

function FormUsuario({ catequistas }: { catequistas: Catequista[] }) {
  const { volver, terminar } = useVolver("/usuarios");
  const [f, setF] = useState({ nombreUsuario: "", clave: "", nombreCompleto: "", rol: "SECRETARIA" as Rol, catequistaId: "" });
  const { error, ocupado, ejecutar } = useAccion();

  const guardar = () =>
    ejecutar(() =>
      api.post("/usuarios", { ...f, catequistaId: f.rol === "CATEQUISTA" ? Number(f.catequistaId) : null }),
    ).then((ok) => ok && terminar());

  const elegirCatequista = (id: string) => {
    const c = catequistas.find((x) => x.id === Number(id));
    setF({ ...f, catequistaId: id, nombreCompleto: f.nombreCompleto || c?.nombres || "" });
  };

  return (
    <Formulario titulo="Nuevo usuario" onGuardar={guardar} onVolver={volver} error={error} ocupado={ocupado}>
      <Campo etiqueta="Rol">
        <select value={f.rol} onChange={(e) => setF({ ...f, rol: e.target.value as Rol })}>
          <option value="COORDINADOR">Coordinador / párroco</option>
          <option value="SECRETARIA">Secretaría / tesorería</option>
          <option value="CATEQUISTA">Catequista</option>
        </select>
      </Campo>
      {f.rol === "CATEQUISTA" && (
        <Campo etiqueta="Catequista">
          <select value={f.catequistaId} onChange={(e) => elegirCatequista(e.target.value)} required>
            <option value="">Elija…</option>
            {catequistas.map((c) => <option key={c.id} value={c.id}>{c.nombres}</option>)}
          </select>
        </Campo>
      )}
      <Campo etiqueta="Nombre completo"><input value={f.nombreCompleto} onChange={(e) => setF({ ...f, nombreCompleto: e.target.value })} required /></Campo>
      <Campo etiqueta="Usuario"><input value={f.nombreUsuario} onChange={(e) => setF({ ...f, nombreUsuario: e.target.value })} required autoComplete="off" /></Campo>
      <Campo etiqueta="Clave" ayuda="Mínimo 8 caracteres">
        <input type="password" minLength={8} value={f.clave} onChange={(e) => setF({ ...f, clave: e.target.value })} required autoComplete="new-password" />
      </Campo>
    </Formulario>
  );
}
