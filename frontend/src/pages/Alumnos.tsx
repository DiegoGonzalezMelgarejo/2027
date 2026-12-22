import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { api } from "../api";
import type { Alumno, Familia, Inscripcion } from "../types";
import {
  Aviso, Campo, Cargando, Encabezado, Formulario, Modal, Vacio, fecha, nulo, useAccion, useCargar,
} from "../components/ui";
import { NombreSacramento } from "../components/camino";
import { InsigniaEstado } from "./Inscripciones";

export function edad(nacimiento: string | null) {
  if (!nacimiento) return null;
  const n = new Date(nacimiento + "T00:00:00");
  const h = new Date();
  let e = h.getFullYear() - n.getFullYear();
  if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) e--;
  return e;
}

export default function Alumnos() {
  const [q, setQ] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const lista = useCargar(() => api.get<Alumno[]>("/alumnos", { q: busqueda }), [busqueda], []);
  const [creando, setCreando] = useState(false);
  const navegar = useNavigate();

  return (
    <>
      <Encabezado titulo="Alumnos">
        <form className="filtros" onSubmit={(e) => { e.preventDefault(); setBusqueda(q); }}>
          <input type="search" placeholder="Nombre, apellido o documento" value={q} onChange={(e) => setQ(e.target.value)} />
          <button type="submit" className="btn-sec">Buscar</button>
        </form>
        <button onClick={() => setCreando(true)}>Nuevo alumno</button>
      </Encabezado>
      <Aviso onReintentar={lista.recargar}>{lista.error}</Aviso>
      <Cargando activo={lista.cargando} />
      {!lista.cargando && lista.datos.length === 0 && <Vacio>No se encontraron alumnos.</Vacio>}
      {lista.datos.length > 0 && (
        <div className="tarjeta">
          <table className="clicable">
            <thead><tr><th>Apellidos y nombres</th><th>Documento</th><th>Edad</th><th>Familia</th><th>Colegio</th></tr></thead>
            <tbody>
              {lista.datos.map((a) => (
                <tr key={a.id} onClick={() => navegar(`/alumnos/${a.id}`)}>
                  <td><Link className="fila-enlace" to={`/alumnos/${a.id}`} onClick={(e) => e.stopPropagation()}>{a.apellidos}, {a.nombres}</Link></td>
                  <td>{a.documento ?? "—"}</td>
                  <td>{edad(a.fechaNacimiento) ?? "—"}</td>
                  <td>{a.familia ?? <span className="tenue">Sin familia</span>}</td>
                  <td>{a.colegio ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {creando && (
        <FormAlumno
          a={null}
          onCerrar={() => setCreando(false)}
          onGuardado={(nuevo) => navegar(`/alumnos/${nuevo.id}`)}
        />
      )}
    </>
  );
}

export function FichaAlumno() {
  const { id } = useParams();
  const alumno = useCargar<Alumno | null>(() => api.get<Alumno>(`/alumnos/${id}`), [id], null);
  const historial = useCargar(() => api.get<Inscripcion[]>(`/alumnos/${id}/inscripciones`), [id], []);
  const [editando, setEditando] = useState(false);
  const a = alumno.datos;

  return (
    <>
      <Link className="volver" to="/alumnos"><ArrowLeft size={16} aria-hidden="true" />Alumnos</Link>
      <Aviso onReintentar={alumno.recargar}>{alumno.error}</Aviso>
      {a && (
        <>
          <Encabezado titulo={`${a.nombres} ${a.apellidos}`}>
            <button className="btn-sec" onClick={() => setEditando(true)}>Editar datos</button>
            <Link className="boton" to={`/inscripciones?alumnoId=${a.id}`}>Inscribir</Link>
          </Encabezado>
          <div className="tarjeta">
            <dl className="datos">
              <div><dt>Documento</dt><dd>{a.documento ?? "—"}</dd></div>
              <div><dt>Nacimiento</dt><dd>{fecha(a.fechaNacimiento)}{a.fechaNacimiento && ` (${edad(a.fechaNacimiento)} años)`}</dd></div>
              <div><dt>Sexo</dt><dd>{a.sexo === "M" ? "Masculino" : a.sexo === "F" ? "Femenino" : "—"}</dd></div>
              <div><dt>Familia</dt><dd>{a.familiaId ? <Link to={`/familias/${a.familiaId}`}>{a.familia}</Link> : "—"}</dd></div>
              <div><dt>Colegio</dt><dd>{a.colegio ?? "—"}</dd></div>
              <div><dt>Parroquia de bautismo</dt><dd>{a.parroquiaBautismo ?? "—"}</dd></div>
            </dl>
          </div>
          <div className="tarjeta">
            <h2>Historial de inscripciones</h2>
            {historial.datos.length === 0 ? (
              <Vacio>Todavía no tiene inscripciones.</Vacio>
            ) : (
              <table>
                <thead><tr><th>Periodo</th><th>Sacramento</th><th>Grupo</th><th>Fecha</th><th>Estado</th><th></th></tr></thead>
                <tbody>
                  {historial.datos.map((i) => (
                    <tr key={i.id}>
                      <td>{i.periodo}</td>
                      <td><NombreSacramento nombre={i.sacramento} /></td>
                      <td>{i.grupo ?? "—"}</td>
                      <td>{fecha(i.fecha)}</td>
                      <td><InsigniaEstado estado={i.estado} /></td>
                      <td className="derecha"><Link to={`/inscripciones/${i.id}`}>Ver detalle</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          {editando && (
            <FormAlumno
              a={a}
              onCerrar={() => setEditando(false)}
              onGuardado={() => {
                setEditando(false);
                alumno.recargar();
              }}
            />
          )}
        </>
      )}
    </>
  );
}

/** Busca familias por nombre y deja elegir una. */
export function BuscadorFamilia({ valor, nombre, onCambio }: {
  valor: number | null;
  nombre: string | null;
  onCambio: (id: number | null, nombre: string | null) => void;
}) {
  const [q, setQ] = useState("");
  const [resultados, setResultados] = useState<Familia[] | null>(null);

  if (valor) {
    return (
      <div className="elegido">
        <span>{nombre}</span>
        <button type="button" className="btn-sec" onClick={() => onCambio(null, null)}>Cambiar</button>
      </div>
    );
  }
  const buscar = async () => setResultados(await api.get<Familia[]>("/familias", { q }));
  return (
    <div>
      <div className="filtros">
        <input placeholder="Buscar familia…" value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); buscar(); } }} />
        <button type="button" className="btn-sec" onClick={buscar}>Buscar</button>
      </div>
      {resultados && (
        <ul className="resultados">
          {resultados.length === 0 && <li className="tenue">Sin resultados. Créela primero en Familias.</li>}
          {resultados.map((f) => (
            <li key={f.id}><button type="button" className="enlace" onClick={() => onCambio(f.id, f.nombre)}>{f.nombre}</button></li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function FormAlumno({ a, familiaFija, onCerrar, onGuardado }: {
  a: Alumno | null;
  familiaFija?: Familia;
  onCerrar: () => void;
  onGuardado: (a: Alumno) => void;
}) {
  const [f, setF] = useState({
    nombres: a?.nombres ?? "",
    apellidos: a?.apellidos ?? familiaFija?.nombre ?? "",
    documento: a?.documento ?? "",
    fechaNacimiento: a?.fechaNacimiento ?? "",
    sexo: a?.sexo ?? "",
    colegio: a?.colegio ?? "",
    parroquiaBautismo: a?.parroquiaBautismo ?? "",
  });
  const [familia, setFamilia] = useState<{ id: number | null; nombre: string | null }>({
    id: familiaFija?.id ?? a?.familiaId ?? null,
    nombre: familiaFija?.nombre ?? a?.familia ?? null,
  });
  const { error, ocupado, ejecutar } = useAccion();
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const guardar = () => {
    let guardado: Alumno;
    ejecutar(async () => {
      const cuerpo = {
        familiaId: familia.id,
        nombres: f.nombres.trim(),
        apellidos: f.apellidos.trim(),
        documento: nulo(f.documento),
        fechaNacimiento: nulo(f.fechaNacimiento),
        sexo: nulo(f.sexo),
        colegio: nulo(f.colegio),
        parroquiaBautismo: nulo(f.parroquiaBautismo),
      };
      guardado = a ? await api.put<Alumno>(`/alumnos/${a.id}`, cuerpo) : await api.post<Alumno>("/alumnos", cuerpo);
    }).then((ok) => ok && onGuardado(guardado));
  };

  return (
    <Modal titulo={a ? "Editar alumno" : "Nuevo alumno"} onCerrar={onCerrar} ancho>
      <Formulario onGuardar={guardar} onCancelar={onCerrar} error={error} ocupado={ocupado}>
        <Campo etiqueta="Nombres"><input value={f.nombres} onChange={set("nombres")} required /></Campo>
        <Campo etiqueta="Apellidos"><input value={f.apellidos} onChange={set("apellidos")} required /></Campo>
        <Campo etiqueta="Documento de identidad"><input value={f.documento} onChange={set("documento")} /></Campo>
        <Campo etiqueta="Fecha de nacimiento"><input type="date" value={f.fechaNacimiento} onChange={set("fechaNacimiento")} /></Campo>
        <Campo etiqueta="Sexo">
          <select value={f.sexo} onChange={set("sexo")}>
            <option value="">—</option>
            <option value="M">Masculino</option>
            <option value="F">Femenino</option>
          </select>
        </Campo>
        <Campo etiqueta="Colegio"><input value={f.colegio} onChange={set("colegio")} /></Campo>
        <Campo etiqueta="Parroquia de bautismo"><input value={f.parroquiaBautismo} onChange={set("parroquiaBautismo")} /></Campo>
        <Campo etiqueta="Familia" ayuda="Agrupa hermanos; el precio especial se asigna a la familia">
          {familiaFija ? <span>{familiaFija.nombre}</span> : (
            <BuscadorFamilia valor={familia.id} nombre={familia.nombre} onCambio={(id, nombre) => setFamilia({ id, nombre })} />
          )}
        </Campo>
      </Formulario>
    </Modal>
  );
}
