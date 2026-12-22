import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { api } from "../api";
import { useFiltro } from "../filtros";
import type { Alumno, Familia, Inscripcion, TipoDocumento } from "../types";
import { Esperar, Formulario, useVolver } from "../components/Formulario";
import {
  Aviso, Campo, Cargando, Encabezado, Vacio, fecha, nulo, useAccion, useCargar,
} from "../components/ui";
import { NombreSacramento } from "../components/camino";
import { FichasSacramento } from "../components/FichasSacramento";
import { InsigniaEstado } from "./Inscripciones";

const TIPOS_DOCUMENTO: [TipoDocumento, string][] = [
  ["RC", "Registro civil"], ["TI", "Tarjeta de identidad"], ["CC", "Cédula de ciudadanía"],
  ["CE", "Cédula de extranjería"], ["PPT", "Permiso por protección temporal"], ["PAS", "Pasaporte"],
];

export function edad(nacimiento: string | null) {
  if (!nacimiento) return null;
  const n = new Date(nacimiento + "T00:00:00");
  const h = new Date();
  let e = h.getFullYear() - n.getFullYear();
  if (h.getMonth() < n.getMonth() || (h.getMonth() === n.getMonth() && h.getDate() < n.getDate())) e--;
  return e;
}

export default function Alumnos() {
  const [busqueda, setBusqueda] = useFiltro("q");
  const [q, setQ] = useState(busqueda);
  const lista = useCargar(() => api.get<Alumno[]>("/alumnos", { q: busqueda }), [busqueda], []);
  const navegar = useNavigate();

  return (
    <>
      <Encabezado titulo="Alumnos">
        <form className="filtros" onSubmit={(e) => { e.preventDefault(); setBusqueda(q); }}>
          <input type="search" placeholder="Nombre, apellido o documento" value={q} onChange={(e) => setQ(e.target.value)} />
          <button type="submit" className="btn-sec">Buscar</button>
        </form>
        <Link className="boton" to="/alumnos/nuevo">Nuevo alumno</Link>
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
    </>
  );
}

export function FichaAlumno() {
  const { id } = useParams();
  const alumno = useCargar<Alumno | null>(() => api.get<Alumno>(`/alumnos/${id}`), [id], null);
  const historial = useCargar(() => api.get<Inscripcion[]>(`/alumnos/${id}/inscripciones`), [id], []);
  const a = alumno.datos;

  return (
    <>
      <Link className="volver" to="/alumnos"><ArrowLeft size={16} aria-hidden="true" />Alumnos</Link>
      <Aviso onReintentar={alumno.recargar}>{alumno.error}</Aviso>
      {a && (
        <>
          <Encabezado titulo={`${a.nombres} ${a.apellidos}`}>
            <Link className="boton btn-sec" to={`/alumnos/${a.id}/editar`}>Editar datos</Link>
            <Link className="boton" to={`/inscripciones/nueva?alumnoId=${a.id}`}>Inscribir</Link>
          </Encabezado>
          <div className="tarjeta">
            <dl className="datos">
              <div><dt>Documento</dt><dd>{a.documento ? `${a.tipoDocumento ?? ""} ${a.documento}`.trim() : "—"}</dd></div>
              <div><dt>Nacimiento</dt><dd>{fecha(a.fechaNacimiento)}{a.fechaNacimiento && ` (${edad(a.fechaNacimiento)} años)`}</dd></div>
              <div><dt>Lugar de nacimiento</dt><dd>{a.lugarNacimiento ?? "—"}</dd></div>
              <div><dt>Padre</dt><dd>{a.nombrePadre ?? "—"}</dd></div>
              <div><dt>Madre</dt><dd>{a.nombreMadre ?? "—"}</dd></div>
              <div><dt>Sexo</dt><dd>{a.sexo === "M" ? "Masculino" : a.sexo === "F" ? "Femenino" : "—"}</dd></div>
              <div><dt>Familia</dt><dd>{a.familiaId ? <Link to={`/familias/${a.familiaId}`}>{a.familia}</Link> : "—"}</dd></div>
              <div><dt>Colegio</dt><dd>{a.colegio ?? "—"}</dd></div>
            </dl>
          </div>
          <FichasSacramento alumnoId={a.id} />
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

export function EditarAlumno() {
  const { id } = useParams();
  const alumno = useCargar<Alumno | null>(() => api.get<Alumno>(`/alumnos/${id}`), [id], null);
  return <Esperar carga={alumno}>{(a) => <FormAlumno a={a} />}</Esperar>;
}

export function FormAlumno({ a, familiaFija }: { a?: Alumno; familiaFija?: Familia }) {
  const { volver, terminar } = useVolver(familiaFija ? `/familias/${familiaFija.id}` : a ? `/alumnos/${a.id}` : "/alumnos");
  const [f, setF] = useState({
    nombres: a?.nombres ?? "",
    apellidos: a?.apellidos ?? familiaFija?.nombre ?? "",
    documento: a?.documento ?? "",
    fechaNacimiento: a?.fechaNacimiento ?? "",
    sexo: a?.sexo ?? "",
    colegio: a?.colegio ?? "",
    tipoDocumento: a?.tipoDocumento ?? "",
    lugarNacimiento: a?.lugarNacimiento ?? "",
    nombrePadre: a?.nombrePadre ?? "",
    nombreMadre: a?.nombreMadre ?? "",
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
        tipoDocumento: nulo(f.tipoDocumento),
        lugarNacimiento: nulo(f.lugarNacimiento),
        nombrePadre: nulo(f.nombrePadre),
        nombreMadre: nulo(f.nombreMadre),
      };
      guardado = a ? await api.put<Alumno>(`/alumnos/${a.id}`, cuerpo) : await api.post<Alumno>("/alumnos", cuerpo);
    }).then((ok) => ok && terminar(a || familiaFija ? undefined : `/alumnos/${guardado.id}`));
  };

  return (
    <Formulario titulo={a ? "Editar alumno" : "Nuevo alumno"} onGuardar={guardar} onVolver={volver} error={error} ocupado={ocupado}>
      <Campo etiqueta="Nombres"><input value={f.nombres} onChange={set("nombres")} required /></Campo>
      <Campo etiqueta="Apellidos"><input value={f.apellidos} onChange={set("apellidos")} required /></Campo>
      <Campo etiqueta="Tipo de documento">
        <select value={f.tipoDocumento} onChange={set("tipoDocumento")}>
          <option value="">—</option>
          {TIPOS_DOCUMENTO.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Documento de identidad"><input value={f.documento} onChange={set("documento")} /></Campo>
      <Campo etiqueta="Fecha de nacimiento"><input type="date" value={f.fechaNacimiento} onChange={set("fechaNacimiento")} /></Campo>
      <Campo etiqueta="Lugar de nacimiento"><input value={f.lugarNacimiento} onChange={set("lugarNacimiento")} maxLength={150} placeholder="Municipio y departamento" /></Campo>
      <Campo etiqueta="Sexo">
        <select value={f.sexo} onChange={set("sexo")}>
          <option value="">—</option>
          <option value="M">Masculino</option>
          <option value="F">Femenino</option>
        </select>
      </Campo>
      <Campo etiqueta="Nombre del padre" ayuda="Nombres y apellidos, como en el registro civil"><input value={f.nombrePadre} onChange={set("nombrePadre")} maxLength={150} /></Campo>
      <Campo etiqueta="Nombre de la madre" ayuda="Nombres y apellidos, como en el registro civil"><input value={f.nombreMadre} onChange={set("nombreMadre")} maxLength={150} /></Campo>
      <Campo etiqueta="Colegio"><input value={f.colegio} onChange={set("colegio")} /></Campo>
      <Campo etiqueta="Familia" ayuda="Agrupa hermanos; el precio especial se asigna a la familia">
        {familiaFija ? <span>{familiaFija.nombre}</span> : (
          <BuscadorFamilia valor={familia.id} nombre={familia.nombre} onCambio={(id, nombre) => setFamilia({ id, nombre })} />
        )}
      </Campo>
    </Formulario>
  );
}
