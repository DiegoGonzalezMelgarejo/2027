import { lazy, type ComponentType } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router";
import { useAuth } from "./auth";
import { PeriodoProvider, usePeriodo } from "./periodo";
import type { Rol } from "./types";
import Layout from "./components/Layout";
import { Cargando } from "./components/ui";
import Login from "./pages/Login";
import Inicio from "./pages/Inicio";
import { pantallas } from "./rutas";

/** Pantalla que vive en el mismo archivo que otra: se descarga con ella. */
function parte<M, K extends keyof M>(cargar: () => Promise<M>, nombre: K) {
  return lazy(() => cargar().then((m) => ({ default: m[nombre] as ComponentType })));
}
const estadoCuenta = () => import("./components/PanelEstadoCuenta");
const panelAptitud = () => import("./components/PanelAptitud");

const Inscripciones = lazy(pantallas.inscripciones);
const DetalleInscripcion = parte(pantallas.inscripciones, "DetalleInscripcion");
const FormInscripcion = parte(pantallas.inscripciones, "FormInscripcion");
const RetirarInscripcion = parte(pantallas.inscripciones, "RetirarInscripcion");
const Asistencia = lazy(pantallas.asistencia);
const FormSesion = parte(pantallas.asistencia, "FormSesion");
const EditarSesion = parte(pantallas.asistencia, "EditarSesion");
const Trabajos = lazy(pantallas.trabajos);
const FormTrabajo = parte(pantallas.trabajos, "FormTrabajo");
const EditarTrabajo = parte(pantallas.trabajos, "EditarTrabajo");
const Pagos = lazy(pantallas.pagos);
const RegistrarPago = parte(estadoCuenta, "RegistrarPago");
const DarDescuento = parte(estadoCuenta, "DarDescuento");
const Aptitud = lazy(pantallas.aptitud);
const CambiarResultado = parte(panelAptitud, "CambiarResultado");
const Alumnos = lazy(pantallas.alumnos);
const FichaAlumno = parte(pantallas.alumnos, "FichaAlumno");
const FormAlumno = parte(pantallas.alumnos, "FormAlumno");
const EditarAlumno = parte(pantallas.alumnos, "EditarAlumno");
const EditarFicha = parte(() => import("./components/FichasSacramento"), "EditarFicha");
const Familias = lazy(pantallas.familias);
const FichaFamilia = parte(pantallas.familias, "FichaFamilia");
const FormFamilia = parte(pantallas.familias, "FormFamilia");
const EditarFamilia = parte(pantallas.familias, "EditarFamilia");
const NuevoAlumnoDeFamilia = parte(pantallas.familias, "NuevoAlumnoDeFamilia");
const FormRepresentante = parte(pantallas.familias, "FormRepresentante");
const EditarRepresentante = parte(pantallas.familias, "EditarRepresentante");
const FormPrecio = parte(pantallas.familias, "FormPrecio");
const Catequistas = lazy(pantallas.catequistas);
const DetalleCatequista = lazy(pantallas.detalleCatequista);
const FormCatequista = parte(pantallas.catequistas, "FormCatequista");
const EditarCatequista = parte(pantallas.catequistas, "EditarCatequista");
const Usuarios = lazy(pantallas.usuarios);
const NuevoUsuario = parte(pantallas.usuarios, "NuevoUsuario");
const Periodos = lazy(pantallas.periodos);
const DetallePeriodo = lazy(pantallas.detallePeriodo);
const FormPeriodo = parte(pantallas.periodos, "FormPeriodo");
const Sacramentos = lazy(pantallas.sacramentos);
const FormSacramento = parte(pantallas.sacramentos, "FormSacramento");
const Grupos = lazy(pantallas.grupos);
const DetalleGrupo = lazy(pantallas.detalleGrupo);
const FormGrupo = parte(pantallas.grupos, "FormGrupo");
const EditarGrupo = parte(pantallas.grupos, "EditarGrupo");
const AsignarCatequista = parte(pantallas.grupos, "AsignarCatequista");
const Requisitos = lazy(pantallas.requisitos);
const AgregarRequisito = parte(pantallas.requisitos, "AgregarRequisito");
const FormRequisito = parte(pantallas.requisitos, "FormRequisito");
const EditarRequisito = parte(pantallas.requisitos, "EditarRequisito");
const Conceptos = lazy(pantallas.conceptos);
const FormConcepto = parte(pantallas.conceptos, "FormConcepto");

const C: Rol = "COORDINADOR", S: Rol = "SECRETARIA", K: Rol = "CATEQUISTA";

/** Muestra las pantallas solo a los roles indicados; el resto vuelve al inicio. */
function Solo({ roles }: { roles: Rol[] }) {
  const { puede } = useAuth();
  return puede(...roles) ? <Outlet /> : <Navigate to="/" replace />;
}

/** Los formularios esperan el catálogo de periodos y empiezan de nuevo si se cambia de periodo. */
function Formularios() {
  const { periodo, listo } = usePeriodo();
  return listo ? <Outlet key={periodo?.id} /> : <Cargando activo />;
}

export default function App() {
  const { sesion } = useAuth();
  if (!sesion) {
    return (
      <Routes>
        <Route path="*" element={<Login />} />
      </Routes>
    );
  }
  return (
    <PeriodoProvider key={sesion.usuario}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Inicio />} />
          <Route path="aptitud" element={<Aptitud />} />

          <Route element={<Solo roles={[C, S]} />}>
            <Route path="inscripciones" element={<Inscripciones />} />
            <Route path="inscripciones/:id" element={<DetalleInscripcion />} />
            <Route path="pagos" element={<Pagos />} />
            <Route path="alumnos" element={<Alumnos />} />
            <Route path="alumnos/:id" element={<FichaAlumno />} />
            <Route path="familias" element={<Familias />} />
            <Route path="familias/:id" element={<FichaFamilia />} />
            <Route element={<Formularios />}>
              <Route path="inscripciones/nueva" element={<FormInscripcion />} />
              <Route path="inscripciones/:id/retirar" element={<RetirarInscripcion />} />
              <Route path="pagos/:inscripcionId/cuotas/:cargoId" element={<RegistrarPago />} />
              <Route path="alumnos/nuevo" element={<FormAlumno />} />
              <Route path="alumnos/:id/editar" element={<EditarAlumno />} />
              <Route path="alumnos/:id/fichas/:sacramentoId" element={<EditarFicha />} />
              <Route path="familias/nueva" element={<FormFamilia />} />
              <Route path="familias/:id/editar" element={<EditarFamilia />} />
              <Route path="familias/:id/alumnos/nuevo" element={<NuevoAlumnoDeFamilia />} />
              <Route path="familias/:id/representantes/nuevo" element={<FormRepresentante />} />
              <Route path="familias/:id/representantes/:representanteId/editar" element={<EditarRepresentante />} />
            </Route>
          </Route>

          <Route element={<Solo roles={[C, K]} />}>
            <Route path="asistencia" element={<Asistencia />} />
            <Route path="trabajos" element={<Trabajos />} />
            <Route path="grupos/:id" element={<DetalleGrupo />} />
            <Route element={<Formularios />}>
              <Route path="asistencia/sesiones/nueva" element={<FormSesion />} />
              <Route path="asistencia/sesiones/:id/editar" element={<EditarSesion />} />
              <Route path="trabajos/nuevo" element={<FormTrabajo />} />
              <Route path="trabajos/:id/editar" element={<EditarTrabajo />} />
            </Route>
          </Route>

          <Route element={<Solo roles={[C]} />}>
            <Route path="catequistas" element={<Catequistas />} />
            <Route path="catequistas/:id" element={<DetalleCatequista />} />
            <Route path="usuarios" element={<Usuarios />} />
            <Route path="periodos" element={<Periodos />} />
            <Route path="periodos/:id" element={<DetallePeriodo />} />
            <Route path="sacramentos" element={<Sacramentos />} />
            <Route path="grupos" element={<Grupos />} />
            <Route path="requisitos" element={<Requisitos />} />
            <Route path="conceptos" element={<Conceptos />} />
            <Route element={<Formularios />}>
              <Route path="pagos/:inscripcionId/descuentos/:conceptoId" element={<DarDescuento />} />
              <Route path="aptitud/:inscripcionId/cambiar" element={<CambiarResultado />} />
              <Route path="familias/:id/precios-especiales/nuevo" element={<FormPrecio />} />
              <Route path="catequistas/nuevo" element={<FormCatequista />} />
              <Route path="catequistas/:id/editar" element={<EditarCatequista />} />
              <Route path="usuarios/nuevo" element={<NuevoUsuario />} />
              <Route path="periodos/nuevo" element={<FormPeriodo />} />
              <Route path="periodos/:id/editar" element={<FormPeriodo />} />
              <Route path="sacramentos/nuevo" element={<FormSacramento />} />
              <Route path="sacramentos/:id/editar" element={<FormSacramento />} />
              <Route path="grupos/nuevo" element={<FormGrupo />} />
              <Route path="grupos/:id/editar" element={<EditarGrupo />} />
              <Route path="grupos/:id/catequistas/nuevo" element={<AsignarCatequista />} />
              <Route path="requisitos/agregar" element={<AgregarRequisito />} />
              <Route path="requisitos/documentos/nuevo" element={<FormRequisito />} />
              <Route path="requisitos/documentos/:id/editar" element={<EditarRequisito />} />
              <Route path="conceptos/nuevo" element={<FormConcepto />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </PeriodoProvider>
  );
}
