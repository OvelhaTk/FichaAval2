// ============================================
// LAYOUT PRINCIPAL - COM DARK MODE
// Sidebar + Header + Toggle Light/Dark
// ============================================

import React, { useState } from "react";
import { Outlet, NavLink, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";
import {
  FiHome, FiUsers, FiTruck, FiClipboard, FiFileText,
  FiSettings, FiLogOut, FiMenu, FiX, FiChevronDown,
  FiUser, FiPieChart, FiLayers, FiShield, FiSun, FiMoon,
} from "react-icons/fi";

function getMenuItems(isAdmin) {
  const items = [
    { to: "/dashboard", icon: FiHome, label: "Dashboard" },
    { to: "/evaluations", icon: FiClipboard, label: "Avaliacoes" },
    { to: "/suppliers", icon: FiTruck, label: "Fornecedores" },
  ];
  if (isAdmin) {
    items.push(
      { to: "/users", icon: FiUsers, label: "Usuarios" },
      { to: "/forms", icon: FiLayers, label: "Formularios" },
      { to: "/reports", icon: FiPieChart, label: "Relatorios" },
      { to: "/admin", icon: FiShield, label: "Administracao" }
    );
  }
  return items;
}

const roleLabels = {
  ADMIN: "Administrador",
  SUPPLIES: "Suprimentos",
  PURCHASING: "Compras",
  FINANCE: "Financeiro",
};

function MainLayout() {
  const { user, tenant, logout, isAdmin } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const menuItems = getMenuItems(isAdmin);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const handleNavClick = () => {
    if (sidebarOpen) setSidebarOpen(false);
  };

  return (
    <div className="flex h-screen overflow-hidden" style={{ backgroundColor: "var(--bg-primary)" }}>
      {/* OVERLAY MOBILE */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={`
          fixed lg:static inset-y-0 left-0 z-50
          w-64 sidebar
          transform transition-transform duration-300 ease-in-out
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
          flex flex-col
        `}
        style={{
          backgroundColor: "var(--bg-sidebar)",
          borderRight: "1px solid var(--border-color)",
        }}
      >
        {/* Logo */}
        <div
          className="flex items-center gap-3 px-5 py-5"
          style={{ borderBottom: "1px solid var(--border-color)" }}
        >
          {tenant?.logo ? (
            <img src={tenant.logo} alt="Logo" className="w-10 h-10 rounded-lg object-contain" />
          ) : (
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold text-lg"
              style={{ backgroundColor: "var(--color-primary)" }}
            >
              {(tenant?.name || "E").charAt(0)}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h2 className="text-sm font-bold truncate" style={{ color: "var(--text-primary)" }}>
              {tenant?.tradeName || tenant?.name || "Empresa"}
            </h2>
            <p className="text-xs truncate" style={{ color: "var(--text-muted)" }}>
              Avaliacao de Fornecedores
            </p>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 rounded-lg"
            style={{ color: "var(--text-secondary)" }}
          >
            <FiX size={20} />
          </button>
        </div>

        {/* Menu */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {menuItems.map((item) => {
            const isActive = location.pathname.startsWith(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={handleNavClick}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200"
                style={{
                  backgroundColor: isActive ? "var(--color-primary)" + "15" : "transparent",
                  color: isActive ? "var(--color-primary)" : "var(--text-secondary)",
                }}
                onMouseEnter={(e) => {
                  if (!isActive) e.target.style.backgroundColor = "var(--bg-hover)";
                }}
                onMouseLeave={(e) => {
                  if (!isActive) e.target.style.backgroundColor = "transparent";
                }}
              >
                <item.icon size={20} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Rodape Sidebar */}
        <div style={{ borderTop: "1px solid var(--border-color)" }} className="px-3 py-4">
          {/* Toggle Dark Mode */}
          <button
            onClick={toggleTheme}
            className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 mb-2"
            style={{ color: "var(--text-secondary)" }}
            onMouseEnter={(e) => e.target.style.backgroundColor = "var(--bg-hover)"}
            onMouseLeave={(e) => e.target.style.backgroundColor = "transparent"}
            title={isDark ? "Mudar para modo claro" : "Mudar para modo escuro"}
          >
            {isDark ? <FiSun size={20} className="text-yellow-400" /> : <FiMoon size={20} />}
            <span>{isDark ? "Modo Claro" : "Modo Escuro"}</span>
          </button>

          {/* Info do Usuario */}
          <div className="flex items-center gap-3 px-3 py-2">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-bold"
              style={{ backgroundColor: "var(--color-primary)" }}
            >
              {(user?.fullName || "U").charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate" style={{ color: "var(--text-primary)" }}>
                {user?.fullName || "Usuario"}
              </p>
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                {roleLabels[user?.role] || user?.role}
              </p>
            </div>
          </div>
        </div>
      </aside>

      {/* AREA PRINCIPAL */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* HEADER */}
        <header
          style={{
            backgroundColor: "var(--bg-header)",
            borderBottom: "1px solid var(--border-color)",
          }}
          className="px-4 lg:px-6 py-3"
        >
          <div className="flex items-center justify-between">
            {/* Hamburger mobile */}
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg"
              style={{ color: "var(--text-primary)" }}
            >
              <FiMenu size={22} />
            </button>

            {/* Titulo */}
            <div className="hidden lg:block">
              <h1 className="text-lg font-semibold" style={{ color: "var(--text-primary)" }}>
                {menuItems.find((m) => location.pathname.startsWith(m.to))?.label || ""}
              </h1>
            </div>

            {/* Acoes do Header */}
            <div className="flex items-center gap-2">
              {/* Toggle dark/light compacto no header */}
              <button
                onClick={toggleTheme}
                className="p-2 rounded-lg transition-colors hidden sm:flex"
                style={{ color: "var(--text-secondary)" }}
                onMouseEnter={(e) => e.target.style.backgroundColor = "var(--bg-hover)"}
                onMouseLeave={(e) => e.target.style.backgroundColor = "transparent"}
                title={isDark ? "Modo claro" : "Modo escuro"}
              >
                {isDark ? <FiSun size={20} className="text-yellow-400" /> : <FiMoon size={20} />}
              </button>

              {/* Menu do usuario */}
              <div className="relative">
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg transition-colors"
                  style={{ color: "var(--text-primary)" }}
                  onMouseEnter={(e) => e.target.style.backgroundColor = "var(--bg-hover)"}
                  onMouseLeave={(e) => e.target.style.backgroundColor = "transparent"}
                >
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold"
                    style={{ backgroundColor: "var(--color-primary)" }}
                  >
                    {(user?.fullName || "U").charAt(0)}
                  </div>
                  <span className="hidden sm:block text-sm font-medium">
                    {user?.fullName?.split(" ")[0] || "Usuario"}
                  </span>
                  <FiChevronDown size={16} style={{ color: "var(--text-muted)" }} />
                </button>

                {/* Dropdown */}
                {userMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} />
                    <div
                      className="absolute right-0 mt-2 w-56 dropdown-menu"
                    >
                      <div className="px-4 py-2" style={{ borderBottom: "1px solid var(--border-color)" }}>
                        <p className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>
                          {user?.fullName}
                        </p>
                        <p className="text-xs" style={{ color: "var(--text-muted)" }}>{user?.email}</p>
                        <span
                          className="inline-block mt-1 px-2 py-0.5 text-xs font-medium rounded-full"
                          style={{
                            backgroundColor: "var(--color-primary)" + "20",
                            color: "var(--color-primary)",
                          }}
                        >
                          {roleLabels[user?.role] || user?.role}
                        </span>
                      </div>

                      <button
                        onClick={() => { setUserMenuOpen(false); navigate("/profile"); }}
                        className="dropdown-item"
                      >
                        <FiUser size={16} /> Meu Perfil
                      </button>

                      {isAdmin && (
                        <button
                          onClick={() => { setUserMenuOpen(false); navigate("/admin"); }}
                          className="dropdown-item"
                        >
                          <FiSettings size={16} /> Configuracoes
                        </button>
                      )}

                      <div style={{ borderTop: "1px solid var(--border-color)" }} className="mt-1 pt-1">
                        <button
                          onClick={() => { setUserMenuOpen(false); handleLogout(); }}
                          className="dropdown-item text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20"
                        >
                          <FiLogOut size={16} /> Sair
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* CONTEUDO */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <div className="animate-fade-in">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

export default MainLayout;