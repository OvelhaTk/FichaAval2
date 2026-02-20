import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { Users, Search, Plus, Download, FileSpreadsheet } from 'lucide-react';

const SuppliersPage = () => {
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const fetchSuppliers = async () => {
    try {
      const response = await api.get('/suppliers');
      setSuppliers(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Erro ao carregar fornecedores:', error);
      setLoading(false);
    }
  };

  // A Mágica do Download do Excel
  const handleExportExcel = async () => {
    setDownloading(true);
    try {
      // O responseType: 'blob' é obrigatório para arquivos!
      const response = await api.get('/exports/suppliers', {
        responseType: 'blob',
      });

      // Cria um link temporário no navegador para forçar o download
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'Relatorio_Gestao_Fornecedores.xlsx'); // Nome do arquivo
      document.body.appendChild(link);
      link.click();
      
      // Limpeza da memória
      link.parentNode.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      alert('Erro ao exportar a planilha. Tente novamente.');
    } finally {
      setDownloading(false);
    }
  };

  // Filtro simples de pesquisa no frontend
  const filteredSuppliers = suppliers.filter(s => 
    s.legalName.toLowerCase().includes(searchTerm.toLowerCase()) || 
    s.cnpj.includes(searchTerm)
  );

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Cabeçalho */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Users className="text-blue-600" /> Banco de Fornecedores
          </h1>
          <p className="text-gray-500 text-sm mt-1">Gira o seu ecossistema de parceiros e prestadores de serviço.</p>
        </div>
        
        <div className="flex gap-3">
          {/* O BOTÃO MÁGICO */}
          <button 
            onClick={handleExportExcel}
            disabled={downloading}
            className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 disabled:bg-green-400 flex items-center gap-2 font-medium transition-colors shadow-sm"
          >
            {downloading ? (
              <span className="flex items-center gap-2"><Download size={18} className="animate-bounce" /> Gerando...</span>
            ) : (
              <span className="flex items-center gap-2"><FileSpreadsheet size={18} /> Exportar Excel</span>
            )}
          </button>

          <button className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2 font-medium transition-colors shadow-sm">
            <Plus size={18} /> Novo Cadastro
          </button>
        </div>
      </div>

      {/* Barra de Pesquisa */}
      <div className="bg-white p-4 rounded-t-xl border border-b-0 border-gray-200 flex items-center gap-3">
        <Search className="text-gray-400" size={20} />
        <input 
          type="text" 
          placeholder="Pesquisar por Razão Social ou CNPJ..." 
          className="flex-1 outline-none text-gray-700"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {/* Tabela de Dados */}
      <div className="bg-white rounded-b-xl shadow-sm border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">A carregar banco de dados...</div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-gray-600 text-sm uppercase tracking-wider">
                <th className="p-4 font-semibold">Razão Social</th>
                <th className="p-4 font-semibold">CNPJ</th>
                <th className="p-4 font-semibold">Contato principal</th>
                <th className="p-4 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredSuppliers.length > 0 ? (
                filteredSuppliers.map((s) => (
                  <tr key={s.id} className="hover:bg-gray-50 transition-colors cursor-pointer">
                    <td className="p-4 font-medium text-gray-900">{s.legalName}</td>
                    <td className="p-4 text-gray-600">{s.cnpj}</td>
                    <td className="p-4">
                      <p className="text-sm text-gray-900">{s.contactName || 'Não informado'}</p>
                      <p className="text-xs text-gray-500">{s.email}</p>
                    </td>
                    <td className="p-4">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${s.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                        {s.isActive ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="4" className="p-8 text-center text-gray-500">Nenhum fornecedor encontrado.</td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default SuppliersPage;