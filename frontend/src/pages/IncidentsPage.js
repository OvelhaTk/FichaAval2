import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { 
  AlertOctagon, Plus, Search, Filter, 
  AlertTriangle, Info, CheckCircle, Clock 
} from 'lucide-react';

const IncidentsPage = () => {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  
  // Estado para o formulário de novo incidente
  const [formData, setFormData] = useState({
    supplierId: '',
    title: '',
    description: '',
    severity: 'MEDIUM',
    category: 'QUALITY'
  });

  // Estado auxiliar para carregar a lista de fornecedores no select
  const [suppliers, setSuppliers] = useState([]);

  useEffect(() => {
    fetchIncidents();
    fetchSuppliers();
  }, []);

  const fetchIncidents = async () => {
    try {
      const response = await api.get('/incidents');
      setIncidents(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Erro ao carregar incidentes:', error);
      setLoading(false);
    }
  };

  const fetchSuppliers = async () => {
    try {
      const response = await api.get('/suppliers');
      setSuppliers(response.data);
    } catch (error) {
      console.error('Erro ao carregar fornecedores:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/incidents', formData);
      alert('Incidente registrado com sucesso!');
      setShowModal(false);
      setFormData({ supplierId: '', title: '', description: '', severity: 'MEDIUM', category: 'QUALITY' });
      fetchIncidents(); // Recarrega a lista
    } catch (error) {
      alert('Erro ao registrar incidente.');
    }
  };

  // Funções auxiliares para UI (Cores e Ícones dinâmicos)
  const getSeverityBadge = (severity) => {
    const badges = {
      CRITICAL: { color: 'bg-red-100 text-red-800 border-red-200', icon: <AlertOctagon size={14} />, label: 'Crítico' },
      HIGH: { color: 'bg-orange-100 text-orange-800 border-orange-200', icon: <AlertTriangle size={14} />, label: 'Alto' },
      MEDIUM: { color: 'bg-yellow-100 text-yellow-800 border-yellow-200', icon: <AlertTriangle size={14} />, label: 'Médio' },
      LOW: { color: 'bg-blue-100 text-blue-800 border-blue-200', icon: <Info size={14} />, label: 'Baixo' }
    };
    const config = badges[severity] || badges.MEDIUM;
    return (
      <span className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${config.color}`}>
        {config.icon} {config.label}
      </span>
    );
  };

  const getStatusBadge = (status) => {
    return status === 'RESOLVED' 
      ? <span className="flex items-center gap-1 text-green-600 font-medium text-sm"><CheckCircle size={16} /> Resolvido</span>
      : <span className="flex items-center gap-1 text-orange-600 font-medium text-sm"><Clock size={16} /> Aberto</span>;
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Cabeçalho */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <AlertOctagon className="text-red-600" /> Gestão de Não-Conformidades
          </h1>
          <p className="text-gray-500 text-sm mt-1">Registe e acompanhe problemas com fornecedores.</p>
        </div>
        <button 
          onClick={() => setShowModal(true)}
          className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 flex items-center gap-2 font-medium transition-colors"
        >
          <Plus size={18} /> Novo Incidente
        </button>
      </div>

      

      {/* Lista de Incidentes */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">A carregar registos...</div>
        ) : incidents.length === 0 ? (
          <div className="p-12 text-center text-gray-500 flex flex-col items-center">
            <CheckCircle className="text-green-500 mb-3" size={48} />
            <p className="text-lg font-medium">Nenhum incidente registado!</p>
            <p className="text-sm">A sua operação está a correr perfeitamente.</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-gray-600 text-sm uppercase tracking-wider">
                <th className="p-4 font-semibold">Problema / Título</th>
                <th className="p-4 font-semibold">Fornecedor</th>
                <th className="p-4 font-semibold">Gravidade</th>
                <th className="p-4 font-semibold">Categoria</th>
                <th className="p-4 font-semibold">Estado</th>
                <th className="p-4 font-semibold">Data</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {incidents.map((inc) => (
                <tr key={inc.id} className="hover:bg-gray-50 transition-colors">
                  <td className="p-4">
                    <p className="font-semibold text-gray-900">{inc.title}</p>
                    <p className="text-sm text-gray-500 truncate max-w-xs">{inc.description}</p>
                  </td>
                  <td className="p-4 font-medium text-gray-700">{inc.supplier?.legalName || 'N/A'}</td>
                  <td className="p-4">{getSeverityBadge(inc.severity)}</td>
                  <td className="p-4 text-sm text-gray-600">{inc.category}</td>
                  <td className="p-4">{getStatusBadge(inc.status)}</td>
                  <td className="p-4 text-sm text-gray-500">
                    {new Date(inc.createdAt).toLocaleDateString('pt-PT')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal de Novo Incidente */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden">
            <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <AlertTriangle className="text-orange-500" /> Reportar Problema
              </h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600 font-bold text-xl">&times;</button>
            </div>
            
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Fornecedor Envolvido</label>
                <select 
                  required
                  className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-500 outline-none"
                  value={formData.supplierId}
                  onChange={(e) => setFormData({...formData, supplierId: e.target.value})}
                >
                  <option value="">Selecione um fornecedor...</option>
                  {suppliers.map(s => (
                    <option key={s.id} value={s.id}>{s.legalName} ({s.cnpj})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Título Resumido</label>
                <input 
                  required type="text" placeholder="Ex: Atraso na entrega de matéria-prima"
                  className="w-full border border-gray-300 rounded-lg p-2.5"
                  value={formData.title} onChange={(e) => setFormData({...formData, title: e.target.value})}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Gravidade</label>
                  <select 
                    className="w-full border border-gray-300 rounded-lg p-2.5"
                    value={formData.severity} onChange={(e) => setFormData({...formData, severity: e.target.value})}
                  >
                    <option value="LOW">Baixa</option>
                    <option value="MEDIUM">Média</option>
                    <option value="HIGH">Alta</option>
                    <option value="CRITICAL">Crítica (Alerta Diretoria)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Categoria</label>
                  <select 
                    className="w-full border border-gray-300 rounded-lg p-2.5"
                    value={formData.category} onChange={(e) => setFormData({...formData, category: e.target.value})}
                  >
                    <option value="QUALITY">Qualidade</option>
                    <option value="DELIVERY">Prazo/Entrega</option>
                    <option value="DOCUMENTATION">Documentação</option>
                    <option value="FINANCIAL">Financeiro</option>
                    <option value="OTHER">Outros</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Descrição Detalhada</label>
                <textarea 
                  required rows="3" placeholder="Descreva o que ocorreu..."
                  className="w-full border border-gray-300 rounded-lg p-2.5"
                  value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})}
                ></textarea>
              </div>

              <div className="pt-4 flex justify-end gap-3">
                <button type="button" onClick={() => setShowModal(false)} className="px-5 py-2 text-gray-600 hover:bg-gray-100 rounded-lg font-medium">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 font-medium shadow-sm">
                  Gravar Incidente
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default IncidentsPage;