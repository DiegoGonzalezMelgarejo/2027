import { useState } from "react";
import { api } from "../api";
import type { Cargo, EstadoCuenta, MetodoPago, Pago } from "../types";
import { Avance, Aviso, Campo, Cargando, Formulario, Insignia, Modal, Vacio, dinero, fecha, hoy, nulo, useAccion, useCargar } from "./ui";

/** Cargos de la inscripción (uno por cuota) con lo pagado y el saldo; permite registrar abonos. */
export function PanelEstadoCuenta({ inscripcionId, editable, onPago }: {
  inscripcionId: number;
  editable: boolean;
  /** Se llama después de registrar un pago, para refrescar otras listas. */
  onPago?: () => void;
}) {
  const cuenta = useCargar<EstadoCuenta | null>(
    () => api.get<EstadoCuenta>(`/inscripciones/${inscripcionId}/estado-cuenta`),
    [inscripcionId],
    null,
  );
  const [pagando, setPagando] = useState<Cargo | null>(null);
  const [recibo, setRecibo] = useState<{ pago: Pago; cargo: Cargo } | null>(null);
  const c = cuenta.datos;

  // Agrupa las cuotas por concepto para mostrarlas juntas.
  const conceptos = new Map<string, Cargo[]>();
  c?.cargos.forEach((g) => conceptos.set(g.concepto, [...(conceptos.get(g.concepto) ?? []), g]));

  return (
    <div className="tarjeta">
      <Aviso onReintentar={cuenta.recargar}>{cuenta.error}</Aviso>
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
              <h3>
                {nombre} {cargos[0].obligatorio ? <Insignia color="azul">Obligatorio</Insignia> : <Insignia color="gris">Opcional</Insignia>}
                {cargos[0].precioEspecial && <> <Insignia color="ambar">Precio especial de la familia</Insignia></>}
              </h3>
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
                        {editable && g.saldo > 0 && <button className="btn-sec" onClick={() => { setRecibo(null); setPagando(g); }}>Registrar pago</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            </div>
          ))}
        </>
      )}
      {pagando && (
        <FormPago
          cargo={pagando}
          onCerrar={() => setPagando(null)}
          onGuardado={(pago) => {
            setRecibo({ pago, cargo: pagando });
            setPagando(null);
            cuenta.recargar();
            onPago?.();
          }}
        />
      )}
    </div>
  );
}

function FormPago({ cargo, onCerrar, onGuardado }: { cargo: Cargo; onCerrar: () => void; onGuardado: (p: Pago) => void }) {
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
    let p: Pago;
    ejecutar(async () => {
      p = await api.post<Pago>(`/cargos/${cargo.id}/pagos`, { monto: Number(monto), fecha: fechaPago, metodo, numeroRecibo: nulo(numeroRecibo) });
    }).then((ok) => ok && onGuardado(p));
  };

  return (
    <Modal titulo={`Pago: ${cargo.concepto}, cuota ${cargo.cuota}`} onCerrar={onCerrar}>
      <Formulario onGuardar={guardar} onCancelar={onCerrar} error={error} ocupado={ocupado} textoGuardar="Registrar pago">
        <p className="columna-completa tenue">Saldo de la cuota: <b>{dinero(cargo.saldo)}</b>. Se admiten abonos parciales.</p>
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
    </Modal>
  );
}
