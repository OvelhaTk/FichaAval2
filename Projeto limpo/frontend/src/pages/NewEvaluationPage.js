import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import api from "../api/axios";
import toast from "react-hot-toast";
import {
  FiPlusCircle, FiSearch, FiTruck, FiClipboard, FiCalendar,
  FiFileText, FiCheckCircle, FiArrowLeft, FiAlertTriangle, FiLoader,
  FiX, FiCopy, FiUserPlus
} from "react-icons/fi";

function todayDate() {
  var d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function formatCnpjExibition(c) {
  if (!c || c.length !== 14) return c || "-";
  return c.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
}

function NewEvaluationPage() {
  var navigate = useNavigate();
  var { isAdmin, isSupplies } = useAuth();

  var [suppliers, setSuppliers] = useState([]);
  var [loadingSuppliers, setLoadingSuppliers] = useState(false);
  var [supplierSearch, setSupplierSearch] = useState("");
  var [selectedSupplier, setSelectedSupplier] = useState(null);
  var [showSupplierList, setShowSupplierList] = useState(false);

  // Dados da NF
  var [invoiceNumber, setInvoiceNumber] = useState("");
  var [deliveryDate, setDeliveryDate] = useState(todayDate());
  var [purchaseOrder, setPurchaseOrder] = useState("");
  var [contractReference, setContractReference] = useState("");

  // Modais e Alertas
  var [duplicateWarning, setDuplicateWarning] = useState(null);
  var [duplicateJustification, setDuplicateJustification] = useState("");
  var [showDuplicateModal, setShowDuplicateModal] = useState(false);
  var [showPromptModal, setShowPromptModal] = useState(false);
  var [showQuickCreateModal, setShowQuickCreateModal] = useState(false);
  
  // Cadastro Rápido
  var [newSupplierData, setNewSupplierData] = useState({ cnpj: "", legalName: "", city: "", state: "", address: "", zipCode: "" });
  
  var [saving, setSaving] = useState(false);
  var searchTimeoutRef = useRef(null);

  // ============================================
  // BUSCA DE FORNECEDORES (CORRIGIDA)
  // ============================================
  
  function handleSearchChange(e) {
    var rawValue = e.target.value;
    setSupplierSearch(rawValue);
    var numericOnly = rawValue.replace(/\D/g, "");

    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    
    if (rawValue.length < 3) {
      setSuppliers([]);
      setShowSupplierList(false);
      return;
    }

    searchTimeoutRef.current = setTimeout(async function() {
      setLoadingSuppliers(true);
      try {
        // Busca enviando tanto o texto quanto o número limpo
        var term = numericOnly.length >= 11 ? numericOnly : rawValue;
        var res = await api.get("/suppliers?search=" + encodeURIComponent(term) + "&limit=10");
        
        var found = (res.data && res.data.data && res.data.data.data) ? res.data.data.data : [];
        setSuppliers(found);
        setShowSupplierList(true);

        // Se digitou CNPJ completo e não existe no banco local
        if (numericOnly.length === 14 && found.length === 0) {
          setShowSupplierList(false);
          setNewSupplierData({ cnpj: numericOnly, legalName: "", city: "", state: "", address: "", zipCode: "" });
          setShowPromptModal(true);
        }
      } catch (error) { console.error("Erro na busca", error); }
      setLoadingSuppliers(false);
    }, 500);
  }

  function selectSupplier(supplier) {
    setSelectedSupplier(supplier);
    setSupplierSearch("");
    setShowSupplierList(false);
    setDuplicateWarning(null);
  }

  // ============================================
  // AUTO-CADASTRO (BUSCA NAS APIs EXTERNAS)
  // ============================================

  async function handlePromptYes() {
    setShowPromptModal(false);
    var toastId = toast.loading("Consultando Receita Federal e APIs...");
    setSaving(true);

    try {
      // Chama o serviço de busca de CNPJ do backend que consulta as 5 APIs
      var resCnpj = await api.get("/suppliers/cnpj/" + newSupplierData.cnpj);
      var apiData = (resCnpj.data && resCnpj.data.data && resCnpj.data.data.supplier) ? resCnpj.data.data.supplier : null;

      if (apiData && apiData.legalName) {
        // Cadastro automático com os dados retornados
        var resCreate = await api.post("/suppliers", {
          cnpj: newSupplierData.cnpj,
          legalName: apiData.legalName,
          tradeName: apiData.tradeName || null,
          address: apiData.address || null,
          city: apiData.city || null,
          state: apiData.state || null,
          zipCode: apiData.zipCode || null,
          isActive: true
        });

        if (resCreate.data && resCreate.data.data) {
          toast.success("Fornecedor cadastrado com sucesso!", { id: toastId });
          selectSupplier(resCreate.data.data);
          setSaving(false);
          return;
        }
      }
      throw new Error("Dados não encontrados");
    } catch (error) {
      toast.error("Não foi possível cadastrar automaticamente. Preencha manualmente.", { id: toastId });
      setShowQuickCreateModal(true);
    }
    setSaving(false);
  }

  async function handleQuickSaveSupplier() {
    if (!newSupplierData.legalName.trim()) { toast.error("Razão Social é obrigatória."); return; }
    setSaving(true);
    try {
      var res = await api.post("/suppliers", newSupplierData);
      toast.success("Fornecedor cadastrado!");
      setShowQuickCreateModal(false);
      selectSupplier(res.data.data);
    } catch (error) { toast.error("Erro ao salvar fornecedor."); }
    setSaving(false);
  }

  // ============================================
  // VERIFICAÇÃO DE DUPLICIDADE (CNPJ + NF)
  // ============================================

  useEffect(function() {
    if (!selectedSupplier || !invoiceNumber) return;
    var timer = setTimeout(async function() {
      try {
        var res = await api.post("/suppliers/check-duplicate", { 
          cnpj: selectedSupplier.cnpj, 
          invoiceNumber: invoiceNumber 
        });
        if (res.data && res.data.data && res.data.data.isDuplicate) {
          setDuplicateWarning(res.data.data);
        } else {
          setDuplicateWarning(null);
        }
      } catch (e) {}
    }, 600);
    return function() { clearTimeout(timer); };
  }, [invoiceNumber, selectedSupplier]);

  // ============================================
  // FINALIZAR CRIAÇÃO
  // ============================================

  async function handleSubmit(e) {
    e.preventDefault();
    if (!selectedSupplier) { toast.error("Selecione um fornecedor."); return; }
    if (!invoiceNumber.trim()) { toast.error("Informe o número da Nota Fiscal."); return; }

    if (duplicateWarning && !duplicateJustification.trim()) {
      setShowDuplicateModal(true);
      return;
    }
    
    setSaving(true);
    try {
      var body = {
        supplierId: selectedSupplier.id,
        invoiceNumber: invoiceNumber.trim(),
        deliveryDate: deliveryDate,
        purchaseOrder: purchaseOrder.trim() || null,
        contractReference: duplicateWarning ? "[DUPLICADA] " + duplicateJustification : contractReference
      };
      var res = await api.post("/evaluations", body);
      toast.success("Avaliação iniciada com sucesso!");
      navigate("/evaluations/" + res.data.data.id);
    } catch (error) {
      toast.error(error.response?.data?.message || "Erro ao criar avaliação.");
    }
    setSaving(false);
  }

  if (!isAdmin && !isSupplies) {
    return (
      <div className="card text-center py-16">
        <FiAlertTriangle size={48} className="text-warning mx-auto mb-4" />
        <p>Acesso negado. Apenas Suprimentos podem iniciar avaliações.</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20">
      <div className="flex items-center gap-4">
        <button type="button" onClick={() => navigate(-1)} className="btn-ghost p-2"><FiArrowLeft size={20} /></button>
        <div>
          <h1 className="page-title">Nova Avaliação</h1>
          <p className="page-subtitle">Inicie o processo de recebimento</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* CARD: FORNECEDOR */}
        <div className="card border-l-4 border-primary shadow-sm">
          <h2 className="text-sm font-bold mb-4 flex items-center gap-2"><FiTruck className="text-primary" /> Fornecedor</h2>
          
          {selectedSupplier ? (
            <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg flex justify-between items-center border border-gray-200 dark:border-gray-700">
              <div>
                <p className="font-bold text-lg">{selectedSupplier.legalName}</p>
                <p className="text-sm text-gray-500">CNPJ: {formatCnpjExibition(selectedSupplier.cnpj)}</p>
                {selectedSupplier.city && <p className="text-xs text-gray-400">{selectedSupplier.city}/{selectedSupplier.state}</p>}
              </div>
              <button type="button" onClick={() => setSelectedSupplier(null)} className="btn-secondary text-xs px-3">Trocar</button>
            </div>
          ) : (
            <div className="relative">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={supplierSearch}
                onChange={handleSearchChange}
                className="input-field pl-10 py-3 text-lg"
                placeholder="Digite o CNPJ do fornecedor..."
                autoFocus
              />
              {loadingSuppliers && <FiLoader className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-gray-400" />}
              
              {showSupplierList && suppliers.length > 0 && (
                <div className="absolute z-20 w-full mt-1 bg-white dark:bg-gray-800 border rounded shadow-2xl max-h-60 overflow-y-auto">
                  {suppliers.map(s => (
                    <button key={s.id} type="button" onClick={() => selectSupplier(s)} className="w-full text-left p-4 hover:bg-gray-100 dark:hover:bg-gray-700 border-b border-gray-100 dark:border-gray-700">
                      <p className="font-bold">{s.legalName}</p>
                      <p className="text-xs text-gray-500">{formatCnpjExibition(s.cnpj)}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* CARD: DADOS DA NOTA FISCAL */}
        <div className="card shadow-sm">
          <h2 className="text-sm font-bold mb-4 flex items-center gap-2"><FiFileText className="text-primary" /> Dados do Documento</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="label-field">Número da Nota Fiscal *</label>
              <input type="text" value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)} className="input-field text-xl font-bold" placeholder="000.000.000" />
            </div>
            <div>
              <label className="label-field">Data de Recebimento</label>
              <input type="date" value={deliveryDate} onChange={e => setDeliveryDate(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="label-field">Pedido de Compra (PO)</label>
              <input type="text" value={purchaseOrder} onChange={e => setPurchaseOrder(e.target.value)} className="input-field" placeholder="Opcional" />
            </div>
          </div>

          {duplicateWarning && (
            <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg flex gap-3">
              <FiAlertTriangle className="text-yellow-600 shrink-0" size={20} />
              <p className="text-sm text-yellow-700">Atenção: Já existe um registro para esta NF e Fornecedor. Uma justificativa será solicitada ao salvar.</p>
            </div>
          )}
        </div>

        <button type="submit" disabled={saving || !selectedSupplier} className="btn-primary w-full py-4 flex justify-center items-center gap-2 text-lg font-bold shadow-lg">
          {saving ? <FiLoader className="animate-spin" /> : <FiCheckCircle />}
          {saving ? "Processando..." : "Iniciar Avaliação"}
        </button>
      </form>

      {/* MODAL: PROMPT CADASTRAR NOVO */}
      {showPromptModal && (
        <div className="modal-overlay">
          <div className="modal-content max-w-sm p-6 text-center">
            <FiUserPlus size={48} className="text-primary mx-auto mb-4" />
            <h2 className="font-bold text-xl mb-2">Fornecedor não cadastrado</h2>
            <p className="text-sm text-gray-500 mb-6">O CNPJ {formatCnpjExibition(newSupplierData.cnpj)} não foi encontrado. Deseja realizar a busca automática e cadastrar?</p>
            <div className="flex gap-3">
              <button onClick={() => {setShowPromptModal(false); setSupplierSearch("");}} className="btn-secondary flex-1">Não</button>
              <button onClick={handlePromptYes} className="btn-primary flex-1">Sim, Buscar</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CADASTRO MANUAL (FALLBACK) */}
      {showQuickCreateModal && (
        <div className="modal-overlay">
          <div className="modal-content max-w-md p-6">
            <h2 className="font-bold text-lg mb-4">Cadastro de Fornecedor</h2>
            <div className="space-y-4">
              <div><label className="label-field text-xs">CNPJ</label><input type="text" value={formatCnpjExibition(newSupplierData.cnpj)} disabled className="input-field bg-gray-100" /></div>
              <div><label className="label-field">Razão Social *</label><input type="text" value={newSupplierData.legalName} onChange={e => setNewSupplierData({...newSupplierData, legalName: e.target.value})} className="input-field" /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="label-field">Cidade</label><input type="text" value={newSupplierData.city} onChange={e => setNewSupplierData({...newSupplierData, city: e.target.value})} className="input-field" /></div>
                <div><label className="label-field">UF</label><input type="text" value={newSupplierData.state} onChange={e => setNewSupplierData({...newSupplierData, state: e.target.value})} className="input-field" maxLength={2} /></div>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setShowQuickCreateModal(false)} className="btn-secondary flex-1">Cancelar</button>
              <button onClick={handleQuickSaveSupplier} className="btn-primary flex-1">Salvar e Selecionar</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: JUSTIFICATIVA DUPLICIDADE */}
      {showDuplicateModal && (
        <div className="modal-overlay">
          <div className="modal-content max-w-md p-6">
            <h2 className="font-bold text-lg mb-2">NF Duplicada Detectada</h2>
            <p className="text-sm text-gray-500 mb-4">Justifique por que você está criando um novo registro para a NF {invoiceNumber}.</p>
            <textarea
              value={duplicateJustification}
              onChange={e => setDuplicateJustification(e.target.value)}
              className="input-field min-h-[100px] mb-6"
              placeholder="Ex: Entrega complementar, correção de valores, etc..."
              autoFocus
            />
            <div className="flex gap-3">
              <button onClick={() => setShowDuplicateModal(false)} className="btn-secondary flex-1">Cancelar</button>
              <button onClick={handleSubmit} disabled={duplicateJustification.length < 5} className="btn-primary flex-1">Confirmar e Salvar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default NewEvaluationPage;