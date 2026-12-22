import type { ReactNode } from "react";
import { Link } from "react-router";
import { api } from "../api";
import { useAuth } from "../auth";
import { usePeriodo } from "../periodo";
import type { Aptitud, Grupo, Inscripcion } from "../types";
import { useGrupos } from "../components/selectores";
import { Palotes, Simbolo } from "../components/camino";
import { Avance, Aviso, Cargando, Encabezado, Vacio, dinero, fecha, useCargar } from "../components/ui";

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
  sacramentos: { nombre: string; total: number; aptos: number }[];
  total: number;
  aptos: number;
  alertas: Aptitud[];
  sinDocumentos: Aptitud[];
  conDeuda: number;
  saldo: number;
  sinPromedio: number;
}

/** Recorre una sola vez el reporte y separa lo que el coordinador necesita ver. */
function resumir(reporte: Aptitud[], inscripciones: Inscripcion[]): Resumen {
  const sacramentoDe = new Map(inscripciones.map((i) => [i.id, i.sacramento]));
  const porSacramento = new Map<string, Resumen["sacramentos"][number]>();
  const r: Resumen = { sacramentos: [], total: reporte.length, aptos: 0, alertas: [], sinDocumentos: [], conDeuda: 0, saldo: 0, sinPromedio: 0 };
  for (const a of reporte) {
    const nombre = sacramentoDe.get(a.inscripcionId) ?? "Otros";
    let s = porSacramento.get(nombre);
    if (!s) porSacramento.set(nombre, (s = { nombre, total: 0, aptos: 0 }));
    s.total++;
    if (a.apto) {
      s.aptos++;
      r.aptos++;
    }
    if (a.alertaFaltas) r.alertas.push(a);
    if (!a.requisitosCompletos) r.sinDocumentos.push(a);
    if (!a.trabajosAprobados) r.sinPromedio++;
    if (!a.pagosAlDia) {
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
    async () => {
      const [reporte, inscripciones] = await Promise.all([
        api.get<Aptitud[]>("/reportes/aptitud", { periodoId: periodo!.id }),
        api.get<Inscripcion[]>("/inscripciones", { periodoId: periodo!.id }),
      ]);
      return resumir(reporte, inscripciones);
    },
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
          <section className="tarjeta portada">
            <div className="portada-cifra">
              <p><b>{r.aptos}</b> de {r.total}</p>
              <Link to="/aptitud?filtro=aptos">Aptos hoy</Link>
              <Link to="/inscripciones" className="tenue">Inscritos vigentes</Link>
            </div>
            {r.sacramentos.length === 0 ? (
              <Vacio>Todavía no hay alumnos inscritos. Empiece en <Link to="/inscripciones">Inscripciones</Link>.</Vacio>
            ) : (
              <ul className="portada-sacramentos">
                {r.sacramentos.map((s) => (
                  <li key={s.nombre}>
                    <Simbolo sacramento={s.nombre} grande />
                    <b>{s.nombre}</b>
                    <span className="tenue">{s.aptos} de {s.total}</span>
                    <Avance parte={s.aptos} total={s.total} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <h2>Lo que falta en el camino</h2>
          <div className="faltantes">
            <Link to="/aptitud?filtro=no-aptos"><span>Documentos</span><b>{alumnos(r.sinDocumentos.length)}</b><small>sin entregar todos los obligatorios</small></Link>
            <Link to="/pagos?deuda=1"><span>Pagos</span><b>{dinero(r.saldo)}</b><small>por cobrar a {alumnos(r.conDeuda)}</small></Link>
            <Link to="/aptitud?filtro=no-aptos"><span>Trabajos</span><b>{alumnos(r.sinPromedio)}</b><small>por debajo de {periodo?.notaMinima} de promedio</small></Link>
          </div>

          <div className="columnas">
            <ListaCorta titulo="Alerta de faltas" vacio="Nadie llegó al límite de faltas." verTodos="/aptitud?filtro=alerta"
              items={r.alertas.map((a) => ({ id: a.inscripcionId, texto: a.alumno, extra: a.grupo ?? "Sin grupo", lado: <Palotes n={a.faltas} alerta /> }))} />
            <ListaCorta titulo="Documentos pendientes" vacio="Todos entregaron sus documentos." verTodos="/aptitud?filtro=no-aptos"
              items={r.sinDocumentos.map((a) => ({ id: a.inscripcionId, texto: a.alumno, extra: a.requisitosPendientes.join(", ") }))} />
          </div>
        </>
      ) : null}
    </>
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
  const alertas = rep.datos.filter((a) => a.alertaFaltas);
  return (
    <div className="tarjeta tarjeta-grupo">
      <Simbolo sacramento={g.sacramento} grande />
      <h2>{g.sacramento} · {g.nombre}</h2>
      <p className="tenue">{[g.diaSemana, g.hora?.slice(0, 5), g.aula].filter(Boolean).join(" · ") || "Sin horario"}{rep.cargando || rep.error ? null : ` · ${alumnos(rep.datos.length)}`}</p>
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
