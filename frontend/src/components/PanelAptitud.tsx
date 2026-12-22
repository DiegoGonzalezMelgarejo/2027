import { useState } from "react";
import { Link, useParams } from "react-router";
import { Check } from "lucide-react";
import { api } from "../api";
import type { Aptitud } from "../types";
import { Palotes } from "./camino";
import { Esperar, Formulario, useVolver } from "./Formulario";
import { Aviso, Campo, Cargando, Insignia, dinero, nulo, useAccion, useCargar } from "./ui";

/** Las tres condiciones para ser apto, la alerta de faltas y la decisión manual del coordinador. */
export function PanelAptitud({ inscripcionId, puedeForzar }: { inscripcionId: number; puedeForzar: boolean }) {
  const apt = useCargar<Aptitud | null>(() => api.get<Aptitud>(`/inscripciones/${inscripcionId}/aptitud`), [inscripcionId], null);
  const a = apt.datos;

  return (
    <div className="tarjeta">
      <Aviso onReintentar={apt.recargar}>{apt.error}</Aviso>
      <Cargando activo={apt.cargando} />
      {a && (
        <>
          <div className={`veredicto ${a.apto ? "si" : "no"}`}>
            {a.apto ? "APTO" : "NO APTO"} para recibir {a.sacramento}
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
          {puedeForzar && <Link className="boton btn-sec" to={`/aptitud/${inscripcionId}/cambiar`}>Cambiar resultado manualmente</Link>}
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

export function CambiarResultado() {
  const { inscripcionId } = useParams();
  const apt = useCargar<Aptitud | null>(() => api.get<Aptitud>(`/inscripciones/${inscripcionId}/aptitud`), [inscripcionId], null);
  return <Esperar carga={apt}>{(a) => <FormForzar a={a} />}</Esperar>;
}

function FormForzar({ a }: { a: Aptitud }) {
  const { volver, terminar } = useVolver("/aptitud");
  const [valor, setValor] = useState<"auto" | "si" | "no">(a.aptitudForzada == null ? "auto" : a.aptitudForzada ? "si" : "no");
  const [motivo, setMotivo] = useState(a.motivoForzado ?? "");
  const { error, setError, ocupado, ejecutar } = useAccion();

  const guardar = () => {
    if (valor !== "auto" && !motivo.trim()) {
      setError("Indique el motivo de la decisión.");
      return;
    }
    ejecutar(() =>
      api.put(`/inscripciones/${a.inscripcionId}/aptitud`, {
        apto: valor === "auto" ? null : valor === "si",
        motivo: valor === "auto" ? null : nulo(motivo),
      }),
    ).then((ok) => ok && terminar());
  };

  return (
    <Formulario titulo={`Resultado de ${a.alumno} en ${a.sacramento}`} onGuardar={guardar} onVolver={volver} error={error} ocupado={ocupado}>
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
  );
}
