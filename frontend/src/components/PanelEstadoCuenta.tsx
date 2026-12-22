import { useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "../api";
import { useAuth } from "../auth";
import type { Cargo, Descuento, EstadoCuenta, MetodoPago, Pago } from "../types";
import { dejarRecado, useRecado } from "../recado";
import { Esperar, Formulario, useVolver } from "./Formulario";
import { Avance, Aviso, Campo, Cargando, Insignia, Vacio, dinero, fecha, hoy, nulo, useAccion, useCargar } from "./ui";

/** Cargos de la inscripción (uno por cuota) con lo pagado y el saldo; permite registrar abonos. */
export function PanelEstadoCuenta({ inscripcionId, editable }: { inscripcionId: number; editable: boolean }) {
  const cuenta = useCargar<EstadoCuenta | null>(
    () => api.get<EstadoCuenta>(`/inscripciones/${inscripcionId}/estado-cuenta`),
    [inscripcionId],
    null,
  );
  const { puede } = useAuth();
  const accion = useAccion();
  // Solo el párroco (coordinador) da o quita descuentos.
  const daDescuentos = editable && puede("COORDINADOR");
  const quitar = (d: Descuento) =>
    confirm(`¿Quitar el descuento de ${dinero(d.valor)} en ${d.concepto}?`) &&
    accion.ejecutar(async () => cuenta.setDatos(await api.del<EstadoCuenta>(`/inscripciones/${inscripcionId}/descuentos/${d.id}`)));
  // Al volver de registrar un pago se muestra su comprobante.
  const { pago: ultimo } = useRecado();
  const recibo = ultimo?.inscripcionId === inscripcionId ? ultimo : null;
  const c = cuenta.datos;

  // Agrupa las cuotas por concepto para mostrarlas juntas.
  const conceptos = new Map<string, Cargo[]>();
  c?.cargos.forEach((g) => conceptos.set(g.concepto, [...(conceptos.get(g.concepto) ?? []), g]));

  return (
    <div className="tarjeta">
      <Aviso onReintentar={cuenta.recargar}>{cuenta.error}</Aviso>
      <Aviso>{accion.error}</Aviso>
      <Cargando activo={cuenta.cargando} />
      {c && (
        <>
          <div className="resumen">
            <div className="principal-cifra"><span>Saldo</span><b className={c.saldo > 0 ? "" : "verde"}>{dinero(c.saldo)}</b></div>
            <div><span>Pagado</span><b>{dinero(c.pagado)}</b></div>
            <div><span>Total</span><b>{dinero(c.total)}</b></div>
            <Avance parte={c.pagado} total={c.total} />
          </div>
          {recibo && (
            <Aviso tipo="ok">
              Pago registrado: {dinero(recibo.pago.monto)} a {recibo.cargo.concepto} cuota {recibo.cargo.cuota}
              {recibo.pago.numeroRecibo && ` (recibo ${recibo.pago.numeroRecibo})`}. Saldo de la cuota: {dinero(recibo.pago.saldoCargo)}.
            </Aviso>
          )}
          {c.cargos.length === 0 && <Vacio>No hay cargos para esta inscripción.</Vacio>}
          {[...conceptos.entries()].map(([nombre, cargos]) => (
            <div key={nombre} className="bloque">
              <div className="tarjeta-titulo">
              <h3>
                {nombre} {cargos[0].obligatorio ? <Insignia color="azul">Obligatorio</Insignia> : <Insignia color="gris">Opcional</Insignia>}
                {cargos[0].precioEspecial && <> <Insignia color="ambar">Precio especial de la familia</Insignia></>}
              </h3>
              {daDescuentos && (
                <Link className="boton btn-sec" to={`/pagos/${inscripcionId}/descuentos/${cargos[0].conceptoPagoId}`}>
                  {descuento(c, cargos[0]) ? "Cambiar descuento" : "Dar descuento"}
                </Link>
              )}
              </div>
              <Anotacion d={descuento(c, cargos[0])} onQuitar={daDescuentos && !accion.ocupado ? quitar : undefined} />
              <div className="desplazable"><table className="compacta cuentas">
                <thead><tr><th>Cuota</th><th>Vence</th><th>Monto</th><th>Pagado</th><th>Saldo</th><th></th></tr></thead>
                <tbody>
                  {cargos.map((g) => (
                    <tr key={g.id} className={g.vencido ? "fila-vencida" : ""}>
                      <td>{g.cuota} de {cargos.length}</td>
                      <td>{fecha(g.fechaVencimiento)} {g.vencido && <Insignia color="rojo">Vencida</Insignia>}</td>
                      <td>{dinero(g.monto)}</td>
                      <td>{dinero(g.pagado)}</td>
                      <td>{g.saldo > 0 ? <b>{dinero(g.saldo)}</b> : <Insignia color="verde">Pagada</Insignia>}</td>
                      <td className="derecha">
                        {editable && g.saldo > 0 && <Link className="boton btn-sec" to={`/pagos/${inscripcionId}/cuotas/${g.id}`}>Registrar pago</Link>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

const descuento = (c: EstadoCuenta, g: Cargo) => c.descuentos.find((d) => d.conceptoPagoId === g.conceptoPagoId);

/** La anotación del descuento: cuánto, por qué y quién lo autorizó. */
function Anotacion({ d, onQuitar }: { d?: Descuento; onQuitar?: (d: Descuento) => void }) {
  if (!d) return null;
  return (
    <p className="anotacion">
      <b>Descuento de {dinero(d.valor)}:</b> {d.motivo} <span className="tenue">· {d.autorizadoPor}, {fecha(d.fecha)}</span>{" "}
      {onQuitar && <button type="button" className="enlace" onClick={() => onQuitar(d)}>Quitar</button>}
    </p>
  );
}

export function DarDescuento() {
  const { inscripcionId, conceptoId } = useParams();
  const cuenta = useCargar<EstadoCuenta | null>(() => api.get<EstadoCuenta>(`/inscripciones/${inscripcionId}/estado-cuenta`), [inscripcionId], null);
  return (
    <Esperar carga={cuenta}>
      {(c) => {
        const cargos = c.cargos.filter((g) => g.conceptoPagoId === Number(conceptoId));
        return cargos.length > 0 ? <FormDescuento cuenta={c} cargos={cargos} /> : <Aviso>El alumno no tiene cobros de ese concepto.</Aviso>;
      }}
    </Esperar>
  );
}

function FormDescuento({ cuenta, cargos }: { cuenta: EstadoCuenta; cargos: Cargo[] }) {
  const { volver, terminar } = useVolver(`/inscripciones/${cuenta.inscripcionId}?pestana=pagos`);
  const anterior = descuento(cuenta, cargos[0]);
  const precio = cargos.reduce((s, g) => s + g.monto, 0) + (anterior?.valor ?? 0);
  const [valor, setValor] = useState(anterior?.valor.toString() ?? "");
  const [motivo, setMotivo] = useState(anterior?.motivo ?? "");
  const { error, ocupado, ejecutar } = useAccion();
  const queda = Math.max(0, precio - Number(valor));

  const guardar = () =>
    ejecutar(() =>
      api.post(`/inscripciones/${cuenta.inscripcionId}/descuentos`, { conceptoPagoId: cargos[0].conceptoPagoId, valor: Number(valor), motivo: motivo.trim() }),
    ).then((ok) => ok && terminar());

  return (
    <Formulario titulo={`Descuento para ${cuenta.alumno}`} onGuardar={guardar} onVolver={volver} error={error} ocupado={ocupado}>
      <p className="columna-completa tenue">{cuenta.sacramento}, {cargos[0].concepto}. Precio: <b>{dinero(precio)}</b>. El descuento se resta empezando por la última cuota.</p>
      <Campo etiqueta="Descuento" ayuda={`Paga ${dinero(queda)}`}>
        <input type="number" min={0.01} step="0.01" max={precio} value={valor} onChange={(e) => setValor(e.target.value)} required />
      </Campo>
      <Campo etiqueta="Anotación" ayuda="Por qué se le da el descuento">
        <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={500} required placeholder="Recibe dos sacramentos" />
      </Campo>
    </Formulario>
  );
}

export function RegistrarPago() {
  const { inscripcionId, cargoId } = useParams();
  const cuenta = useCargar<EstadoCuenta | null>(() => api.get<EstadoCuenta>(`/inscripciones/${inscripcionId}/estado-cuenta`), [inscripcionId], null);
  return (
    <Esperar carga={cuenta}>
      {(c) => {
        const cargo = c.cargos.find((g) => g.id === Number(cargoId));
        return cargo && cargo.saldo > 0 ? <FormPago cuenta={c} cargo={cargo} /> : <Aviso tipo="info">Esta cuota no tiene saldo por pagar.</Aviso>;
      }}
    </Esperar>
  );
}

function FormPago({ cuenta, cargo }: { cuenta: EstadoCuenta; cargo: Cargo }) {
  const { volver, terminar } = useVolver(`/pagos?inscripcionId=${cuenta.inscripcionId}`);
  const [monto, setMonto] = useState(cargo.saldo.toFixed(2));
  const [fechaPago, setFechaPago] = useState(hoy());
  const [metodo, setMetodo] = useState<MetodoPago>("EFECTIVO");
  const [numeroRecibo, setNumeroRecibo] = useState("");
  const { error, setError, ocupado, ejecutar } = useAccion();

  const guardar = () => {
    if (Number(monto) > cargo.saldo) {
      setError(`El pago no puede superar el saldo de la cuota (${dinero(cargo.saldo)}).`);
      return;
    }
    ejecutar(async () => {
      const pago = await api.post<Pago>(`/cargos/${cargo.id}/pagos`, { monto: Number(monto), fecha: fechaPago, metodo, numeroRecibo: nulo(numeroRecibo) });
      dejarRecado({ pago: { inscripcionId: cuenta.inscripcionId, pago, cargo } });
    }).then((ok) => ok && terminar());
  };

  return (
    <Formulario titulo={`Pago de ${cuenta.alumno}`} onGuardar={guardar} onVolver={volver} error={error} ocupado={ocupado} textoGuardar="Registrar pago">
      <p className="columna-completa tenue">{cargo.concepto}, cuota {cargo.cuota}. Saldo: <b>{dinero(cargo.saldo)}</b>. Se admiten abonos parciales.</p>
      <Campo etiqueta="Monto"><input type="number" min={0.01} step="0.01" max={cargo.saldo} value={monto} onChange={(e) => setMonto(e.target.value)} required /></Campo>
      <Campo etiqueta="Fecha"><input type="date" value={fechaPago} onChange={(e) => setFechaPago(e.target.value)} required /></Campo>
      <Campo etiqueta="Método">
        <select value={metodo} onChange={(e) => setMetodo(e.target.value as MetodoPago)}>
          <option value="EFECTIVO">Efectivo</option>
          <option value="TRANSFERENCIA">Transferencia</option>
        </select>
      </Campo>
      <Campo etiqueta="Número de recibo"><input value={numeroRecibo} onChange={(e) => setNumeroRecibo(e.target.value)} /></Campo>
    </Formulario>
  );
}
