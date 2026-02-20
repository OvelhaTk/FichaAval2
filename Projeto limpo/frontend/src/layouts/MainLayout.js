import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { 
  LayoutDashboard, Users, FileText, AlertOctagon, 
  Shield, GitMerge, FileSignature, BarChart, LogOut, User as UserIcon
} from 'lucide-react';

const MainLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Estilo para links normais vs links ativos
  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all duration-200 ${
      isActive 
        ? 'bg-blue-50 text-blue-700' 
        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
    }`;

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Menu Lateral (Sidebar) */}
      <aside className="w-72 bg-white border-r border-gray-200 flex flex-col shadow-sm hidden md:flex">
        {/* Logo / Nome da Empresa */}
        <div className="p-6 border-b border-gray-100 flex items-center gap-3">
          <div className="bg-blue-600 text-white p-2 rounded-lg">
            <GitMerge size={24} />
          </div>
          <span className="text-xl font-bold text-gray-900 tracking-tight">SaaS BPM</span>
        </div>

        {/* Links de Navegação */}
        <nav className="flex-1 overflow-y-auto p-4 space-y-1">
          <p className="px-4 text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 mt-2">Operacional</p>
          
          <NavLink to="/dashboard" className={navLinkClass}>
            <LayoutDashboard size={20} /> Dashboard
          </NavLink>
          
          <NavLink to="/suppliers" className={navLinkClass}>
            <Users size={20} /> Fornecedores
          </NavLink>
          
          <NavLink to="/evaluations" className={navLinkClass}>
            <FileText size={20} /> Processos Pendentes
          </NavLink>
          
          <NavLink to="/incidents" className={navLinkClass}>
            <AlertOctagon size={20} /> Não-Conformidades
          </NavLink>

          {/* Área Restrita para Administradores */}
          {user?.role === 'ADMIN' && (
            <>
              <div className="my-6 border-t border-gray-100"></div>
              <p className="px-4 text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Administração</p>
              
              <NavLink to="/workflows" className={navLinkClass}>
                <GitMerge size={20} /> Motor de Processos
              </NavLink>
              
              <NavLink to="/forms" className={navLinkClass}>
                <FileSignature size={20} /> Construtor de Fichas
              </NavLink>

              <NavLink to="/users" className={navLinkClass}>
                <Shield size={20} /> Controle de Acessos
              </NavLink>

              <NavLink to="/reports" className={navLinkClass}>
                <BarChart size={20} /> Relatórios
              </NavLink>
            </>
          )}
        </nav>

        {/* Perfil e Logout */}
        <div className="p-4 border-t border-gray-200 bg-gray-50">
          <div className="flex items-center gap-3 px-4 py-2 mb-3">
            <div className="bg-blue-100 text-blue-700 p-2 rounded-full">
              <UserIcon size={20} />
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-bold text-gray-900 truncate">{user?.name || 'Administrador'}</p>
              <p className="text-xs text-gray-500 truncate">{user?.role === 'ADMIN' ? 'Acesso Total' : 'Usuário Padrão'}</p>
            </div>
          </div>
          <button 
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 text-red-600 hover:bg-red-50 rounded-lg font-medium transition-colors"
          >
            <LogOut size={18} /> Encerrar Sessão
          </button>
        </div>
      </aside>

      {/* Área Principal de Conteúdo (Onde as páginas são renderizadas) */}
      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
};

export default MainLayout;