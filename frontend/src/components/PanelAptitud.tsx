import { useState } from "react";
import { Check } from "lucide-react";
import { api } from "../api";
import type { Aptitud } from "../types";
import { Palotes } from "./camino";
import { Aviso, Campo, Cargando, Formulario, Insignia, Modal, dinero, nulo, useAccion, useCargar } from "./ui";

/** Las tres condiciones para ser apto, la alerta de faltas y la decisión manual del coordinador. */
export function PanelAptitud({ inscripcionId, puedeForzar }: { inscripcionId: number; puedeForzar: boolean }) {
  const apt = useCargar<Aptitud | null>(() => api.get<Aptitud>(`/inscripciones/${inscripcionId}/aptitud`), [inscripcionId], null);
  const [forzando, setForzando] = useState(false);
  const a = apt.datos;

  return (
    <div className="tarjeta">
      <Aviso onReintentar={apt.recargar}>{apt.error}</Aviso>
      <Cargando activo={apt.cargando} />
      {a && (
        <>
          <div className={`veredicto ${a.apto ? "si" : "no"}`}>
            {a.apto ? "APTO" : "NO APTO"} para recibir el sacramento
            {a.aptitudForzada != null && <small> · decisión del coordinador{a.motivoForzado && `: ${a.motivoForzado}`}</small>}
          </div>
          {a.aptitudForzada != null && (
            <p className="tenue">El cálculo automático dice: {a.aptoCalculado ? "apto" : "no apto"}.</p>
          )}
          <ul className="condiciones">
            <Condicion ok={a.requisitosCompletos} titulo="Documentos obligatorios">
              {a.requisitosCompletos ? "Todos entregados" : `Falta: ${a.requisitosPendientes.join(", ")}`}
            </Condicion>
            <Condicion ok={a.pagosAlDia} titulo="Pagos obligatorios">
              {a.pagosAlDia ? "Al día" : `Saldo pendiente: ${dinero(a.saldoPendiente)}`}
            </Condicion>
            <Condicion ok={a.trabajosAprobados} titulo="Trabajos">
              Promedio {a.promedioTrabajos ?? "—"} (mínimo {a.notaMinima})
            </Condicion>
          </ul>
          <p>
            Faltas sin justificar: <Palotes n={a.faltas} alerta={a.alertaFaltas} />{" "}
            {a.alertaFaltas && <Insignia color="rojo">Alerta de faltas</Insignia>}
            <span className="tenue"> · la asistencia solo genera aviso, no impide ser apto</span>
          </p>
          {puedeForzar && <button className="btn-sec" onClick={() => setForzando(true)}>Cambiar resultado manualmente</button>}
          {forzando && (
            <FormForzar
              a={a}
              onCerrar={() => setForzando(false)}
              onGuardado={(r) => {
                setForzando(false);
                apt.setDatos(r);
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

export function Condicion({ ok, titulo, children }: { ok: boolean; titulo: string; children: React.ReactNode }) {
  return (
    <li className={ok ? "ok" : "falla"}>
      <span className="punto">{ok ? <Check size={14} strokeWidth={3.5} aria-hidden="true" /> : null}</span>
      <div><b>{titulo}</b><div className="tenue">{children}</div></div>
    </li>
  );
}

export function FormForzar({ a, onCerrar, onGuardado }: { a: Aptitud; onCerrar: () => void; onGuardado: (r: Aptitud) => void }) {
  const [valor, setValor] = useState<"auto" | "si" | "no">(a.aptitudForzada == null ? "auto" : a.aptitudForzada ? "si" : "no");
  const [motivo, setMotivo] = useState(a.motivoForzado ?? "");
  const { error, setError, ocupado, ejecutar } = useAccion();

  const guardar = () => {
    if (valor !== "auto" && !motivo.trim()) {
      setError("Indique el motivo de la decisión.");
      return;
    }
    let r: Aptitud;
    ejecutar(async () => {
      r = await api.put<Aptitud>(`/inscripciones/${a.inscripcionId}/aptitud`, {
        apto: valor === "auto" ? null : valor === "si",
        motivo: valor === "auto" ? null : nulo(motivo),
      });
    }).then((ok) => ok && onGuardado(r));
  };

  return (
    <Modal titulo={`Resultado de ${a.alumno}`} onCerrar={onCerrar}>
      <Formulario onGuardar={guardar} onCancelar={onCerrar} error={error} ocupado={ocupado}>
        <div className="columna-completa opciones">
          <label className="check"><input type="radio" checked={valor === "auto"} onChange={() => setValor("auto")} /> Usar el cálculo automático ({a.aptoCalculado ? "apto" : "no apto"})</label>
          <label className="check"><input type="radio" checked={valor === "si"} onChange={() => setValor("si")} /> Declarar APTO</label>
          <label className="check"><input type="radio" checked={valor === "no"} onChange={() => setValor("no")} /> Declarar NO APTO</label>
        </div>
        {valor !== "auto" && (
          <div className="columna-completa">
            <Campo etiqueta="Motivo"><input value={motivo} onChange={(e) => setMotivo(e.target.value)} required /></Campo>
          </div>
        )}
      </Formulario>
    </Modal>
  );
}
