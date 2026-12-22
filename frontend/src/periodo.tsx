import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "./api";
import type { Periodo, Sacramento } from "./types";

// Periodo de trabajo elegido en la barra superior y catálogos que usan casi todas las pantallas.

interface PeriodoCtx {
  periodos: Periodo[];
  sacramentos: Sacramento[];
  periodo: Periodo | null;
  elegir: (id: number) => void;
  recargar: () => Promise<void>;
  /** false mientras se cargan por primera vez los periodos y sacramentos. */
  listo: boolean;
}

const Ctx = createContext<PeriodoCtx | null>(null);
const CLAVE = "catequesis.periodo";

export function PeriodoProvider({ children }: { children: ReactNode }) {
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [sacramentos, setSacramentos] = useState<Sacramento[]>([]);
  const [id, setId] = useState<number | null>(() => Number(localStorage.getItem(CLAVE)) || null);

  const [listo, setListo] = useState(false);

  const recargar = useCallback(async () => {
    const [p, s] = await Promise.all([api.get<Periodo[]>("/periodos"), api.get<Sacramento[]>("/sacramentos")]);
    setPeriodos(p);
    setSacramentos(s);
  }, []);

  useEffect(() => {
    recargar().catch(() => {}).finally(() => setListo(true));
  }, [recargar]);

  const elegir = useCallback((nuevo: number) => {
    localStorage.setItem(CLAVE, String(nuevo));
    setId(nuevo);
  }, []);

  // Si no hay uno elegido, se toma el abierto más reciente (o el primero de la lista).
  const periodo = useMemo(
    () =>
      periodos.find((p) => p.id === id) ??
      periodos.find((p) => p.estado === "ABIERTO") ??
      periodos[0] ??
      null,
    [periodos, id],
  );

  const valor = useMemo(
    () => ({ periodos, sacramentos, periodo, elegir, recargar, listo }),
    [periodos, sacramentos, periodo, elegir, recargar, listo],
  );
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function usePeriodo() {
  const c = useContext(Ctx);
  if (!c) throw new Error("usePeriodo fuera de PeriodoProvider");
  return c;
}
