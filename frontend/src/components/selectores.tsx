import { useEffect } from "react";
import { api } from "../api";
import { usePeriodo } from "../periodo";
import type { Grupo } from "../types";
import { useCargar } from "./ui";

/** Grupos del periodo elegido. Para un catequista la API devuelve solo los suyos. */
export function useGrupos() {
  const { periodo } = usePeriodo();
  return useCargar<Grupo[]>(
    () => (periodo ? api.get<Grupo[]>("/grupos", { periodoId: periodo.id }) : Promise.resolve([])),
    [periodo?.id],
    [],
  );
}

export function SelectorSacramento({ id, valor, onCambio, todos = true }: {
  id?: string;
  valor: number | "";
  onCambio: (id: number | "") => void;
  todos?: boolean;
}) {
  const { sacramentos } = usePeriodo();
  return (
    <select id={id} value={valor} onChange={(e) => onCambio(e.target.value ? Number(e.target.value) : "")}>
      <option value="">{todos ? "Todos los sacramentos" : "Elija un sacramento"}</option>
      {sacramentos.filter((s) => s.activo).map((s) => (
        <option key={s.id} value={s.id}>{s.nombre}</option>
      ))}
    </select>
  );
}

/**
 * Lista de grupos. Con `autoElegir`, si no hay grupo elegido se toma el primero
 * (útil para el catequista, que normalmente tiene uno solo).
 */
export function SelectorGrupo({ id, grupos, valor, onCambio, sacramentoId, textoVacio = "Todos los grupos", autoElegir }: {
  id?: string;
  grupos: Grupo[];
  valor: number | "";
  onCambio: (id: number | "") => void;
  sacramentoId?: number | "";
  textoVacio?: string;
  autoElegir?: boolean;
}) {
  const lista = sacramentoId ? grupos.filter((g) => g.sacramentoId === sacramentoId) : grupos;
  useEffect(() => {
    if (autoElegir && valor === "" && lista.length > 0) onCambio(lista[0].id);
    if (valor !== "" && grupos.length > 0 && !grupos.some((g) => g.id === valor)) onCambio("");
  }, [autoElegir, valor, lista, grupos, onCambio]);
  return (
    <select id={id} value={valor} onChange={(e) => onCambio(e.target.value ? Number(e.target.value) : "")}>
      {!autoElegir && <option value="">{textoVacio}</option>}
      {autoElegir && lista.length === 0 && <option value="">Sin grupos</option>}
      {lista.map((g) => (
        <option key={g.id} value={g.id}>{g.sacramento} · {g.nombre}</option>
      ))}
    </select>
  );
}
