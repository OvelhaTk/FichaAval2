// ============================================
// CONTEXTO DE AUTENTICACAO
// Gerencia login, logout, usuario e tenant.
// Aplica cores do tenant via CSS Variables.
// Disponivel em todo o app via useAuth().
// ============================================

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import api from "../api/axios";

const AuthContext = createContext(null);

// Gerar tons de cor a partir da cor primaria (hex)
function generateColorShades(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);

  const lighten = (r, g, b, factor) => {
    return [
      Math.round(r + (255 - r) * factor),
      Math.round(g + (255 - g) * factor),
      Math.round(b + (255 - b) * factor),
    ];
  };

  const darken = (r, g, b, factor) => {
    return [
      Math.round(r * (1 - factor)),
      Math.round(g * (1 - factor)),
      Math.round(b * (1 - factor)),
    ];
  };

  const toHex = (arr) => "#" + arr.map((v) => v.toString(16).padStart(2, "0")).join("");

  return {
    50: toHex(lighten(r, g, b, 0.95)),
    100: toHex(lighten(r, g, b, 0.88)),
    200: toHex(lighten(r, g, b, 0.75)),
    300: toHex(lighten(r, g, b, 0.6)),
    400: toHex(lighten(r, g, b, 0.4)),
    500: toHex(lighten(r, g, b, 0.2)),
    600: hex,
    700: toHex(darken(r, g, b, 0.15)),
    800: toHex(darken(r, g, b, 0.3)),
    900: toHex(darken(r, g, b, 0.45)),
  };
}

// Aplicar cores do tenant nas CSS Variables
function applyTenantColors(primaryColor, secondaryColor) {
  const root = document.documentElement;
  const shades = generateColorShades(primaryColor || "#1E40AF");

  root.style.setProperty("--color-primary", primaryColor || "#1E40AF");
  root.style.setProperty("--color-secondary", secondaryColor || "#1E3A5F");
  root.style.setProperty("--color-primary-50", shades[50]);
  root.style.setProperty("--color-primary-100", shades[100]);
  root.style.setProperty("--color-primary-200", shades[200]);
  root.style.setProperty("--color-primary-300", shades[300]);
  root.style.setProperty("--color-primary-400", shades[400]);
  root.style.setProperty("--color-primary-500", shades[500]);
  root.style.setProperty("--color-primary-600", shades[600]);
  root.style.setProperty("--color-primary-700", shades[700]);
  root.style.setProperty("--color-primary-800", shades[800]);
  root.style.setProperty("--color-primary-900", shades[900]);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [tenant, setTenant] = useState(null);
  const [loading, setLoading] = useState(true);

  // Carregar dados salvos ao iniciar
  useEffect(() => {
    const savedUser = localStorage.getItem("user");
    const savedTenant = localStorage.getItem("tenant");
    const savedToken = localStorage.getItem("accessToken");

    if (savedUser && savedToken) {
      try {
        const userData = JSON.parse(savedUser);
        const tenantData = savedTenant ? JSON.parse(savedTenant) : null;
        setUser(userData);
        setTenant(tenantData);

        if (tenantData) {
          applyTenantColors(tenantData.primaryColor, tenantData.secondaryColor);
        }
      } catch (e) {
        // Dados corrompidos, limpar
        localStorage.clear();
      }
    }
    setLoading(false);
  }, []);

  // LOGIN
  const login = useCallback(async (username, password) => {
    try {
      const response = await api.post("/auth/login", { username, password });
      const { data } = response.data;

      // Salvar tokens
      localStorage.setItem("accessToken", data.tokens.accessToken);
      localStorage.setItem("refreshToken", data.tokens.refreshToken);
      localStorage.setItem("user", JSON.stringify(data.user));
      localStorage.setItem("tenant", JSON.stringify(data.tenant));

      setUser(data.user);
      setTenant(data.tenant);

      // Aplicar cores do tenant
      if (data.tenant) {
        applyTenantColors(data.tenant.primaryColor, data.tenant.secondaryColor);
      }

      return { success: true, data: data };
    } catch (error) {
      const message = error.response?.data?.message || "Erro ao fazer login.";
      return { success: false, message };
    }
  }, []);

  // LOGOUT
  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch (e) {
      // Ignorar erro no logout
    }
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    localStorage.removeItem("user");
    localStorage.removeItem("tenant");
    setUser(null);
    setTenant(null);
    // Resetar cores para padrao
    applyTenantColors("#1E40AF", "#1E3A5F");
  }, []);

  // VERIFICAR SESSAO
  const checkSession = useCallback(async () => {
    try {
      const response = await api.get("/auth/me");
      return response.data?.success || false;
    } catch {
      return false;
    }
  }, []);

  // TROCAR SENHA
  const changePassword = useCallback(async (currentPassword, newPassword, confirmPassword) => {
    try {
      const response = await api.put("/auth/password", {
        currentPassword,
        newPassword,
        confirmPassword,
      });
      return { success: true, message: response.data.message };
    } catch (error) {
      return { success: false, message: error.response?.data?.message || "Erro ao trocar senha." };
    }
  }, []);

  // ATUALIZAR TENANT (quando Admin muda cores/logo)
  const updateTenantData = useCallback((newTenantData) => {
    setTenant(newTenantData);
    localStorage.setItem("tenant", JSON.stringify(newTenantData));
    if (newTenantData) {
      applyTenantColors(newTenantData.primaryColor, newTenantData.secondaryColor);
    }
  }, []);

  // HELPERS
  const isAuthenticated = !!user && !!localStorage.getItem("accessToken");
  const isAdmin = user?.role === "ADMIN";
  const isSupplies = user?.role === "SUPPLIES" || isAdmin;
  const isPurchasing = user?.role === "PURCHASING" || isAdmin;
  const isFinance = user?.role === "FINANCE" || isAdmin;

  const value = {
    user,
    tenant,
    loading,
    login,
    logout,
    checkSession,
    changePassword,
    updateTenantData,
    isAuthenticated,
    isAdmin,
    isSupplies,
    isPurchasing,
    isFinance,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth deve ser usado dentro de AuthProvider");
  }
  return context;
}

export default AuthContext;