$filePath = "C:\projetos\avaliacao-fornecedores\frontend\src\pages\FormBuilderPage.js"

$fileContent = @"
import React, { useState, useEffect, useCallback } from `"react`";
import { useParams, useNavigate } from `"react-router-dom`";
import api from `"../api/axios`";
import toast from `"react-hot-toast`";
import {
  FiLayers, FiPlus, FiArrowLeft, FiTrash2, FiEdit2, FiCheckCircle, FiX, FiAlignLeft, FiList
} from `"react-icons/fi`";

function FormBuilderPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // Modais
  const [showSectionModal, setShowSectionModal] = useState(false);
  const [showFieldModal, setShowFieldModal] = useState(false);
  
  // Estados para nova Seção
  const [sectionName, setSectionName] = useState(`"`");
  
  // Estados para novo Campo (Pergunta)
  const [fieldLabel, setFieldLabel] = useState(`"`");
  const [fieldType, setFieldType] = useState(`"SHORT_TEXT`");
  const [fieldKey, setFieldKey] = useState(`"`");
  const [targetSectionId, setTargetSectionId] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadForm = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/forms/`${id}`);
      setForm(res.data.data);
    } catch (error) {
      toast.error(`"Erro ao carregar o formulário.`");
      navigate(`"/forms`");
    }
    setLoading(false);
  }, [id, navigate]);

  useEffect(() => {
    loadForm();
  }, [loadForm]);

  // --- FUNÇÕES DE CRIAÇÃO ---

  const handleCreateSection = async () => {
    if (!sectionName.trim()) return toast.error(`"Nome da seção é obrigatório.`");
    setSaving(true);
    try {
      await api.post(`/forms/`${id}/sections`, { name: sectionName });
      toast.success(`"Seção criada!`");
      setShowSectionModal(false);
      setSectionName(`"`");
      loadForm();
    } catch (error) {
      toast.error(error.response?.data?.message || `"Erro ao criar seção.`");
    }
    setSaving(false);
  };

  const handleCreateField = async () => {
    if (!fieldLabel.trim() || !fieldKey.trim()) return toast.error(`"Chave e Título são obrigatórios.`");
    setSaving(true);
    try {
      await api.post(`/forms/`${id}/fields`, {
        label: fieldLabel,
        fieldKey: fieldKey,
        fieldType: fieldType,
        sectionId: targetSectionId
      });
      toast.success(`"Pergunta adicionada!`");
      setShowFieldModal(false);
      setFieldLabel(`"`"); setFieldKey(`"`"); setFieldType(`"SHORT_TEXT`"); setTargetSectionId(null);
      loadForm();
    } catch (error) {
      toast.error(error.response?.data?.message || `"Erro ao criar pergunta.`");
    }
    setSaving(false);
  };

  // --- FUNÇÕES DE EXCLUSÃO ---

  const handleDeleteSection = async (sectionId) => {
    if(!window.confirm(`"Deseja mesmo remover esta seção? As perguntas voltarão para a raiz.`")) return;
    try {
      await api.delete(`/forms/sections/`${sectionId}`);
      toast.success(`"Seção removida.`");
      loadForm();
    } catch (error) { toast.error(`"Erro ao remover seção.`"); }
  };

  const handleDeleteField = async (fieldId) => {
    if(!window.confirm(`"Remover esta pergunta?`")) return;
    try {
      await api.delete(`/forms/fields/`${fieldId}`);
      toast.success(`"Pergunta removida.`");
      loadForm();
    } catch (error) { toast.error(`"Erro ao remover pergunta.`"); }
  };

  if (loading) return <div className=`"card text-center py-16`"><div className=`"w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto`"></div></div>;
  if (!form) return null;

  return (
    <div className=`"space-y-6`">
      <div className=`"flex items-center justify-between flex-wrap gap-4`">
        <div className=`"flex items-center gap-3`">
          <button onClick={() => navigate(`"/forms`")} className=`"btn-ghost p-2 text-gray-500`"><FiArrowLeft size={20} /></button>
          <div>
            <h1 className=`"page-title`">{form.name}</h1>
            <p className=`"page-subtitle`">Construtor de Formulário</p>
          </div>
        </div>
        <div className=`"flex gap-2`">
          <button onClick={() => setShowSectionModal(true)} className=`"btn-secondary flex items-center gap-2`"><FiPlus size={16} /> Nova Seção</button>
          <button onClick={() => { setTargetSectionId(null); setShowFieldModal(true); }} className=`"btn-primary flex items-center gap-2`"><FiPlus size={16} /> Nova Pergunta (Raiz)</button>
        </div>
      </div>

      <div className=`"space-y-6`">
        
        {form.formSections?.map(section => (
          <div key={section.id} className=`"card border-l-4 border-primary shadow-sm`">
            <div className=`"flex justify-between items-center mb-4 pb-2`" style={{ borderBottom: `"1px solid var(--border-color)`" }}>
              <h2 className=`"text-lg font-bold flex items-center gap-2 text-primary`"><FiLayers /> {section.name}</h2>
              <div className=`"flex gap-2`">
                <button onClick={() => { setTargetSectionId(section.id); setShowFieldModal(true); }} className=`"btn-primary text-xs flex items-center gap-1 py-1`"><FiPlus /> Add Pergunta Aqui</button>
                <button onClick={() => handleDeleteSection(section.id)} className=`"btn-ghost text-red-500 p-1`"><FiTrash2 /></button>
              </div>
            </div>

            <div className=`"space-y-2 pl-4`">
              {section.fields?.length === 0 ? (
                <p className=`"text-sm text-gray-400 italic`">Nenhuma pergunta nesta seção. Clique em `"Add Pergunta Aqui`".</p>
              ) : (
                section.fields?.map(field => (
                  <div key={field.id} className=`"flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700`">
                    <div>
                      <span className=`"font-semibold text-sm mr-2`">{field.label}</span>
                      <span className=`"text-xs bg-gray-200 dark:bg-gray-700 px-2 py-1 rounded text-gray-600 dark:text-gray-300`">{field.fieldType}</span>
                    </div>
                    <button onClick={() => handleDeleteField(field.id)} className=`"text-red-500 hover:text-red-700`"><FiTrash2 size={14} /></button>
                  </div>
                ))
              )}
            </div>
          </div>
        ))}

        {form.formFields?.length > 0 && (
          <div className=`"card border-l-4 border-gray-400 shadow-sm mt-8`">
            <h2 className=`"text-lg font-bold mb-4 pb-2 text-gray-600`" style={{ borderBottom: `"1px solid var(--border-color)`" }}>Perguntas Soltas (Sem Seção)</h2>
            <div className=`"space-y-2 pl-4`">
              {form.formFields.map(field => (
                <div key={field.id} className=`"flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700`">
                  <div>
                    <span className=`"font-semibold text-sm mr-2`">{field.label}</span>
                    <span className=`"text-xs bg-gray-200 dark:bg-gray-700 px-2 py-1 rounded text-gray-600 dark:text-gray-300`">{field.fieldType}</span>
                  </div>
                  <button onClick={() => handleDeleteField(field.id)} className=`"text-red-500 hover:text-red-700`"><FiTrash2 size={14} /></button>
                </div>
              ))}
            </div>
          </div>
        )}

        {form.formSections?.length === 0 && form.formFields?.length === 0 && (
          <div className=`"text-center py-12 text-gray-400`">
            <FiAlignLeft size={48} className=`"mx-auto mb-4 opacity-50`" />
            <p>Este formulário está vazio.</p>
            <p className=`"text-sm mt-2`">Comece criando uma Seção ou adicionando uma Pergunta.</p>
          </div>
        )}

      </div>

      {showSectionModal && (
        <div className=`"modal-overlay`" onClick={() => setShowSectionModal(false)}>
          <div className=`"modal-content max-w-md`" onClick={e => e.stopPropagation()}>
            <div className=`"flex items-center justify-between px-6 py-4 border-b`"><h2 className=`"font-bold`">Nova Seção</h2><button onClick={() => setShowSectionModal(false)}><FiX /></button></div>
            <div className=`"p-6`">
              <label className=`"label-field`">Nome da Seção</label>
              <input type=`"text`" value={sectionName} onChange={e => setSectionName(e.target.value)} className=`"input-field`" placeholder=`"Ex: Dados do Motorista`" autoFocus />
            </div>
            <div className=`"flex justify-end gap-3 px-6 py-4 border-t`">
              <button onClick={() => setShowSectionModal(false)} className=`"btn-secondary`">Cancelar</button>
              <button onClick={handleCreateSection} disabled={saving} className=`"btn-primary`">Salvar Seção</button>
            </div>
          </div>
        </div>
      )}

      {showFieldModal && (
        <div className=`"modal-overlay`" onClick={() => setShowFieldModal(false)}>
          <div className=`"modal-content max-w-md`" onClick={e => e.stopPropagation()}>
            <div className=`"flex items-center justify-between px-6 py-4 border-b`"><h2 className=`"font-bold`">Nova Pergunta</h2><button onClick={() => setShowFieldModal(false)}><FiX /></button></div>
            <div className=`"p-6 space-y-4`">
              <div>
                <label className=`"label-field`">Título da Pergunta (Label) *</label>
                <input type=`"text`" value={fieldLabel} onChange={e => setFieldLabel(e.target.value)} className=`"input-field`" placeholder=`"Ex: Qual o nome do motorista?`" autoFocus />
              </div>
              <div>
                <label className=`"label-field`">Chave de Identificação Única (Sem espaços) *</label>
                <input type=`"text`" value={fieldKey} onChange={e => setFieldKey(e.target.value.replace(/\s+/g, '_').toLowerCase())} className=`"input-field`" placeholder=`"Ex: nome_motorista`" />
              </div>
              <div>
                <label className=`"label-field`">Tipo de Resposta</label>
                <select value={fieldType} onChange={e => setFieldType(e.target.value)} className=`"input-field`">
                  <option value=`"SHORT_TEXT`">Texto Curto</option>
                  <option value=`"LONG_TEXT`">Texto Longo</option>
                  <option value=`"NUMERIC`">Número</option>
                  <option value=`"RATING_SCALE`">Escala de Nota (1 a 5)</option>
                  <option value=`"CHECKBOX`">Caixa de Seleção (Sim/Não)</option>
                </select>
              </div>
            </div>
            <div className=`"flex justify-end gap-3 px-6 py-4 border-t`">
              <button onClick={() => setShowFieldModal(false)} className=`"btn-secondary`">Cancelar</button>
              <button onClick={handleCreateField} disabled={saving} className=`"btn-primary`">Salvar Pergunta</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default FormBuilderPage;
"@

[System.IO.File]::WriteAllText($filePath, $fileContent, [System.Text.Encoding]::UTF8)

Write-Host "Arquivo FormBuilderPage.js criado/atualizado com sucesso em $filePath" -ForegroundColor Green