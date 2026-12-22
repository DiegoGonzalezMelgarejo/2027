import { useState } from "react";
import { api } from "../api";
import { usePeriodo } from "../periodo";
import type { ConceptoPago } from "../types";
import { NombreSacramento } from "../components/camino";
import { SelectorSacramento } from "../components/selectores";
import {
  Aviso, Campo, Cargando, Encabezado, Formulario, Insignia, Modal, Vacio, dinero, fecha, nulo, useAccion, useCargar,
} from "../components/ui";

export default function Conceptos() {
  const { periodo, sacramentos } = usePeriodo();
  const [sacramentoId, setSacramentoId] = useState<number | "">("");
  const [creando, setCreando] = useState(false);
  const lista = useCargar(
    () => (periodo ? api.get<ConceptoPago[]>(`/periodos/${periodo.id}/conceptos-pago`, { sacramentoId }) : Promise.resolve([])),
    [periodo?.id, sacramentoId],
    [],
  );
  const nombreSac = (id: number) => sacramentos.find((s) => s.id === id)?.nombre ?? "";

  return (
    <>
      <Encabezado titulo="Conceptos de pago">
        <SelectorSacramento valor={sacramentoId} onCambio={setSacramentoId} />
        <button disabled={!periodo || periodo.estado === "CERRADO"} onClick={() => setCreando(true)}>Nuevo concepto</button>
      </Encabezado>
      <p className="tenue">
        Lo que se cobra a cada alumno en {periodo?.nombre}. Cada concepto se divide en 1 o más cuotas; al inscribir se crea un cargo por cuota.
        Los precios especiales por familia se asignan en Familias.
      </p>
      <Aviso onReintentar={lista.recargar}>{lista.error}</Aviso>
      <Cargando activo={lista.cargando} />
      {!lista.cargando && lista.datos.length === 0 && <Vacio>No hay conceptos de pago en este periodo.</Vacio>}
      <div className="lista-tarjetas">
        {lista.datos.map((c) => (
          <div className="tarjeta" key={c.id}>
            <div className="tarjeta-titulo">
              <div>
                <h2>{c.nombre}</h2>
                <NombreSacramento nombre={nombreSac(c.sacramentoId)} />
              </div>
              <div>
                {c.obligatorio ? <Insignia color="azul">Obligatorio</Insignia> : <Insignia color="gris">Opcional</Insignia>}
              </div>
            </div>
            <p className="cifra">{dinero(c.montoTotal)} <small className="tenue">por alumno, en {c.numeroCuotas} cuota{c.numeroCuotas > 1 ? "s" : ""}</small></p>
            <table className="compacta">
              <thead><tr><th>Cuota</th><th>Monto</th><th>Vence</th></tr></thead>
              <tbody>
                {c.cuotas.map((q) => (
                  <tr key={q.id}><td>{q.numero}</td><td>{dinero(q.monto)}</td><td>{fecha(q.fechaVencimiento)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
      {creando && periodo && (
        <FormConcepto
          periodoId={periodo.id}
          periodoAbierto={periodo.estado === "ABIERTO"}
          sacramentoInicial={sacramentoId}
          onCerrar={() => setCreando(false)}
          onGuardado={() => {
            setCreando(false);
            lista.recargar();
          }}
        />
      )}
    </>
  );
}

interface CuotaForm {
  monto: string;
  fechaVencimiento: string;
}

/** Reparte el total en n cuotas iguales (la última absorbe el redondeo) con vencimiento mensual. */
function repartir(total: number, n: number, primerVencimiento: string): CuotaForm[] {
  const base = Math.floor((total / n) * 100) / 100;
  return Array.from({ length: n }, (_, i) => {
    const monto = i === n - 1 ? Math.round((total - base * (n - 1)) * 100) / 100 : base;
    let venc = "";
    if (primerVencimiento) {
      const [a, m, d] = primerVencimiento.split("-").map(Number);
      const f = new Date(a, m - 1 + i, 1);
      const ultimo = new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate();
      venc = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
    }
    return { monto: monto.toFixed(2), fechaVencimiento: venc };
  });
}

function FormConcepto({ periodoId, periodoAbierto, sacramentoInicial, onCerrar, onGuardado }: {
  periodoId: number;
  periodoAbierto: boolean;
  sacramentoInicial: number | "";
  onCerrar: () => void;
  onGuardado: () => void;
}) {
  const [sacramentoId, setSacramentoId] = useState<number | "">(sacramentoInicial);
  const [nombre, setNombre] = useState("");
  const [total, setTotal] = useState("");
  const [n, setN] = useState("1");
  const [primer, setPrimer] = useState("");
  const [obligatorio, setObligatorio] = useState(true);
  const [aplicar, setAplicar] = useState(true);
  const [personalizar, setPersonalizar] = useState(false);
  const [cuotas, setCuotas] = useState<CuotaForm[]>([]);
  const { error, setError, ocupado, ejecutar } = useAccion();

  const numCuotas = Math.max(1, Math.min(24, Number(n) || 1));
  const vista = personalizar ? cuotas : repartir(Number(total) || 0, numCuotas, primer);
  const suma = vista.reduce((s, q) => s + (Number(q.monto) || 0), 0);

  const activarPersonalizar = (v: boolean) => {
    setPersonalizar(v);
    if (v) setCuotas(repartir(Number(total) || 0, numCuotas, primer));
  };

  const guardar = () => {
    if (personalizar && Math.abs(suma - Number(total)) > 0.001) {
      setError(`Las cuotas suman ${dinero(suma)} y el total es ${dinero(Number(total))}.`);
      return;
    }
    ejecutar(() =>
      api.post("/conceptos-pago", {
        periodoId,
        sacramentoId,
        nombre,
        montoTotal: Number(total),
        obligatorio,
        numeroCuotas: personalizar ? cuotas.length : numCuotas,
        primerVencimiento: nulo(primer),
        cuotas: personalizar ? cuotas.map((q) => ({ monto: Number(q.monto), fechaVencimiento: nulo(q.fechaVencimiento) })) : null,
        aplicarAInscritos: periodoAbierto && aplicar,
      }),
    ).then((ok) => ok && onGuardado());
  };

  return (
    <Modal titulo="Nuevo concepto de pago" onCerrar={onCerrar} ancho>
      <Formulario onGuardar={guardar} onCancelar={onCerrar} error={error} ocupado={ocupado}>
        <Campo etiqueta="Sacramento"><SelectorSacramento valor={sacramentoId} onCambio={setSacramentoId} todos={false} /></Campo>
        <Campo etiqueta="Nombre"><input value={nombre} onChange={(e) => setNombre(e.target.value)} required placeholder="Inscripción, Material, Retiro…" /></Campo>
        <Campo etiqueta="Monto total por alumno"><input type="number" min={0} step="0.01" value={total} onChange={(e) => setTotal(e.target.value)} required /></Campo>
        <Campo etiqueta="Número de cuotas">
          <input type="number" min={1} max={24} value={personalizar ? cuotas.length : n} disabled={personalizar} onChange={(e) => setN(e.target.value)} required />
        </Campo>
        <Campo etiqueta="Primer vencimiento" ayuda="Las demás cuotas vencen cada mes">
          <input type="date" value={primer} disabled={personalizar} onChange={(e) => setPrimer(e.target.value)} />
        </Campo>
        <div className="columna-completa">
          <label className="check"><input type="checkbox" checked={obligatorio} onChange={(e) => setObligatorio(e.target.checked)} /> Obligatorio para ser apto</label>
          {periodoAbierto && (
            <label className="check"><input type="checkbox" checked={aplicar} onChange={(e) => setAplicar(e.target.checked)} /> Cobrarlo también a los alumnos ya inscritos</label>
          )}
          <label className="check"><input type="checkbox" checked={personalizar} onChange={(e) => activarPersonalizar(e.target.checked)} /> Ajustar monto y fecha de cada cuota</label>
        </div>
        <div className="columna-completa">
          <table className="compacta">
            <thead><tr><th>Cuota</th><th>Monto</th><th>Vence</th>{personalizar && <th></th>}</tr></thead>
            <tbody>
              {vista.map((q, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td>
                    {personalizar ? (
                      <input type="number" step="0.01" min={0} value={q.monto}
                        onChange={(e) => setCuotas(cuotas.map((c, j) => (j === i ? { ...c, monto: e.target.value } : c)))} />
                    ) : dinero(Number(q.monto))}
                  </td>
                  <td>
                    {personalizar ? (
                      <input type="date" value={q.fechaVencimiento}
                        onChange={(e) => setCuotas(cuotas.map((c, j) => (j === i ? { ...c, fechaVencimiento: e.target.value } : c)))} />
                    ) : fecha(q.fechaVencimiento)}
                  </td>
                  {personalizar && (
                    <td>{cuotas.length > 1 && <button type="button" className="btn-icono" aria-label={`Quitar la cuota ${i + 1}`} onClick={() => setCuotas(cuotas.filter((_, j) => j !== i))}>×</button>}</td>
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td>Suma</td><td colSpan={personalizar ? 3 : 2}><b>{dinero(suma)}</b></td></tr></tfoot>
          </table>
          {personalizar && cuotas.length < 24 && (
            <button type="button" className="btn-sec" onClick={() => setCuotas([...cuotas, { monto: "0", fechaVencimiento: "" }])}>Agregar cuota</button>
          )}
        </div>
      </Formulario>
    </Modal>
  );
}
