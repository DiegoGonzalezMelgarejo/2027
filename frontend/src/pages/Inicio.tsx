import type { ReactNode } from "react";
import { Link } from "react-router";
import { ArrowDown, ArrowUp, FileCheck2, NotebookPen, Wallet, type LucideIcon } from "lucide-react";
import { api } from "../api";
import { useAuth } from "../auth";
import { usePeriodo } from "../periodo";
import type { Aptitud, Grupo } from "../types";
import { useGrupos } from "../components/selectores";
import { Palotes, Simbolo } from "../components/camino";
import { Anillo, BarrasSacramentos, type AvanceSacramento, type Requisito } from "../components/graficos";
import { Aviso, Cargando, Encabezado, Vacio, dinero, fecha, useCargar } from "../components/ui";

export default function Inicio() {
  const { sesion } = useAuth();
  const { periodo } = usePeriodo();
  if (!periodo) {
    return (
      <div className="tarjeta">
        <h1>Bienvenido, {sesion?.nombre}</h1>
        <Vacio>
          Todavía no hay periodos.{" "}
          {sesion?.rol === "COORDINADOR" ? <>Empiece creando uno en <Link to="/periodos">Periodos</Link>.</> : "Pida al coordinador que cree uno."}
        </Vacio>
      </div>
    );
  }
  return sesion?.rol === "CATEQUISTA" ? <InicioCatequista /> : <Tablero />;
}

interface Resumen {
  sacramentos: AvanceSacramento[];
  total: number;
  aptos: number;
  alertas: Aptitud[];
  sinDocumentos: Aptitud[];
  conDeuda: number;
  saldo: number;
  sinPromedio: number;
}

/** Recorre una sola vez el reporte y separa lo que el coordinador necesita ver. */
function resumir(reporte: Aptitud[]): Resumen {
  const porSacramento = new Map<string, AvanceSacramento>();
  const conAlerta = new Set<number>();
  const r: Resumen = { sacramentos: [], total: reporte.length, aptos: 0, alertas: [], sinDocumentos: [], conDeuda: 0, saldo: 0, sinPromedio: 0 };
  for (const a of reporte) {
    const nombre = a.sacramento;
    let s = porSacramento.get(nombre);
    if (!s) porSacramento.set(nombre, (s = { nombre, total: 0, aptos: 0, documentos: 0, pagos: 0, trabajos: 0 }));
    s.total++;
    if (a.apto) {
      s.aptos++;
      r.aptos++;
    }
    // Las faltas son del alumno: si prepara varios sacramentos, la alerta sale una vez.
    if (a.alertaFaltas && !conAlerta.has(a.alumnoId)) {
      conAlerta.add(a.alumnoId);
      r.alertas.push(a);
    }
    if (a.requisitosCompletos) s.documentos++;
    else r.sinDocumentos.push(a);
    if (a.trabajosAprobados) s.trabajos++;
    else r.sinPromedio++;
    if (a.pagosAlDia) s.pagos++;
    else {
      r.conDeuda++;
      r.saldo += a.saldoPendiente;
    }
  }
  r.sacramentos = [...porSacramento.values()].sort((x, y) => y.total - x.total);
  return r;
}

const alumnos = (n: number) => `${n} alumno${n === 1 ? "" : "s"}`;

function Tablero() {
  const { periodo } = usePeriodo();
  const rep = useCargar<Resumen | null>(
    async () => resumir(await api.get<Aptitud[]>("/reportes/aptitud", { periodoId: periodo!.id })),
    [periodo?.id],
    null,
  );
  const r = rep.datos;

  return (
    <>
      <Encabezado titulo={`Periodo ${periodo?.nombre}`}>
        <span className="tenue">{fecha(periodo?.fechaInicio)} al {fecha(periodo?.fechaFin)}</span>
      </Encabezado>
      <Aviso onReintentar={rep.recargar}>{rep.error}</Aviso>
      <Cargando activo={rep.cargando} />
      {r && !rep.cargando ? (
        <>
          <div className="requisitos">
            <TarjetaRequisito a="/aptitud?filtro=no-aptos" titulo="Documentos" detalle="Con todo entregado" tono="documentos"
              total={r.total} faltan={r.sinDocumentos.length} Icono={FileCheck2} />
            <TarjetaRequisito a="/pagos?deuda=1" titulo="Pagos" detalle="Por cobrar" tono="pagos"
              total={r.total} faltan={r.conDeuda} valor={dinero(r.saldo)} Icono={Wallet} />
            <TarjetaRequisito a="/aptitud?filtro=no-aptos" titulo="Trabajos" detalle={`Con promedio de ${periodo?.notaMinima} o más`} tono="trabajos"
              total={r.total} faltan={r.sinPromedio} Icono={NotebookPen} />
          </div>

          <div className="tablero-medio">
            <div className="tarjeta">
              {r.sacramentos.length > 0 ? <BarrasSacramentos datos={r.sacramentos} /> : (
                <Vacio>Todavía no hay alumnos inscritos. Empiece en <Link to="/inscripciones">Inscripciones</Link>.</Vacio>
              )}
            </div>
            <div className="tarjeta aptos-hoy">
              <h2>Aptos hoy</h2>
              <Anillo parte={r.aptos} total={r.total} tono="trabajos" tamano={168}><b>{r.aptos}</b>de {r.total}</Anillo>
              <div className="fila-doble">
                <Link to="/inscripciones">Inscritos vigentes</Link>
                <Link to="/aptitud?filtro=aptos">Ver aptos</Link>
              </div>
            </div>
          </div>

          <div className="columnas">
            <ListaCorta titulo="Alerta de faltas" vacio="Nadie llegó al límite de faltas." verTodos="/aptitud?filtro=alerta"
              items={r.alertas.map((a) => ({ id: a.inscripcionId, texto: a.alumno, extra: a.grupo ?? "Sin grupo", lado: <Palotes n={a.faltas} alerta /> }))} />
            <ListaCorta titulo="Documentos pendientes" vacio="Todos entregaron sus documentos." verTodos="/aptitud?filtro=no-aptos"
              items={r.sinDocumentos.map((a) => ({ id: a.inscripcionId, texto: a.alumno, extra: `${a.sacramento}: ${a.requisitosPendientes.join(", ")}` }))} />
          </div>
        </>
      ) : null}
    </>
  );
}

/** Un requisito para ser apto: la cifra, cuántos cumplen, cuántos faltan y su anillo. */
function TarjetaRequisito({ a, titulo, detalle, valor, total, faltan, tono, Icono }: {
  a: string;
  titulo: string;
  detalle: string;
  /** Cifra principal; si no se indica, cuántos alumnos cumplen. */
  valor?: string;
  total: number;
  faltan: number;
  tono: Requisito;
  Icono: LucideIcon;
}) {
  const cumplen = total - faltan;
  return (
    <Link className="tarjeta" to={a}>
      <div>
        <h2>{titulo}</h2>
        <small>{detalle}</small>
        <div className="valor">{valor ?? <>{cumplen} <span>de {total}</span></>}</div>
        <div className="flechas">
          <span><ArrowUp className="sube" size={14} aria-hidden="true" />{cumplen} al día</span>
          <span><ArrowDown className="baja" size={14} aria-hidden="true" />{faltan} por completar</span>
        </div>
      </div>
      <Anillo parte={cumplen} total={total} tono={tono}><Icono size={24} strokeWidth={1.25} aria-hidden="true" /></Anillo>
    </Link>
  );
}

const MAXIMO = 6;

function ListaCorta({ titulo, vacio, items, verTodos }: {
  titulo: string;
  vacio: string;
  items: { id: number; texto: string; extra: string; lado?: ReactNode }[];
  verTodos: string;
}) {
  return (
    <div className="tarjeta">
      <h2>{titulo} {items.length > 0 ? <span className="cuenta">{items.length}</span> : null}</h2>
      {items.length === 0 ? <Vacio>{vacio}</Vacio> : (
        <ul className="lista-simple">
          {items.slice(0, MAXIMO).map((i) => (
            <li key={i.id} className="fila-doble">
              <div><Link to={`/inscripciones/${i.id}`}>{i.texto}</Link><div className="tenue">{i.extra}</div></div>
              {i.lado}
            </li>
          ))}
          {items.length > MAXIMO ? <li><Link to={verTodos}>Ver los {items.length}</Link></li> : null}
        </ul>
      )}
    </div>
  );
}

function InicioCatequista() {
  const { sesion } = useAuth();
  const grupos = useGrupos();
  return (
    <>
      <h1>Hola, {sesion?.nombre}</h1>
      <Aviso onReintentar={grupos.recargar}>{grupos.error}</Aviso>
      <Cargando activo={grupos.cargando} />
      {!grupos.cargando && grupos.datos.length === 0 && <Vacio>No tiene grupos asignados en este periodo.</Vacio>}
      <div className="columnas">
        {grupos.datos.map((g) => <TarjetaGrupo key={g.id} g={g} />)}
      </div>
    </>
  );
}

function TarjetaGrupo({ g }: { g: Grupo }) {
  const { periodo } = usePeriodo();
  const rep = useCargar(() => api.get<Aptitud[]>("/reportes/aptitud", { periodoId: periodo!.id, grupoId: g.id }), [g.id], []);
  // Una fila por sacramento que prepara cada alumno: aquí se cuentan alumnos.
  const porAlumno = [...new Map(rep.datos.map((a) => [a.alumnoId, a])).values()];
  const alertas = porAlumno.filter((a) => a.alertaFaltas);
  return (
    <div className="tarjeta tarjeta-grupo">
      <Simbolo sacramento={g.sacramento} grande />
      <h2>{g.sacramento} · {g.nombre}</h2>
      <p className="tenue">{[g.diaSemana, g.hora?.slice(0, 5), g.aula].filter(Boolean).join(" · ") || "Sin horario"}{rep.cargando || rep.error ? null : ` · ${alumnos(porAlumno.length)}`}</p>
      {alertas.length > 0 && (
        <Aviso tipo="alerta">Alerta de faltas: {alertas.map((a) => `${a.alumno} (${a.faltas})`).join(", ")}</Aviso>
      )}
      <div className="botones">
        <Link className="boton" to={`/asistencia?grupoId=${g.id}`}>Tomar asistencia</Link>
        <Link className="boton btn-sec" to={`/trabajos?grupoId=${g.id}`}>Notas</Link>
        <Link className="boton btn-sec" to="/aptitud">Estado de apto</Link>
      </div>
    </div>
  );
}
