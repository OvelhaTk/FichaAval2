import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  User, 
  MessageSquare, 
  ArrowRight,
  ChevronLeft
} from 'lucide-react';

const EvaluationDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [comment, setComment] = useState('');

  useEffect(() => {
    fetchRecordDetails();
  }, [id]);

  const fetchRecordDetails = async () => {
    try {
      const response = await api.get(`/records/${id}`);
      setRecord(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Erro ao carregar detalhes:', error);
      setLoading(false);
    }
  };

  const handleAction = async (action) => {
    try {
      await api.post('/workflows/approve', {
        recordId: id,
        action: action, // 'APPROVE' ou 'REJECT'
        comments: comment,
        nextFormData: record.formData // Mantém os dados atuais ou envia alterações
      });
      alert(action === 'APPROVE' ? 'Aprovado com sucesso!' : 'Processo rejeitado.');
      navigate('/evaluations');
    } catch (error) {
      alert('Erro ao processar ação: ' + error.response?.data?.error);
    }
  };

  if (loading) return <div className="p-8 text-center">A carregar detalhes do processo...</div>;
  if (!record) return <div className="p-8 text-center">Processo não encontrado.</div>;

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <button 
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6"
      >
        <ChevronLeft size={20} /> Voltar
      </button>

      <div className="grid grid-cols-3 gap-6">
        {/* Coluna da Esquerda: Dados do Formulário */}
        <div className="col-span-2 space-y-6">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            <h1 className="text-2xl font-bold mb-2">{record.workflow?.name}</h1>
            <p className="text-gray-500 mb-6">Fornecedor: <span className="font-semibold text-gray-900">{record.supplier?.legalName}</span></p>
            
            <div className="space-y-4">
              <h3 className="font-bold text-lg border-b pb-2">Dados da Ficha</h3>
              {Object.entries(record.formData || {}).map(([key, value]) => (
                <div key={key} className="grid grid-cols-2 py-2 border-b border-gray-50">
                  <span className="text-gray-500 capitalize">{key.replace(/([A-Z])/g, ' $1')}</span>
                  <span className="font-medium">{String(value)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Área de Ação (Apenas se estiver no passo do utilizador) */}
          <div className="bg-blue-50 p-6 rounded-xl border border-blue-100">
            <h3 className="font-bold text-blue-900 mb-4">Ação Necessária: {record.currentStep?.name}</h3>
            <textarea 
              className="w-full p-3 border rounded-lg mb-4"
              placeholder="Adicione um comentário ou observação..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <div className="flex gap-3">
              <button 
                onClick={() => handleAction('APPROVE')}
                className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 flex items-center gap-2"
              >
                <CheckCircle2 size={18} /> Aprovar Etapa
              </button>
              <button 
                onClick={() => handleAction('REJECT')}
                className="bg-red-600 text-white px-6 py-2 rounded-lg hover:bg-red-700 flex items-center gap-2"
              >
                <AlertCircle size={18} /> Rejeitar
              </button>
            </div>
          </div>
        </div>

        {/* Coluna da Direita: Timeline do BPM */}
        <div className="col-span-1">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
            <h3 className="font-bold mb-6 flex items-center gap-2">
              <Clock className="text-blue-600" size={20} /> Histórico do Fluxo
            </h3>
            
            <div className="relative space-y-8 before:absolute before:inset-0 before:ml-5 before:-translate-x-px before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-gray-200 before:to-transparent">
              {record.history?.map((event, index) => (
                <div key={event.id} className="relative flex items-start gap-4">
                  <div className={`absolute left-0 mt-1 w-10 h-10 rounded-full border-4 border-white flex items-center justify-center shadow-sm ${
                    event.action === 'APPROVED' ? 'bg-green-100 text-green-600' : 'bg-blue-100 text-blue-600'
                  }`}>
                    {event.action === 'APPROVED' ? <CheckCircle2 size={16} /> : <ArrowRight size={16} />}
                  </div>
                  <div className="ml-12">
                    <div className="text-sm font-bold text-gray-900">{event.action}</div>
                    <div className="text-xs text-gray-500 mb-1">
                      {new Date(event.createdAt).toLocaleString()}
                    </div>
                    <div className="flex items-center gap-1 text-xs text-gray-600 mb-2">
                      <User size={12} /> {event.user?.fullName}
                    </div>
                    {event.comments && (
                      <div className="bg-gray-50 p-2 rounded text-xs text-gray-600 italic flex gap-2">
                        <MessageSquare size={12} className="shrink-0" /> "{event.comments}"
                      </div>
                    )}
                  </div>
                </div>
              ))}
              
              {/* Passo Atual */}
              {record.status === 'IN_PROGRESS' && (
                <div className="relative flex items-start gap-4">
                  <div className="absolute left-0 mt-1 w-10 h-10 rounded-full border-4 border-white bg-blue-600 text-white flex items-center justify-center shadow-md animate-pulse">
                    <Clock size={16} />
                  </div>
                  <div className="ml-12">
                    <div className="text-sm font-bold text-blue-600">Aguardando: {record.currentStep?.name}</div>
                    <div className="text-xs text-gray-400 italic">Pendente no departamento responsável</div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EvaluationDetailPage;