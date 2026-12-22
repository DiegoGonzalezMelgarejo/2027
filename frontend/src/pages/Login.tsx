import { useState } from "react";
import { useAuth } from "../auth";
import { Aviso, useAccion } from "../components/ui";
import { Simbolo } from "../components/camino";
import { Cruz } from "../components/Layout";

const CAMINO = ["Bautismo", "Primera Comunión", "Confirmación", "Matrimonio"];

export default function Login() {
  const { ingresar } = useAuth();
  const [usuario, setUsuario] = useState("");
  const [clave, setClave] = useState("");
  const { error, ocupado, ejecutar } = useAccion();

  return (
    <div className="login">
      <section className="login-portada">
        <div className="marca"><Cruz /> Catequesis 2027</div>
        <ol>
          {CAMINO.map((s) => <li key={s}><Simbolo sacramento={s} grande /><span>{s}</span></li>)}
        </ol>
      </section>
      <form
        className="login-caja"
        onSubmit={(e) => {
          e.preventDefault();
          ejecutar(() => ingresar(usuario.trim(), clave));
        }}
      >
        <div>
          <h1>Ingresar</h1>
          <p className="tenue">Use el usuario que le dio la parroquia.</p>
        </div>
        <label className="campo">
          <span>Usuario</span>
          <input value={usuario} onChange={(e) => setUsuario(e.target.value)} autoFocus autoComplete="username" autoCapitalize="none" required />
        </label>
        <label className="campo">
          <span>Clave</span>
          <input type="password" value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="current-password" required />
        </label>
        <Aviso>{error && (error.startsWith("Error 401") ? "Usuario o clave incorrectos" : error)}</Aviso>
        <button type="submit" disabled={ocupado}>{ocupado ? "Ingresando…" : "Ingresar"}</button>
      </form>
    </div>
  );
}
