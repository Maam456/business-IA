import { Download, LogIn, LogOut, Shield, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { PWAInstallButton } from '../components/PWAControls';
import type { SocialChannel, SocialIntegrationStatus, TonePreference } from '../types';

interface SettingsPageProps {
  isAuthenticated: boolean;
  userEmail: string | null;
  displayName: string;
  reducedMotion: boolean;
  defaultTone: TonePreference;
  firebaseAvailable: boolean;
  integrations: SocialIntegrationStatus[];
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSavePreferences: (prefs: {
    displayName: string;
    reducedMotion: boolean;
    defaultTone: TonePreference;
  }) => Promise<void>;
  onToggleDemoConnection: (id: SocialChannel) => void;
  onExportData: () => void;
  onDeleteAccount: () => Promise<void>;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  isAuthenticated,
  userEmail,
  displayName,
  reducedMotion,
  defaultTone,
  firebaseAvailable,
  integrations,
  onSignIn,
  onSignOut,
  onSavePreferences,
  onToggleDemoConnection,
  onExportData,
  onDeleteAccount,
}) => {
  const [nameInput, setNameInput] = useState(displayName);
  const [motionInput, setMotionInput] = useState(reducedMotion);
  const [toneInput, setToneInput] = useState<TonePreference>(defaultTone);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const connectedDemoChannels = integrations.filter((i) => i.demoConnected);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      await onSavePreferences({
        displayName: nameInput.trim() || 'Créateur',
        reducedMotion: motionInput,
        defaultTone: toneInput,
      });
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await onDeleteAccount();
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="border-b border-slate-800 pb-4">
        <p className="text-xs font-medium text-sky-400">Profil et paramètres</p>
        <h1 className="font-display mt-1 text-2xl font-bold text-white">
          Compte, préférences et confidentialité
        </h1>
      </div>

      {/* Account & Sync Section */}
      <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-semibold text-white">
              Compte utilisateur
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              {isAuthenticated
                ? `Connecté avec ${userEmail ?? 'compte Google'} · Données enregistrées dans votre espace privé Firestore.`
                : 'Mode local synchronisé actif · Connectez un compte Google si vous souhaitez également sauvegarder dans Cloud Firestore.'}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#111A2E] px-4 py-2 text-xs font-semibold text-slate-200 hover:border-sky-400 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Se déconnecter
              </button>
            ) : (
              firebaseAvailable && (
                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  Connexion Google
                </button>
              )
            )}
          </div>
        </div>
      </div>

      {/* Preferences Form */}
      <form
        onSubmit={(e) => void handleSave(e)}
        className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 space-y-4"
      >
        <h2 className="font-display text-base font-semibold text-white">
          Préférences d’espace et d’accessibilité
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-300">Nom affiché</label>
            <input
              type="text"
              maxLength={80}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300">
              Ton par défaut dans le Studio IA
            </label>
            <select
              value={toneInput}
              onChange={(e) => setToneInput(e.target.value as TonePreference)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#111A2E] px-3 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
            >
              <option value="professionnel">Professionnel</option>
              <option value="pedagogique">Pédagogique</option>
              <option value="direct">Direct et concret</option>
              <option value="inspirant">Sobre et encourageant</option>
            </select>
          </div>
        </div>

        <label className="flex items-start gap-3 rounded-lg border border-slate-800 bg-[#111A2E] p-3.5 text-sm text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={motionInput}
            onChange={(e) => setMotionInput(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-[#0B1120] text-[#2563EB]"
          />
          <span>
            <strong className="block text-white">
              Réduire les animations et utiliser la vue 2D sur l’accueil
            </strong>
            <span className="text-xs text-slate-400">
              Recommandé sur téléphone ou appareil peu puissant, en complément des réglages de votre système.
            </span>
          </span>
        </label>

        <div className="flex items-center justify-between pt-1">
          {savedNotice ? (
            <span className="text-xs font-medium text-sky-400">Préférences enregistrées.</span>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-50"
          >
            {saving ? 'Enregistrement...' : 'Enregistrer les préférences'}
          </button>
        </div>
      </form>

      {/* PWA Installation */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#0B1120] p-6">
        <div>
          <h2 className="font-display text-base font-semibold text-white">
            Application Web Progressive (PWA)
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Installez Business IA directement depuis votre navigateur sur ordinateur, tablette ou téléphone sans passer par un store.
          </p>
        </div>
        <PWAInstallButton variant="card" />
      </div>

      {/* Connected Social Accounts */}
      <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 space-y-3">
        <h2 className="font-display text-base font-semibold text-white">
          Réseaux reliés
        </h2>
        {connectedDemoChannels.length === 0 ? (
          <p className="text-sm text-slate-400">
            Aucun réseau social n’est actuellement relié à votre espace.
          </p>
        ) : (
          <div className="divide-y divide-slate-800/80">
            {connectedDemoChannels.map((ch) => (
              <div key={ch.id} className="flex items-center justify-between py-2.5 text-sm">
                <span className="text-slate-200">
                  {ch.name} <span className="text-xs text-slate-400">(Mode démonstration)</span>
                </span>
                <button
                  type="button"
                  onClick={() => onToggleDemoConnection(ch.id)}
                  className="text-xs font-medium text-red-400 hover:underline"
                >
                  Déconnecter
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Privacy, Data Explanation, Export & Delete Account */}
      <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-sky-400" aria-hidden="true" />
          <h2 className="font-display text-base font-semibold text-white">
            Vie privée et contrôle des données
          </h2>
        </div>

        <div className="space-y-2 text-xs leading-relaxed text-slate-300">
          <p>
            <strong className="text-white">Données enregistrées :</strong> uniquement votre nom d’affichage, votre adresse email de connexion (isolée dans un sous-document privé), vos projets, tâches de feuille de route, brouillons éditoriaux et créneaux de calendrier.
          </p>
          <p>
            <strong className="text-white">Ce que nous ne collectons pas :</strong> aucun mot de passe de réseau social, aucune donnée bancaire ni information financière sensible.
          </p>
          <p>
            <strong className="text-white">Transparence juridique :</strong> l’utilisation de cet outil ne confère pas automatiquement une conformité légale universelle ; adaptez vos mentions légales, politiques et obligations fiscales selon votre pays et votre activité.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-slate-800 pt-4">
          <button
            type="button"
            onClick={onExportData}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#111A2E] px-4 py-2 text-xs font-semibold text-slate-200 hover:border-sky-400 hover:text-white"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Exporter mes données (JSON)
          </button>

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-800/60 bg-red-950/40 px-4 py-2 text-xs font-semibold text-red-200 hover:bg-red-950/70"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              {isAuthenticated ? 'Supprimer mon compte et mes données' : 'Réinitialiser la démonstration'}
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-red-800/60 bg-red-950/40 p-3 text-xs text-red-200">
              <span>Confirmer la suppression définitive ?</span>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="rounded bg-red-700 px-3 py-1 font-semibold text-white hover:bg-red-600"
              >
                {deleting ? 'Suppression...' : 'Oui, supprimer'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded border border-slate-700 bg-[#111A2E] px-3 py-1 font-medium text-slate-200"
              >
                Annuler
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
