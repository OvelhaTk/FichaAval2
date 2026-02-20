import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { GitMerge, Plus, ArrowRight, Trash2, Settings, CheckCircle } from 'lucide-react';

const WorkflowsPage = () => {
  const [workflows, setWorkflows] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  // Estado para a criação dinâmica de um novo Workflow
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    steps: [{ name: 'Nova Etapa', departmentId: '' }] // Começa com 1 etapa vazia
  });

  useEffect(() => {
    fetchWorkflows();
    fetchDepartments();
  }, []);

  const fetchWorkflows = async () => {
    try {
      const response = await api.get('/workflows');
      setWorkflows(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Erro ao carregar workflows:', error);
      setLoading(false);
    }
  };

  const fetchDepartments = async () => {
    try {
      const response = await api.get('/departments');
      setDepartments(response.data);
    } catch (error) {
      console.error('Erro ao carregar departamentos:', error);
      // Fallback para teste visual
      setDepartments([
        { id: '1', name: 'Compras' },
        { id: '2', name: 'Financeiro' },
        { id: '3', name: 'Qualidade' },
        { id: '4', name: 'Diretoria' }
      ]);
    }
  };

  // Funções para manipular as Etapas Dinâmicas
  const handleAddStep = () => {
    setFormData({
      ...formData,
      steps: [...formData.steps, { name: '', departmentId: '' }]
    });
  };

  const handleRemoveStep = (index) => {
    const newSteps = formData.steps.filter((_, i) => i !== index);
    setFormData({ ...formData, steps: newSteps });
  };

  const handleStepChange = (index, field, value) => {
    const newSteps = [...formData.steps];
    newSteps[index][field] = value;
    setFormData({ ...formData, steps: newSteps });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Formata a ordem das etapas antes de enviar para o Backend
    const payload = {
      name: formData.name,
      description: formData.description,
      steps: formData.steps.map((step, index) => ({
        ...step,
        order: index + 1 // Garante que a Etapa 1 seja executada primeiro
      }))
    };

    try {
      await api.post('/workflows', payload);
      alert('Fluxo de aprovação criado com sucesso!');
      setShowModal(false);
      setFormData({ name: '', description: '', steps: [{ name: '', departmentId: '' }] });
      fetchWorkflows();
    } catch (error) {
      alert('Erro ao criar Workflow. Verifique se preencheu todos os campos.');
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Cabeçalho */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <GitMerge className="text-purple-600" /> Motor de Processos (Workflows)
          </h1>
          <p className="text-gray-500 text-sm mt-1">Desenhe as regras e etapas de aprovação da sua empresa.</p>
        </div>
        
        <button 
          onClick={() => setShowModal(true)}
          className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 flex items-center gap-2 font-medium transition-colors shadow-sm"
        >
          <Plus size={18} /> Criar Novo Fluxo
        </button>
      </div>

      {/* Lista de Workflows Ativos (Cards) */}
      {loading ? (
        <div className="p-8 text-center text-gray-500">A carregar fluxos...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {workflows.map((wf) => (
            <div key={wf.id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-lg font-bold text-gray-900">{wf.name}</h3>
                  <p className="text-sm text-gray-500">{wf.description}</p>
                </div>
                <button className="text-gray-400 hover:text-purple-600">
                  <Settings size={20} />
                </button>
              </div>

              {/* Renderização Visual da Timeline do Workflow */}
              <div className="mt-6 bg-gray-50 p-4 rounded-lg border border-gray-100">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">Caminho de Aprovação:</p>
                <div className="flex flex-wrap items-center gap-2">
                  {wf.steps?.sort((a, b) => a.order - b.order).map((step, index) => (
                    <React.Fragment key={step.id}>
                      <div className="bg-white px-3 py-1.5 rounded border border-gray-200 text-sm font-medium text-gray-700 shadow-sm flex items-center gap-1.5">
                        <span className="bg-purple-100 text-purple-700 w-5 h-5 rounded-full flex items-center justify-center text-xs">
                          {step.order}
                        </span>
                        {step.name}
                      </div>
                      {index < wf.steps.length - 1 && (
                        <ArrowRight size={16} className="text-gray-400" />
                      )}
                    </React.Fragment>
                  ))}
                  <CheckCircle size={20} className="text-green-500 ml-1" />
                </div>
              </div>
            </div>
          ))}
          
          {workflows.length === 0 && !loading && (
             <div className="col-span-full p-12 text-center border-2 border-dashed border-gray-300 rounded-xl text-gray-500">
               Nenhum fluxo configurado. Clique em "Criar Novo Fluxo" para começar.
             </div>
          )}
        </div>
      )}

      {/* Modal Construtor de Workflow */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h2 className="text-xl font-bold flex items-center gap-2 text-gray-800">
                <GitMerge className="text-purple-600" /> Desenhar Novo Fluxo
              </h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600 font-bold text-xl">&times;</button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1">
              <form id="workflowForm" onSubmit={handleSubmit} className="space-y-6">
                {/* Dados Básicos */}
                <div className="bg-gray-50 p-4 rounded-lg border border-gray-100 space-y-4">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-1">Nome do Processo</label>
                    <input 
                      required type="text" placeholder="Ex: Homologação de Fornecedor Premium"
                      className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-purple-500 outline-none"
                      value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Descrição</label>
                    <input 
                      type="text" placeholder="Para que serve este fluxo?"
                      className="w-full border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-purple-500 outline-none"
                      value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})}
                    />
                  </div>
                </div>

                {/* Construtor de Etapas (Steps) */}
                <div>
                  <div className="flex justify-between items-center mb-3">
                    <label className="block text-sm font-bold text-gray-700">Sequência de Aprovação</label>
                    <button 
                      type="button" onClick={handleAddStep}
                      className="text-sm bg-purple-100 text-purple-700 px-3 py-1.5 rounded-lg hover:bg-purple-200 font-medium flex items-center gap-1"
                    >
                      <Plus size={16} /> Adicionar Etapa
                    </button>
                  </div>
                  
                  <div className="space-y-3">
                    {formData.steps.map((step, index) => (
                      <div key={index} className="flex items-center gap-3 bg-white border border-gray-200 p-3 rounded-lg shadow-sm">
                        <div className="bg-gray-800 text-white w-8 h-8 rounded flex items-center justify-center font-bold">
                          {index + 1}
                        </div>
                        
                        <div className="flex-1 grid grid-cols-2 gap-3">
                          <input 
                            required type="text" placeholder="Nome da Etapa (Ex: Análise Jurídica)"
                            className="border border-gray-300 rounded-lg p-2 outline-none focus:border-purple-500"
                            value={step.name} onChange={(e) => handleStepChange(index, 'name', e.target.value)}
                          />
                          <select 
                            required
                            className="border border-gray-300 rounded-lg p-2 outline-none focus:border-purple-500"
                            value={step.departmentId} onChange={(e) => handleStepChange(index, 'departmentId', e.target.value)}
                          >
                            <option value="">Selecione o Departamento...</option>
                            {departments.map(d => (
                              <option key={d.id} value={d.id}>{d.name}</option>
                            ))}
                          </select>
                        </div>

                        {formData.steps.length > 1 && (
                          <button 
                            type="button" onClick={() => handleRemoveStep(index)}
                            className="text-red-400 hover:text-red-600 p-2"
                          >
                            <Trash2 size={20} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </form>
            </div>

            {/* Rodapé do Modal */}
            <div className="p-4 border-t border-gray-100 bg-gray-50 flex justify-end gap-3">
              <button type="button" onClick={() => setShowModal(false)} className="px-5 py-2 text-gray-600 hover:bg-gray-200 rounded-lg font-medium transition-colors">
                Cancelar
              </button>
              <button type="submit" form="workflowForm" className="px-5 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 font-medium shadow-sm transition-colors">
                Salvar Workflow
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WorkflowsPage;