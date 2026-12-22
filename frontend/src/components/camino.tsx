import { Blend, Check, Church, Droplet, Flame, Wheat, type LucideIcon } from "lucide-react";
import type { Aptitud } from "../types";
import { dinero } from "./ui";

// Lenguaje visual propio de la aplicación: el símbolo de cada sacramento, el camino de tres
// pasos que lleva a recibirlo y las faltas anotadas con palotes, como en la libreta de lista.

const SIMBOLOS: { patron: RegExp; clase: string; Icono: LucideIcon }[] = [
  { patron: /bauti/i, clase: "s-agua", Icono: Droplet },
  { patron: /comuni|eucarist/i, clase: "s-trigo", Icono: Wheat },
  { patron: /confirma/i, clase: "s-fuego", Icono: Flame },
  { patron: /matrimoni/i, clase: "s-alianza", Icono: Blend },
];
const OTRO = { clase: "s-otro", Icono: Church };

/** Símbolo del sacramento según su nombre; los que agregue la parroquia usan uno genérico. */
export function Simbolo({ sacramento, grande = false }: { sacramento: string; grande?: boolean }) {
  const { clase, Icono } = SIMBOLOS.find((s) => s.patron.test(sacramento)) ?? OTRO;
  return (
    <span className={`simbolo ${clase} ${grande ? "grande" : ""}`} aria-hidden="true">
      <Icono size={grande ? 20 : 13} strokeWidth={1.5} />
    </span>
  );
}

export function NombreSacramento({ nombre }: { nombre: string }) {
  return <span className="nombre-sacramento"><Simbolo sacramento={nombre} />{nombre}</span>;
}

/** Los tres pasos para ser apto, unidos por una línea. El paso pendiente dice qué falta. */
export function Camino({ a }: { a: Aptitud }) {
  const n = a.requisitosPendientes.length;
  return (
    <ol className="camino">
      <Paso ok={a.requisitosCompletos} nombre="Documentos" titulo={a.requisitosPendientes.join(", ")}>
        {a.requisitosCompletos ? "Completos" : `${n} pendiente${n === 1 ? "" : "s"}`}
      </Paso>
      <Paso ok={a.pagosAlDia} nombre="Pagos">{a.pagosAlDia ? "Al día" : dinero(a.saldoPendiente)}</Paso>
      <Paso ok={a.trabajosAprobados} nombre="Trabajos">{a.promedioTrabajos ?? "Sin notas"}</Paso>
    </ol>
  );
}

function Paso({ ok, nombre, titulo, children }: { ok: boolean; nombre: string; titulo?: string; children: React.ReactNode }) {
  return (
    <li className={ok ? "ok" : "falta"} title={titulo || undefined}>
      <span className="punto">{ok ? <Check size={12} strokeWidth={3.5} aria-hidden="true" /> : null}</span>
      <span className="paso-nombre">{nombre}</span>
      <span className="paso-detalle"><span className="solo-lector">{ok ? "cumple: " : "falta: "}</span>{children}</span>
    </li>
  );
}

/** Faltas como palotes: cuatro verticales y el quinto cruzado. */
export function Palotes({ n, alerta = false }: { n: number; alerta?: boolean }) {
  if (n === 0) return <span className="tenue">Sin faltas</span>;
  const grupos = Array.from({ length: Math.ceil(n / 5) }, (_, i) => Math.min(5, n - i * 5));
  return (
    <span className={`palotes ${alerta ? "alerta" : ""}`}>
      {n <= 15
        ? grupos.map((c, i) => (
            <svg key={i} width={c === 5 ? 24 : c * 5} height="16" viewBox={`0 0 ${c === 5 ? 24 : c * 5} 16`} aria-hidden="true">
              {Array.from({ length: Math.min(c, 4) }, (_, j) => <path key={j} d={`M${(c === 5 ? 5 : 2) + j * 5} 2v12`} />)}
              {c === 5 ? <path d="M1 12 23 4" /> : null}
            </svg>
          ))
        : null}
      <b>{n}</b>
    </span>
  );
}
