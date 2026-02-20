import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../api/axios";
import toast from "react-hot-toast";
import {
FiTruck, FiArrowLeft, FiClipboard, FiCalendar, FiCheckCircle,
FiClock, FiDownload, FiMapPin, FiPhone, FiMail, FiUser,
FiXCircle, FiFileText, FiStar,
} from "react-icons/fi";

var classConfig = {
CONFORMING: { label: "Conforme", badge: "badge-success" },
CONFORMING_WITH_RESERVATIONS: { label: "Com Ressalvas", badge: "badge-warning" },
NON_CONFORMING: { label: "Nao Conforme", badge: "badge-danger" },
};

var statusConfig = {
NEW: { label: "Novo", badge: "badge-info" },
EVALUATED_SUPPLIES: { label: "Aval. Suprimentos", badge: "badge-info" },
EVALUATED_PURCHASING: { label: "Aval. Compras", badge: "badge-warning" },
EVALUATED_FINANCE: { label: "Aval. Financeiro", badge: "badge-warning" },
COMPLETED: { label: "Concluido", badge: "badge-success" },
CANCELLED: { label: "Cancelado", badge: "badge-danger" },
};

function formatDate(d) { return d ? new Date(d).toLocaleDateString("pt-BR") : "-"; }
function formatCNPJ(c) {
if (!c || c.length !== 14) return c || "-";
return c.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
}

function SupplierDetailPage() {
var params = useParams();
var navigate = useNavigate();
var [supplier, setSupplier] = useState(null);
var [loading, setLoading] = useState(true);

useEffect(function() { loadSupplier(); }, [params.id]);

async function loadSupplier() {
setLoading(true);
try {
var res = await api.get("/suppliers/" + params.id);
setSupplier(res.data && res.data.data ? res.data.data : null);
} catch(err) {
toast.error("Erro ao carregar fornecedor.");
navigate("/suppliers");
}
setLoading(false);
}

async function downloadPDF() {
try {
var res = await api.get("/reports/supplier/" + params.id, { responseType: "blob" });
var url = window.URL.createObjectURL(new Blob([res.data]));
var a = document.createElement("a");
a.href = url;
a.download = "fornecedor_resumo.pdf";
a.click();
window.URL.revokeObjectURL(url);
toast.success("PDF baixado!");
} catch(err) { toast.error("Erro ao gerar PDF."); }
}

if (loading) {
return (<div className="card text-center py-16"><div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div></div>);
}

if (!supplier) {
return (<div className="card text-center py-16"><FiTruck size={48} style={{ color: "var(--text-muted)" }} className="mx-auto mb-4" /><p style={{ color: "var(--text-muted)" }}>Fornecedor nao encontrado.</p></div>);
}

var records = supplier.evaluationRecords || [];
var completedRecords = records.filter(function(r) { return r.status === "COMPLETED"; });
var totalScore = 0;
var scoreCount = 0;
completedRecords.forEach(function(r) {
if (r.stageEvaluations) {
r.stageEvaluations.forEach(function(s) {
if (s.averageScore) { totalScore += s.averageScore; scoreCount++; }
});
}
});
var avgScore = scoreCount > 0 ? (totalScore / scoreCount).toFixed(1) : null;

return (
<div className="max-w-4xl mx-auto space-y-6">
<div className="flex items-center justify-between flex-wrap gap-4">
<div className="flex items-center gap-4">
<button onClick={function() { navigate("/suppliers"); }} className="btn-ghost p-2"><FiArrowLeft size={20} /></button>
<div>
<h1 className="page-title">{supplier.legalName}</h1>
<p className="page-subtitle">{supplier.cnpjFormatted || formatCNPJ(supplier.cnpj)}</p>
</div>
</div>
<button onClick={downloadPDF} className="btn-secondary flex items-center gap-2 text-sm"><FiDownload size={16} /> PDF Resumo</button>
</div>

<div className="card">
<h2 className="text-sm font-bold mb-4 flex items-center gap-2" style={{ color: "var(--text-primary)" }}><FiTruck size={16} style={{ color: "var(--color-primary)" }} /> Dados do Fornecedor</h2>
<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
<InfoItem icon={FiFileText} label="Razao Social" value={supplier.legalName} />
{supplier.tradeName && <InfoItem icon={FiFileText} label="Nome Fantasia" value={supplier.tradeName} />}
<InfoItem icon={FiFileText} label="CNPJ" value={supplier.cnpjFormatted || formatCNPJ(supplier.cnpj)} />
{supplier.city && <InfoItem icon={FiMapPin} label="Cidade/UF" value={supplier.city + "/" + (supplier.state || "")} />}
{supplier.phone && <InfoItem icon={FiPhone} label="Telefone" value={supplier.phone} />}
{supplier.email && <InfoItem icon={FiMail} label="Email" value={supplier.email} />}
{supplier.contactName && <InfoItem icon={FiUser} label="Contato" value={supplier.contactName} />}
<InfoItem icon={FiCalendar} label="Cadastrado em" value={formatDate(supplier.createdAt)} />
<div><span className="label-field">Status</span><span className={supplier.isActive ? "badge-success" : "badge-danger"}>{supplier.isActive ? "Ativo" : "Inativo"}</span></div>
</div>
</div>

{avgScore && (
<div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
<div className="card text-center"><p className="text-3xl font-bold" style={{ color: "var(--color-primary)" }}>{avgScore}</p><p className="text-sm" style={{ color: "var(--text-muted)" }}>Nota Media Geral</p><StarRating score={parseFloat(avgScore)} /></div>
<div className="card text-center"><p className="text-3xl font-bold" style={{ color: "var(--text-primary)" }}>{records.length}</p><p className="text-sm" style={{ color: "var(--text-muted)" }}>Total de Avaliacoes</p></div>
<div className="card text-center"><p className="text-3xl font-bold" style={{ color: "#16A34A" }}>{completedRecords.length}</p><p className="text-sm" style={{ color: "var(--text-muted)" }}>Concluidas</p></div>
</div>
)}

<div className="card">
<div className="flex items-center justify-between mb-4">
<h2 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--text-primary)" }}><FiClipboard size={16} style={{ color: "var(--color-primary)" }} /> Historico de Avaliacoes ({records.length})</h2>
</div>
{records.length === 0 ? (
<div className="text-center py-8"><FiClipboard size={40} style={{ color: "var(--text-muted)" }} className="mx-auto mb-3" /><p style={{ color: "var(--text-muted)" }}>Nenhuma avaliacao registrada.</p></div>
) : (
<div className="space-y-3">
{records.map(function(r) {
var sc = statusConfig[r.status] || statusConfig.NEW;
var cc = r.finalClassification ? classConfig[r.finalClassification] : null;
return (
<div key={r.id} className="p-4 rounded-lg cursor-pointer transition-colors" style={{ backgroundColor: "var(--bg-hover)" }} onClick={function() { navigate("/evaluations/" + r.id); }}>
<div className="flex items-center justify-between flex-wrap gap-2">
<div className="flex items-center gap-3">
<span className="font-bold text-lg" style={{ color: "var(--color-primary)" }}>{r.invoiceNumber}</span>
<span className="text-xs" style={{ color: "var(--text-muted)" }}>{formatDate(r.deliveryDate)}</span>
</div>
<div className="flex items-center gap-2">
<span className={sc.badge}>{sc.label}</span>
{cc && <span className={cc.badge}>{cc.label}</span>}
</div>
</div>
</div>
);
})}
</div>
)}
</div>
</div>
);
}

function InfoItem(props) {
var Icon = props.icon;
return (<div><span className="label-field flex items-center gap-1"><Icon size={12} /> {props.label}</span><p style={{ color: "var(--text-primary)" }}>{props.value || "-"}</p></div>);
}

function StarRating(props) {
var score = props.score || 0;
var stars = [];
for (var i = 1; i <= 5; i++) {
stars.push(<FiStar key={i} size={16} style={{ color: i <= Math.round(score) ? "#F59E0B" : "var(--text-muted)", fill: i <= Math.round(score) ? "#F59E0B" : "none" }} />);
}
return <div className="flex items-center justify-center gap-0.5 mt-1">{stars}</div>;
}

export default SupplierDetailPage;