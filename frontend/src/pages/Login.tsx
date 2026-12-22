import { useState } from "react";
import { useAuth } from "../auth";
import { Aviso, useAccion } from "../components/ui";
import { Simbolo } from "../components/camino";
import { Cruz } from "../components/Layout";
import foto from "../imagenes/parroquia.webp";
import fotoCelular from "../imagenes/parroquia-celular.webp";

const CAMINO = ["Bautismo", "Primera Comunión", "Confirmación", "Matrimonio"];

export default function Login() {
  const { ingresar } = useAuth();
  const [usuario, setUsuario] = useState("");
  const [clave, setClave] = useState("");
  const [visible, setVisible] = useState(false);
  const { error, ocupado, ejecutar } = useAccion();

  return (
    <div className="login">
      <picture className="login-foto">
        <source media="(max-width: 800px)" srcSet={fotoCelular} />
        <img src={foto} alt="" fetchPriority="high" />
      </picture>
      <ol className="login-camino" aria-label="Sacramentos">
        {CAMINO.map((s) => <li key={s}><Simbolo sacramento={s} grande /><span>{s}</span></li>)}
      </ol>
      <form
        className="login-caja"
        onSubmit={(e) => {
          e.preventDefault();
          ejecutar(() => ingresar(usuario.trim(), clave));
        }}
      >
        <div className="marca"><Cruz /> Catequesis 2027</div>
        <div>
          <h1>Ingresar</h1>
          <p className="tenue">Use el usuario que le dio la parroquia.</p>
        </div>
        <label className="campo">
          <span>Usuario</span>
          <input value={usuario} onChange={(e) => setUsuario(e.target.value)} autoFocus autoComplete="username" autoCapitalize="none" required />
        </label>
        <div className="campo">
          <label htmlFor="clave">Clave</label>
          <div className="campo-clave">
            <input id="clave" type={visible ? "text" : "password"} value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="current-password" required />
            <button type="button" className="btn-plano" aria-controls="clave" onClick={() => setVisible((v) => !v)}>{visible ? "Ocultar" : "Mostrar"}</button>
          </div>
        </div>
        <Aviso>{error && (error.startsWith("Error 401") ? "Usuario o clave incorrectos" : error)}</Aviso>
        <button type="submit" disabled={ocupado}>{ocupado ? "Ingresando…" : "Ingresar"}</button>
      </form>
    </div>
  );
}
