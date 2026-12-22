import { useState } from "react";
import { useSearchParams } from "react-router";

/**
 * Filtro o selección de una lista, copiado en la dirección de la página: al volver de un formulario
 * (o con el botón Atrás) la lista queda como estaba.
 */
export function useFiltro<T extends string = string>(clave: string, inicial = "" as T) {
  const [params, setParams] = useSearchParams();
  const [valor, setValor] = useState<T>(() => (params.get(clave) as T | null) ?? inicial);
  const cambiar = (nuevo: T) => {
    setValor(nuevo);
    const p = new URLSearchParams(window.location.search);
    if (nuevo === inicial) p.delete(clave);
    else p.set(clave, nuevo);
    setParams(p, { replace: true });
  };
  return [valor, cambiar] as const;
}

/** Igual que useFiltro, para selectores que trabajan con el id de un registro. */
export function useFiltroId(clave: string) {
  const [valor, setValor] = useFiltro(clave);
  return [Number(valor) || ("" as const), (id: number | "") => setValor(String(id))] as const;
}
