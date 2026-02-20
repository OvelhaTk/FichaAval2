import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import api from "../api/axios";
import toast from "react-hot-toast";
import {
  FiPlusCircle, FiSearch, FiTruck, FiClipboard, FiCalendar,
  FiFileText, FiCheckCircle, FiArrowLeft, FiAlertTriangle, FiLoader,
  FiX, FiCopy,
} from "react-icons/fi";

function todayDate() {
  var d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function NewEvaluationPage() {
  var navigate = useNavigate();
  var { isAdmin, isSupplies } = useAuth();

  var [suppliers, setSuppliers] = useState([]);
  var [loadingSuppliers, setLoadingSuppliers] = useState(false);
  var [supplierSearch, setSupplierSearch] = useState("");
  var [selectedSupplier, setSelectedSupplier] = useState(null);
  var [showSupplierList, setShowSupplierList] = useState(false);

  var [invoiceNumber, setInvoiceNumber] = useState("");
  var [deliveryDate, setDeliveryDate] = useState(todayDate());
  var [purchaseOrder, setPurchaseOrder] = useState("");
  var [contractReference, setContractReference] = useState("");

  var [duplicateWarning, setDuplicateWarning] = useState(null);
  var [duplicateJustification, setDuplicateJustification] = useState("");
  var [showDuplicateModal, setShowDuplicateModal] = useState(false);
  var [saving, setSaving] = useState(false);

  // Buscar fornecedores ao digitar
  useEffect(function() {
    if (supplierSearch.length < 2) {
      setSuppliers([]);
      return;
    }
    var timer = setTimeout(function() {
      searchSuppliers(supplierSearch);
    }, 400);
    return function() { clearTimeout(timer); };
  }, [supplierSearch]);

  async function searchSuppliers(term) {
    setLoadingSuppliers(true);
    try {
      var res = await api.get("/suppliers?search=" + encodeURIComponent(term) + "&limit=10");
      var data = res.data && res.data.data ? res.data.data : {};
      setSuppliers(data.data || []);
      setShowSupplierList(true);
    } catch (error) {
      // silencioso
    }
    setLoadingSuppliers(false);
  }

  function selectSupplier(supplier) {
    setSelectedSupplier(supplier);
    setSupplierSearch(supplier.legalName);
    setShowSupplierList(false);
    setDuplicateWarning(null);
    setDuplicateJustification("");
  }

  // Verificar duplicidade ao digitar NF
  useEffect(function() {
    if (!selectedSupplier || !invoiceNumber || invoiceNumber.length < 2) {
      setDuplicateWarning(null);
      return;
    }
    var timer = setTimeout(function() {
      checkDuplicate();
    }, 600);
    return function() { clearTimeout(timer); };
  }, [invoiceNumber, selectedSupplier]);

  async function checkDuplicate() {
    if (!selectedSupplier) return;
    try {
      var res = await api.post("/suppliers/check-duplicate", {
        cnpj: selectedSupplier.cnpj,
        invoiceNumber: invoiceNumber,
      });
      var data = res.data && res.data.data ? res.data.data : {};
      if (data.isDuplicate) {
        setDuplicateWarning(data);
      } else {
        setDuplicateWarning(null);
        setDuplicateJustification("");
      }
    } catch (error) {
      // silencioso
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();

    if (!selectedSupplier) {
      toast.error("Selecione um fornecedor.");
      return;
    }
    if (!invoiceNumber.trim()) {
      toast.error("Informe o numero da nota fiscal.");
      return;
    }
    if (!deliveryDate) {
      toast.error("Informe a data de entrega.");
      return;
    }

    // Se tem duplicata, abrir modal para pedir justificativa
    if (duplicateWarning && duplicateWarning.isDuplicate && !duplicateJustification.trim()) {
      setShowDuplicateModal(true);
      return;
    }

    await createEvaluation();
  }

  async function createEvaluation() {
    setSaving(true);
    try {
      var body = {
        supplierId: selectedSupplier.id,
        invoiceNumber: invoiceNumber.trim(),
        deliveryDate: deliveryDate,
        purchaseOrder: purchaseOrder.trim() || null,
        contractReference: contractReference.trim() || null,
      };

      // Se for duplicata, adicionar justificativa ao pedido de compra como referencia
      if (duplicateWarning && duplicateWarning.isDuplicate && duplicateJustification.trim()) {
        body.contractReference = (body.contractReference ? body.contractReference + " | " : "") + "[DUPLICADA] " + duplicateJustification.trim();
      }

      var res = await api.post("/evaluations", body);
      toast.success("Avaliacao criada com sucesso!");
      setShowDuplicateModal(false);
      var newId = res.data && res.data.data ? res.data.data.id : null;
      if (newId) {
        navigate("/evaluations/" + newId);
      } else {
        navigate("/evaluations");
      }
    } catch (error) {
      var msg = error.response && error.response.data ? error.response.data.message : "Erro ao criar avaliacao.";
      toast.error(msg);
    }
    setSaving(false);
  }

  function handleDuplicateConfirm() {
    if (!duplicateJustification.trim() || duplicateJustification.trim().length < 10) {
      toast.error("Justificativa deve ter pelo menos 10 caracteres.");
      return;
    }
    setShowDuplicateModal(false);
    createEvaluation();
  }

  if (!isAdmin && !isSupplies) {
    return (
      <div className="card text-center py-16">
        <FiAlertTriangle size={48} className="text-warning mx-auto mb-4" />
        <p style={{ color: "var(--text-secondary)" }}>Apenas Suprimentos e Admin podem criar avaliacoes.</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button onClick={function() { navigate(-1); }} className="btn-ghost p-2">
          <FiArrowLeft size={20} />
        </button>
        <div>
          <h1 className="page-title flex items-center gap-3">
            <FiPlusCircle size={28} style={{ color: "var(--color-primary)" }} />
            Nova Avaliacao
          </h1>
          <p className="page-subtitle">Crie um novo registro de avaliacao de fornecedor</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Selecionar Fornecedor */}
        <div className="card">
          <h2 className="text-sm font-bold mb-4 flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
            <FiTruck size={18} style={{ color: "var(--color-primary)" }} />
            Fornecedor *
          </h2>

          {selectedSupplier ? (
            <div className="flex items-center justify-between p-3 rounded-lg" style={{ backgroundColor: "var(--bg-hover)" }}>
              <div>
                <p className="font-medium" style={{ color: "var(--text-primary)" }}>{selectedSupplier.legalName}</p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {selectedSupplier.cnpjFormatted || selectedSupplier.cnpj}
                  {selectedSupplier.city ? " | " + selectedSupplier.city + "/" + (selectedSupplier.state || "") : ""}
                </p>
              </div>
              <button type="button" onClick={function() { setSelectedSupplier(null); setSupplierSearch(""); setDuplicateWarning(null); }} className="btn-ghost text-sm">
                Trocar
              </button>
            </div>
          ) : (
            <div className="relative">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--text-muted)" }} size={18} />
              <input
                type="text"
                value={supplierSearch}
                onChange={function(e) { setSupplierSearch(e.target.value); }}
                className="input-field pl-10"
                placeholder="Digite o nome ou CNPJ do fornecedor..."
                autoFocus
              />
              {loadingSuppliers && (
                <FiLoader className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin" style={{ color: "var(--text-muted)" }} size={18} />
              )}

              {showSupplierList && suppliers.length > 0 && (
                <div className="absolute z-10 w-full mt-1 max-h-60 overflow-y-auto dropdown-menu">
                  {suppliers.map(function(s) {
                    return (
                      <button key={s.id} type="button" onClick={function() { selectSupplier(s); }} className="dropdown-item w-full text-left">
                        <div>
                          <p className="text-sm font-medium">{s.legalName}</p>
                          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                            {s.cnpjFormatted} {s.city ? " | " + s.city + "/" + s.state : ""}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {showSupplierList && suppliers.length === 0 && supplierSearch.length >= 2 && !loadingSuppliers && (
                <div className="absolute z-10 w-full mt-1 dropdown-menu p-4 text-center">
                  <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                    Nenhum fornecedor encontrado.{" "}
                    <button type="button" onClick={function() { navigate("/suppliers"); }} style={{ color: "var(--color-primary)" }} className="underline">Cadastrar novo</button>
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Dados da Nota Fiscal */}
        <div className="card">
          <h2 className="text-sm font-bold mb-4 flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
            <FiFileText size={18} style={{ color: "var(--color-primary)" }} />
            Dados da Nota Fiscal
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="label-field">Numero da NF *</label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={function(e) { setInvoiceNumber(e.target.value); }}
                className="input-field text-lg font-bold"
                placeholder="Ex: NF-001234"
                style={{ fontSize: "1.1rem" }}
              />
            </div>
            <div>
              <label className="label-field">Data de Chegada *</label>
              <input
                type="date"
                value={deliveryDate}
                onChange={function(e) { setDeliveryDate(e.target.value); }}
                className="input-field"
              />
              <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>Preenchido automaticamente com a data de hoje</p>
            </div>
            <div>
              <label className="label-field">Pedido de Compra</label>
              <input
                type="text"
                value={purchaseOrder}
                onChange={function(e) { setPurchaseOrder(e.target.value); }}
                className="input-field"
                placeholder="Ex: PO-5678 (opcional)"
              />
            </div>
            <div className="md:col-span-2">
              <label className="label-field">Referencia de Contrato</label>
              <input
                type="text"
                value={contractReference}
                onChange={function(e) { setContractReference(e.target.value); }}
                className="input-field"
                placeholder="Ex: CT-9012 (opcional)"
              />
            </div>
          </div>

          {/* Alerta de duplicidade (visual bonito, sem alert do navegador) */}
          {duplicateWarning && duplicateWarning.isDuplicate && (
            <div className="mt-4 p-4 rounded-xl border-2 border-yellow-400 dark:border-yellow-600" style={{ backgroundColor: "var(--bg-hover)" }}>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-yellow-100 dark:bg-yellow-900/40 flex items-center justify-center flex-shrink-0">
                  <FiCopy size={20} className="text-yellow-600 dark:text-yellow-400" />
                </div>
                <div className="flex-1">
                  <p className="font-bold text-yellow-800 dark:text-yellow-300">
                    NF Duplicada Detectada
                  </p>
                  <p className="text-sm mt-1 text-yellow-700 dark:text-yellow-400">
                    Ja existe um registro com esta NF para este fornecedor.
                    {duplicateWarning.existingRecord && (
                      <span> Status atual: <strong>{duplicateWarning.existingRecord.status}</strong></span>
                    )}
                  </p>
                  <p className="text-xs mt-2 text-yellow-600 dark:text-yellow-500">
                    Voce ainda pode criar esta avaliacao, mas sera necessario informar uma justificativa.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Botoes */}
        <div className="flex items-center justify-between">
          <button type="button" onClick={function() { navigate(-1); }} className="btn-secondary">
            Cancelar
          </button>
          <button type="submit" disabled={saving || !selectedSupplier} className="btn-primary flex items-center gap-2 py-3 px-6">
            {saving ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <FiCheckCircle size={18} />
            )}
            {saving ? "Criando..." : "Criar Avaliacao"}
          </button>
        </div>
      </form>

      {/* MODAL DE JUSTIFICATIVA (substitui o window.confirm) */}
      {showDuplicateModal && (
        <div className="modal-overlay" onClick={function() { setShowDuplicateModal(false); }}>
          <div className="modal-content max-w-md" onClick={function(e) { e.stopPropagation(); }}>
            <div className="px-6 py-4" style={{ borderBottom: "1px solid var(--border-color)" }}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-yellow-100 dark:bg-yellow-900/40 flex items-center justify-center">
                  <FiCopy size={20} className="text-yellow-600 dark:text-yellow-400" />
                </div>
                <div>
                  <h2 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>NF Duplicada</h2>
                  <p className="text-sm" style={{ color: "var(--text-muted)" }}>Informe o motivo para criar um registro duplicado</p>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 space-y-4">
              <div className="p-3 rounded-lg bg-yellow-50 dark:bg-yellow-900/20 text-sm text-yellow-800 dark:text-yellow-300">
                Ja existe um registro com a NF <strong>{invoiceNumber}</strong> para o fornecedor <strong>{selectedSupplier ? selectedSupplier.legalName : ""}</strong>.
                Para prosseguir, justifique abaixo.
              </div>

              <div>
                <label className="label-field">Justificativa *</label>
                <textarea
                  value={duplicateJustification}
                  onChange={function(e) { setDuplicateJustification(e.target.value); }}
                  className="input-field"
                  rows="3"
                  placeholder="Ex: NF complementar, reentrega parcial, correcao de valores..."
                  autoFocus
                ></textarea>
                <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>Minimo 10 caracteres</p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 px-6 py-4" style={{ borderTop: "1px solid var(--border-color)" }}>
              <button onClick={function() { setShowDuplicateModal(false); }} className="btn-secondary">
                Cancelar
              </button>
              <button
                onClick={handleDuplicateConfirm}
                disabled={saving || duplicateJustification.trim().length < 10}
                className="btn-primary flex items-center gap-2"
              >
                {saving ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <FiCheckCircle size={16} />
                )}
                Confirmar e Criar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default NewEvaluationPage;