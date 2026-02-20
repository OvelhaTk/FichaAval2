// ============================================
// PAGINA DE LOGIN - LIGHT & DARK MODE
// ============================================

import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import toast from "react-hot-toast";
import { FiUser, FiLock, FiLogIn, FiEye, FiEyeOff, FiAlertCircle, FiSun, FiMoon } from "react-icons/fi";

function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { login } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!username.trim() || !password.trim()) {
      setError("Informe usuario e senha.");
      return;
    }

    setLoading(true);
    try {
      const result = await login(username.trim(), password);
      if (result.success) {
        toast.success("Bem-vindo, " + (result.data?.user?.fullName?.split(" ")[0] || "Usuario") + "!");
        navigate("/dashboard");
      } else {
        setError(result.message);
        toast.error(result.message);
      }
    } catch (err) {
      setError("Erro ao conectar com o servidor.");
      toast.error("Erro ao conectar com o servidor.");
    }
    setLoading(false);
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4 transition-colors duration-300"
      style={{ backgroundColor: isDark ? "#0F172A" : "#F3F4F6" }}
    >
      {/* Toggle Dark/Light no canto */}
      <button
        onClick={toggleTheme}
        className="fixed top-4 right-4 p-3 rounded-full shadow-lg transition-all duration-200 z-50"
        style={{
          backgroundColor: "var(--bg-card)",
          border: "1px solid var(--border-color)",
          color: "var(--text-secondary)",
        }}
        title={isDark ? "Modo claro" : "Modo escuro"}
      >
        {isDark ? <FiSun size={20} className="text-yellow-400" /> : <FiMoon size={20} />}
      </button>

      <div className="w-full max-w-md">
        <div
          className="rounded-2xl shadow-xl overflow-hidden transition-all duration-300"
          style={{
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border-color)",
          }}
        >
          {/* Header */}
          <div
            className="px-8 py-10 text-center"
            style={{
              background: `linear-gradient(135deg, var(--color-primary), var(--color-secondary))`,
            }}
          >
            <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <ClipboardIcon size={32} />
            </div>
            <h1 className="text-2xl font-bold text-white">
              Avaliacao de Fornecedores
            </h1>
            <p className="text-white/70 text-sm mt-2">
              Acesse sua conta para continuar
            </p>
          </div>

          {/* Formulario */}
          <form onSubmit={handleSubmit} className="px-8 py-8 space-y-5">
            {error && (
              <div className="flex items-center gap-3 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-300 text-sm animate-slide-down">
                <FiAlertCircle size={18} className="flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="label-field">Usuario</label>
              <div className="relative">
                <FiUser className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--text-muted)" }} size={18} />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="input-field pl-10"
                  placeholder="Seu nome de usuario"
                  autoFocus
                  autoComplete="username"
                  disabled={loading}
                />
              </div>
            </div>

            <div>
              <label className="label-field">Senha</label>
              <div className="relative">
                <FiLock className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--text-muted)" }} size={18} />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field pl-10 pr-10"
                  placeholder="Sua senha"
                  autoComplete="current-password"
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                  tabIndex={-1}
                >
                  {showPassword ? <FiEyeOff size={18} /> : <FiEye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full flex items-center justify-center gap-2 py-3 text-base"
            >
              {loading ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Entrando...
                </>
              ) : (
                <>
                  <FiLogIn size={18} />
                  Entrar
                </>
              )}
            </button>
          </form>

          {/* Rodape */}
          <div
            className="px-8 py-4 text-center"
            style={{
              borderTop: "1px solid var(--border-color)",
              backgroundColor: isDark ? "var(--bg-primary)" : "#F9FAFB",
            }}
          >
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Sistema de Avaliacao de Fornecedores v1.0
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function ClipboardIcon({ size }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      className="text-white">
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
      <path d="M9 14l2 2 4-4" />
    </svg>
  );
}

export default LoginPage;