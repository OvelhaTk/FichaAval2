import React, { useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import toast from "react-hot-toast";
import { FiUser, FiLock, FiSave, FiMail, FiShield } from "react-icons/fi";

var roleLabels = {
  ADMIN: "Administrador",
  SUPPLIES: "Suprimentos",
  PURCHASING: "Compras",
  FINANCE: "Financeiro",
};

function ProfilePage() {
  var { user, tenant, changePassword } = useAuth();
  var [currentPassword, setCurrentPassword] = useState("");
  var [newPassword, setNewPassword] = useState("");
  var [confirmPassword, setConfirmPassword] = useState("");
  var [saving, setSaving] = useState(false);

  async function handleChangePassword(e) {
    e.preventDefault();

    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.error("Preencha todos os campos.");
      return;
    }
    if (newPassword.length < 8) {
      toast.error("Nova senha deve ter pelo menos 8 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Nova senha e confirmacao nao conferem.");
      return;
    }
    if (currentPassword === newPassword) {
      toast.error("Nova senha deve ser diferente da atual.");
      return;
    }

    setSaving(true);
    var result = await changePassword(currentPassword, newPassword, confirmPassword);
    if (result.success) {
      toast.success("Senha alterada com sucesso!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } else {
      toast.error(result.message);
    }
    setSaving(false);
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="page-title flex items-center gap-3">
          <FiUser size={28} style={{ color: "var(--color-primary)" }} />
          Meu Perfil
        </h1>
        <p className="page-subtitle">Seus dados pessoais e seguranca</p>
      </div>

      {/* Info do usuario */}
      <div className="card">
        <h2 className="text-sm font-bold mb-4" style={{ color: "var(--text-primary)" }}>Informacoes Pessoais</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label-field">Nome Completo</label>
            <p className="font-medium" style={{ color: "var(--text-primary)" }}>{user ? user.fullName : "-"}</p>
          </div>
          <div>
            <label className="label-field">Usuario</label>
            <p className="font-medium" style={{ color: "var(--text-primary)" }}>{user ? user.username : "-"}</p>
          </div>
          <div>
            <label className="label-field">Email</label>
            <p style={{ color: "var(--text-secondary)" }}>{user ? user.email : "-"}</p>
          </div>
          <div>
            <label className="label-field">Papel</label>
            <span className="badge-info">{user ? (roleLabels[user.role] || user.role) : "-"}</span>
          </div>
          <div>
            <label className="label-field">Empresa</label>
            <p style={{ color: "var(--text-secondary)" }}>{tenant ? tenant.name : "-"}</p>
          </div>
        </div>
      </div>

      {/* Trocar Senha */}
      <div className="card">
        <h2 className="text-sm font-bold mb-4 flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
          <FiLock size={16} /> Trocar Senha
        </h2>
        <form onSubmit={handleChangePassword} className="space-y-4">
          <div>
            <label className="label-field">Senha Atual</label>
            <input
              type="password"
              value={currentPassword}
              onChange={function(e) { setCurrentPassword(e.target.value); }}
              className="input-field"
              placeholder="Digite sua senha atual"
            />
          </div>
          <div>
            <label className="label-field">Nova Senha</label>
            <input
              type="password"
              value={newPassword}
              onChange={function(e) { setNewPassword(e.target.value); }}
              className="input-field"
              placeholder="Minimo 8 caracteres"
            />
          </div>
          <div>
            <label className="label-field">Confirmar Nova Senha</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={function(e) { setConfirmPassword(e.target.value); }}
              className="input-field"
              placeholder="Repita a nova senha"
            />
          </div>
          <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
            {saving ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <FiSave size={16} />
            )}
            {saving ? "Salvando..." : "Alterar Senha"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default ProfilePage;