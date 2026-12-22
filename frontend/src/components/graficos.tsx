import { useId, type ReactNode } from "react";
import { Link } from "react-router";
import { ArrowDown, ArrowUp, type LucideIcon } from "lucide-react";

// Anillos y barras del tablero. Cada requisito conserva su color en toda la aplicación.

export type Requisito = "documentos" | "pagos" | "trabajos";

export const REQUISITOS: { clave: Requisito; nombre: string }[] = [
  { clave: "documentos", nombre: "Documentos" },
  { clave: "pagos", nombre: "Pagos" },
  { clave: "trabajos", nombre: "Trabajos" },
];

const TONOS = {
  documentos: ["#3d8bf7", "#2fb4f0"],
  pagos: ["#12a87e", "#35cfa6"],
  trabajos: ["#5a3ff0", "#8f3df0"],
};

/** Anillo de avance. El dato exacto va siempre escrito al lado o adentro. */
export function Anillo({ parte, total, tono, tamano = 76, children }: {
  parte: number;
  total: number;
  tono: Requisito;
  tamano?: number;
  children: ReactNode;
}) {
  const id = useId();
  const r = tamano / 2 - 4;
  const largo = 2 * Math.PI * r;
  const lleno = total > 0 ? (parte / total) * largo : 0;
  const centro = { cx: tamano / 2, cy: tamano / 2, r };
  return (
    <span className="anillo">
      <svg width={tamano} height={tamano} aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={TONOS[tono][0]} />
            <stop offset="1" stopColor={TONOS[tono][1]} />
          </linearGradient>
        </defs>
        <circle className="pista" {...centro} />
        {lleno > 0 ? <circle className="arco" {...centro} stroke={`url(#${id})`} strokeDasharray={`${lleno} ${largo}`} /> : null}
      </svg>
      <span>{children}</span>
    </span>
  );
}

/** Un requisito para ser apto: la cifra, cuántos cumplen, cuántos faltan y su anillo. */
export function TarjetaRequisito({ a, titulo, detalle, valor, total, faltan, tono, Icono }: {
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

export interface AvanceSacramento extends Record<Requisito, number> {
  nombre: string;
  total: number;
  aptos: number;
}

const porcentaje = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

/** Qué porcentaje de alumnos de cada sacramento ya cumplió cada requisito. */
export function BarrasSacramentos({ datos }: { datos: AvanceSacramento[] }) {
  return (
    <figure className="grafico">
      <figcaption>
        <h2>Avance por sacramento</h2>
        <span className="grafico-leyenda" aria-hidden="true">
          {REQUISITOS.map((q) => <span key={q.clave}><i className={`d-${q.clave}`} />{q.nombre}</span>)}
        </span>
      </figcaption>
      <div className="grafico-plano" aria-hidden="true">
        {[100, 50, 0].map((v) => <div key={v} className="guia" style={{ top: 180 - v * 1.5 }}><span>{v}%</span></div>)}
        {datos.map((s) => (
          <div key={s.nombre} className="grupo-barras">
            {REQUISITOS.map((q) => {
              const p = porcentaje(s[q.clave], s.total);
              return (
                <div key={q.clave} className="barra-dato">
                  <i className={`d-${q.clave}`} style={{ height: p * 1.5 }} />
                  <b style={{ bottom: p * 1.5 }}>{p}</b>
                </div>
              );
            })}
            <div className="globo">
              {REQUISITOS.map((q) => <div key={q.clave}>{q.nombre}: {s[q.clave]} de {s.total}</div>)}
              <div>Aptos: {s.aptos} de {s.total}</div>
            </div>
            <span className="nombre">{s.nombre}</span>
          </div>
        ))}
      </div>
      <div className="solo-lector">
      <table>
        <caption>Alumnos que cumplen cada requisito</caption>
        <thead><tr><th>Sacramento</th>{REQUISITOS.map((q) => <th key={q.clave}>{q.nombre}</th>)}<th>Aptos</th><th>Inscritos</th></tr></thead>
        <tbody>
          {datos.map((s) => (
            <tr key={s.nombre}><th>{s.nombre}</th>{REQUISITOS.map((q) => <td key={q.clave}>{s[q.clave]}</td>)}<td>{s.aptos}</td><td>{s.total}</td></tr>
          ))}
        </tbody>
      </table>
      </div>
    </figure>
  );
}
