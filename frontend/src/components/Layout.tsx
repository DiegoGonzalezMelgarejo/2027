import { useState } from "react";
import { NavLink, Outlet } from "react-router";
import { useAuth } from "../auth";
import { usePeriodo } from "../periodo";
import type { Rol } from "../types";
import { titulo } from "./ui";

interface Enlace {
  a: string;
  texto: string;
  roles: Rol[];
}

const C: Rol = "COORDINADOR", S: Rol = "SECRETARIA", K: Rol = "CATEQUISTA";

export const MENU: { seccion: string; enlaces: Enlace[] }[] = [
  {
    seccion: "Periodo",
    enlaces: [
      { a: "/", texto: "Inicio", roles: [C, S, K] },
      { a: "/inscripciones", texto: "Inscripciones", roles: [C, S] },
      { a: "/asistencia", texto: "Asistencia", roles: [C, K] },
      { a: "/trabajos", texto: "Trabajos y notas", roles: [C, K] },
      { a: "/pagos", texto: "Pagos", roles: [C, S] },
      { a: "/aptitud", texto: "Estado de apto", roles: [C, S, K] },
    ],
  },
  {
    seccion: "Personas",
    enlaces: [
      { a: "/alumnos", texto: "Alumnos", roles: [C, S] },
      { a: "/familias", texto: "Familias", roles: [C, S] },
      { a: "/catequistas", texto: "Catequistas", roles: [C] },
      { a: "/usuarios", texto: "Usuarios", roles: [C] },
    ],
  },
  {
    seccion: "Configuración",
    enlaces: [
      { a: "/periodos", texto: "Periodos", roles: [C] },
      { a: "/sacramentos", texto: "Sacramentos", roles: [C] },
      { a: "/grupos", texto: "Grupos", roles: [C] },
      { a: "/requisitos", texto: "Requisitos", roles: [C] },
      { a: "/conceptos", texto: "Conceptos de pago", roles: [C] },
    ],
  },
];

export default function Layout() {
  const { sesion, salir } = useAuth();
  const { periodos, periodo, elegir } = usePeriodo();
  const [menuAbierto, setMenuAbierto] = useState(false);
  if (!sesion) return null;

  return (
    <div className="app">
      <aside className={`lateral ${menuAbierto ? "abierto" : ""}`} onClick={() => setMenuAbierto(false)}>
        <div className="marca"><Cruz /> Catequesis</div>
        {MENU.map((g) => {
          const visibles = g.enlaces.filter((e) => e.roles.includes(sesion.rol));
          if (visibles.length === 0) return null;
          return (
            <nav key={g.seccion}>
              <div className="seccion">{g.seccion}</div>
              {visibles.map((e) => (
                <NavLink key={e.a} to={e.a} end={e.a === "/"}>{e.texto}</NavLink>
              ))}
            </nav>
          );
        })}
      </aside>
      <div className="principal">
        <header className="barra">
          <button className="btn-icono hamburguesa" onClick={() => setMenuAbierto((v) => !v)} aria-label="Menú">☰</button>
          <label className="periodo-actual">
            <span>Periodo</span>
            <select value={periodo?.id ?? ""} onChange={(e) => elegir(Number(e.target.value))}>
              {periodos.length === 0 && <option value="">Sin periodos</option>}
              {periodos.map((p) => (
                <option key={p.id} value={p.id}>{p.nombre} ({titulo(p.estado)})</option>
              ))}
            </select>
          </label>
          <div className="usuario">
            <span>{sesion.nombre} · <small>{titulo(sesion.rol)}</small></span>
            <button className="btn-sec" onClick={salir}>Salir</button>
          </div>
        </header>
        {periodo?.estado === "CERRADO" && (
          <div className="aviso aviso-info franja">Este periodo está cerrado: solo se puede consultar.</div>
        )}
        <main className="contenido">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function Cruz() {
  return (
    <svg className="cruz" viewBox="0 0 12 16" aria-hidden="true">
      <path d="M5 0h2v4h4v2H7v10H5V6H1V4h4z" fill="currentColor" />
    </svg>
  );
}
