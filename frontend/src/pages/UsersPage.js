import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { Shield, Plus, Search, Edit, UserCheck, UserX, Mail } from 'lucide-react';

const UsersPage = () => {
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Estado para o formulário de novo utilizador
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    systemRole: 'USER', // ADMIN ou USER
    departmentId: ''
  });

  useEffect(() => {
    fetchUsers();
    fetchDepartments();
  }, []);

  const fetchUsers = async () => {
    try {
      // Assumindo que a sua rota de listar utilizadores está em /users
      const response = await api.get('/users');
      setUsers(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Erro ao carregar utilizadores:', error);
      setLoading(false);
    }
  };

  const fetchDepartments = async () => {
    try {
      // Busca os departamentos disponíveis para este Tenant
      const response = await api.get('/departments');
      setDepartments(response.data);
    } catch (error) {
      console.error('Erro ao carregar departamentos:', error);
      // Fallback visual caso a rota ainda não exista
      setDepartments([
        { id: '1', name: 'Compras' },
        { id: '2', name: 'Financeiro' },
        { id: '3', name: 'Qualidade' }
      ]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/users', formData);
      alert('Utilizador criado com sucesso!');
      setShowModal(false);
      setFormData({ fullName: '', email: '', password: '', systemRole: 'USER', departmentId: '' });
      fetchUsers();
    } catch (error) {
      alert('Erro ao criar utilizador. Verifique os dados.');
    }
  };

  const filteredUsers = users.filter(u => 
    u.fullName?.toLowerCase().includes(searchTerm.toLowerCase()) || 
    u.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Cabeçalho */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Shield className="text-indigo-600" /> Controlo de Acessos
          </h1>
          <p className="text-gray-500 text-sm mt-1">Gira a sua equipa, permissões e departamentos.</p>
        </div>
        
        <button 
          onClick={() => setShowModal(true)}
          className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 flex items-center gap-2 font-medium transition-colors shadow-sm"
        >
          <Plus size={18} /> Adicionar Utilizador
        </button>
      </div>

      {/* Barra de Pesquisa */}
      <div className="bg-white p-4 rounded-t-xl border border-b-0 border-gray-200 flex items-center gap-3">
        <Search className="text-gray-400" size={20} />
        <input 
          type="text" 
          placeholder="Pesquisar por nome ou e-mail..." 
          className="flex-1 outline-none text-gray-700"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {/* Tabela de Utilizadores */}
      <div className="bg-white rounded-b-xl shadow-sm border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">A carregar equipa...</div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-gray-600 text-sm uppercase tracking-wider">
                <th className="p-4 font-semibold">Utilizador</th>
                <th className="p-4 font-semibold">Departamento</th>
                <th className="p-4 font-semibold">Nível de Acesso</th>
                <th className="p-4 font-semibold">Estado</th>
                <th className="p-4 font-semibold text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredUsers.length > 0 ? (
                filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                    <td className="p-4">
                      <p className="font-semibold text-gray-900">{user.fullName}</p>
                      <p className="text-sm text-gray-500 flex items-center gap-1">
                        <Mail size={12} /> {user.email}
                      </p>
                    </td>
                    <td className="p-4 text-gray-700">
                      {user.department?.name || 'Sem departamento'}
                    </td>
                    <td className="p-4">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                        user.systemRole === 'ADMIN' ? 'bg-purple-100 text-purple-800' : 'bg-gray-100 text-gray-800'
                      }`}>
                        {user.systemRole === 'ADMIN' ? 'Administrador' : 'Utilizador Padrão'}
                      </span>
                    </td>
                    <td className="p-4">
                      {user.isActive !== false ? (
                        <span className="flex items-center gap-1 text-green-600 font-medium text-sm"><UserCheck size={16} /> Ativo</span>
                      ) : (
                        <span className="flex items-center gap-1 text-red-600 font-medium text-sm"><UserX size={16} /> Inativo</span>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      <button className="text-gray-400 hover:text-indigo-600 transition-colors p-1">
                        <Edit size={18} />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="p-8 text-center text-gray-500">Nenhum utilizador encontrado.</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal de Criação de Utilizador */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h2 className="text-xl font-bold flex items-center gap-2 text-gray-800">
                <Shield className="text-indigo-600" /> Novo Utilizador
              </h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600 font-bold text-xl">&times;</button>
            </div>
            
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nome Completo</label>
                <input 
                  required type="text" placeholder="Ex: João Silva"
                  className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 outline-none"
                  value={formData.fullName} onChange={(e) => setFormData({...formData, fullName: e.target.value})}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">E-mail Corporativo</label>
                <input 
                  required type="email" placeholder="joao@empresa.com"
                  className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 outline-none"
                  value={formData.email} onChange={(e) => setFormData({...formData, email: e.target.value})}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Senha Provisória</label>
                <input 
                  required type="password" placeholder="••••••••"
                  className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 outline-none"
                  value={formData.password} onChange={(e) => setFormData({...formData, password: e.target.value})}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nível de Acesso</label>
                  <select 
                    className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 outline-none"
                    value={formData.systemRole} onChange={(e) => setFormData({...formData, systemRole: e.target.value})}
                  >
                    <option value="USER">Padrão</option>
                    <option value="ADMIN">Administrador</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Departamento</label>
                  <select 
                    required
                    className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 outline-none"
                    value={formData.departmentId} onChange={(e) => setFormData({...formData, departmentId: e.target.value})}
                  >
                    <option value="">Selecione...</option>
                    {departments.map(d => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-3">
                <button type="button" onClick={() => setShowModal(false)} className="px-5 py-2 text-gray-600 hover:bg-gray-100 rounded-lg font-medium transition-colors">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium shadow-sm transition-colors">
                  Criar Acesso
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default UsersPage;
