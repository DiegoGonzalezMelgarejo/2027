import { cloneElement, isValidElement, useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";

// Piezas de interfaz compartidas por todas las pantallas.

/** Carga datos de la API y expone recargar(); vuelve a cargar cuando cambian las dependencias. */
export function useCargar<T>(fn: () => Promise<T>, deps: unknown[], inicial: T) {
  const [datos, setDatos] = useState<T>(inicial);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const turno = useRef(0);

  const recargar = useCallback(async () => {
    const mio = ++turno.current;
    setCargando(true);
    setError(null);
    try {
      const d = await fnRef.current();
      if (mio === turno.current) setDatos(d);
    } catch (e) {
      if (mio === turno.current) setError((e as Error).message);
    } finally {
      if (mio === turno.current) setCargando(false);
    }
  }, []);

  useEffect(() => {
    recargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { datos, setDatos, cargando, error, recargar };
}

/** Ejecuta una acción mostrando su error; devuelve true si salió bien. */
export function useAccion() {
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const ejecutar = useCallback(async (fn: () => Promise<unknown>) => {
    setError(null);
    setOcupado(true);
    try {
      await fn();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setOcupado(false);
    }
  }, []);
  return { error, setError, ocupado, ejecutar };
}

export function Aviso({ tipo = "error", children, onReintentar }: {
  tipo?: "error" | "info" | "ok" | "alerta";
  children: ReactNode;
  /** Para errores de carga: muestra un botón que vuelve a pedir los datos. */
  onReintentar?: () => void;
}) {
  if (!children) return null;
  return <div className={`aviso aviso-${tipo}`} role={tipo === "error" ? "alert" : "status"}>
      {children}
      {onReintentar ? <button className="btn-sec" onClick={onReintentar}>Reintentar</button> : null}
    </div>;
}

export function Cargando({ activo }: { activo: boolean }) {
  if (!activo) return null;
  return (
    <div className="esqueleto" role="status">
      <span className="solo-lector">Cargando…</span>
      <i /><i /><i />
    </div>
  );
}

export function Vacio({ children }: { children: ReactNode }) {
  return <p className="vacio">{children}</p>;
}

export function Insignia({ color, children }: { color: "verde" | "rojo" | "ambar" | "gris" | "azul"; children: ReactNode }) {
  return <span className={`insignia insignia-${color}`}>{children}</span>;
}

/** Barra de avance: cuánto va de un total. El dato se lee en el texto que la acompaña. */
export function Avance({ parte, total }: { parte: number; total: number }) {
  const fraccion = total > 0 ? Math.min(1, parte / total) : 0;
  return <span className="avance" aria-hidden="true"><i style={{ transform: `scaleX(${fraccion})` }} /></span>;
}

export function Encabezado({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="encabezado">
      <h1>{titulo}</h1>
      <div className="acciones">{children}</div>
    </div>
  );
}

export function Campo({ etiqueta, children, ayuda }: { etiqueta: string; children: ReactNode; ayuda?: string }) {
  const id = useId();
  // Si el contenido es un solo control (input, select o un selector propio que reciba id),
  // la etiqueta se asocia a él por id: así los lectores de pantalla lo anuncian bien.
  const control = isValidElement<{ id?: string }>(children) && children.type !== "div" && children.type !== "span";
  return (
    <div className="campo">
      {control ? <label htmlFor={children.props.id ?? id}>{etiqueta}</label> : <span>{etiqueta}</span>}
      {control ? cloneElement(children, { id: children.props.id ?? id }) : children}
      {ayuda && <small>{ayuda}</small>}
    </div>
  );
}

// --------------------------------------------------------------- formatos

const moneda = new Intl.NumberFormat("es", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const dinero = (n: number | null | undefined) => (n == null ? "—" : `$\u00a0${moneda.format(n)}`);

export function fecha(iso: string | null | undefined) {
  if (!iso) return "—";
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

/** Con el día de la semana, que es como se recuerda un encuentro: "Sábado 18 de julio", o "Sáb 18 jul" si es corta. */
export function fechaConDia(iso: string, corta = false) {
  const [a, m, d] = iso.split("-").map(Number);
  const f = new Date(a, m - 1, d);
  const parte = (o: Intl.DateTimeFormatOptions) => f.toLocaleDateString("es", o).replace(".", "");
  const dia = parte({ weekday: corta ? "short" : "long" });
  const mes = parte({ month: corta ? "short" : "long" });
  const texto = corta ? `${dia} ${d} ${mes}` : `${dia} ${d} de ${mes}`;
  const anio = a === new Date().getFullYear() ? "" : corta ? ` ${a}` : ` de ${a}`;
  return texto.charAt(0).toUpperCase() + texto.slice(1) + anio;
}

export const hoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Convierte "" en null para enviar campos opcionales a la API. */
export const nulo = (s: string) => (s.trim() === "" ? null : s.trim());

export const numONulo = (s: string) => (s.trim() === "" ? null : Number(s));

export const titulo = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, " ");
