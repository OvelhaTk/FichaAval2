import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import api from "../api/axios";
import toast from "react-hot-toast";
import {
  FiClipboard, FiTruck, FiArrowLeft, FiCheckCircle, FiClock,
  FiXCircle, FiAlertTriangle, FiMessageSquare, FiSend,
  FiDownload, FiStar, FiEdit2, FiLock, FiCalendar,
  FiFileText, FiShield, FiCopy,
} from "react-icons/fi";

var statusConfig = {
  NEW: { label: "Novo", badge: "badge-info" },
  EVALUATED_SUPPLIES: { label: "Avaliado Suprimentos", badge: "badge-info" },
  EVALUATED_PURCHASING: { label: "Avaliado Compras", badge: "badge-warning" },
  EVALUATED_FINANCE: { label: "Avaliado Financeiro", badge: "badge-warning" },
  COMPLETED: { label: "Concluido", badge: "badge-success" },
  CANCELLED: { label: "Cancelado", badge: "badge-danger" },
};

var classConfig = {
  CONFORMING: { label: "CONFORME", color: "#16A34A", badge: "badge-success" },
  CONFORMING_WITH_RESERVATIONS: { label: "CONFORME COM RESSALVAS", color: "#CA8A04", badge: "badge-warning" },
  NON_CONFORMING: { label: "NAO CONFORME", color: "#DC2626", badge: "badge-danger" },
};

var stageLabels = { SUPPLIES: "Suprimentos", PURCHASING: "Compras", FINANCE: "Financeiro" };

function formatDate(d) { return d ? new Date(d).toLocaleDateString("pt-BR") : "-"; }
function formatDateTime(d) { return d ? new Date(d).toLocaleString("pt-BR") : "-"; }

function EvaluationDetailPage() {
  var params = useParams();
  var navigate = useNavigate();
  var auth = useAuth();
  var user = auth.user;
  var isAdmin = auth.isAdmin;

  var [record, setRecord] = useState(null);
  var [loading, setLoading] = useState(true);

  var [showEvalForm, setShowEvalForm] = useState(false);
  var [evalStage, setEvalStage] = useState("");
  var [evalScore, setEvalScore] = useState(3);
  var [evalObs, setEvalObs] = useState("");
  var [evalClassification, setEvalClassification] = useState("");
  var [evalSaving, setEvalSaving] = useState(false);

  var [commentText, setCommentText] = useState("");
  var [commentSaving, setCommentSaving] = useState(false);

  var [showCancelModal, setShowCancelModal] = useState(false);
  var [cancelReason, setCancelReason] = useState("");

  useEffect(function() { loadRecord(); }, [params.id]);

  async function loadRecord() {
    setLoading(true);
    try {
      var res = await api.get("/evaluations/" + params.id);
      setRecord(res.data && res.data.data ? res.data.data : null);
    } catch(err) {
      toast.error("Erro ao carregar registro.");
      navigate("/evaluations");
    }
    setLoading(false);
  }

  function canEvaluate(stage) {
    if (!record || !user) return false;
    if (record.isLocked) return false;
    if (record.status === "CANCELLED" || record.status === "COMPLETED") return false;
    var roleMap = { SUPPLIES: "SUPPLIES", PURCHASING: "PURCHASING", FINANCE: "FINANCE" };
    if (user.role !== "ADMIN" && roleMap[user.role] !== stage) return false;
    var reqStatus = { SUPPLIES: "NEW", PURCHASING: "EVALUATED_SUPPLIES", FINANCE: "EVALUATED_PURCHASING" };
    return record.status === reqStatus[stage];
  }

  function openEvalForm(stage) {
    setEvalStage(stage);
    setEvalScore(3);
    setEvalObs("");
    setEvalClassification("");
    setShowEvalForm(true);
  }

  async function submitEvaluation(e) {
    e.preventDefault();
    if (evalScore < 3 && evalObs.length < 10) {
      toast.error("Nota abaixo de 3 exige observacao (min 10 caracteres).");
      return;
    }
    if (evalStage === "FINANCE" && !evalClassification) {
      toast.error("Selecione a classificacao final.");
      return;
    }
    setEvalSaving(true);
    try {
      var body = {
        stage: evalStage,
        responses: { general_score: evalScore },
        averageScore: evalScore,
        observations: evalObs || null,
      };
      if (evalStage === "FINANCE") body.finalClassification = evalClassification;
      await api.post("/evaluations/" + params.id + "/evaluate", body);
      toast.success("Estagio " + stageLabels[evalStage] + " avaliado com sucesso!");
      setShowEvalForm(false);
      loadRecord();
    } catch(err) {
      toast.error(err.response && err.response.data ? err.response.data.message : "Erro ao avaliar.");
    }
    setEvalSaving(false);
  }

  async function submitComment(e) {
    e.preventDefault();
    if (!commentText.trim()) return;
    setCommentSaving(true);
    try {
      var stageForComment = "SUPPLIES";
      if (user.role === "PURCHASING") stageForComment = "PURCHASING";
      if (user.role === "FINANCE") stageForComment = "FINANCE";
      await api.post("/evaluations/" + params.id + "/comment", {
        stage: stageForComment,
        content: commentText.trim(),
      });
      toast.success("Comentario adicionado!");
      setCommentText("");
      loadRecord();
    } catch(err) {
      toast.error("Erro ao adicionar comentario.");
    }
    setCommentSaving(false);
  }

  async function downloadPDF() {
    try {
      var res = await api.get("/reports/pdf/" + params.id, { responseType: "blob" });
      var url = window.URL.createObjectURL(new Blob([res.data]));
      var a = document.createElement("a");
      a.href = url;
      a.download = "avaliacao_" + (record ? record.invoiceNumber : "ficha") + ".pdf";
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success("PDF baixado!");
    } catch(err) {
      toast.error("Erro ao gerar PDF.");
    }
  }

  function openCancelModal() {
    setShowCancelModal(true);
    setCancelReason("");
  }

  async function confirmCancel() {
    if (!cancelReason.trim() || cancelReason.trim().length < 5) {
      toast.error("Informe o motivo (minimo 5 caracteres).");
      return;
    }
    setShowCancelModal(false);
    try {
      await api.post("/evaluations/" + params.id + "/cancel", { reason: cancelReason.trim() });
      toast.success("Registro cancelado.");
      loadRecord();
    } catch(err) {
      toast.error("Erro ao cancelar.");
    }
  }

  if (loading) {
    return (
      <div className="card text-center py-16">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="mt-4" style={{ color: "var(--text-muted)" }}>Carregando...</p>
      </div>
    );
  }

  if (!record) {
    return (
      <div className="card text-center py-16">
        <FiAlertTriangle size={48} className="text-warning mx-auto mb-4" />
        <p style={{ color: "var(--text-muted)" }}>Registro nao encontrado.</p>
      </div>
    );
  }

  var sc = statusConfig[record.status] || statusConfig.NEW;
  var cc = record.finalClassification ? classConfig[record.finalClassification] : null;
  var stages = record.stageEvaluations || [];
  var isDup = record.contractReference && record.contractReference.indexOf("[DUPLICADA]") !== -1;

  return (
    <div className="max-w-4xl mx-auto space-y-6">

      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <button onClick={function() { navigate("/evaluations"); }} className="btn-ghost p-2">
            <FiArrowLeft size={20} />
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-bold" style={{ color: "var(--color-primary)" }}>
                {record.invoiceNumber}
              </h1>
              {isDup && <span className="badge-warning flex items-center gap-1"><FiCopy size={10} /> Duplicada</span>}
            </div>
            <div className="flex items-center gap-2 mt-1">
              <span className={sc.badge}>{sc.label}</span>
              {cc && <span className={cc.badge}>{cc.label}</span>}
              {record.isLocked && <span className="badge-neutral"><FiLock size={12} className="inline mr-1" />Travado</span>}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={downloadPDF} className="btn-secondary flex items-center gap-2 text-sm">
            <FiDownload size={16} /> PDF
          </button>
          {isAdmin && !record.isLocked && record.status !== "CANCELLED" && (
            <button onClick={openCancelModal} className="btn-danger flex items-center gap-2 text-sm">
              <FiXCircle size={16} /> Cancelar
            </button>
          )}
        </div>
      </div>

      <div className="card">
        <h2 className="text-sm font-bold mb-3 flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
          <FiFileText size={16} style={{ color: "var(--color-primary)" }} /> Dados do Registro
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          <div><span className="label-field">NF</span><p className="font-bold text-lg" style={{ color: "var(--color-primary)" }}>{record.invoiceNumber}</p></div>
          <div><span className="label-field">Data Chegada</span><p style={{ color: "var(--text-primary)" }}>{formatDate(record.deliveryDate)}</p></div>
          <div><span className="label-field">Pedido Compra</span><p style={{ color: "var(--text-primary)" }}>{record.purchaseOrder || "-"}</p></div>
          <div><span className="label-field">Criado em</span><p style={{ color: "var(--text-primary)" }}>{formatDateTime(record.createdAt)}</p></div>
        </div>
      </div>

      {record.supplier && (
        <div className="card">
          <h2 className="text-sm font-bold mb-3 flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
            <FiTruck size={16} style={{ color: "var(--color-primary)" }} /> Fornecedor
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div><span className="label-field">Razao Social</span><p className="font-medium" style={{ color: "var(--text-primary)" }}>{record.supplier.legalName}</p></div>
            <div><span className="label-field">CNPJ</span><p style={{ color: "var(--text-primary)" }}>{record.supplier.cnpjFormatted || record.supplier.cnpj}</p></div>
            {record.supplier.city && <div><span className="label-field">Cidade/UF</span><p style={{ color: "var(--text-primary)" }}>{record.supplier.city}/{record.supplier.state}</p></div>}
            {record.supplier.email && <div><span className="label-field">Email</span><p style={{ color: "var(--text-primary)" }}>{record.supplier.email}</p></div>}
          </div>
        </div>
      )}

      {["SUPPLIES", "PURCHASING", "FINANCE"].map(function(stage) {
        var stageEval = stages.find(function(s) { return s.stage === stage; });
        var canEval = canEvaluate(stage);

        return (
          <div key={stage} className="card">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
                <FiClipboard size={16} style={{ color: "var(--color-primary)" }} />
                {stageLabels[stage]}
              </h2>
              {stageEval && stageEval.isComplete ? (
                <span className="badge-success"><FiCheckCircle size={12} className="inline mr-1" />Concluido</span>
              ) : canEval ? (
                <button onClick={function() { openEvalForm(stage); }} className="btn-primary text-sm flex items-center gap-2">
                  <FiEdit2 size={14} /> Avaliar
                </button>
              ) : (
                <span className="badge-neutral"><FiClock size={12} className="inline mr-1" />Pendente</span>
              )}
            </div>

            {stageEval ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                  <div>
                    <span className="label-field">Nota Media</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
                        {stageEval.averageScore != null ? stageEval.averageScore.toFixed(1) : "-"}
                      </span>
                      {stageEval.averageScore != null && <StarRating score={stageEval.averageScore} />}
                    </div>
                  </div>
                  {stageEval.evaluator && (
                    <div><span className="label-field">Avaliador</span><p style={{ color: "var(--text-primary)" }}>{stageEval.evaluator.fullName}</p></div>
                  )}
                  <div><span className="label-field">Data</span><p style={{ color: "var(--text-primary)" }}>{formatDateTime(stageEval.completedAt || stageEval.createdAt)}</p></div>
                </div>
                {stageEval.observations && (
                  <div className="p-3 rounded-lg" style={{ backgroundColor: "var(--bg-hover)" }}>
                    <span className="label-field">Observacoes</span>
                    <p className="text-sm" style={{ color: "var(--text-primary)" }}>{stageEval.observations}</p>
                  </div>
                )}
                {stageEval.responses && Object.keys(stageEval.responses).length > 0 && (
                  <div>
                    <span className="label-field">Respostas</span>
                    <div className="grid grid-cols-2 gap-2 mt-1">
                      {Object.entries(stageEval.responses).map(function(entry) {
                        return (
                          <div key={entry[0]} className="text-sm p-2 rounded" style={{ backgroundColor: "var(--bg-hover)" }}>
                            <span style={{ color: "var(--text-muted)" }}>{entry[0]}: </span>
                            <span className="font-medium" style={{ color: "var(--text-primary)" }}>{String(entry[1])}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm py-4 text-center" style={{ color: "var(--text-muted)" }}>Aguardando avaliacao...</p>
            )}
          </div>
        );
      })}

      {record.finalClassification && (
        <div className="card text-center py-6" style={{ borderLeft: "4px solid " + (cc ? cc.color : "#6B7280") }}>
          <FiShield size={32} style={{ color: cc ? cc.color : "var(--text-muted)" }} className="mx-auto mb-2" />
          <h3 className="text-xl font-bold" style={{ color: cc ? cc.color : "var(--text-primary)" }}>
            {cc ? cc.label : record.finalClassification}
          </h3>
          <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>Classificacao Final</p>
        </div>
      )}

      {record.incidents && record.incidents.length > 0 && (
        <div className="card">
          <h2 className="text-sm font-bold mb-3 flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
            <FiAlertTriangle size={16} className="text-warning" /> Incidentes ({record.incidents.length})
          </h2>
          <div className="space-y-2">
            {record.incidents.map(function(inc) {
              return (
                <div key={inc.id} className="p-3 rounded-lg text-sm" style={{ backgroundColor: "var(--bg-hover)" }}>
                  <div className="flex items-center gap-2 mb-1">
                    <span className={inc.severity === "CRITICAL" ? "badge-danger" : inc.severity === "HIGH" ? "badge-warning" : "badge-info"}>{inc.severity}</span>
                    <span className="font-medium" style={{ color: "var(--text-primary)" }}>{inc.type}</span>
                  </div>
                  <p style={{ color: "var(--text-secondary)" }}>{inc.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="card">
        <h2 className="text-sm font-bold mb-3 flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
          <FiMessageSquare size={16} style={{ color: "var(--color-primary)" }} />
          Comentarios ({record.comments ? record.comments.length : 0})
        </h2>
        {record.comments && record.comments.length > 0 && (
          <div className="space-y-3 mb-4">
            {record.comments.map(function(c) {
              return (
                <div key={c.id} className="p-3 rounded-lg" style={{ backgroundColor: "var(--bg-hover)" }}>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>{c.user ? c.user.fullName : "Usuario"}</span>
                    <span className="badge-neutral text-xs">{c.stage}</span>
                    <span className="text-xs" style={{ color: "var(--text-muted)" }}>{formatDateTime(c.createdAt)}</span>
                  </div>
                  <p className="text-sm" style={{ color: "var(--text-secondary)" }}>{c.content}</p>
                </div>
              );
            })}
          </div>
        )}
        <form onSubmit={submitComment} className="flex gap-2">
          <input type="text" value={commentText} onChange={function(e) { setCommentText(e.target.value); }} className="input-field flex-1" placeholder="Adicionar comentario..." />
          <button type="submit" disabled={commentSaving || !commentText.trim()} className="btn-primary flex items-center gap-2">
            {commentSaving ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <FiSend size={16} />}
          </button>
        </form>
      </div>

      {showCancelModal && (
        <div className="modal-overlay" onClick={function() { setShowCancelModal(false); }}>
          <div className="modal-content max-w-md" onClick={function(e) { e.stopPropagation(); }}>
            <div className="px-6 py-4" style={{ borderBottom: "1px solid var(--border-color)" }}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                  <FiXCircle size={20} className="text-red-500" />
                </div>
                <div>
                  <h2 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>Cancelar Registro</h2>
                  <p className="text-sm" style={{ color: "var(--text-muted)" }}>Esta acao nao pode ser desfeita.</p>
                </div>
              </div>
            </div>
            <div className="px-6 py-4">
              <label className="label-field">Motivo do cancelamento *</label>
              <textarea
                value={cancelReason}
                onChange={function(e) { setCancelReason(e.target.value); }}
                className="input-field"
                rows="3"
                placeholder="Informe o motivo do cancelamento..."
                autoFocus
              ></textarea>
              <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>Minimo 5 caracteres</p>
            </div>
            <div className="flex justify-end gap-3 px-6 py-4" style={{ borderTop: "1px solid var(--border-color)" }}>
              <button onClick={function() { setShowCancelModal(false); }} className="btn-secondary">Voltar</button>
              <button onClick={confirmCancel} disabled={cancelReason.trim().length < 5} className="btn-danger flex items-center gap-2">
                <FiXCircle size={16} /> Confirmar Cancelamento
              </button>
            </div>
          </div>
        </div>
      )}

      {showEvalForm && (
        <div className="modal-overlay" onClick={function() { setShowEvalForm(false); }}>
          <div className="modal-content max-w-lg" onClick={function(e) { e.stopPropagation(); }}>
            <div className="px-6 py-4" style={{ borderBottom: "1px solid var(--border-color)" }}>
              <h2 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>
                Avaliar - {stageLabels[evalStage]}
              </h2>
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>NF: {record.invoiceNumber}</p>
            </div>
            <form onSubmit={submitEvaluation} className="px-6 py-4 space-y-4">
              <div>
                <label className="label-field">Nota Geral (1-5) *</label>
                <div className="flex items-center gap-4">
                  <input type="range" min="1" max="5" step="0.5" value={evalScore}
                    onChange={function(e) { setEvalScore(parseFloat(e.target.value)); }}
                    className="flex-1" style={{ accentColor: "var(--color-primary)" }} />
                  <span className="text-2xl font-bold min-w-[60px] text-center" style={{ color: "var(--text-primary)" }}>
                    {evalScore.toFixed(1)}
                  </span>
                </div>
                <div className="mt-1"><StarRating score={evalScore} /></div>
              </div>
              <div>
                <label className="label-field">
                  Observacoes {evalScore < 3 ? "* (obrigatorio para nota abaixo de 3)" : "(opcional)"}
                </label>
                <textarea value={evalObs} onChange={function(e) { setEvalObs(e.target.value); }}
                  className="input-field" rows="3" placeholder="Descreva suas observacoes sobre o fornecedor..."></textarea>
              </div>
              {evalStage === "FINANCE" && (
                <div>
                  <label className="label-field">Classificacao Final *</label>
                  <select value={evalClassification} onChange={function(e) { setEvalClassification(e.target.value); }} className="select-field">
                    <option value="">Selecione a classificacao...</option>
                    <option value="CONFORMING">Conforme</option>
                    <option value="CONFORMING_WITH_RESERVATIONS">Conforme com Ressalvas</option>
                    <option value="NON_CONFORMING">Nao Conforme</option>
                  </select>
                </div>
              )}
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={function() { setShowEvalForm(false); }} className="btn-secondary">Cancelar</button>
                <button type="submit" disabled={evalSaving} className="btn-primary flex items-center gap-2">
                  {evalSaving ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <FiCheckCircle size={16} />}
                  Confirmar Avaliacao
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function StarRating(props) {
  var score = props.score || 0;
  var stars = [];
  for (var i = 1; i <= 5; i++) {
    stars.push(
      <FiStar key={i} size={16} style={{
        color: i <= Math.round(score) ? "#F59E0B" : "var(--text-muted)",
        fill: i <= Math.round(score) ? "#F59E0B" : "none",
      }} />
    );
  }
  return <div className="flex items-center gap-0.5">{stars}</div>;
}

export default EvaluationDetailPage;