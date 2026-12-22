import { useEffect, useRef } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { ArrowLeft, FileCheck2, NotebookPen, Wallet } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth";
import { usePeriodo } from "../periodo";
import { dejarRecado } from "../recado";
import type { Aptitud, AsistenciaGrupo, Catequista, Cuenta, EstadoAsistencia, Grupo } from "../types";
import { Camino, NombreSacramento, Palotes } from "../components/camino";
import { Esperar, useVolver } from "../components/Formulario";
import { TarjetaRequisito } from "../components/graficos";
import {
  Avance, Aviso, Encabezado, Insignia, Vacio, dinero, fecha, titulo, useAccion, useCargar,
} from "../components/ui";

type Pestana = "resumen" | "alumnos" | "asistencia" | "catequistas" | "pagos";

interface Datos {
  g: Grupo;
  /** Una fila por sacramento que prepara cada alumno. */
  reporte: Aptitud[];
  asistencia: AsistenciaGrupo;
  /** Vacías para el catequista, que no ve pagos. */
  cuentas: Cuenta[];
  /** Teléfono y correo; solo los consulta el coordinador. */
  contactos: Catequista[];
}

/** Una fila por alumno, aunque prepare varios sacramentos. La asistencia va en la inscripción que lleva el grupo. */
interface Asistente {
  alumnoId: number;
  alumno: string;
  faltas: number;
  alerta: boolean;
  marcas: Map<number, EstadoAsistencia>;
}

function asistentes({ reporte, asistencia }: Datos): Asistente[] {
  const alumnos = new Map<number, Asistente>();
  const porInscripcion = new Map<number, Asistente>();
  for (const a of reporte) {
    let x = alumnos.get(a.alumnoId);
    if (!x) alumnos.set(a.alumnoId, (x = { alumnoId: a.alumnoId, alumno: a.alumno, faltas: a.faltas, alerta: a.alertaFaltas, marcas: new Map() }));
    porInscripcion.set(a.inscripcionId, x);
  }
  for (const m of asistencia.marcas) porInscripcion.get(m.inscripcionId)?.marcas.set(m.sesionId, m.estado);
  return [...alumnos.values()];
}

const asistio = (e: EstadoAsistencia | undefined) => e === "PRESENTE" || e === "TARDE";

/** Porcentaje de las listas tomadas en que estuvo presente, a tiempo o tarde. */
function porcentaje(marcas: EstadoAsistencia[]) {
  return marcas.length === 0 ? "—" : `${Math.round((marcas.filter(asistio).length / marcas.length) * 100)} %`;
}

const horario = (g: Grupo) => [g.diaSemana, g.hora?.slice(0, 5)].filter(Boolean).join(" ") || "—";

export default function DetalleGrupo() {
  const { id } = useParams();
  const { puede } = useAuth();
  const coordina = puede("COORDINADOR");
  const carga = useCargar<Datos | null>(async () => {
    const g = await api.get<Grupo>(`/grupos/${id}`);
    const [reporte, asistencia, cuentas, contactos] = await Promise.all([
      api.get<Aptitud[]>("/reportes/aptitud", { periodoId: g.periodoId, grupoId: g.id }),
      api.get<AsistenciaGrupo>(`/grupos/${id}/asistencia`),
      coordina ? api.get<Cuenta[]>(`/grupos/${id}/cuentas`) : [],
      coordina ? api.get<Catequista[]>("/catequistas") : [],
    ]);
    return { g, reporte, asistencia, cuentas, contactos };
  }, [id], null);
  const { volver } = useVolver(coordina ? "/grupos" : "/");

  return (
    <>
      <button className="volver" onClick={volver}><ArrowLeft size={16} aria-hidden="true" />Volver</button>
      <Esperar carga={carga}>{(d) => <Detalle d={d} coordina={coordina} recargar={carga.recargar} />}</Esperar>
    </>
  );
}

function Detalle({ d, coordina, recargar }: { d: Datos; coordina: boolean; recargar: () => Promise<void> }) {
  const { g } = d;
  const { periodos } = usePeriodo();
  const cerrado = periodos.find((p) => p.id === g.periodoId)?.estado === "CERRADO";
  // La pestaña sale de la dirección porque las tarjetas del resumen enlazan a las otras.
  const [params, setParams] = useSearchParams();
  const lista = asistentes(d);
  const pestanas: [Pestana, string][] = [
    ["resumen", "Resumen"],
    ["alumnos", `Alumnos (${lista.length})`],
    ["asistencia", "Asistencia"],
    ["catequistas", `Catequistas (${g.catequistas.length})`],
    ...(coordina ? [["pagos", "Pagos"] as [Pestana, string]] : []),
  ];
  const pestana = pestanas.find(([p]) => p === params.get("ver"))?.[0] ?? "resumen";

  // En el celular las pestañas se desplazan: la elegida queda siempre a la vista.
  const barra = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const boton = barra.current?.querySelector<HTMLElement>(".activa");
    if (boton) barra.current!.scrollLeft = boton.offsetLeft - barra.current!.offsetLeft - 24;
  }, [pestana]);

  return (
    <>
      <Encabezado titulo={`${g.sacramento} · ${g.nombre}`}>
        <Link className="boton btn-sec" to={`/trabajos?grupoId=${g.id}`}>Trabajos y notas</Link>
        {coordina && !cerrado && <Link className="boton btn-sec" to={`/grupos/${g.id}/editar`}>Editar grupo</Link>}
      </Encabezado>
      <div className="pestanas" ref={barra}>
        {pestanas.map(([p, texto]) => (
          <button key={p} className={pestana === p ? "activa" : ""} aria-pressed={pestana === p} onClick={() => setParams({ ver: p }, { replace: true })}>{texto}</button>
        ))}
      </div>
      {pestana === "resumen" && <Resumen d={d} lista={lista} coordina={coordina} />}
      {pestana === "alumnos" && <Alumnos d={d} lista={lista} coordina={coordina} />}
      {pestana === "asistencia" && <AsistenciaDelGrupo d={d} lista={lista} cerrado={cerrado} />}
      {pestana === "catequistas" && <Catequistas d={d} editable={coordina && !cerrado} coordina={coordina} recargar={recargar} />}
      {pestana === "pagos" && <PagosDelGrupo d={d} />}
    </>
  );
}

function Resumen({ d: { g, reporte, asistencia }, lista, coordina }: { d: Datos; lista: Asistente[]; coordina: boolean }) {
  const { periodos } = usePeriodo();
  const periodo = periodos.find((p) => p.id === g.periodoId);
  const total = reporte.length;
  const alertas = lista.filter((a) => a.alerta);
  const conDeuda = reporte.filter((a) => !a.pagosAlDia);
  const enAlumnos = `/grupos/${g.id}?ver=alumnos`;
  return (
    <>
      <div className="tarjeta">
        <dl className="datos">
          <div><dt>Horario</dt><dd>{horario(g)}</dd></div>
          <div><dt>Aula</dt><dd>{g.aula ?? "—"}</dd></div>
          <div><dt>Alumnos</dt><dd>{lista.length}{g.cupo ? ` de ${g.cupo} cupos` : ""}</dd></div>
          <div><dt>Catequistas</dt><dd>{g.catequistas.map((c) => c.nombres).join(", ") || "Sin asignar"}</dd></div>
          <div><dt>Sesiones</dt><dd>{asistencia.sesiones.length}</dd></div>
          <div><dt>Asistencia</dt><dd>{porcentaje(asistencia.marcas.map((m) => m.estado))}</dd></div>
          <div><dt>Aptos hoy</dt><dd>{reporte.filter((a) => a.apto).length} de {total}</dd></div>
        </dl>
      </div>
      {total > lista.length && (
        <p className="tenue">Hay alumnos que preparan varios sacramentos: los aptos y las tarjetas cuentan cada sacramento por separado.</p>
      )}
      <div className="requisitos">
        <TarjetaRequisito a={enAlumnos} titulo="Documentos" detalle="Con todo entregado" tono="documentos"
          total={total} faltan={reporte.filter((a) => !a.requisitosCompletos).length} Icono={FileCheck2} />
        {coordina && (
          <TarjetaRequisito a={`/grupos/${g.id}?ver=pagos`} titulo="Pagos" detalle="Cobros obligatorios pendientes" tono="pagos"
            total={total} faltan={conDeuda.length} valor={dinero(conDeuda.reduce((s, a) => s + a.saldoPendiente, 0))} Icono={Wallet} />
        )}
        <TarjetaRequisito a={enAlumnos} titulo="Trabajos" detalle={`Con promedio de ${periodo?.notaMinima ?? 3} o más`} tono="trabajos"
          total={total} faltan={reporte.filter((a) => !a.trabajosAprobados).length} Icono={NotebookPen} />
      </div>
      <div className="tarjeta">
        <h2>Alerta de faltas {alertas.length > 0 && <span className="cuenta">{alertas.length}</span>}</h2>
        {alertas.length === 0 ? <Vacio>Nadie llegó al límite de {periodo?.faltasAlerta ?? 3} faltas.</Vacio> : (
          <ul className="lista-simple">
            {alertas.map((a) => <li key={a.alumnoId} className="fila-doble"><b>{a.alumno}</b><Palotes n={a.faltas} alerta /></li>)}
          </ul>
        )}
      </div>
    </>
  );
}

const SinAlumnos = () => <div className="tarjeta"><Vacio>El grupo no tiene alumnos inscritos.</Vacio></div>;

function Alumnos({ d: { reporte }, lista, coordina }: { d: Datos; lista: Asistente[]; coordina: boolean }) {
  if (lista.length === 0) return <SinAlumnos />;
  return (
    <>
      {reporte.length > lista.length && <p className="tenue">Quien prepara varios sacramentos sale una vez por cada uno.</p>}
      <div className="tarjeta desplazable">
        <table className="tabla-camino">
          <thead><tr><th>Alumno</th><th>Sacramento</th><th>Camino al sacramento</th><th>Faltas</th><th>Resultado</th></tr></thead>
          <tbody>
            {reporte.map((a) => (
              <tr key={a.inscripcionId}>
                <td>{coordina ? <Link className="fila-enlace" to={`/inscripciones/${a.inscripcionId}`}>{a.alumno}</Link> : <b>{a.alumno}</b>}</td>
                <td><NombreSacramento nombre={a.sacramento} /></td>
                <td><Camino a={a} /></td>
                <td><span className="solo-lector">Faltas: </span><Palotes n={a.faltas} alerta={a.alertaFaltas} /> {a.alertaFaltas && <Insignia color="rojo">Alerta</Insignia>}</td>
                <td>
                  {a.apto ? <Insignia color="verde">Apto</Insignia> : <Insignia color="gris">No apto</Insignia>}
                  {a.aptitudForzada != null && <span className="tenue" title={a.motivoForzado ?? ""}> (manual)</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

const MARCAS: Record<EstadoAsistencia, { corto: string; clase: string }> = {
  PRESENTE: { corto: "P", clase: "m-presente" },
  TARDE: { corto: "T", clase: "m-tarde" },
  FALTA: { corto: "F", clase: "m-falta" },
  JUSTIFICADA: { corto: "J", clase: "m-justificada" },
};

function AsistenciaDelGrupo({ d: { g, asistencia }, lista, cerrado }: { d: Datos; lista: Asistente[]; cerrado: boolean }) {
  const { sesiones } = asistencia;
  const abrir = `/asistencia?grupoId=${g.id}`;
  // Las faltas que trae de otro grupo cuentan para la alerta, pero no están en estas sesiones.
  const deOtroGrupo = (a: Asistente) => a.faltas - [...a.marcas.values()].filter((e) => e === "FALTA").length;
  return (
    <div className="tarjeta">
      <div className="tarjeta-titulo">
        <h2>Asistencia por sesión</h2>
        <Link className="boton" to={abrir}>{cerrado ? "Ver listas" : "Tomar asistencia"}</Link>
      </div>
      {lista.length === 0 ? <Vacio>El grupo no tiene alumnos inscritos.</Vacio>
        : sesiones.length === 0 ? <Vacio>Todavía no hay sesiones.</Vacio> : (
          <>
            <p className="leyenda tenue">
              {(Object.keys(MARCAS) as EstadoAsistencia[]).map((e) => <span key={e}><i className={MARCAS[e].clase}>{MARCAS[e].corto}</i> {titulo(e)}</span>)}
            </p>
            <div className="desplazable">
              <table className="matriz compacta tabla-asistencia">
                <thead>
                  <tr>
                    <th>Alumno</th><th>Faltas</th><th>Asistencia</th>
                    {sesiones.map((s) => (
                      <th key={s.id} title={`${titulo(s.tipo)}${s.tema ? `: ${s.tema}` : ""}`}>
                        <Link to={abrir} onClick={() => dejarRecado({ sesionId: s.id })} aria-label={`Abrir la lista del ${fecha(s.fecha)}`}>{fecha(s.fecha).slice(0, 5)}</Link>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lista.map((a) => (
                    <tr key={a.alumnoId}>
                      <td className="nombre">{a.alumno}</td>
                      <td>
                        <Palotes n={a.faltas} alerta={a.alerta} />
                        {deOtroGrupo(a) > 0 && <div className="tenue">{deOtroGrupo(a)} en otro grupo</div>}
                      </td>
                      <td>{porcentaje([...a.marcas.values()])}</td>
                      {sesiones.map((s) => {
                        const e = a.marcas.get(s.id);
                        return (
                          <td key={s.id}>
                            {e ? <><i className={MARCAS[e].clase} aria-hidden="true">{MARCAS[e].corto}</i><span className="solo-lector">{titulo(e)}</span></>
                              : <span className="tenue" title="Sin marcar">·</span>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td className="nombre">Asistieron</td><td /><td />
                    {sesiones.map((s) => <td key={s.id}>{lista.filter((a) => asistio(a.marcas.get(s.id))).length}</td>)}
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
    </div>
  );
}

function Catequistas({ d: { g, contactos }, editable, coordina, recargar }: {
  d: Datos;
  editable: boolean;
  coordina: boolean;
  recargar: () => Promise<void>;
}) {
  const accion = useAccion();
  const quitar = (c: Grupo["catequistas"][number]) => {
    if (!confirm(`¿Quitar a ${c.nombres} de ${g.nombre}?`)) return;
    accion.ejecutar(async () => {
      await api.del(`/grupos/${g.id}/catequistas/${c.catequistaId}`);
      await recargar();
    });
  };
  return (
    <>
      <Aviso>{accion.error}</Aviso>
      <div className="tarjeta">
        <div className="tarjeta-titulo">
          <h2>Catequistas del grupo</h2>
          {editable && <Link className="boton" to={`/grupos/${g.id}/catequistas/nuevo`}>Asignar catequista</Link>}
        </div>
        {g.catequistas.length === 0 ? <Vacio>El grupo no tiene catequistas asignados.</Vacio> : (
          <table>
            <thead><tr><th>Nombre</th><th>Rol</th>{coordina && <><th>Teléfono</th><th>Correo</th></>}{editable && <th></th>}</tr></thead>
            <tbody>
              {g.catequistas.map((c) => {
                const contacto = contactos.find((x) => x.id === c.catequistaId);
                return (
                  <tr key={c.catequistaId}>
                    <td><b>{c.nombres}</b></td>
                    <td>{titulo(c.rol)}</td>
                    {coordina && <><td>{contacto?.telefono ?? "—"}</td><td>{contacto?.correo ?? "—"}</td></>}
                    {editable && <td className="derecha"><button className="btn-peligro" disabled={accion.ocupado} aria-label={`Quitar a ${c.nombres}`} onClick={() => quitar(c)}>Quitar</button></td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

function PagosDelGrupo({ d: { cuentas, reporte } }: { d: Datos }) {
  if (cuentas.length === 0) return <SinAlumnos />;
  const suma = (campo: "total" | "pagado" | "saldo" | "vencido") => cuentas.reduce((s, c) => s + c[campo], 0);
  const opcional = suma("saldo") - reporte.reduce((s, a) => s + a.saldoPendiente, 0);
  return (
    <div className="tarjeta">
      <h2>Pagos del grupo</h2>
      <div className="resumen">
        <div className="principal-cifra"><span>Por cobrar</span><b>{dinero(suma("saldo"))}</b></div>
        <div><span>Total</span><b>{dinero(suma("total"))}</b></div>
        <div><span>Pagado</span><b>{dinero(suma("pagado"))}</b></div>
        <div><span>Vencido</span><b className={suma("vencido") > 0 ? "rojo" : ""}>{dinero(suma("vencido"))}</b></div>
        <Avance parte={suma("pagado")} total={suma("total")} />
      </div>
      {opcional >= 0.01 && <p className="tenue">De lo que falta por cobrar, {dinero(opcional)} es de cobros opcionales.</p>}
      <div className="desplazable">
        <table className="cuentas-grupo">
          <thead><tr><th>Alumno</th><th>Saldo</th><th>Estado</th><th>Pagado</th><th>Total</th><th></th></tr></thead>
          <tbody>
            {cuentas.map((c) => (
              <tr key={c.inscripcionId}>
                <td><b>{c.alumno}</b><div className="tenue">{c.sacramento}</div></td>
                <td>{dinero(c.saldo)}</td>
                <td>
                  {c.total === 0 ? <Insignia color="gris">Sin cobros</Insignia>
                    : c.saldo <= 0 ? <Insignia color="verde">Al día</Insignia>
                      : c.vencido > 0 ? <Insignia color="rojo">Vencido {dinero(c.vencido)}</Insignia>
                        : <Insignia color="gris">Pendiente</Insignia>}
                </td>
                <td>{dinero(c.pagado)}</td>
                <td>{dinero(c.total)}</td>
                <td className="derecha"><Link to={`/pagos?inscripcionId=${c.inscripcionId}`} aria-label={`Ver cuotas de ${c.alumno}, ${c.sacramento}`}>Ver cuotas</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
