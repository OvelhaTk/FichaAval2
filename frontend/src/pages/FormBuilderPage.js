import React, { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../api/axios";
import toast from "react-hot-toast";
import {
  FiLayers, FiPlus, FiArrowLeft, FiTrash2, FiX, FiAlignLeft, FiCode, FiLoader, FiCheck, FiCopy, FiCpu
} from "react-icons/fi";

const TEXTO_PADRAO = `[SECAO] 1. Informações Básicas
[PERGUNTA]
TITULO = Nome do Motorista
TIPO = TEXTO_CURTO
OBRIGATORIO = SIM

[PERGUNTA]
TITULO = Data de Chegada
TIPO = DATA
OBRIGATORIO = SIM

[SECAO] 2. Inspeção da Carga
[PERGUNTA]
TITULO = Temperatura da Carga (°C)
TIPO = NUMERO
OBRIGATORIO = SIM

[PERGUNTA]
TITULO = Estado Geral da Embalagem
TIPO = NOTA_1_A_5
OBRIGATORIO = SIM`;

const PROMPT_GEMINI = `Aja como um formatador de sistemas. Eu vou te passar um rascunho de um formulário bagunçado, e você deve formatá-lo EXATAMENTE usando as regras abaixo. Não adicione nenhum texto extra, apenas me devolva o código formatado.

REGRAS:
1. Para cada grupo de perguntas, crie uma linha com: [SECAO] Nome da Seção
2. Para cada pergunta dentro da seção, inicie com a linha: [PERGUNTA]
3. Abaixo de [PERGUNTA], crie 3 linhas obrigatórias:
TITULO = (escreva a pergunta aqui)
TIPO = (escolha APENAS UMA das opções: TEXTO_CURTO, TEXTO_LONGO, NUMERO, NOTA_1_A_5, CAIXA_MARCACAO, DATA, ARQUIVO)
OBRIGATORIO = (escreva SIM ou NAO)

Aqui está o meu rascunho bagunçado:
(COLE SUAS PERGUNTAS AQUI)`;

function FormBuilderPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // Modais de Criação Manual
  const [showSectionModal, setShowSectionModal] = useState(false);
  const [showFieldModal, setShowFieldModal] = useState(false);
  const [sectionName, setSectionName] = useState("");
  const [fieldLabel, setFieldLabel] = useState("");
  const [fieldType, setFieldType] = useState("SHORT_TEXT");
  const [fieldKey, setFieldKey] = useState("");
  const [targetSectionId, setTargetSectionId] = useState(null);
  
  // Modal de Importação Avançada
  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState(TEXTO_PADRAO);
  const [importing, setImporting] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadForm = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/forms/${id}`);
      setForm(res.data.data);
    } catch (error) {
      toast.error("Erro ao carregar o formulário.");
      navigate("/forms");
    }
    setLoading(false);
  }, [id, navigate]);

  useEffect(() => { loadForm(); }, [loadForm]);

  const copyPromptToClipboard = () => {
    navigator.clipboard.writeText(PROMPT_GEMINI);
    toast.success("Comando copiado! Cole no Gemini ou ChatGPT.");
  };

  // --- TRADUTOR: TEXTO -> JSON ---
  const parseTextToJSON = (text) => {
    const jsonData = { secoes: [] };
    const parts = text.split(/\[SECAO\]/i);

    for (let i = 1; i < parts.length; i++) {
      const secText = parts[i].trim();
      const secLines = secText.split('\n').filter(l => l.trim() !== '');
      const tituloSecao = secLines[0].trim();
      
      const section = { titulo: tituloSecao, perguntas: [] };
      const perguntasParts = secText.substring(tituloSecao.length).split(/\[PERGUNTA\]/i);

      for (let j = 1; j < perguntasParts.length; j++) {
        const pText = perguntasParts[j];
        const pLines = pText.split('\n').map(l => l.trim());
        
        let titulo = "Pergunta sem título";
        let tipo = "SHORT_TEXT";
        let obrigatorio = false;

        pLines.forEach(line => {
          const upperLine = line.toUpperCase();
          if (upperLine.startsWith('TITULO') && line.includes('=')) {
            titulo = line.substring(line.indexOf('=') + 1).trim();
          }
          if (upperLine.startsWith('TIPO') && line.includes('=')) {
            const rawType = line.substring(line.indexOf('=') + 1).trim().toUpperCase();
            const map = {
              'TEXTO_CURTO': 'SHORT_TEXT', 'TEXTO_LONGO': 'LONG_TEXT',
              'NUMERO': 'NUMERIC', 'NOTA_1_A_5': 'RATING_SCALE',
              'CAIXA_MARCACAO': 'CHECKBOX', 'DATA': 'DATE', 'ARQUIVO': 'FILE_UPLOAD'
            };
            tipo = map[rawType] || 'SHORT_TEXT';
          }
          if (upperLine.startsWith('OBRIGATORIO') && line.includes('=')) {
            obrigatorio = upperLine.substring(upperLine.indexOf('=') + 1).trim() === 'SIM';
          }
        });

        section.perguntas.push({ texto: titulo, tipo, obrigatorio });
      }
      if (section.perguntas.length > 0) jsonData.secoes.push(section);
    }
    return jsonData;
  };

  const handleImportFromText = async () => {
    if (!importText.trim()) return toast.error("Cole o modelo na caixa de texto.");
    setImporting(true);
    
    try {
      const jsonData = parseTextToJSON(importText);
      if (jsonData.secoes.length === 0) throw new Error("Nenhuma [SECAO] ou [PERGUNTA] válida encontrada.");

      // Envia o JSON mastigado para o Backend processar (criaremos essa rota no próximo passo)
      await api.post(`/forms/${id}/import`, jsonData);
      
      toast.success("Formulário mágico gerado com sucesso!");
      setShowImportModal(false);
      loadForm();
    } catch (error) {
      toast.error(error.message || "Erro de formatação. Verifique se usou [SECAO] e [PERGUNTA] corretamente.");
    } finally {
      setImporting(false);
    }
  };

  // --- FUNÇÕES DE CRIAÇÃO MANUAL ---
  const handleCreateSection = async () => {
    if (!sectionName.trim()) return toast.error("Nome da seção é obrigatório.");
    setSaving(true);
    try {
      await api.post(`/forms/${id}/sections`, { name: sectionName });
      setShowSectionModal(false); setSectionName(""); loadForm();
    } catch (error) { toast.error("Erro ao criar seção."); }
    setSaving(false);
  };

  const handleCreateField = async () => {
    if (!fieldLabel.trim() || !fieldKey.trim()) return toast.error("Chave e Título são obrigatórios.");
    setSaving(true);
    try {
      await api.post(`/forms/${id}/fields`, { label: fieldLabel, fieldKey, fieldType, sectionId: targetSectionId });
      setShowFieldModal(false); setFieldLabel(""); setFieldKey(""); setTargetSectionId(null); loadForm();
    } catch (error) { toast.error("Erro ao criar pergunta."); }
    setSaving(false);
  };

  const handleDeleteSection = async (sectionId) => {
    if(!window.confirm("Deseja mesmo remover esta seção?")) return;
    await api.delete(`/forms/sections/${sectionId}`); loadForm();
  };

  const handleDeleteField = async (fieldId) => {
    if(!window.confirm("Remover esta pergunta?")) return;
    await api.delete(`/forms/fields/${fieldId}`); loadForm();
  };

  if (loading) return <div className="card text-center py-16"><div className="animate-spin w-10 h-10 border-4 border-primary border-t-transparent rounded-full mx-auto"></div></div>;
  if (!form) return null;

  return (
    <div className="space-y-6 pb-20">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate("/forms")} className="btn-ghost p-2 text-gray-500"><FiArrowLeft size={20} /></button>
          <div><h1 className="page-title">{form.name}</h1><p className="page-subtitle">Construtor de Formulário</p></div>
        </div>
        <div className="flex gap-2 items-center">
          <button onClick={() => setShowImportModal(true)} className="btn-secondary bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100 flex items-center gap-2">
            <FiCode size={18} /> Importação Inteligente
          </button>
          <button onClick={() => setShowSectionModal(true)} className="btn-secondary flex items-center gap-2"><FiPlus /> Nova Seção</button>
          <button onClick={() => { setTargetSectionId(null); setShowFieldModal(true); }} className="btn-primary flex items-center gap-2"><FiPlus /> Nova Pergunta</button>
        </div>
      </div>

      <div className="space-y-6">
        {form.formSections?.map(section => (
          <div key={section.id} className="card border-l-4 border-primary shadow-sm">
            <div className="flex justify-between items-center mb-4 pb-2 border-b border-gray-100 dark:border-gray-700">
              <h2 className="text-lg font-bold flex items-center gap-2 text-primary"><FiLayers /> {section.name}</h2>
              <div className="flex gap-2">
                <button onClick={() => { setTargetSectionId(section.id); setShowFieldModal(true); }} className="btn-primary text-xs flex items-center gap-1 py-1"><FiPlus /> Add Pergunta Aqui</button>
                <button onClick={() => handleDeleteSection(section.id)} className="btn-ghost text-red-500 p-1"><FiTrash2 /></button>
              </div>
            </div>
            <div className="space-y-2 pl-4">
              {section.fields?.length === 0 ? <p className="text-sm text-gray-400 italic">Nenhuma pergunta. Clique em "Add Pergunta Aqui".</p> : section.fields?.map(field => (
                <div key={field.id} className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700">
                  <div><span className="font-semibold text-sm mr-2">{field.label}</span><span className="text-xs bg-gray-200 dark:bg-gray-700 px-2 py-1 rounded">{field.fieldType}</span></div>
                  <button onClick={() => handleDeleteField(field.id)} className="text-red-500"><FiTrash2 size={14} /></button>
                </div>
              ))}
            </div>
          </div>
        ))}

        {form.formSections?.length === 0 && form.formFields?.length === 0 && (
          <div className="text-center py-16 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-dashed border-gray-300 dark:border-gray-700 text-gray-400">
            <FiAlignLeft size={48} className="mx-auto mb-4 opacity-50" />
            <p className="text-lg font-bold">Formulário vazio.</p>
            <p className="text-sm mt-2 mb-6">Monte manualmente ou use a importação inteligente por IA.</p>
            <button onClick={() => setShowImportModal(true)} className="btn-primary mx-auto flex items-center gap-2"><FiCode /> Abrir Importação Inteligente</button>
          </div>
        )}
      </div>

      {/* ========================================================= */}
      {/* MODAL DE IMPORTAÇÃO INTELIGENTE COM SPLIT-SCREEN            */}
      {/* ========================================================= */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setShowImportModal(false)}>
          <div className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl w-full max-w-6xl h-[85vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
            
            <div className="flex items-center justify-between px-6 py-4 border-b dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
              <h2 className="text-xl font-bold flex items-center gap-2 text-indigo-600 dark:text-indigo-400"><FiCode /> Editor Avançado de Formulários</h2>
              <button onClick={() => setShowImportModal(false)} className="text-gray-400 hover:text-gray-600"><FiX size={24}/></button>
            </div>
            
            <div className="flex flex-1 overflow-hidden">
              {/* COLUNA ESQUERDA: EDITOR */}
              <div className="w-1/2 flex flex-col border-r dark:border-gray-700 bg-white dark:bg-gray-900">
                <div className="p-4 bg-gray-100 dark:bg-gray-800 text-sm font-bold text-gray-600 dark:text-gray-300 border-b dark:border-gray-700">
                  Cole seu formulário formatado aqui:
                </div>
                <textarea 
                  value={importText} 
                  onChange={e => setImportText(e.target.value)} 
                  className="flex-1 w-full p-6 font-mono text-sm resize-none focus:outline-none focus:ring-2 focus:ring-inset focus:ring-indigo-500 bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-100"
                  placeholder="Cole seu código aqui..."
                  autoFocus
                ></textarea>
              </div>

              {/* COLUNA DIREITA: MANUAL E DICA DE IA */}
              <div className="w-1/2 overflow-y-auto bg-gray-50 dark:bg-gray-800/50 p-6 space-y-6">
                
                <div className="bg-indigo-100 dark:bg-indigo-900/40 border border-indigo-200 dark:border-indigo-700 p-5 rounded-xl">
                  <h3 className="text-indigo-800 dark:text-indigo-300 font-bold flex items-center gap-2 mb-2"><FiCpu size={20} /> O Jeito Mais Fácil (Mágica da IA)</h3>
                  <p className="text-sm text-indigo-700 dark:text-indigo-400 mb-4">
                    Suas perguntas estão bagunçadas num Word ou e-mail? Deixe o <strong>Gemini</strong> ou <strong>ChatGPT</strong> formatar para você! Copie o comando abaixo, cole na IA junto com suas perguntas, e copie a resposta direto para o quadro ao lado.
                  </p>
                  <button onClick={copyPromptToClipboard} className="w-full bg-white dark:bg-gray-800 hover:bg-gray-50 text-indigo-600 dark:text-indigo-400 font-bold py-2 px-4 rounded border border-indigo-300 dark:border-indigo-600 flex items-center justify-center gap-2 transition-all shadow-sm">
                    <FiCopy /> Copiar Comando para IA
                  </button>
                </div>

                <div>
                  <h3 className="font-bold text-gray-800 dark:text-gray-200 mb-3 border-b pb-2">Como montar manualmente:</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">Para criar uma seção, digite <strong>[SECAO] Nome da Seção</strong></p>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">Abaixo dela, digite <strong>[PERGUNTA]</strong> e coloque os 3 atributos:</p>
                  
                  <div className="bg-gray-200 dark:bg-gray-700 p-3 rounded font-mono text-xs text-gray-800 dark:text-gray-200 mb-4">
                    [PERGUNTA]<br/>
                    TITULO = Qual é o peso?<br/>
                    TIPO = NUMERO<br/>
                    OBRIGATORIO = SIM
                  </div>
                  
                  <h4 className="font-bold text-sm mb-2 text-gray-700 dark:text-gray-300">Tipos Aceitos:</h4>
                  <ul className="text-xs space-y-2 text-gray-600 dark:text-gray-400">
                    <li><strong className="text-primary">TEXTO_CURTO</strong> (Nomes, placas)</li>
                    <li><strong className="text-primary">TEXTO_LONGO</strong> (Observações, avarias)</li>
                    <li><strong className="text-primary">NUMERO</strong> (Apenas valores numéricos)</li>
                    <li><strong className="text-primary">NOTA_1_A_5</strong> (Gera 5 estrelas clicáveis)</li>
                    <li><strong className="text-primary">CAIXA_MARCACAO</strong> (Resposta Sim ou Não)</li>
                    <li><strong className="text-primary">DATA</strong> (Abre calendário)</li>
                    <li><strong className="text-primary">ARQUIVO</strong> (Upload de foto ou PDF)</li>
                  </ul>
                </div>

              </div>
            </div>

            <div className="flex justify-end gap-3 px-6 py-4 border-t dark:border-gray-700 bg-white dark:bg-gray-900">
              <button onClick={() => setShowImportModal(false)} className="btn-secondary px-6">Cancelar</button>
              <button onClick={handleImportFromText} disabled={importing} className="btn-primary flex items-center gap-2 px-8 py-2 text-lg">
                {importing ? <FiLoader className="animate-spin" /> : <FiCheck />} 
                {importing ? "Montando Formulário..." : "Gerar Formulário"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modais Manuais (Mantidos para edições rápidas) */}
      {showSectionModal && (
        <div className="modal-overlay" onClick={() => setShowSectionModal(false)}>
          <div className="modal-content max-w-md" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b dark:border-gray-700"><h2 className="font-bold">Nova Seção</h2><button onClick={() => setShowSectionModal(false)}><FiX /></button></div>
            <div className="p-6">
              <label className="label-field">Nome da Seção</label>
              <input type="text" value={sectionName} onChange={e => setSectionName(e.target.value)} className="input-field" autoFocus />
            </div>
            <div className="flex justify-end gap-3 px-6 py-4 border-t dark:border-gray-700">
              <button onClick={() => setShowSectionModal(false)} className="btn-secondary">Cancelar</button>
              <button onClick={handleCreateSection} disabled={saving} className="btn-primary">Salvar</button>
            </div>
          </div>
        </div>
      )}

      {showFieldModal && (
        <div className="modal-overlay" onClick={() => setShowFieldModal(false)}>
          <div className="modal-content max-w-md" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b dark:border-gray-700"><h2 className="font-bold">Nova Pergunta</h2><button onClick={() => setShowFieldModal(false)}><FiX /></button></div>
            <div className="p-6 space-y-4">
              <div>
                <label className="label-field">Título *</label>
                <input type="text" value={fieldLabel} onChange={e => {
                  setFieldLabel(e.target.value);
                  if(!fieldKey) setFieldKey(e.target.value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "_").replace(/[^a-z0-9_]/g, ""));
                }} className="input-field" autoFocus />
              </div>
              <div><label className="label-field">Chave (Sistema) *</label><input type="text" value={fieldKey} onChange={e => setFieldKey(e.target.value.replace(/\s+/g, '_').toLowerCase())} className="input-field bg-gray-50 dark:bg-gray-800" /></div>
              <div>
                <label className="label-field">Tipo</label>
                <select value={fieldType} onChange={e => setFieldType(e.target.value)} className="input-field">
                  <option value="SHORT_TEXT">Texto Curto</option>
                  <option value="LONG_TEXT">Texto Longo</option>
                  <option value="NUMERIC">Número</option>
                  <option value="RATING_SCALE">Escala de Nota (1 a 5)</option>
                  <option value="CHECKBOX">Caixa de Seleção (Sim/Não)</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-3 px-6 py-4 border-t dark:border-gray-700">
              <button onClick={() => setShowFieldModal(false)} className="btn-secondary">Cancelar</button>
              <button onClick={handleCreateField} disabled={saving} className="btn-primary">Salvar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default FormBuilderPage;