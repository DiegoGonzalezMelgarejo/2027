import { Link } from "react-router";
import type { Aptitud, Cuenta } from "../types";
import { Avance, Insignia, Vacio, dinero } from "./ui";

type Montos = Pick<Cuenta, "total" | "pagado" | "saldo" | "vencido">;

export const sumar = (cuentas: Montos[]) =>
  cuentas.reduce<Montos>(
    (s, c) => ({ total: s.total + c.total, pagado: s.pagado + c.pagado, saldo: s.saldo + c.saldo, vencido: s.vencido + c.vencido }),
    { total: 0, pagado: 0, saldo: 0, vencido: 0 },
  );

export function EstadoCobro({ c }: { c: Montos }) {
  if (c.total === 0) return <Insignia color="gris">Sin cobros</Insignia>;
  // Una suma de decimales puede dejar una fracción de centavo.
  if (c.saldo < 0.005) return <Insignia color="verde">Al día</Insignia>;
  if (c.vencido >= 0.005) return <Insignia color="rojo">Vencido {dinero(c.vencido)}</Insignia>;
  return <Insignia color="gris">Pendiente</Insignia>;
}

export function ResumenCobros({ cuentas }: { cuentas: Cuenta[] }) {
  const t = sumar(cuentas);
  return (
    <div className="resumen">
      <div className="principal-cifra"><span>Por cobrar</span><b>{dinero(t.saldo)}</b></div>
      <div><span>Total</span><b>{dinero(t.total)}</b></div>
      <div><span>Pagado</span><b>{dinero(t.pagado)}</b></div>
      <div><span>Vencido</span><b className={t.vencido > 0 ? "rojo" : ""}>{dinero(t.vencido)}</b></div>
      <Avance parte={t.pagado} total={t.total} />
    </div>
  );
}

/** Lo cobrado y lo pendiente de un grupo, con la cuenta de cada alumno. */
export function PanelPagosGrupo({ titulo, cuentas, reporte, grupoId }: {
  titulo: string;
  cuentas: Cuenta[];
  /** Trae el saldo obligatorio; puede incluir alumnos de otros grupos. */
  reporte: Aptitud[];
  /** Al ver las cuotas, la caja queda con la lista de este grupo. */
  grupoId?: number;
}) {
  if (cuentas.length === 0) return <div className="tarjeta"><h2>{titulo}</h2><Vacio>El grupo no tiene alumnos inscritos.</Vacio></div>;
  const delGrupo = new Set(cuentas.map((c) => c.inscripcionId));
  const obligatorio = reporte.reduce((s, a) => s + (delGrupo.has(a.inscripcionId) ? a.saldoPendiente : 0), 0);
  const opcional = sumar(cuentas).saldo - obligatorio;
  return (
    <div className="tarjeta">
      <h2>{titulo}</h2>
      <ResumenCobros cuentas={cuentas} />
      {opcional >= 0.01 && <p className="tenue">De lo que falta por cobrar, {dinero(opcional)} es de cobros opcionales.</p>}
      <div className="desplazable">
        <table className="cuentas-grupo">
          <thead><tr><th>Alumno</th><th>Saldo</th><th>Estado</th><th>Pagado</th><th>Total</th><th></th></tr></thead>
          <tbody>
            {cuentas.map((c) => (
              <tr key={c.inscripcionId}>
                <td><b>{c.alumno}</b><div className="tenue">{c.sacramento}</div></td>
                <td>{dinero(c.saldo)}</td>
                <td><EstadoCobro c={c} /></td>
                <td>{dinero(c.pagado)}</td>
                <td>{dinero(c.total)}</td>
                <td className="derecha"><Link to={`/pagos?inscripcionId=${c.inscripcionId}${grupoId ? `&grupoId=${grupoId}` : ""}`} aria-label={`Ver cuotas de ${c.alumno}, ${c.sacramento}`}>Ver cuotas</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
