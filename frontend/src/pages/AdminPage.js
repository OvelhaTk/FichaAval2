import React, { useState, useEffect } from "react";
import { useAuth } from "../contexts/AuthContext";
import api from "../api/axios";
import toast from "react-hot-toast";
import {
  FiShield, FiSettings, FiActivity, FiDatabase, FiTrash2,
  FiRefreshCw, FiSave, FiImage, FiDroplet, FiClock, FiUsers,
  FiTruck, FiClipboard, FiFileText, FiList, FiServer,
} from "react-icons/fi";

function AdminPage() {
  var { tenant, updateTenantData, isAdmin } = useAuth();
  var [activeTab, setActiveTab] = useState("empresa");
  var [tenantData, setTenantData] = useState({ name: "", tradeName: "", email: "", phone: "", address: "", primaryColor: "#1E40AF", secondaryColor: "#1E3A5F", logo: "" });
  var [savingTenant, setSavingTenant] = useState(false);
  var [stats, setStats] = useState(null);
  var [loadingStats, setLoadingStats] = useState(false);
  var [auditLogs, setAuditLogs] = useState([]);
  var [loadingLogs, setLoadingLogs] = useState(false);
  var [cleaningSession, setCleaningSession] = useState(false);

  useEffect(function() {
    if (tenant) setTenantData({ name: tenant.name || "", tradeName: tenant.tradeName || "", email: tenant.email || "", phone: tenant.phone || "", address: tenant.address || "", primaryColor: tenant.primaryColor || "#1E40AF", secondaryColor: tenant.secondaryColor || "#1E3A5F", logo: tenant.logo || "" });
  }, [tenant]);

  useEffect(function() {
    if (activeTab === "stats") loadStats();
    if (activeTab === "logs") loadLogs();
  }, [activeTab]);

  async function loadStats() { setLoadingStats(true); try { var res = await api.get("/admin/stats"); setStats(res.data && res.data.data ? res.data.data : null); } catch (e) { toast.error("Erro ao carregar estatisticas."); } setLoadingStats(false); }
  async function loadLogs() { setLoadingLogs(true); try { var res = await api.get("/admin/audit-logs?limit=50"); var data = res.data && res.data.data ? res.data.data : {}; setAuditLogs(data.data || []); } catch (e) { toast.error("Erro ao carregar logs."); } setLoadingLogs(false); }

  async function saveTenant() {
    setSavingTenant(true);
    try { var res = await api.put("/admin/tenant", tenantData); var updated = res.data && res.data.data ? res.data.data : tenantData; updateTenantData(updated); toast.success("Dados atualizados! Cores aplicadas."); }
    catch (e) { toast.error("Erro ao salvar."); }
    setSavingTenant(false);
  }

  async function cleanSessions() { setCleaningSession(true); try { var res = await api.post("/admin/clean-sessions"); toast.success(res.data ? res.data.message : "Sessoes limpas."); } catch (e) { toast.error("Erro."); } setCleaningSession(false); }

  function handleLogoUpload(e) {
    var file = e.target.files[0]; if (!file) return;
    if (file.size > 500000) { toast.error("Logo max 500KB."); return; }
    var reader = new FileReader();
    reader.onloadend = function() { setTenantData(Object.assign({}, tenantData, { logo: reader.result })); };
    reader.readAsDataURL(file);
  }

  function formatDateTime(d) { return d ? new Date(d).toLocaleString("pt-BR") : "-"; }

  if (!isAdmin) return (<div className="card text-center py-16"><FiShield size={48} className="text-warning mx-auto mb-4" /><p style={{ color: "var(--text-muted)" }}>Acesso restrito.</p></div>);

  var tabs = [
    { id: "empresa", label: "Empresa", icon: FiSettings },
    { id: "aparencia", label: "Aparencia", icon: FiDroplet },
    { id: "stats", label: "Estatisticas", icon: FiActivity },
    { id: "logs", label: "Audit Logs", icon: FiList },
    { id: "manutencao", label: "Manutencao", icon: FiServer },
  ];

  return (
    <div className="space-y-6">
      <div><h1 className="page-title flex items-center gap-3"><FiShield size={28} style={{ color: "var(--color-primary)" }} />Administracao</h1><p className="page-subtitle">Configuracoes e monitoramento</p></div>

      <div className="flex flex-wrap gap-2">{tabs.map(function(tab) { var Icon = tab.icon; return (<button key={tab.id} onClick={function() { setActiveTab(tab.id); }} className={activeTab === tab.id ? "btn-primary text-sm py-1.5" : "btn-secondary text-sm py-1.5"}><Icon size={14} className="inline mr-1" /> {tab.label}</button>); })}</div>

      {activeTab === "empresa" && (<div className="card">
        <h2 className="text-sm font-bold mb-4" style={{ color: "var(--text-primary)" }}>Dados da Empresa</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2"><label className="label-field">Razao Social</label><input type="text" value={tenantData.name} onChange={function(e) { setTenantData(Object.assign({}, tenantData, { name: e.target.value })); }} className="input-field" /></div>
          <div className="sm:col-span-2"><label className="label-field">Nome Fantasia</label><input type="text" value={tenantData.tradeName} onChange={function(e) { setTenantData(Object.assign({}, tenantData, { tradeName: e.target.value })); }} className="input-field" /></div>
          <div><label className="label-field">Email</label><input type="email" value={tenantData.email} onChange={function(e) { setTenantData(Object.assign({}, tenantData, { email: e.target.value })); }} className="input-field" /></div>
          <div><label className="label-field">Telefone</label><input type="text" value={tenantData.phone} onChange={function(e) { setTenantData(Object.assign({}, tenantData, { phone: e.target.value })); }} className="input-field" /></div>
          <div className="sm:col-span-2"><label className="label-field">Endereco</label><input type="text" value={tenantData.address} onChange={function(e) { setTenantData(Object.assign({}, tenantData, { address: e.target.value })); }} className="input-field" /></div>
        </div>
        <div className="mt-4 flex justify-end"><button onClick={saveTenant} disabled={savingTenant} className="btn-primary flex items-center gap-2">{savingTenant ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <FiSave size={16} />}Salvar</button></div>
      </div>)}

      {activeTab === "aparencia" && (<div className="card">
        <h2 className="text-sm font-bold mb-4" style={{ color: "var(--text-primary)" }}>Personalizacao Visual</h2>
        <div className="mb-6"><label className="label-field">Logo da Empresa</label>
          <div className="flex items-center gap-4">
            {tenantData.logo ? <img src={tenantData.logo} alt="Logo" className="w-16 h-16 rounded-lg object-contain" style={{ border: "1px solid var(--border-color)" }} /> : <div className="w-16 h-16 rounded-lg flex items-center justify-center" style={{ backgroundColor: "var(--bg-hover)", border: "1px solid var(--border-color)" }}><FiImage size={24} style={{ color: "var(--text-muted)" }} /></div>}
            <div><input type="file" accept="image/*" onChange={handleLogoUpload} className="text-sm" /><p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>PNG/JPG, max 500KB</p></div>
            {tenantData.logo && <button onClick={function() { setTenantData(Object.assign({}, tenantData, { logo: "" })); }} className="btn-ghost text-sm text-red-500">Remover</button>}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
          <div><label className="label-field">Cor Primaria</label><div className="flex items-center gap-3"><input type="color" value={tenantData.primaryColor} onChange={function(e) { setTenantData(Object.assign({}, tenantData, { primaryColor: e.target.value })); }} className="w-12 h-12 rounded-lg cursor-pointer border-0" /><input type="text" value={tenantData.primaryColor} onChange={function(e) { setTenantData(Object.assign({}, tenantData, { primaryColor: e.target.value })); }} className="input-field w-32" /></div></div>
          <div><label className="label-field">Cor Secundaria</label><div className="flex items-center gap-3"><input type="color" value={tenantData.secondaryColor} onChange={function(e) { setTenantData(Object.assign({}, tenantData, { secondaryColor: e.target.value })); }} className="w-12 h-12 rounded-lg cursor-pointer border-0" /><input type="text" value={tenantData.secondaryColor} onChange={function(e) { setTenantData(Object.assign({}, tenantData, { secondaryColor: e.target.value })); }} className="input-field w-32" /></div></div>
        </div>
        <div className="p-4 rounded-xl mb-4" style={{ border: "1px solid var(--border-color)" }}>
          <p className="text-sm font-bold mb-3" style={{ color: "var(--text-primary)" }}>Preview</p>
          <div className="flex items-center gap-3"><div className="w-10 h-10 rounded-lg" style={{ backgroundColor: tenantData.primaryColor }}></div><div className="w-10 h-10 rounded-lg" style={{ backgroundColor: tenantData.secondaryColor }}></div><div className="h-10 flex-1 rounded-lg" style={{ background: "linear-gradient(135deg, " + tenantData.primaryColor + ", " + tenantData.secondaryColor + ")" }}></div></div>
          <div className="mt-3 flex gap-2"><button className="px-3 py-1.5 rounded-lg text-white text-sm" style={{ backgroundColor: tenantData.primaryColor }}>Primario</button><button className="px-3 py-1.5 rounded-lg text-sm" style={{ border: "1px solid " + tenantData.primaryColor, color: tenantData.primaryColor }}>Secundario</button></div>
        </div>
        <div className="flex justify-end"><button onClick={saveTenant} disabled={savingTenant} className="btn-primary flex items-center gap-2">{savingTenant ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <FiSave size={16} />}Aplicar Cores</button></div>
      </div>)}

      {activeTab === "stats" && (<div className="space-y-4">
        {loadingStats ? <div className="card text-center py-16"><div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div></div>
        : stats ? <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SC icon={FiUsers} label="Usuarios" value={stats.users ? stats.users.total : 0} color="#3B82F6" />
          <SC icon={FiTruck} label="Fornecedores" value={stats.suppliers ? stats.suppliers.total : 0} color="#8B5CF6" />
          <SC icon={FiClipboard} label="Avaliacoes" value={stats.evaluations ? stats.evaluations.total : 0} color="#16A34A" />
          <SC icon={FiActivity} label="Sessoes" value={stats.sessions ? stats.sessions.active : 0} color="#CA8A04" />
          <SC icon={FiFileText} label="Audit Logs" value={stats.auditLogs ? stats.auditLogs.total : 0} color="#EC4899" />
          <SC icon={FiDatabase} label="CNPJ Global" value={stats.cnpjRegistry ? stats.cnpjRegistry.total : 0} color="#0EA5E9" />
        </div>
        : <div className="card text-center py-8"><button onClick={loadStats} className="btn-primary">Carregar</button></div>}
      </div>)}

      {activeTab === "logs" && (<div className="card">
        <div className="flex items-center justify-between mb-4"><h2 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>Ultimos 50 Logs</h2><button onClick={loadLogs} disabled={loadingLogs} className="btn-ghost text-sm"><FiRefreshCw size={14} className={loadingLogs ? "animate-spin" : ""} /></button></div>
        {loadingLogs ? <div className="text-center py-8"><div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div></div>
        : auditLogs.length === 0 ? <p className="text-center py-8" style={{ color: "var(--text-muted)" }}>Nenhum log.</p>
        : <div className="space-y-2 max-h-[500px] overflow-y-auto">{auditLogs.map(function(log) { return (<div key={log.id} className="flex items-start gap-3 p-2 rounded-lg text-sm" style={{ backgroundColor: "var(--bg-hover)" }}><FiClock size={14} style={{ color: "var(--text-muted)" }} className="mt-0.5 flex-shrink-0" /><div className="flex-1"><div className="flex items-center gap-2 flex-wrap"><span className="font-medium" style={{ color: "var(--text-primary)" }}>{log.user ? log.user.fullName : "Sistema"}</span><span className="badge-info text-xs">{log.action}</span><span className="text-xs" style={{ color: "var(--text-muted)" }}>{log.entity}</span></div><p className="text-xs" style={{ color: "var(--text-muted)" }}>{formatDateTime(log.createdAt)}</p></div></div>); })}</div>}
      </div>)}

      {activeTab === "manutencao" && (<div className="space-y-4">
        <div className="card"><h2 className="text-sm font-bold mb-2" style={{ color: "var(--text-primary)" }}>Limpar Sessoes</h2><p className="text-sm mb-4" style={{ color: "var(--text-muted)" }}>Remove sessoes inativas.</p><button onClick={cleanSessions} disabled={cleaningSession} className="btn-secondary flex items-center gap-2">{cleaningSession ? <div className="w-4 h-4 border-4 border-primary border-t-transparent rounded-full animate-spin"></div> : <FiTrash2 size={16} />}{cleaningSession ? "Limpando..." : "Limpar"}</button></div>
        <div className="card"><h2 className="text-sm font-bold mb-2" style={{ color: "var(--text-primary)" }}>Status do Servidor</h2><p className="text-sm mb-4" style={{ color: "var(--text-muted)" }}>Saude do servidor e banco.</p><button onClick={function() { window.open("/api/status", "_blank"); }} className="btn-secondary flex items-center gap-2"><FiServer size={16} /> Ver Status</button></div>
      </div>)}
    </div>
  );
}

function SC(props) { var Icon = props.icon; return (<div className="card"><div className="flex items-center gap-4"><div className="w-12 h-12 rounded-xl flex items-center justify-center" style={{ backgroundColor: props.color + "15", color: props.color }}><Icon size={24} /></div><div><p className="text-2xl font-bold" style={{ color: "var(--text-primary)" }}>{props.value}</p><p className="text-sm" style={{ color: "var(--text-secondary)" }}>{props.label}</p></div></div></div>); }

export default AdminPage;