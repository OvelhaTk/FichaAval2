import React, { useState, useEffect } from "react";
import api from "../api/axios";
import toast from "react-hot-toast";
import {
  FiPieChart, FiDownload, FiFileText, FiFilter, FiLoader,
  FiArchive, FiCheckSquare, FiSquare, FiCheckCircle, FiTruck,
  FiCalendar, FiClipboard, FiShield,
} from "react-icons/fi";

function todayDate() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function thirtyDaysAgo() { var d = new Date(); d.setDate(d.getDate() - 30); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function formatDate(d) { return d ? new Date(d).toLocaleDateString("pt-BR") : "-"; }

var classConfig = {
  CONFORMING: { label: "Conforme", badge: "badge-success" },
  CONFORMING_WITH_RESERVATIONS: { label: "Com Ressalvas", badge: "badge-warning" },
  NON_CONFORMING: { label: "Nao Conforme", badge: "badge-danger" },
};

function ReportsPage() {
  var [activeTab, setActiveTab] = useState("download");
  var [dateFrom, setDateFrom] = useState(thirtyDaysAgo());
  var [dateTo, setDateTo] = useState(todayDate());
  var [status, setStatus] = useState("");
  var [loadingExcel, setLoadingExcel] = useState(false);
  var [loadingBulk, setLoadingBulk] = useState(false);

  // Fichas finalizadas para selecao
  var [completedRecords, setCompletedRecords] = useState([]);
  var [loadingRecords, setLoadingRecords] = useState(false);
  var [selectedIds, setSelectedIds] = useState([]);
  var [downloadingSelected, setDownloadingSelected] = useState(false);

  useEffect(function() {
    if (activeTab === "fichas") loadCompletedRecords();
  }, [activeTab]);

  async function loadCompletedRecords() {
    setLoadingRecords(true);
    try {
      var params = new URLSearchParams({ status: "COMPLETED", limit: 100 });
      var res = await api.get("/evaluations?" + params.toString());
      var data = res.data && res.data.data ? res.data.data : {};
      setCompletedRecords(data.data || []);
      setSelectedIds([]);
    } catch (error) {
      toast.error("Erro ao carregar fichas.");
    }
    setLoadingRecords(false);
  }

  function toggleSelect(id) {
    setSelectedIds(function(prev) {
      if (prev.indexOf(id) !== -1) return prev.filter(function(x) { return x !== id; });
      return prev.concat([id]);
    });
  }

  function toggleSelectAll() {
    if (selectedIds.length === completedRecords.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(completedRecords.map(function(r) { return r.id; }));
    }
  }

  async function downloadSelectedPDFs() {
    if (selectedIds.length === 0) { toast.error("Selecione pelo menos uma ficha."); return; }
    setDownloadingSelected(true);
    try {
      if (selectedIds.length === 1) {
        var res = await api.get("/reports/pdf/" + selectedIds[0], { responseType: "blob" });
        var url = window.URL.createObjectURL(new Blob([res.data]));
        var a = document.createElement("a"); a.href = url; a.download = "avaliacao.pdf"; a.click();
        window.URL.revokeObjectURL(url);
        toast.success("PDF baixado!");
      } else {
        var res2 = await api.get("/reports/bulk-pdf?status=COMPLETED&limit=100", { responseType: "blob" });
        var ct = res2.headers["content-type"] || "";
        var fn = ct.indexOf("zip") !== -1 ? "avaliacoes.zip" : "avaliacoes.pdf";
        var url2 = window.URL.createObjectURL(new Blob([res2.data]));
        var a2 = document.createElement("a"); a2.href = url2; a2.download = fn; a2.click();
        window.URL.revokeObjectURL(url2);
        toast.success(selectedIds.length + " fichas baixadas!");
      }
    } catch (error) {
      toast.error("Erro ao baixar PDFs.");
    }
    setDownloadingSelected(false);
  }

  async function downloadExcel() {
    setLoadingExcel(true);
    try {
      var params = new URLSearchParams();
      if (dateFrom) params.append("dateFrom", dateFrom);
      if (dateTo) params.append("dateTo", dateTo);
      if (status) params.append("status", status);
      var res = await api.get("/reports/excel?" + params.toString(), { responseType: "blob" });
      var url = window.URL.createObjectURL(new Blob([res.data]));
      var a = document.createElement("a"); a.href = url; a.download = "relatorio_" + todayDate() + ".xlsx"; a.click();
      window.URL.revokeObjectURL(url);
      toast.success("Excel baixado!");
    } catch (error) { toast.error("Erro ao gerar Excel."); }
    setLoadingExcel(false);
  }

  async function downloadBulkPDF() {
    setLoadingBulk(true);
    try {
      var params = new URLSearchParams();
      if (dateFrom) params.append("dateFrom", dateFrom);
      if (dateTo) params.append("dateTo", dateTo);
      if (status) params.append("status", status);
      params.append("limit", "50");
      var res = await api.get("/reports/bulk-pdf?" + params.toString(), { responseType: "blob" });
      var ct = res.headers["content-type"] || "";
      var fn = ct.indexOf("zip") !== -1 ? "avaliacoes_" + todayDate() + ".zip" : "avaliacoes_" + todayDate() + ".pdf";
      var url = window.URL.createObjectURL(new Blob([res.data]));
      var a = document.createElement("a"); a.href = url; a.download = fn; a.click();
      window.URL.revokeObjectURL(url);
      toast.success("Download concluido!");
    } catch (error) { toast.error("Erro ao gerar PDFs."); }
    setLoadingBulk(false);
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div><h1 className="page-title flex items-center gap-3"><FiPieChart size={28} style={{ color: "var(--color-primary)" }} />Relatorios</h1><p className="page-subtitle">Baixe relatorios e fichas de avaliacao</p></div>

      <div className="flex flex-wrap gap-2">
        <button onClick={function() { setActiveTab("download"); }} className={activeTab === "download" ? "btn-primary text-sm py-1.5" : "btn-secondary text-sm py-1.5"}><FiDownload size={14} className="inline mr-1" />Downloads</button>
        <button onClick={function() { setActiveTab("fichas"); }} className={activeTab === "fichas" ? "btn-primary text-sm py-1.5" : "btn-secondary text-sm py-1.5"}><FiClipboard size={14} className="inline mr-1" />Fichas Finalizadas</button>
      </div>

      {activeTab === "download" && (
        <div className="space-y-6">
          <div className="card"><h2 className="text-sm font-bold mb-4 flex items-center gap-2" style={{ color: "var(--text-primary)" }}><FiFilter size={16} style={{ color: "var(--color-primary)" }} /> Filtros</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div><label className="label-field">Data Inicio</label><input type="date" value={dateFrom} onChange={function(e) { setDateFrom(e.target.value); }} className="input-field" /></div>
              <div><label className="label-field">Data Fim</label><input type="date" value={dateTo} onChange={function(e) { setDateTo(e.target.value); }} className="input-field" /></div>
              <div><label className="label-field">Status</label><select value={status} onChange={function(e) { setStatus(e.target.value); }} className="select-field"><option value="">Todos</option><option value="NEW">Novo</option><option value="COMPLETED">Concluido</option><option value="CANCELLED">Cancelado</option></select></div>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="card hover:scale-[1.01] transition-transform">
              <div className="flex items-center gap-4 mb-4"><div className="w-14 h-14 rounded-xl flex items-center justify-center" style={{ backgroundColor: "#16A34A20", color: "#16A34A" }}><FiFileText size={28} /></div><div><h3 className="font-bold text-lg" style={{ color: "var(--text-primary)" }}>Excel Completo</h3><p className="text-sm" style={{ color: "var(--text-muted)" }}>4 abas: Resumo, Detalhado, Por Fornecedor, Respostas</p></div></div>
              <button onClick={downloadExcel} disabled={loadingExcel} className="btn-success w-full flex items-center justify-center gap-2">{loadingExcel ? <FiLoader size={18} className="animate-spin" /> : <FiDownload size={18} />}{loadingExcel ? "Gerando..." : "Baixar Excel (.xlsx)"}</button>
            </div>
            <div className="card hover:scale-[1.01] transition-transform">
              <div className="flex items-center gap-4 mb-4"><div className="w-14 h-14 rounded-xl flex items-center justify-center" style={{ backgroundColor: "#DC262620", color: "#DC2626" }}><FiArchive size={28} /></div><div><h3 className="font-bold text-lg" style={{ color: "var(--text-primary)" }}>PDFs em Massa</h3><p className="text-sm" style={{ color: "var(--text-muted)" }}>Todas as fichas em ZIP (max 50)</p></div></div>
              <button onClick={downloadBulkPDF} disabled={loadingBulk} className="btn-danger w-full flex items-center justify-center gap-2">{loadingBulk ? <FiLoader size={18} className="animate-spin" /> : <FiDownload size={18} />}{loadingBulk ? "Gerando..." : "Baixar PDFs (.zip)"}</button>
            </div>
          </div>
        </div>
      )}

      {activeTab === "fichas" && (
        <div className="space-y-4">
          <div className="card-compact flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <button onClick={toggleSelectAll} className="btn-ghost text-sm flex items-center gap-2">
                {selectedIds.length === completedRecords.length && completedRecords.length > 0 ? <FiCheckSquare size={18} style={{ color: "var(--color-primary)" }} /> : <FiSquare size={18} />}
                {selectedIds.length === completedRecords.length && completedRecords.length > 0 ? "Desmarcar Todas" : "Selecionar Todas"}
              </button>
              <span className="text-sm" style={{ color: "var(--text-muted)" }}>{selectedIds.length} de {completedRecords.length} selecionada(s)</span>
            </div>
            <button onClick={downloadSelectedPDFs} disabled={selectedIds.length === 0 || downloadingSelected} className="btn-primary flex items-center gap-2">
              {downloadingSelected ? <FiLoader size={16} className="animate-spin" /> : <FiDownload size={16} />}
              Baixar Selecionadas ({selectedIds.length})
            </button>
          </div>

          {loadingRecords ? (
            <div className="card text-center py-16"><div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div></div>
          ) : completedRecords.length === 0 ? (
            <div className="card text-center py-16"><FiClipboard size={48} style={{ color: "var(--text-muted)" }} className="mx-auto mb-4" /><p style={{ color: "var(--text-muted)" }}>Nenhuma ficha finalizada.</p></div>
          ) : (
            <div className="space-y-2">
              {completedRecords.map(function(r) {
                var isSelected = selectedIds.indexOf(r.id) !== -1;
                var cc = r.finalClassification ? classConfig[r.finalClassification] : null;
                return (
                  <div key={r.id} className="card-compact flex items-center gap-4 cursor-pointer hover:scale-[1.005] transition-transform" onClick={function() { toggleSelect(r.id); }}
                    style={isSelected ? { borderColor: "var(--color-primary)", borderWidth: "2px" } : {}}>
                    <div className="flex-shrink-0">
                      {isSelected ? <FiCheckSquare size={22} style={{ color: "var(--color-primary)" }} /> : <FiSquare size={22} style={{ color: "var(--text-muted)" }} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="font-bold text-lg" style={{ color: "var(--color-primary)" }}>{r.invoiceNumber}</span>
                        {cc && <span className={cc.badge}>{cc.label}</span>}
                      </div>
                      <div className="flex items-center gap-3 text-sm" style={{ color: "var(--text-secondary)" }}>
                        <span className="flex items-center gap-1"><FiTruck size={12} />{r.supplier ? r.supplier.legalName : "N/A"}</span>
                        <span className="flex items-center gap-1"><FiCalendar size={12} />{formatDate(r.deliveryDate)}</span>
                      </div>
                    </div>
                    <div className="flex-shrink-0"><span className="badge-success"><FiCheckCircle size={12} className="inline mr-1" />Finalizada</span></div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
export default ReportsPage;