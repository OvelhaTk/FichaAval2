import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { Search, Save, FileText, Factory, AlertCircle } from 'lucide-react';

const CreateRecordPage = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [workflows, setWorkflows] = useState([]);
  const [searchCnpj, setSearchCnpj] = useState('');
  
  const [formData, setFormData] = useState({
    supplierId: '',
    workflowId: '',
    formData: {} // Dados dinâmicos do formulário
  });

  const [selectedSupplier, setSelectedSupplier] = useState(null);

  useEffect(() => {
    // Carrega os Workflows disponíveis para esta empresa (Tenant)
    api.get('/workflows').then(res => setWorkflows(res.data));
  }, []);

  // Busca Universal de Fornecedor (A que refatoramos antes!)
  const handleSupplierLookup = async () => {
    if (searchCnpj.length < 14) return;
    setLoading(true);
    try {
      const res = await api.get(`/suppliers/lookup/${searchCnpj}`);
      setSelectedSupplier(res.data.data);
      setFormData({ ...formData, supplierId: res.data.data.id });
    } catch (error) {
      alert('Fornecedor não encontrado no ecossistema. Você precisará cadastrá-lo.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/records', formData);
      alert('Processo iniciado com sucesso!');
      navigate('/dashboard');
    } catch (error) {
      alert('Erro ao iniciar processo.');
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-6 flex items-center gap-2">
        <FileText className="text-blue-600" /> Iniciar Novo Processo
      </h1>

      <div className="bg-white rounded-xl shadow-sm border p-6 space-y-8">
        {/* Passo 1: Identificar Fornecedor (Busca Global) */}
        <section>
          <label className="block text-sm font-bold text-gray-700 mb-2 flex items-center gap-2">
            <Factory size={16} /> 1. Identificar Fornecedor (CNPJ)
          </label>
          <div className="flex gap-2">
            <input 
              type="text"
              placeholder="00.000.000/0000-00"
              className="flex-1 border rounded-lg p-2"
              value={searchCnpj}
              onChange={(e) => setSearchCnpj(e.target.value)}
            />
            <button 
              onClick={handleSupplierLookup}
              className="bg-gray-800 text-white px-4 py-2 rounded-lg flex items-center gap-2"
            >
              <Search size={18} /> {loading ? 'Buscando...' : 'Buscar'}
            </button>
          </div>
          {selectedSupplier && (
            <div className="mt-3 p-3 bg-green-50 border border-green-100 rounded-lg text-sm text-green-800">
              <strong>Fornecedor Encontrado:</strong> {selectedSupplier.legalName}
            </div>
          )}
        </section>

        {/* Passo 2: Escolher o Tipo de Processo (Workflow) */}
        <section>
          <label className="block text-sm font-bold text-gray-700 mb-2">
            2. Selecione o Fluxo de Aprovação
          </label>
          <select 
            className="w-full border rounded-lg p-2"
            onChange={(e) => setFormData({ ...formData, workflowId: e.target.value })}
          >
            <option value="">Selecione um Workflow...</option>
            {workflows.map(w => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
        </section>

        {/* Botão de Finalização */}
        <div className="pt-6 border-t flex justify-end">
          <button 
            onClick={handleSubmit}
            disabled={!formData.supplierId || !formData.workflowId}
            className="bg-blue-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-blue-700 disabled:opacity-50 transition"
          >
            Criar Registro e Iniciar Fluxo
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreateRecordPage;