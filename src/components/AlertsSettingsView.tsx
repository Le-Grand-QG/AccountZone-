import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Cloud,
  CloudDownload,
  CloudOff,
  CloudUpload,
  Download,
  FileSpreadsheet,
  Loader2,
  Lock,
  LogOut,
  MessageSquare,
  Plus,
  RotateCcw,
  Save,
  Settings,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CloudSyncStatus } from '../lib/supabase';
import type {
  AppData,
  AppSettings,
  MessageTemplate,
  ServiceDefinition,
  SettingsSubTab,
} from '../types';
import {
  PAID_PAYMENT_METHODS,
  validateImportedData,
} from '../utils/logic';
import { normalizeAppData } from '../utils/normalizeAppData';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { ConfirmModal } from './ConfirmModal';
import { TemplatesView, type TemplatePreselectTarget } from './TemplatesView';

interface AlertsSettingsViewProps {
  data: AppData;
  services: ServiceDefinition[];
  subTab: SettingsSubTab;
  onSubTabChange: (tab: SettingsSubTab) => void;
  onOpenNewService: () => void;
  onDeleteService: (service: ServiceDefinition) => void;
  onUpdateTemplates: (templates: MessageTemplate[], toastText?: string) => void;
  onUpdateSettings: (settings: AppSettings) => void;
  onExportJSON: () => void;
  onImportData: (validData: AppData) => void;
  onExportSubscribersCSV: () => void;
  onExportFinanceCSV: () => void;
  onResetEmpty: () => void;
  onRestoreDemo: () => void;
  onLockNow: () => void;
  userEmail: string | null;
  userId: string;
  syncStatus: CloudSyncStatus;
  isCloudHydrated: boolean;
  lastSyncedAt: string | null;
  onPullFromCloud: () => void;
  onPushToCloud: () => void;
  onSignOut: () => void;
  onCopy: (text: string, label?: string) => void;
  onShowToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
  templatePreselect?: TemplatePreselectTarget | null;
  onTemplatePreselectHandled?: () => void;
}

export const AlertsSettingsView: React.FC<AlertsSettingsViewProps> = ({
  data,
  services,
  subTab,
  onSubTabChange,
  onOpenNewService,
  onDeleteService,
  onUpdateTemplates,
  onUpdateSettings,
  onExportJSON,
  onImportData,
  onExportSubscribersCSV,
  onExportFinanceCSV,
  onResetEmpty,
  onRestoreDemo,
  onLockNow,
  userEmail,
  userId,
  syncStatus,
  isCloudHydrated,
  lastSyncedAt,
  onPullFromCloud,
  onPushToCloud,
  onSignOut,
  onCopy,
  onShowToast,
  templatePreselect,
  onTemplatePreselectHandled,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Settings form state
  const [settingsDraft, setSettingsDraft] = useState<AppSettings>(data.settings);
  const [pinInput, setPinInput] = useState(data.settings.pinCode || '');
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetConfirmInput, setResetConfirmInput] = useState('');
  const [confirmDeleteService, setConfirmDeleteService] = useState<ServiceDefinition | null>(null);
  const [confirmCloudPush, setConfirmCloudPush] = useState(false);
  const [confirmCloudPull, setConfirmCloudPull] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [confirmRestoreDemo, setConfirmRestoreDemo] = useState(false);
  const [pendingImport, setPendingImport] = useState<{ fileName: string; data: AppData } | null>(null);

  React.useEffect(() => {
    setSettingsDraft(data.settings);
    setPinInput(data.settings.pinCode || '');
  }, [data.settings]);

  const handleSelectImportFile = (file: File) => {
    try {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result ?? ''));
          const valid = validateImportedData(parsed);
          if (!valid) {
            onShowToast('Fichier de sauvegarde invalide.', 'error');
            return;
          }
          setPendingImport({ fileName: file.name || 'sauvegarde.json', data: normalizeAppData(valid) });
        } catch {
          onShowToast('Impossible de lire ce fichier JSON.', 'error');
        }
      };
      reader.onerror = () => {
        onShowToast('Lecture du fichier interrompue.', 'error');
      };
      reader.readAsText(file);
    } catch {
      onShowToast('Impossible d’ouvrir ce fichier.', 'error');
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    const validPin = /^\d{4}$/.test(pinInput) ? pinInput : data.settings.pinCode || '1234';
    onUpdateSettings({
      ...settingsDraft,
      pinCode: validPin,
      pinEnabled: settingsDraft.pinEnabled && /^\d{4}$/.test(validPin),
    });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
          Paramètres
        </h1>
        <p className="text-xs sm:text-sm text-[#94A3B8] mt-0.5">
          Compte cloud, tarifs, sécurité PIN, exports et modèles WhatsApp
        </p>
      </div>

      {/* 2 Sub-tabs */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#131F33] border border-[#243656]">
        {([
          ['parametres', 'Paramètres', Settings],
          ['modeles', 'Modèles', MessageSquare],
        ] as const).map(([key, label, Icon]) => {
          const active = subTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSubTabChange(key)}
              className={`h-10 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#F2C94C] text-[#0B1320]'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: MODÈLES WHATSAPP */}
      {subTab === 'modeles' && (
        <TemplatesView
          templates={data.templates}
          subscribers={data.subscribers}
          masterAccounts={data.masterAccounts}
          settings={data.settings}
          userId={userId}
          preselect={templatePreselect}
          onPreselectHandled={onTemplatePreselectHandled}
          onUpdateTemplates={onUpdateTemplates}
          onCopy={onCopy}
          onShowToast={onShowToast}
        />
      )}

      {/* SUB-TAB 3: PARAMÈTRES & SAUVEGARDE */}
      {subTab === 'parametres' && (
        <div className="space-y-4">
          {/* Compte & Synchronisation Cloud */}
          <section className="p-4 sm:p-5 rounded-2xl bg-[#131F33] border border-[#243656] space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#22C55E]/12 border border-[#22C55E]/25 flex items-center justify-center shrink-0">
                  {syncStatus === 'syncing' || syncStatus === 'loading' ? (
                    <Loader2 className="w-5 h-5 text-[#F2C94C] animate-spin" />
                  ) : syncStatus === 'offline' || syncStatus === 'error' ? (
                    <CloudOff className="w-5 h-5 text-[#EAB308]" />
                  ) : (
                    <Cloud className="w-5 h-5 text-[#22C55E]" />
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-white">Compte &amp; Synchronisation Cloud</h2>
                  <p className="text-xs text-[#94A3B8] truncate mt-0.5">
                    {userEmail ?? 'Session administrateur active'}
                  </p>
                </div>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${
                  !isCloudHydrated && syncStatus !== 'loading'
                    ? 'bg-[#EAB308]/15 text-[#EAB308]'
                    : syncStatus === 'synced'
                      ? 'bg-[#22C55E]/15 text-[#22C55E]'
                      : syncStatus === 'syncing' || syncStatus === 'loading'
                        ? 'bg-[#F2C94C]/15 text-[#F2C94C]'
                        : syncStatus === 'idle'
                          ? 'bg-[#94A3B8]/15 text-[#94A3B8]'
                          : 'bg-[#EAB308]/15 text-[#EAB308]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    !isCloudHydrated && syncStatus !== 'loading'
                      ? 'bg-[#EAB308]'
                      : syncStatus === 'synced'
                        ? 'bg-[#22C55E]'
                        : syncStatus === 'syncing' || syncStatus === 'loading'
                          ? 'bg-[#F2C94C] animate-pulse'
                          : syncStatus === 'idle'
                            ? 'bg-[#94A3B8]'
                            : 'bg-[#EAB308]'
                  }`}
                />
                {!isCloudHydrated && syncStatus !== 'loading'
                  ? 'Cloud non chargé'
                  : syncStatus === 'synced'
                    ? 'Cloud synchronisé'
                    : syncStatus === 'syncing'
                      ? 'Sauvegarde...'
                      : syncStatus === 'loading'
                        ? 'Chargement...'
                        : syncStatus === 'offline'
                          ? 'Hors ligne'
                          : syncStatus === 'idle'
                            ? 'Prêt (local)'
                            : 'Erreur de sync'}
              </span>
            </div>

            {!isCloudHydrated && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[#EAB308]/10 border border-[#EAB308]/35 text-xs text-[#FDE68A]">
                <AlertTriangle className="w-4 h-4 text-[#EAB308] shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  La sauvegarde automatique vers le Cloud est bloquée par sécurité tant que vos données existantes n’ont pas été chargées. Cliquez sur{' '}
                  <strong className="text-white">Récupérer depuis le Cloud</strong>.
                </p>
              </div>
            )}

            {lastSyncedAt && (
              <p className="text-[11px] text-[#94A3B8]">
                Dernière synchronisation :{' '}
                <span className="text-white font-mono">
                  {new Date(lastSyncedAt).toLocaleString('fr-FR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmCloudPull(true)}
                disabled={syncStatus === 'syncing' || syncStatus === 'loading'}
                className="h-11 px-4 rounded-xl bg-[#0B1320] border border-[#3B82F6]/45 text-sm font-semibold text-[#93C5FD] hover:bg-[#3B82F6]/10 flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                {syncStatus === 'loading' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CloudDownload className="w-4 h-4" />
                )}
                Récupérer depuis le Cloud
              </button>
              <button
                type="button"
                onClick={() => setConfirmCloudPush(true)}
                disabled={!isCloudHydrated || syncStatus === 'syncing' || syncStatus === 'loading'}
                title={
                  !isCloudHydrated
                    ? 'Récupérez d’abord vos données depuis le Cloud avant de sauvegarder'
                    : undefined
                }
                className="h-11 px-4 rounded-xl bg-[#0B1320] border border-[#F2C94C]/45 text-sm font-semibold text-[#F2C94C] hover:bg-[#F2C94C]/10 flex items-center justify-center gap-2 transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {syncStatus === 'syncing' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CloudUpload className="w-4 h-4" />
                )}
                Sauvegarder vers le Cloud
              </button>
            </div>

            <div className="flex justify-end pt-0.5">
              <button
                type="button"
                onClick={() => setConfirmSignOut(true)}
                className="w-full sm:w-auto h-10 px-4 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/35 text-sm font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/20 flex items-center justify-center gap-2 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Se déconnecter
              </button>
            </div>
          </section>

          {/* PWA Install Card */}
          {!isInstalled && (isInstallable || isIOS) && (
            <section className="p-4 sm:p-5 rounded-2xl bg-[#131F33] border border-[#F2C94C]/40 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F2C94C]/15 flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5 text-[#F2C94C]" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white">Installer AccountZone sur l’écran d’accueil</h2>
                  <p className="text-xs text-[#94A3B8]">Accès rapide hors ligne comme une application native</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => (isInstallable ? install() : setShowIOSGuide(true))}
                className="h-10 px-4 rounded-xl az-gold-gradient text-xs font-bold text-[#0B1320] whitespace-nowrap"
              >
                Installer l’application
              </button>
            </section>
          )}

          {/* Tarifs, Numéros & Sécurité PIN */}
          <form
            onSubmit={handleSaveSettings}
            className="p-4 sm:p-5 rounded-2xl bg-[#131F33] border border-[#243656] space-y-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-white">Tarifs & règles métier</h2>
              <button
                type="submit"
                className="h-10 px-4 rounded-xl az-gold-gradient text-xs font-bold text-[#0B1320] flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                Enregistrer
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#94A3B8]">
                  Services actifs ({services.length})
                </span>
                <button
                  type="button"
                  onClick={onOpenNewService}
                  className="h-8 px-3 rounded-lg bg-[#0B1320] border border-[#F2C94C]/45 text-xs font-semibold text-[#F2C94C] hover:bg-[#F2C94C]/10 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Nouveau service
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {services.map((srv) => (
                  <div key={srv.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`price-${srv.id}`}
                        className="text-xs font-medium text-[#94A3B8] inline-flex items-center gap-1.5 min-w-0"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: srv.color }}
                        />
                        <span className="truncate">Tarif {srv.name} (F CFA)</span>
                      </label>
                      {!srv.isDefault && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteService(srv)}
                          aria-label={`Supprimer le service ${srv.name}`}
                          className="p-1 rounded-md text-[#94A3B8] hover:text-[#EF4444] shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <input
                      id={`price-${srv.id}`}
                      type="number"
                      min={0}
                      step={50}
                      value={settingsDraft.prices[srv.name] ?? srv.defaultPrice}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          prices: {
                            ...prev.prices,
                            [srv.name]: Math.max(0, Number(e.target.value) || 0),
                          },
                        }))
                      }
                      className="w-full h-11 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-mono text-white"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="set-discount" className="block text-xs font-medium text-[#94A3B8] mb-1">
                  Remise parrainage (F CFA)
                </label>
                <input
                  id="set-discount"
                  type="number"
                  min={0}
                  step={50}
                  value={settingsDraft.referralDiscount}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      referralDiscount: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full h-11 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-mono text-white"
                />
              </div>
              <div>
                <label htmlFor="set-duration" className="block text-xs font-medium text-[#94A3B8] mb-1">
                  Durée standard (jours)
                </label>
                <input
                  id="set-duration"
                  type="number"
                  min={1}
                  value={settingsDraft.defaultDurationDays}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      defaultDurationDays: Math.max(1, Number(e.target.value) || 30),
                    }))
                  }
                  className="w-full h-11 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-mono text-white"
                />
              </div>
              <div>
                <label htmlFor="set-threshold" className="block text-xs font-medium text-[#94A3B8] mb-1">
                  Seuil alerte (J-X)
                </label>
                <input
                  id="set-threshold"
                  type="number"
                  min={1}
                  max={15}
                  value={settingsDraft.alertThresholdDays}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      alertThresholdDays: Math.max(1, Number(e.target.value) || 3),
                    }))
                  }
                  className="w-full h-11 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-mono text-white"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[#243656] space-y-3">
              <h3 className="text-sm font-bold text-white">Coordonnées de paiement (modèles WhatsApp)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="set-shop" className="block text-xs font-medium text-[#94A3B8] mb-1">
                    Nom affiché dans les messages
                  </label>
                  <input
                    id="set-shop"
                    type="text"
                    value={settingsDraft.managerName}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({ ...prev, managerName: e.target.value }))
                    }
                    className="w-full h-11 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white"
                  />
                </div>
                {PAID_PAYMENT_METHODS.map((m) => (
                  <div key={m}>
                    <label htmlFor={`num-${m}`} className="block text-xs font-medium text-[#94A3B8] mb-1">
                      Numéro {m}
                    </label>
                    <input
                      id={`num-${m}`}
                      type="text"
                      value={settingsDraft.paymentNumbers[m]}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          paymentNumbers: { ...prev.paymentNumbers, [m]: e.target.value },
                        }))
                      }
                      className="w-full h-11 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-mono text-white"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-[#243656] space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Lock className="w-4 h-4 text-[#F2C94C]" />
                  <div>
                    <h3 className="text-sm font-bold text-white">Verrouillage par code PIN</h3>
                    <p className="text-xs text-[#94A3B8]">Protège l’accès local à AccountZone Manager</p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  aria-label="Activer le verrouillage par code PIN"
                  checked={settingsDraft.pinEnabled}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({ ...prev, pinEnabled: e.target.checked }))
                  }
                  className="w-5 h-5 accent-[#F2C94C]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="w-36">
                  <label htmlFor="set-pin" className="block text-xs font-medium text-[#94A3B8] mb-1">
                    Code PIN (4 chiffres)
                  </label>
                  <input
                    id="set-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="1234"
                    className="w-full h-11 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-mono tracking-widest text-white"
                  />
                </div>
                {data.settings.pinEnabled && (
                  <button
                    type="button"
                    onClick={onLockNow}
                    className="mt-5 h-11 px-4 rounded-xl bg-[#0B1320] border border-[#243656] text-xs font-semibold text-[#F2C94C] hover:border-[#F2C94C]/50"
                  >
                    Verrouiller maintenant
                  </button>
                )}
              </div>

              <label className="flex items-center justify-between gap-3 pt-2 cursor-pointer">
                <span className="text-xs text-[#94A3B8]">
                  Masquer par défaut les mots de passe des comptes maîtres
                </span>
                <input
                  type="checkbox"
                  checked={settingsDraft.hidePasswordsByDefault}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      hidePasswordsByDefault: e.target.checked,
                    }))
                  }
                  className="w-5 h-5 accent-[#F2C94C]"
                />
              </label>
            </div>
          </form>

          {/* Sauvegarde & Restauration */}
          <section className="p-4 sm:p-5 rounded-2xl bg-[#131F33] border border-[#243656] space-y-4">
            <div>
              <h2 className="text-base font-bold text-white">Sauvegarde locale & Export</h2>
              <p className="text-xs text-[#94A3B8]">
                Vos données sont synchronisées avec votre cloud privé et conservées localement sur cet appareil. Pensez à exporter une copie JSON régulièrement.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onExportJSON}
                className="h-12 px-4 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-semibold text-white hover:border-[#F2C94C]/50 flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4 text-[#F2C94C]" />
                Exporter sauvegarde (.json)
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    fileInputRef.current?.click();
                  } catch {
                    onShowToast('Impossible d’ouvrir le sélecteur de fichier.', 'error');
                  }
                }}
                className="h-12 px-4 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-semibold text-white hover:border-[#F2C94C]/50 flex items-center justify-center gap-2"
              >
                <Upload className="w-4 h-4 text-[#3B82F6]" />
                Restaurer sauvegarde (.json)
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleSelectImportFile(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={onExportSubscribersCSV}
                className="h-12 px-4 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-semibold text-white hover:border-[#22C55E]/50 flex items-center justify-center gap-2"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#22C55E]" />
                Exporter Abonnés (CSV)
              </button>
              <button
                type="button"
                onClick={onExportFinanceCSV}
                className="h-12 px-4 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-semibold text-white hover:border-[#22C55E]/50 flex items-center justify-center gap-2"
              >
                <FileSpreadsheet className="w-4 h-4 text-[#22C55E]" />
                Exporter Bilan financier (CSV)
              </button>
            </div>

            <div className="pt-4 border-t border-[#243656] flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => {
                  setResetConfirmInput('');
                  setConfirmReset(true);
                }}
                className="flex-1 h-12 px-4 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/40 text-sm font-bold text-[#FCA5A5] hover:bg-[#EF4444]/25 flex items-center justify-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                Réinitialiser les données
              </button>
              <button
                type="button"
                onClick={() => setConfirmRestoreDemo(true)}
                className="sm:w-auto h-12 px-4 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-semibold text-[#94A3B8] hover:text-white flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Recharger démo
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Confirm Cloud Push (double confirmation) */}
      <ConfirmModal
        isOpen={confirmCloudPush}
        variant="gold"
        title="Sauvegarder vers le Cloud ?"
        message="Cette action va remplacer les données actuellement enregistrées sur Supabase par celles de cet appareil."
        details={
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
            <span className="text-[#94A3B8]">Abonnés locaux :</span>
            <span className="font-mono font-bold text-white text-right">{data.subscribers.length}</span>
            <span className="text-[#94A3B8]">Comptes maîtres :</span>
            <span className="font-mono font-bold text-white text-right">{data.masterAccounts.length}</span>
            <span className="text-[#94A3B8]">Transactions :</span>
            <span className="font-mono font-bold text-white text-right">{data.transactions.length}</span>
            <span className="text-[#94A3B8]">Modèles WhatsApp :</span>
            <span className="font-mono font-bold text-white text-right">{data.templates.length}</span>
          </div>
        }
        doubleConfirmLabel="Je confirme vouloir écraser la sauvegarde Cloud avec les données de cet appareil"
        cancelLabel="Annuler"
        confirmLabel="Confirmer la sauvegarde Cloud"
        onCancel={() => setConfirmCloudPush(false)}
        onConfirm={() => {
          setConfirmCloudPush(false);
          onPushToCloud();
        }}
      />

      {/* Confirm Cloud Pull / Restore (double confirmation) */}
      <ConfirmModal
        isOpen={confirmCloudPull}
        variant="info"
        title="Restaurer depuis le Cloud ?"
        message="Les données actuelles de cet appareil seront remplacées par la dernière version enregistrée sur Supabase."
        doubleConfirmLabel="Je confirme vouloir remplacer les données de cet appareil par celles du Cloud"
        cancelLabel="Annuler"
        confirmLabel="Confirmer la restauration"
        onCancel={() => setConfirmCloudPull(false)}
        onConfirm={() => {
          setConfirmCloudPull(false);
          onPullFromCloud();
        }}
      />

      {/* Confirm JSON Import with summary (double confirmation) */}
      <ConfirmModal
        isOpen={Boolean(pendingImport)}
        variant="warning"
        title="Importer cette sauvegarde JSON ?"
        message={
          pendingImport ? (
            <>
              Le fichier <strong className="text-white break-all">{pendingImport.fileName}</strong> va remplacer toutes les données actuelles de l’application.
            </>
          ) : null
        }
        details={
          pendingImport ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
              <span className="text-[#94A3B8]">Abonnés :</span>
              <span className="font-mono font-bold text-white text-right">
                {pendingImport.data.subscribers.length}
              </span>
              <span className="text-[#94A3B8]">Comptes maîtres :</span>
              <span className="font-mono font-bold text-white text-right">
                {pendingImport.data.masterAccounts.length}
              </span>
              <span className="text-[#94A3B8]">Transactions :</span>
              <span className="font-mono font-bold text-white text-right">
                {pendingImport.data.transactions.length}
              </span>
              <span className="text-[#94A3B8]">Modèles WhatsApp :</span>
              <span className="font-mono font-bold text-white text-right">
                {pendingImport.data.templates.length}
              </span>
            </div>
          ) : null
        }
        doubleConfirmLabel="Je confirme vouloir remplacer toutes mes données actuelles par ce fichier"
        cancelLabel="Annuler"
        confirmLabel="Confirmer l'import"
        onCancel={() => setPendingImport(null)}
        onConfirm={() => {
          if (pendingImport) {
            onImportData(pendingImport.data);
            setPendingImport(null);
          }
        }}
      />

      {/* Confirm Reload Demo (double confirmation) */}
      <ConfirmModal
        isOpen={confirmRestoreDemo}
        variant="warning"
        title="Recharger les données de démonstration ?"
        message="Vos abonnés, comptes maîtres et transactions actuels seront remplacés par le jeu de données d’exemple."
        doubleConfirmLabel="Je confirme vouloir remplacer mes données actuelles par les données de démonstration"
        cancelLabel="Annuler"
        confirmLabel="Recharger la démo"
        onCancel={() => setConfirmRestoreDemo(false)}
        onConfirm={() => {
          setConfirmRestoreDemo(false);
          onRestoreDemo();
        }}
      />

      {/* Confirm Sign Out */}
      <ConfirmModal
        isOpen={confirmSignOut}
        variant="warning"
        title="Voulez-vous vraiment vous déconnecter ?"
        message={
          <>
            Vous allez fermer la session administrateur
            {userEmail ? (
              <>
                {' '}
                <strong className="text-white">{userEmail}</strong>
              </>
            ) : null}
            . Vous devrez vous reconnecter pour accéder à vos données cloud.
          </>
        }
        cancelLabel="Annuler"
        confirmLabel="Se déconnecter"
        onCancel={() => setConfirmSignOut(false)}
        onConfirm={() => {
          setConfirmSignOut(false);
          onSignOut();
        }}
      />

      {/* Confirm delete custom service */}
      <ConfirmModal
        isOpen={Boolean(confirmDeleteService)}
        variant="danger"
        title="Confirmer la suppression"
        message={
          confirmDeleteService ? (
            <>
              Voulez-vous vraiment supprimer le service{' '}
              <strong className="text-white">{confirmDeleteService.name}</strong> ?
            </>
          ) : null
        }
        cancelLabel="Annuler"
        confirmLabel="Oui, supprimer"
        onCancel={() => setConfirmDeleteService(null)}
        onConfirm={() => {
          if (confirmDeleteService) {
            onDeleteService(confirmDeleteService);
            setConfirmDeleteService(null);
          }
        }}
      />

      {/* Double verification reset empty modal */}
      {confirmReset && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-az-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-modal-title"
          onClick={() => setConfirmReset(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#131F33] border border-[#EF4444]/40 shadow-2xl p-6 space-y-4 animate-az-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col items-center text-center gap-2.5">
              <div className="w-12 h-12 rounded-2xl bg-[#EF4444]/15 border border-[#EF4444]/35 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-[#EF4444]" />
              </div>
              <h3 id="reset-modal-title" className="text-lg font-bold text-white">
                Réinitialiser définitivement ?
              </h3>
              <p className="text-sm text-[#94A3B8] leading-relaxed">
                Cette action effacera <strong className="text-white">tous vos abonnés, comptes maîtres et transactions</strong> (localement et sur le cloud). Pensez à exporter une sauvegarde JSON avant.
              </p>
            </div>

            <div>
              <label
                htmlFor="reset-confirm-word"
                className="block text-xs font-medium text-[#94A3B8] mb-1.5"
              >
                Tapez <strong className="text-[#FCA5A5] font-mono">CONFIRMER</strong> pour débloquer la réinitialisation :
              </label>
              <input
                id="reset-confirm-word"
                type="text"
                autoComplete="off"
                value={resetConfirmInput}
                onChange={(e) => setResetConfirmInput(e.target.value)}
                placeholder="CONFIRMER"
                className="w-full h-11 px-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-mono uppercase tracking-wider text-white placeholder-[#94A3B8]/40 focus:outline-none focus:border-[#EF4444]"
              />
            </div>

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="flex-1 h-11 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-semibold text-[#94A3B8] hover:text-white"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={resetConfirmInput.trim().toUpperCase() !== 'CONFIRMER'}
                onClick={() => {
                  onResetEmpty();
                  setResetConfirmInput('');
                  setConfirmReset(false);
                }}
                className="flex-[1.3] h-11 rounded-xl bg-[#EF4444] text-sm font-bold text-white transition-opacity disabled:opacity-35 disabled:cursor-not-allowed hover:bg-[#DC2626]"
              >
                Réinitialiser définitivement
              </button>
            </div>
          </div>
        </div>
      )}

      {/* iOS Install Guide */}
      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#131F33] border border-[#243656] p-5 space-y-3">
            <h3 className="text-base font-bold text-white">Installer sur iPhone / iPad</h3>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              1. Appuyez sur le bouton <strong className="text-white">Partager</strong> dans Safari.
              <br />
              2. Faites défiler et choisissez <strong className="text-white">Sur l’écran d’accueil</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full h-11 rounded-xl az-gold-gradient text-sm font-bold text-[#0B1320]"
            >
              Compris
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
