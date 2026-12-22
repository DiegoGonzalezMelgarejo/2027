import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth";
import { useFiltro } from "../filtros";
import { usePeriodo } from "../periodo";
import type { Alumno, ConceptoPago, Familia, PrecioEspecial, Representante } from "../types";
import { Esperar, Formulario, encontrar, useVolver } from "../components/Formulario";
import {
  Aviso, Campo, Cargando, Encabezado, Vacio, dinero, fecha, nulo, useAccion, useCargar,
} from "../components/ui";
import { FormAlumno, edad } from "./Alumnos";

export default function Familias() {
  const [busqueda, setBusqueda] = useFiltro("q");
  const [q, setQ] = useState(busqueda);
  const lista = useCargar(() => api.get<Familia[]>("/familias", { q: busqueda }), [busqueda], []);
  const navegar = useNavigate();

  return (
    <>
      <Encabezado titulo="Familias">
        <form className="filtros" onSubmit={(e) => { e.preventDefault(); setBusqueda(q); }}>
          <input type="search" placeholder="Nombre de la familia" value={q} onChange={(e) => setQ(e.target.value)} />
          <button type="submit" className="btn-sec">Buscar</button>
        </form>
        <Link className="boton" to="/familias/nueva">Nueva familia</Link>
      </Encabezado>
      <Aviso onReintentar={lista.recargar}>{lista.error}</Aviso>
      <Cargando activo={lista.cargando} />
      {!lista.cargando && lista.datos.length === 0 && <Vacio>No se encontraron familias.</Vacio>}
      {lista.datos.length > 0 && (
        <div className="tarjeta">
          <table className="clicable">
            <thead><tr><th>Familia</th><th>Dirección</th><th>Teléfono</th></tr></thead>
            <tbody>
              {lista.datos.map((f) => (
                <tr key={f.id} onClick={() => navegar(`/familias/${f.id}`)}>
                  <td><Link className="fila-enlace" to={`/familias/${f.id}`} onClick={(e) => e.stopPropagation()}>{f.nombre}</Link></td>
                  <td>{f.direccion ?? "—"}</td>
                  <td>{f.telefono ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function FichaFamilia() {
  const { id } = useParams();
  const { puede } = useAuth();
  const { periodo } = usePeriodo();
  const familia = useCargar<Familia | null>(() => api.get<Familia>(`/familias/${id}`), [id], null);
  const alumnos = useCargar(() => api.get<Alumno[]>("/alumnos", { familiaId: id }), [id], []);
  const reps = useCargar(() => api.get<Representante[]>(`/familias/${id}/representantes`), [id], []);
  const precios = useCargar(() => api.get<PrecioEspecial[]>(`/familias/${id}/precios-especiales`), [id], []);
  const accion = useAccion();
  const f = familia.datos;
  const esCoordinador = puede("COORDINADOR");

  const quitarPrecio = (p: PrecioEspecial) => {
    if (!confirm(`¿Quitar el precio especial de "${p.concepto}"? Los cargos de los alumnos inscritos vuelven al monto normal.`)) return;
    accion.ejecutar(async () => {
      await api.del(`/familias/${id}/precios-especiales/${p.id}`);
      await precios.recargar();
    });
  };

  return (
    <>
      <Link className="volver" to="/familias"><ArrowLeft size={16} aria-hidden="true" />Familias</Link>
      <Aviso>{familia.error || accion.error}</Aviso>
      {f && (
        <>
          <Encabezado titulo={`Familia ${f.nombre}`}>
            <Link className="boton btn-sec" to={`/familias/${id}/editar`}>Editar datos</Link>
          </Encabezado>
          <div className="tarjeta">
            <dl className="datos">
              <div><dt>Dirección</dt><dd>{f.direccion ?? "—"}</dd></div>
              <div><dt>Teléfono</dt><dd>{f.telefono ?? "—"}</dd></div>
            </dl>
          </div>

          <div className="columnas">
            <div className="tarjeta">
              <div className="tarjeta-titulo">
                <h2>Alumnos</h2>
                <Link className="boton btn-sec" to={`/familias/${id}/alumnos/nuevo`}>Agregar alumno</Link>
              </div>
              {alumnos.datos.length === 0 ? <Vacio>Sin alumnos.</Vacio> : (
                <ul className="lista-simple">
                  {alumnos.datos.map((a) => (
                    <li key={a.id}>
                      <Link to={`/alumnos/${a.id}`}>{a.apellidos}, {a.nombres}</Link>
                      {a.fechaNacimiento && <span className="tenue"> · {edad(a.fechaNacimiento)} años</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="tarjeta">
              <div className="tarjeta-titulo">
                <h2>Representantes</h2>
                <Link className="boton btn-sec" to={`/familias/${id}/representantes/nuevo`} aria-label="Agregar representante">Agregar</Link>
              </div>
              {reps.datos.length === 0 ? <Vacio>Sin representantes.</Vacio> : (
                <ul className="lista-simple">
                  {reps.datos.map((r) => (
                    <li key={r.id}>
                      <b>{r.nombres}</b>{r.parentesco && <span className="tenue"> ({r.parentesco})</span>}
                      <div className="tenue">{[r.telefono, r.correo].filter(Boolean).join(" · ") || "Sin contacto"}</div>
                      <Link to={`/familias/${id}/representantes/${r.id}/editar`} aria-label={`Editar a ${r.nombres}`}>Editar</Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="tarjeta">
            <div className="tarjeta-titulo">
              <h2>Precio especial</h2>
              {esCoordinador && periodo?.estado !== "CERRADO" && (
                <Link className="boton btn-sec" to={`/familias/${id}/precios-especiales/nuevo`}>Asignar precio especial</Link>
              )}
            </div>
            <p className="tenue">
              El monto es <b>por cada alumno</b> de la familia, reemplaza al monto normal del concepto y se reparte en las mismas cuotas.
              Se recalculan los cargos de los alumnos ya inscritos. {!esCoordinador && "Solo el párroco o coordinador puede asignarlo."}
            </p>
            {precios.datos.length === 0 ? <Vacio>La familia paga los montos normales.</Vacio> : (
              <table>
                <thead><tr><th>Concepto</th><th>Monto normal</th><th>Precio especial por alumno</th><th>Motivo</th><th>Autorizado por</th><th></th></tr></thead>
                <tbody>
                  {precios.datos.map((p) => (
                    <tr key={p.id}>
                      <td>{p.concepto}</td>
                      <td className="tachado">{dinero(p.montoNormal)}</td>
                      <td><b>{dinero(p.montoTotal)}</b></td>
                      <td>{p.motivo ?? "—"}</td>
                      <td>{p.autorizadoPor} <span className="tenue">· {fecha(p.fecha)}</span></td>
                      <td className="derecha">{esCoordinador && <button className="btn-sec" onClick={() => quitarPrecio(p)}>Quitar</button>}</td>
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

/** Carga la familia de la dirección. */
function useFamilia() {
  const { id } = useParams();
  return useCargar<Familia | null>(() => api.get<Familia>(`/familias/${id}`), [id], null);
}

export function EditarFamilia() {
  return <Esperar carga={useFamilia()}>{(f) => <FormFamilia f={f} />}</Esperar>;
}

export function NuevoAlumnoDeFamilia() {
  return <Esperar carga={useFamilia()}>{(f) => <FormAlumno familiaFija={f} />}</Esperar>;
}

export function EditarRepresentante() {
  const { id, representanteId } = useParams();
  const rep = useCargar<Representante | null>(
    async () => encontrar(await api.get<Representante[]>(`/familias/${id}/representantes`), representanteId),
    [id, representanteId],
    null,
  );
  return <Esperar carga={rep}>{(r) => <FormRepresentante r={r} />}</Esperar>;
}

export function FormFamilia({ f }: { f?: Familia }) {
  const { volver, terminar } = useVolver(f ? `/familias/${f.id}` : "/familias");
  const [nombre, setNombre] = useState(f?.nombre ?? "");
  const [direccion, setDireccion] = useState(f?.direccion ?? "");
  const [telefono, setTelefono] = useState(f?.telefono ?? "");
  const { error, ocupado, ejecutar } = useAccion();

  const guardar = () => {
    let r: Familia;
    ejecutar(async () => {
      const cuerpo = { nombre, direccion: nulo(direccion), telefono: nulo(telefono) };
      r = f ? await api.put<Familia>(`/familias/${f.id}`, cuerpo) : await api.post<Familia>("/familias", cuerpo);
    }).then((ok) => ok && terminar(f ? undefined : `/familias/${r.id}`));
  };

  return (
    <Formulario titulo={f ? "Editar familia" : "Nueva familia"} onGuardar={guardar} onVolver={volver} error={error} ocupado={ocupado}>
      <Campo etiqueta="Nombre de la familia"><input value={nombre} onChange={(e) => setNombre(e.target.value)} required placeholder="Pérez Gómez" /></Campo>
      <Campo etiqueta="Dirección"><input value={direccion} onChange={(e) => setDireccion(e.target.value)} /></Campo>
      <Campo etiqueta="Teléfono"><input value={telefono} onChange={(e) => setTelefono(e.target.value)} /></Campo>
    </Formulario>
  );
}

export function FormRepresentante({ r }: { r?: Representante }) {
  const { id: familiaId } = useParams();
  const { volver, terminar } = useVolver(`/familias/${familiaId}`);
  const [f, setF] = useState({ nombres: r?.nombres ?? "", parentesco: r?.parentesco ?? "", telefono: r?.telefono ?? "", correo: r?.correo ?? "" });
  const { error, ocupado, ejecutar } = useAccion();
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const guardar = () =>
    ejecutar(async () => {
      const cuerpo = { nombres: f.nombres, parentesco: nulo(f.parentesco), telefono: nulo(f.telefono), correo: nulo(f.correo) };
      if (r) await api.put(`/familias/${familiaId}/representantes/${r.id}`, cuerpo);
      else await api.post(`/familias/${familiaId}/representantes`, cuerpo);
    }).then((ok) => ok && terminar());

  return (
    <Formulario titulo={r ? "Editar representante" : "Nuevo representante"} onGuardar={guardar} onVolver={volver} error={error} ocupado={ocupado}>
      <Campo etiqueta="Nombres"><input value={f.nombres} onChange={set("nombres")} required /></Campo>
      <Campo etiqueta="Parentesco"><input value={f.parentesco} onChange={set("parentesco")} placeholder="Madre, padre, abuela…" /></Campo>
      <Campo etiqueta="Teléfono"><input value={f.telefono} onChange={set("telefono")} /></Campo>
      <Campo etiqueta="Correo"><input type="email" value={f.correo} onChange={set("correo")} /></Campo>
    </Formulario>
  );
}

export function FormPrecio() {
  const { id: familiaId } = useParams();
  const { periodo, sacramentos } = usePeriodo();
  const { volver, terminar } = useVolver(`/familias/${familiaId}`);
  const lista = useCargar(
    () => (periodo ? api.get<ConceptoPago[]>(`/periodos/${periodo.id}/conceptos-pago`) : Promise.resolve([])),
    [periodo?.id],
    [],
  );
  const conceptos = lista.datos;
  const nombreSac = (id: number) => sacramentos.find((s) => s.id === id)?.nombre ?? "";
  const [conceptoId, setConceptoId] = useState("");
  const [monto, setMonto] = useState("");
  const [motivo, setMotivo] = useState("");
  const { error, ocupado, ejecutar } = useAccion();
  const concepto = conceptos.find((c) => c.id === Number(conceptoId));

  const guardar = () =>
    ejecutar(() =>
      api.post(`/familias/${familiaId}/precios-especiales`, { conceptoPagoId: Number(conceptoId), montoTotal: Number(monto), motivo: nulo(motivo) }),
    ).then((ok) => ok && terminar());

  return (
    <Formulario titulo="Asignar precio especial" onGuardar={guardar} onVolver={volver} error={error ?? lista.error} ocupado={ocupado} textoGuardar="Asignar">
      <Campo etiqueta="Concepto de pago">
        <select value={conceptoId} onChange={(e) => setConceptoId(e.target.value)} required>
          <option value="">Elija…</option>
          {conceptos.map((c) => (
            <option key={c.id} value={c.id}>{nombreSac(c.sacramentoId)} · {c.nombre} ({dinero(c.montoTotal)})</option>
          ))}
        </select>
      </Campo>
      <Campo etiqueta="Monto por alumno" ayuda={concepto ? `Normal: ${dinero(concepto.montoTotal)} en ${concepto.numeroCuotas} cuota(s). Use 0 para exonerar.` : undefined}>
        <input type="number" min={0} step="0.01" value={monto} onChange={(e) => setMonto(e.target.value)} required />
      </Campo>
      <Campo etiqueta="Motivo"><input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Tres hermanos inscritos" /></Campo>
    </Formulario>
  );
}
