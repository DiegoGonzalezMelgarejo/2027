import { Link, useParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { api } from "../api";
import { horario, porcentaje } from "../grupo";
import { usePeriodo } from "../periodo";
import type { Aptitud, AsistenciaGrupo, Cuenta, Grupo, Periodo } from "../types";
import { NombreSacramento, Palotes } from "../components/camino";
import { Esperar, encontrar, useVolver } from "../components/Formulario";
import { Avance, Encabezado, Insignia, Vacio, dinero, fecha, titulo, useCargar } from "../components/ui";
import { COLOR_ESTADO } from "./Periodos";

/** Un grupo con las filas del reporte de sus alumnos, una por sacramento que preparan. */
interface GrupoDelPeriodo {
  g: Grupo;
  asistencia: AsistenciaGrupo;
  reporte: Aptitud[];
}

interface Datos {
  p: Periodo;
  reporte: Aptitud[];
  cuentas: Cuenta[];
  grupos: GrupoDelPeriodo[];
}

export default function DetallePeriodo() {
  const { id } = useParams();
  const { periodos, listo } = usePeriodo();
  const carga = useCargar<Datos | null>(async () => {
    if (!listo) return null;
    const p = encontrar(periodos, id);
    const [reporte, cuentas, grupos] = await Promise.all([
      api.get<Aptitud[]>("/reportes/aptitud", { periodoId: p.id }),
      api.get<Cuenta[]>(`/periodos/${p.id}/cuentas`),
      api.get<Grupo[]>("/grupos", { periodoId: p.id }),
    ]);
    const alumnoDe = new Map(reporte.map((a) => [a.inscripcionId, a.alumnoId]));
    return {
      p, reporte, cuentas,
      grupos: await Promise.all(grupos.map(async (g) => {
        const asistencia = await api.get<AsistenciaGrupo>(`/grupos/${g.id}/asistencia`);
        // El grupo va en una sola inscripción del alumno; sus otros sacramentos se encuentran por él.
        const suyos = new Set(asistencia.alumnos.map((a) => alumnoDe.get(a.inscripcionId)));
        return { g, asistencia, reporte: reporte.filter((a) => suyos.has(a.alumnoId)) };
      })),
    };
  }, [id, listo], null);
  const { volver } = useVolver("/periodos");

  return (
    <>
      <button className="volver" onClick={volver}><ArrowLeft size={16} aria-hidden="true" />Volver</button>
      <Esperar carga={carga}>{(d) => <Detalle d={d} />}</Esperar>
    </>
  );
}

const cuantos = <T,>(lista: T[], cumple: (x: T) => boolean) => lista.filter(cumple).length;
const sumar = (cuentas: Cuenta[], campo: "total" | "pagado" | "saldo" | "vencido") => cuentas.reduce((s, c) => s + c[campo], 0);
/** Una fila por alumno, aunque prepare varios sacramentos. */
const porAlumno = (reporte: Aptitud[]) => [...new Map(reporte.map((a) => [a.alumnoId, a])).values()];

function Detalle({ d }: { d: Datos }) {
  const { p, reporte, cuentas, grupos } = d;
  const { periodo, elegir } = usePeriodo();
  const alumnos = porAlumno(reporte);
  const catequistas = new Set(grupos.flatMap(({ g }) => g.catequistas.map((c) => c.catequistaId)));
  return (
    <>
      <Encabezado titulo={`Periodo ${p.nombre}`}>
        {periodo?.id !== p.id && <button className="btn-sec" onClick={() => elegir(p.id)}>Trabajar en este</button>}
        {p.estado !== "CERRADO" && <Link className="boton btn-sec" to={`/periodos/${p.id}/editar`}>Editar periodo</Link>}
      </Encabezado>
      <div className="tarjeta">
        <h2>Resumen</h2>
        <dl className="datos">
          <div><dt>Estado</dt><dd><Insignia color={COLOR_ESTADO[p.estado]}>{titulo(p.estado)}</Insignia></dd></div>
          <div><dt>Fechas</dt><dd>{fecha(p.fechaInicio)} al {fecha(p.fechaFin)}</dd></div>
          <div><dt>Alumnos</dt><dd>{alumnos.length}</dd></div>
          <div><dt>Inscripciones</dt><dd>{reporte.length}</dd></div>
          <div><dt>Aptos</dt><dd>{cuantos(reporte, (a) => a.apto)} de {reporte.length}</dd></div>
          <div><dt>Grupos</dt><dd>{grupos.length}</dd></div>
          <div><dt>Catequistas</dt><dd>{catequistas.size}</dd></div>
          <div><dt>Sesiones</dt><dd>{grupos.reduce((s, x) => s + x.asistencia.sesiones.length, 0)}</dd></div>
          <div><dt>Asistencia</dt><dd>{porcentaje(grupos.flatMap((x) => x.asistencia.marcas.map((m) => m.estado)))}</dd></div>
          <div><dt>Nota mínima</dt><dd>{p.notaMinima}</dd></div>
        </dl>
        {reporte.length > alumnos.length && (
          <p className="tenue">Hay alumnos que preparan varios sacramentos: tienen una inscripción por cada uno, y los aptos se cuentan por inscripción.</p>
        )}
      </div>
      <Cobros cuentas={cuentas} />
      <Sacramentos reporte={reporte} cuentas={cuentas} />
      <Grupos grupos={grupos} sinGrupo={cuantos(alumnos, (a) => a.grupo === null)} />
      {reporte.length > 0 && <Alertas alertas={alumnos.filter((a) => a.alertaFaltas)} limite={p.faltasAlerta} />}
    </>
  );
}

function Cobros({ cuentas }: { cuentas: Cuenta[] }) {
  const total = sumar(cuentas, "total");
  const pagado = sumar(cuentas, "pagado");
  const vencido = sumar(cuentas, "vencido");
  return (
    <div className="tarjeta">
      <h2>Pagos</h2>
      {total === 0 ? <Vacio>No hay cobros en este periodo.</Vacio> : (
        <>
          <div className="resumen">
            <div className="principal-cifra"><span>Recibido</span><b>{dinero(pagado)}</b></div>
            <div><span>Total a cobrar</span><b>{dinero(total)}</b></div>
            <div><span>Por cobrar</span><b>{dinero(sumar(cuentas, "saldo"))}</b></div>
            <div><span>Vencido</span><b className={vencido > 0 ? "rojo" : ""}>{dinero(vencido)}</b></div>
            <Avance parte={pagado} total={total} />
          </div>
          <p className="tenue">Incluye los cobros opcionales. No incluye a los alumnos retirados.</p>
        </>
      )}
    </div>
  );
}

function Sacramentos({ reporte, cuentas }: { reporte: Aptitud[]; cuentas: Cuenta[] }) {
  const filas = [...new Set(reporte.map((a) => a.sacramento))]
    .map((nombre) => ({ nombre, suyos: reporte.filter((a) => a.sacramento === nombre), cuentas: cuentas.filter((c) => c.sacramento === nombre) }))
    .sort((x, y) => y.suyos.length - x.suyos.length);
  return (
    <div className="tarjeta">
      <h2>Por sacramento</h2>
      {filas.length === 0 ? <Vacio>Todavía no hay alumnos inscritos en este periodo.</Vacio> : (
        <div className="desplazable">
          <table>
            <thead><tr><th>Sacramento</th><th>Inscritos</th><th>Documentos completos</th><th>Pagos al día</th><th>Trabajos aprobados</th><th>Aptos</th><th className="derecha">Por cobrar</th></tr></thead>
            <tbody>
              {filas.map(({ nombre, suyos, cuentas: c }) => (
                <tr key={nombre}>
                  <td><NombreSacramento nombre={nombre} /></td>
                  <td>{suyos.length}</td>
                  <td>{cuantos(suyos, (a) => a.requisitosCompletos)}</td>
                  <td>{cuantos(suyos, (a) => a.pagosAlDia)}</td>
                  <td>{cuantos(suyos, (a) => a.trabajosAprobados)}</td>
                  <td>{cuantos(suyos, (a) => a.apto)}</td>
                  <td className="derecha">{dinero(sumar(c, "saldo"))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Grupos({ grupos, sinGrupo }: { grupos: GrupoDelPeriodo[]; sinGrupo: number }) {
  return (
    <div className="tarjeta">
      <h2>Grupos</h2>
      {grupos.length === 0 ? <Vacio>Todavía no hay grupos en este periodo.</Vacio> : (
        <div className="desplazable">
          <table>
            <thead><tr><th>Grupo</th><th>Sacramento</th><th>Horario</th><th>Catequistas</th><th>Alumnos</th><th>Sesiones</th><th>Asistencia</th><th>Aptos</th></tr></thead>
            <tbody>
              {grupos.map(({ g, asistencia, reporte }) => (
                <tr key={g.id}>
                  <td><Link className="fila-enlace" to={`/grupos/${g.id}`}>{g.nombre}</Link></td>
                  <td><NombreSacramento nombre={g.sacramento} /></td>
                  <td>{horario(g)}</td>
                  <td>{g.catequistas.map((c) => c.nombres).join(", ") || <span className="tenue">Sin asignar</span>}</td>
                  <td>{asistencia.alumnos.length}{g.cupo ? ` de ${g.cupo}` : ""}</td>
                  <td>{asistencia.sesiones.length}</td>
                  <td>{porcentaje(asistencia.marcas.map((m) => m.estado))}</td>
                  <td>{cuantos(reporte, (a) => a.apto)} de {reporte.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {sinGrupo > 0 && <p className="tenue">{sinGrupo === 1 ? "Hay 1 alumno inscrito" : `Hay ${sinGrupo} alumnos inscritos`} sin grupo.</p>}
    </div>
  );
}

function Alertas({ alertas, limite }: { alertas: Aptitud[]; limite: number }) {
  return (
    <div className="tarjeta">
      <h2>Alerta de faltas {alertas.length > 0 && <span className="cuenta">{alertas.length}</span>}</h2>
      {alertas.length === 0 ? <Vacio>Nadie llegó al límite de {limite} faltas.</Vacio> : (
        <ul className="lista-simple">
          {alertas.map((a) => (
            <li key={a.alumnoId} className="fila-doble">
              <span><Link to={`/inscripciones/${a.inscripcionId}`}>{a.alumno}</Link> <span className="tenue">{a.grupo ?? "Sin grupo"}</span></span>
              <Palotes n={a.faltas} alerta />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
