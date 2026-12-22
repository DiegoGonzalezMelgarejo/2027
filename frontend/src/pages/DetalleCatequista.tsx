import { Link, useParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { api } from "../api";
import { asistentes, horario, porcentaje, type Asistente } from "../grupo";
import { usePeriodo } from "../periodo";
import type { Aptitud, AsistenciaGrupo, Catequista, Grupo, Usuario } from "../types";
import { NombreSacramento, Palotes } from "../components/camino";
import { Esperar, encontrar, useVolver } from "../components/Formulario";
import { Encabezado, Insignia, Vacio, fecha, hoy, titulo, useCargar } from "../components/ui";

/** Un grupo del periodo elegido, con lo necesario para saber cómo va. */
interface GrupoActual {
  g: Grupo;
  reporte: Aptitud[];
  asistencia: AsistenciaGrupo;
  lista: Asistente[];
}

interface Datos {
  c: Catequista;
  usuario: Usuario | undefined;
  actuales: GrupoActual[];
  /** Grupos de los demás periodos, del más reciente al más antiguo. */
  otros: Grupo[];
}

export default function DetalleCatequista() {
  const { id } = useParams();
  const { periodo, listo } = usePeriodo();
  const carga = useCargar<Datos | null>(async () => {
    if (!listo) return null;
    const [catequistas, usuarios, grupos] = await Promise.all([
      api.get<Catequista[]>("/catequistas"),
      api.get<Usuario[]>("/usuarios"),
      api.get<Grupo[]>(`/catequistas/${id}/grupos`),
    ]);
    const c = encontrar(catequistas, id);
    const actuales = await Promise.all(grupos.filter((g) => g.periodoId === periodo?.id).map(async (g) => {
      const [reporte, asistencia] = await Promise.all([
        api.get<Aptitud[]>("/reportes/aptitud", { periodoId: g.periodoId, grupoId: g.id }),
        api.get<AsistenciaGrupo>(`/grupos/${g.id}/asistencia`),
      ]);
      return { g, reporte, asistencia, lista: asistentes({ reporte, asistencia }) };
    }));
    return { c, usuario: usuarios.find((u) => u.catequistaId === c.id), actuales, otros: grupos.filter((g) => g.periodoId !== periodo?.id) };
  }, [id, periodo?.id, listo], null);
  const { volver } = useVolver("/catequistas");

  return (
    <>
      <button className="volver" onClick={volver}><ArrowLeft size={16} aria-hidden="true" />Volver</button>
      <Esperar carga={carga}>{(d) => <Detalle d={d} />}</Esperar>
    </>
  );
}

function Detalle({ d: { c, usuario, actuales, otros } }: { d: Datos }) {
  const { periodo } = usePeriodo();
  return (
    <>
      <Encabezado titulo={c.nombres}>
        <Link className="boton btn-sec" to={`/catequistas/${c.id}/editar`}>Editar datos</Link>
      </Encabezado>
      <Resumen actuales={actuales} periodo={periodo?.nombre ?? ""} />
      <div className="tarjeta">
        <h2>Información</h2>
        <dl className="datos">
          <div><dt>Estado</dt><dd>{c.activo ? <Insignia color="verde">Activo</Insignia> : <Insignia color="gris">Inactivo</Insignia>}</dd></div>
          <div><dt>Documento</dt><dd>{c.documento ?? "—"}</dd></div>
          <div><dt>Teléfono</dt><dd>{c.telefono ? <a href={`tel:${c.telefono.replace(/[^\d+]/g, "")}`}>{c.telefono}</a> : "—"}</dd></div>
          <div><dt>Correo</dt><dd>{c.correo ? <a href={`mailto:${c.correo}`}>{c.correo}</a> : "—"}</dd></div>
          <div><dt>Fecha de ingreso</dt><dd>{fecha(c.fechaIngreso)}</dd></div>
          <div>
            <dt>Usuario del sistema</dt>
            <dd>{usuario ? <>{usuario.nombreUsuario}{!usuario.activo && <span className="tenue"> (inactivo)</span>}</> : <Link to="/usuarios/nuevo">Crear usuario</Link>}</dd>
          </div>
        </dl>
      </div>
      <GruposActuales id={c.id} actuales={actuales} periodo={periodo?.nombre ?? ""} />
      {actuales.length > 0 && <Alertas actuales={actuales} limite={periodo?.faltasAlerta ?? 3} />}
      {otros.length > 0 && <OtrosPeriodos id={c.id} grupos={otros} />}
    </>
  );
}

function Resumen({ actuales, periodo }: { actuales: GrupoActual[]; periodo: string }) {
  const suma = (f: (x: GrupoActual) => number) => actuales.reduce((s, x) => s + f(x), 0);
  const alumnos = suma((x) => x.lista.length);
  const total = suma((x) => x.reporte.length);
  return (
    <div className="tarjeta">
      <h2>Resumen de {periodo}</h2>
      <dl className="datos">
        <div><dt>Grupos</dt><dd>{actuales.length}</dd></div>
        <div><dt>Alumnos</dt><dd>{alumnos}</dd></div>
        <div><dt>Sesiones</dt><dd>{suma((x) => x.asistencia.sesiones.length)}</dd></div>
        <div><dt>Asistencia de sus alumnos</dt><dd>{porcentaje(actuales.flatMap((x) => x.asistencia.marcas.map((m) => m.estado)))}</dd></div>
        <div><dt>Aptos hoy</dt><dd>{suma((x) => x.reporte.filter((a) => a.apto).length)} de {total}</dd></div>
        <div><dt>Alumnos en alerta de faltas</dt><dd>{suma((x) => x.lista.filter((a) => a.alerta).length)}</dd></div>
      </dl>
      {total > alumnos && <p className="tenue">Hay alumnos que preparan varios sacramentos: los aptos cuentan cada sacramento por separado.</p>}
    </div>
  );
}

const rolEn = (g: Grupo, id: number) => titulo(g.catequistas.find((x) => x.catequistaId === id)?.rol ?? "—");

function GruposActuales({ id, actuales, periodo }: { id: number; actuales: GrupoActual[]; periodo: string }) {
  // Las sesiones vienen de la más reciente a la más antigua y puede haber alguna programada.
  const ultima = (x: GrupoActual) => fecha(x.asistencia.sesiones.find((s) => s.fecha <= hoy())?.fecha);
  return (
    <div className="tarjeta">
      <h2>Sus grupos en {periodo}</h2>
      {actuales.length === 0 ? <Vacio>No tiene grupos en este periodo. Se asignan en <Link to="/grupos">Grupos</Link>.</Vacio> : (
        <div className="desplazable">
          <table>
            <thead><tr><th>Grupo</th><th>Sacramento</th><th>Rol</th><th>Horario</th><th>Aula</th><th>Alumnos</th><th>Asistencia</th><th>Última sesión</th><th>Aptos</th></tr></thead>
            <tbody>
              {actuales.map((x) => (
                <tr key={x.g.id}>
                  <td><Link className="fila-enlace" to={`/grupos/${x.g.id}`}>{x.g.nombre}</Link></td>
                  <td><NombreSacramento nombre={x.g.sacramento} /></td>
                  <td>{rolEn(x.g, id)}</td>
                  <td>{horario(x.g)}</td>
                  <td>{x.g.aula ?? "—"}</td>
                  <td>{x.lista.length}</td>
                  <td>{porcentaje(x.asistencia.marcas.map((m) => m.estado))}</td>
                  <td>{ultima(x)}</td>
                  <td>{x.reporte.filter((a) => a.apto).length} de {x.reporte.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Alertas({ actuales, limite }: { actuales: GrupoActual[]; limite: number }) {
  const alertas = actuales.flatMap(({ g, lista }) => lista.filter((a) => a.alerta).map((a) => ({ g, a })));
  return (
    <div className="tarjeta">
      <h2>Alerta de faltas {alertas.length > 0 && <span className="cuenta">{alertas.length}</span>}</h2>
      {alertas.length === 0 ? <Vacio>Ningún alumno llegó al límite de {limite} faltas.</Vacio> : (
        <ul className="lista-simple">
          {alertas.map(({ g, a }) => (
            <li key={`${g.id}-${a.alumnoId}`} className="fila-doble">
              <span><b>{a.alumno}</b> <span className="tenue">{g.nombre}</span></span>
              <Palotes n={a.faltas} alerta />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function OtrosPeriodos({ id, grupos }: { id: number; grupos: Grupo[] }) {
  const { periodos } = usePeriodo();
  return (
    <div className="tarjeta">
      <h2>Grupos en otros periodos</h2>
      <div className="desplazable">
        <table>
          <thead><tr><th>Periodo</th><th>Grupo</th><th>Sacramento</th><th>Rol</th></tr></thead>
          <tbody>
            {grupos.map((g) => (
              <tr key={g.id}>
                <td>{periodos.find((p) => p.id === g.periodoId)?.nombre ?? "—"}</td>
                <td><Link className="fila-enlace" to={`/grupos/${g.id}`}>{g.nombre}</Link></td>
                <td><NombreSacramento nombre={g.sacramento} /></td>
                <td>{rolEn(g, id)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
