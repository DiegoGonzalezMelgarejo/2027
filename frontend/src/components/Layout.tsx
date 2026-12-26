import { Suspense, useEffect, useRef, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import {
  BadgeCheck, CalendarCheck, CalendarRange, Church, ClipboardList, FileCheck2, HandHeart, House, KeyRound, LogOut, Menu,
  NotebookPen, Receipt, Shapes, UserRound, Users, Wallet, type LucideIcon,
} from "lucide-react";
import { useAuth } from "../auth";
import { usePeriodo } from "../periodo";
import type { Rol } from "../types";
import { confirmarDescartar, useProtegerSalida } from "../cambios";
import { precargar } from "../rutas";
import { LimiteError } from "./LimiteError";
import { Cargando, titulo } from "./ui";

interface Enlace {
  a: string;
  texto: string;
  /** Nombre breve para la barra inferior del celular. */
  corto?: string;
  Icono: LucideIcon;
  roles: Rol[];
}

const C: Rol = "COORDINADOR", S: Rol = "SECRETARIA", K: Rol = "CATEQUISTA";

export const MENU: { seccion: string | null; enlaces: Enlace[] }[] = [
  {
    seccion: null,
    enlaces: [{ a: "/", texto: "Inicio", Icono: House, roles: [C, S, K] }],
  },
  {
    // En el orden en que se atiende a una familia nueva.
    seccion: "Inscripción y pagos",
    enlaces: [
      { a: "/familias", texto: "Familias", Icono: Users, roles: [C, S] },
      { a: "/alumnos", texto: "Alumnos", Icono: UserRound, roles: [C, S] },
      { a: "/inscripciones", texto: "Inscripciones", Icono: ClipboardList, roles: [C, S] },
      { a: "/pagos", texto: "Pagos", Icono: Wallet, roles: [C, S] },
    ],
  },
  {
    seccion: "Catequesis",
    enlaces: [
      { a: "/grupos", texto: "Mi grupo", Icono: Shapes, roles: [K] },
      { a: "/asistencia", texto: "Asistencia", Icono: CalendarCheck, roles: [C, K] },
      { a: "/trabajos", texto: "Trabajos y notas", corto: "Notas", Icono: NotebookPen, roles: [C, K] },
      { a: "/aptitud", texto: "Estado de apto", corto: "Aptos", Icono: BadgeCheck, roles: [C, S, K] },
      { a: "/grupos", texto: "Grupos", Icono: Shapes, roles: [C] },
      { a: "/catequistas", texto: "Catequistas", Icono: HandHeart, roles: [C] },
    ],
  },
  {
    seccion: "Configuración",
    enlaces: [
      { a: "/periodos", texto: "Periodos", Icono: CalendarRange, roles: [C] },
      { a: "/sacramentos", texto: "Sacramentos", Icono: Church, roles: [C] },
      { a: "/requisitos", texto: "Documentos a pedir", Icono: FileCheck2, roles: [C] },
      { a: "/conceptos", texto: "Cobros y cuotas", Icono: Receipt, roles: [C] },
      { a: "/usuarios", texto: "Usuarios", Icono: KeyRound, roles: [C] },
    ],
  },
];

export default function Layout() {
  const { sesion, salir } = useAuth();
  const { periodos, periodo, elegir } = usePeriodo();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const { pathname } = useLocation();
  const contenido = useRef<HTMLElement>(null);
  const anterior = useRef(pathname);
  useProtegerSalida();

  // Con pocas pantallas (el catequista), en el celular van en una barra al alcance del pulgar.
  const propios = MENU.flatMap((g) => g.enlaces).filter((e) => sesion && e.roles.includes(sesion.rol));
  const barraInferior = propios.length <= 5;
  // Una lista corta se lee de un vistazo: no necesita secciones.
  const conSecciones = propios.length > 6;

  // Al cambiar de pantalla: título de la pestaña, arriba del todo y foco en el contenido.
  useEffect(() => {
    const enlace = propios.find((e) => e.a !== "/" && pathname.startsWith(e.a));
    document.title = enlace ? `${enlace.texto} · Catequesis` : "Catequesis 2027";
    if (anterior.current === pathname) return;
    anterior.current = pathname;
    window.scrollTo(0, 0);
    // Un formulario ya puso el foco en su primer campo.
    if (!contenido.current?.contains(document.activeElement)) contenido.current?.focus({ preventScroll: true });
  }, [pathname]);
  if (!sesion) return null;

  return (
    <div className={`app ${barraInferior ? "con-barra-inferior" : ""}`}>
      <a className="saltar" href="#contenido" onClick={(e) => { e.preventDefault(); contenido.current?.focus(); }}>Ir al contenido</a>
      <aside className={`lateral ${conSecciones ? "" : "sin-secciones"} ${menuAbierto ? "abierto" : ""}`} onClick={() => setMenuAbierto(false)}>
        <div className="marca"><Cruz /> <span>Catequesis</span></div>
        {MENU.map((g) => {
          const visibles = g.enlaces.filter((e) => e.roles.includes(sesion.rol));
          if (visibles.length === 0) return null;
          return (
            <nav key={g.enlaces[0].a}>
              {g.seccion && conSecciones ? <div className="seccion">{g.seccion}</div> : null}
              {visibles.map((e) => (
                <NavLink key={e.a} to={e.a} end={e.a === "/"} onMouseEnter={() => precargar(e.a)} onFocus={() => precargar(e.a)}>
                  <e.Icono size={20} strokeWidth={1.5} aria-hidden="true" />{e.texto}
                </NavLink>
              ))}
            </nav>
          );
        })}
      </aside>
      {menuAbierto ? <div className="velo" onClick={() => setMenuAbierto(false)} /> : null}
      <div className="principal">
        <header className="barra">
          <button className="btn-icono hamburguesa" onClick={() => setMenuAbierto((v) => !v)} aria-label="Menú" aria-expanded={menuAbierto}><Menu size={22} aria-hidden="true" /></button>
          <label className="periodo-actual">
            <span>Periodo</span>
            <select value={periodo?.id ?? ""} onChange={(e) => confirmarDescartar() && elegir(Number(e.target.value))}>
              {periodos.length === 0 && <option value="">Sin periodos</option>}
              {periodos.map((p) => (
                <option key={p.id} value={p.id}>{p.nombre} ({titulo(p.estado)})</option>
              ))}
            </select>
          </label>
          <div className="usuario">
            <span className="quien"><b>{sesion.nombre}</b><small>{titulo(sesion.rol)}</small></span>
            <button className="btn-plano" onClick={() => confirmarDescartar() && salir()}><LogOut size={17} aria-hidden="true" />Salir</button>
          </div>
        </header>
        {periodo?.estado === "CERRADO" && (
          <div className="aviso aviso-info franja">Este periodo está cerrado: solo se puede consultar.</div>
        )}
        <main className="contenido" id="contenido" ref={contenido} tabIndex={-1}>
          <LimiteError key={pathname}>
            <Suspense fallback={<Cargando activo />}>
              <Outlet />
            </Suspense>
          </LimiteError>
        </main>
      </div>
      {barraInferior ? (
        <nav className="barra-inferior" aria-label="Principal">
          {propios.map((e) => (
            <NavLink key={e.a} to={e.a} end={e.a === "/"}>
              <e.Icono size={22} strokeWidth={1.5} aria-hidden="true" />{e.corto ?? e.texto}
            </NavLink>
          ))}
        </nav>
      ) : null}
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
