import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { 
  CheckCircle, XCircle, Clock, FileText, 
  User, Building, AlertCircle, ArrowLeft 
} from 'lucide-react';

const EvaluationPage = () => {
  const { id } = useParams(); // Pega o ID do processo na URL
  const navigate = useNavigate();
  
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [comments, setComments] = useState('');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    fetchRecordDetails();
  }, [id]);

  const fetchRecordDetails = async () => {
    try {
      const response = await api.get(`/records/${id}`);
      setRecord(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Erro ao carregar processo:', error);
      alert('Erro ao carregar processo ou você não tem permissão para vê-lo.');
      navigate('/dashboard');
    }
  };

  const handleAction = async (actionType) => {
    if (!comments.trim()) {
      alert('Por favor, adicione um comentário justificando a sua decisão.');
      return;
    }

    setProcessing(true);
    try {
      await api.post('/records/action', {
        recordId: record.id,
        action: actionType, // 'APPROVE' ou 'REJECT'
        comments: comments
      });
      
      alert(actionType === 'APPROVE' ? 'Processo Aprovado com sucesso!' : 'Processo Reprovado!');
      navigate('/dashboard'); // Volta para a tela inicial após a ação
    } catch (error) {
      alert('Erro ao processar a avaliação.');
      setProcessing(false);
    }
  };

  if (loading) return <div className="p-10 text-center text-gray-500">A carregar ficha do processo...</div>;
  if (!record) return null;

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Botão Voltar e Cabeçalho */}
      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => navigate(-1)} className="text-gray-500 hover:text-gray-800 transition-colors">
          <ArrowLeft size={24} />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <FileText className="text-blue-600" /> Ficha de Avaliação #{record.id.substring(0, 8)}
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            Fluxo: <strong>{record.workflow?.name}</strong>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Coluna Principal: Dados e Ação */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Dados do Fornecedor */}
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
            <h2 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
              <Building size={20} className="text-gray-500" /> Dados do Fornecedor
            </h2>
            <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded-lg border border-gray-100">
              <div>
                <p className="text-sm text-gray-500 font-medium">Razão Social</p>
                <p className="font-semibold text-gray-900">{record.supplier?.legalName}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500 font-medium">CNPJ</p>
                <p className="font-semibold text-gray-900">{record.supplier?.cnpj}</p>
              </div>
              <div className="col-span-2">
                <p className="text-sm text-gray-500 font-medium">E-mail de Contato</p>
                <p className="text-gray-900">{record.supplier?.email}</p>
              </div>
            </div>
          </div>

          

          {/* Área de Decisão (Só aparece se estiver pendente) */}
          {record.status === 'IN_PROGRESS' ? (
            <div className="bg-white p-6 rounded-xl shadow-sm border border-blue-200">
              <h2 className="text-lg font-bold text-blue-900 mb-2 flex items-center gap-2">
                <AlertCircle size={20} /> Sua Avaliação
              </h2>
              <p className="text-sm text-gray-600 mb-4">
                Você está avaliando a etapa: <strong className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded">{record.currentStep?.name}</strong>
              </p>
              
              <textarea 
                rows="4"
                placeholder="Insira o seu parecer técnico ou justificativa aqui..."
                className="w-full border border-gray-300 rounded-lg p-3 outline-none focus:border-blue-500 mb-4"
                value={comments}
                onChange={(e) => setComments(e.target.value)}
              />

              <div className="flex gap-4">
                <button 
                  onClick={() => handleAction('REJECT')}
                  disabled={processing}
                  className="flex-1 bg-white border-2 border-red-500 text-red-600 font-bold py-3 rounded-xl hover:bg-red-50 flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                >
                  <XCircle size={20} /> Reprovar
                </button>
                <button 
                  onClick={() => handleAction('APPROVE')}
                  disabled={processing}
                  className="flex-1 bg-green-600 text-white font-bold py-3 rounded-xl hover:bg-green-700 flex items-center justify-center gap-2 shadow-sm transition-colors disabled:opacity-50"
                >
                  <CheckCircle size={20} /> Aprovar e Avançar
                </button>
              </div>
            </div>
          ) : (
            <div className={`p-6 rounded-xl border text-center font-bold ${record.status === 'APPROVED' ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
              Este processo já foi finalizado ({record.status === 'APPROVED' ? 'Aprovado' : 'Reprovado'}).
            </div>
          )}
        </div>

        {/* Coluna Lateral: Timeline de Histórico */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 h-fit">
          <h2 className="text-lg font-bold text-gray-800 mb-6 flex items-center gap-2">
            <Clock size={20} className="text-gray-500" /> Histórico do Processo
          </h2>
          
          <div className="space-y-6 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-gray-200 before:to-transparent">
            {record.history?.map((entry, index) => (
              <div key={index} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                <div className={`flex items-center justify-center w-10 h-10 rounded-full border-4 border-white shrink-0 z-10 ${entry.action === 'APPROVED' ? 'bg-green-500' : entry.action === 'REJECTED' ? 'bg-red-500' : 'bg-blue-500'}`}>
                   {entry.action === 'APPROVED' ? <CheckCircle size={16} className="text-white"/> : entry.action === 'REJECTED' ? <XCircle size={16} className="text-white"/> : <User size={16} className="text-white"/>}
                </div>
                <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] bg-gray-50 p-4 rounded border border-gray-100 shadow-sm ml-4 md:ml-0 md:odd:pr-4 md:even:pl-4">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-gray-800 text-sm">{entry.action === 'APPROVED' ? 'Aprovado' : entry.action === 'REJECTED' ? 'Reprovado' : 'Iniciado'}</span>
                    <span className="text-xs text-gray-500">{new Date(entry.createdAt).toLocaleDateString('pt-PT')}</span>
                  </div>
                  <p className="text-xs text-gray-500 mb-2">Por: {entry.user?.fullName}</p>
                  <p className="text-sm text-gray-700 italic border-l-2 border-gray-300 pl-2">"{entry.comments}"</p>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
};

export default EvaluationPage;