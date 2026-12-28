import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Lock,
  QrCode,
  Receipt,
  Share2,
  ShieldCheck,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { formatFcfa } from '../../utils/ecosystem';
import {
  AFRI_PAY_MOTIVES,
  buildDemoReceipt,
  buildSpecimenQrMatrix,
  formatDemoReceiptText,
  loadDemoReceipts,
  saveDemoReceipts,
  type AfriPayMotive,
  type DemoPayReceipt,
  type MobileMoneyOperator,
} from '../../utils/payHelpers';
import { getSafeLocalStorage } from '../../utils/sessionPrefs';
import { UpcomingFeatureModal } from '../UpcomingFeatureModal';

const QUICK_AMOUNTS_FCFA = [2500, 5000, 15000, 25000];

export function AfricaPayPanel() {
  const [receipts, setReceipts] = useState<DemoPayReceipt[]>(() =>
    loadDemoReceipts(getSafeLocalStorage())
  );

  // Formulaire simulateur Mobile Money (FCFA)
  const [operator, setOperator] = useState<MobileMoneyOperator>('MTN MoMo');
  const [motive, setMotive] = useState<AfriPayMotive>('Abonnement AFRINEXIA Pro');
  const [customMotive, setCustomMotive] = useState('');
  const [amountInput, setAmountInput] = useState('5000');
  const [testPhone, setTestPhone] = useState('');
  const [confirmedConsent, setConfirmedConsent] = useState(false);

  // Reçu sélectionné / affiché dans l'aperçu vérifiable
  const [activeReceiptId, setActiveReceiptId] = useState<string>(
    () => loadDemoReceipts(getSafeLocalStorage())[0]?.id ?? ''
  );
  const [copiedReceipt, setCopiedReceipt] = useState(false);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [showStep3Modal, setShowStep3Modal] = useState(false);

  useEffect(() => {
    saveDemoReceipts(getSafeLocalStorage(), receipts);
  }, [receipts]);

  const activeReceipt =
    receipts.find((r) => r.id === activeReceiptId) ?? receipts[0] ?? null;

  const handleSimulatePayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmedConsent) return;
    if (motive === 'Autre motif personnalisé' && !customMotive.trim()) return;

    const numericAmount = Math.max(100, Math.round(Number(amountInput) || 1000));
    const created = buildDemoReceipt({
      operator,
      motive,
      customMotive,
      amountFcfa: numericAmount,
      testPhone,
    });

    const next = [created, ...receipts];
    setReceipts(next);
    saveDemoReceipts(getSafeLocalStorage(), next);
    setActiveReceiptId(created.id);
    setCustomMotive('');
    setShareMsg(null);
  };

  const handleDeleteReceipt = (id: string) => {
    const next = receipts.filter((r) => r.id !== id);
    setReceipts(next);
    saveDemoReceipts(getSafeLocalStorage(), next);
    if (activeReceiptId === id) {
      setActiveReceiptId(next[0]?.id ?? '');
    }
  };

  const handleCopyReceipt = async () => {
    if (!activeReceipt) return;
    try {
      await navigator.clipboard.writeText(formatDemoReceiptText(activeReceipt));
      setCopiedReceipt(true);
      setTimeout(() => setCopiedReceipt(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleShareReceipt = async () => {
    if (!activeReceipt) return;
    setShareMsg(null);
    const text = formatDemoReceiptText(activeReceipt);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Reçu AFRI PAY (${activeReceipt.specimenLabel}) · ${activeReceipt.reference}`,
          text,
        });
        setShareMsg('Reçu de démonstration partagé.');
        return;
      } catch {
        // Fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopiedReceipt(true);
      setShareMsg('Reçu SPECIMEN / DÉMO copié dans le presse-papiers.');
      setTimeout(() => setCopiedReceipt(false), 2500);
    } catch {
      // ignore
    }
  };

  const qrMatrix = activeReceipt
    ? buildSpecimenQrMatrix(`${activeReceipt.reference}:${activeReceipt.amountFcfa}:${activeReceipt.operator}`)
    : [];

  const isSubmitDisabled =
    !confirmedConsent ||
    (motive === 'Autre motif personnalisé' && !customMotive.trim()) ||
    Number(amountInput) < 100;

  return (
    <div className="space-y-5 w-full min-w-0">
      {/* 1. Bannière de transparence officielle */}
      <div
        role="note"
        className="bg-[#F8FAFC] border-2 border-[#DCE6E0] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
      >
        <div className="flex items-start gap-3">
          <Lock className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs sm:text-sm text-[#5E420A] leading-relaxed space-y-1">
            <p className="font-extrabold text-[#B45309]">
              Module en préparation réglementaire — Mode Démonstration uniquement. Aucune transaction financière réelle n&apos;est débitée durant la phase pilote à Brazzaville.
            </p>
            <p className="text-xs text-[#B45309]">
              Conformité CEMAC/BEAC : ce simulateur permet de tester le futur parcours Mobile Money (MTN MoMo &amp; Airtel Money) et la vérification des reçus sans aucun mouvement de fonds réel.
            </p>
          </div>
        </div>
        <button
          type="button"
          data-testid="afri-pay-step3-info-btn"
          onClick={() => setShowStep3Modal(true)}
          className="shrink-0 px-3.5 py-2 min-h-[40px] bg-[#FFFBEB] hover:bg-[#FEF3C7] text-[#B45309] border border-[#F59E0B] text-xs font-bold rounded-xl cursor-pointer transition-colors"
        >
          Paiements réels (Étape 3)
        </button>
      </div>

      {/* 2. Simulateur Mobile Money (FCFA) + Reçu de simulation vérifiable */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Formulaire du simulateur */}
        <form
          onSubmit={handleSimulatePayment}
          className="lg:col-span-7 bg-white border-2 border-[#0B5D3B] ring-1 ring-amber-400/40 rounded-2xl p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#DCE6E0]">
            <div>
              <h3 className="font-display text-base font-bold text-[#111827]">
                Simulateur de paiement Mobile Money (FCFA)
              </h3>
              <p className="text-xs text-[#4B5563]">
                Testez le parcours complet jusqu’à l’émission d’un reçu marqué SPECIMEN / DÉMO.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-md bg-[#F8FAFC] border border-[#DCE6E0] text-[11px] font-bold text-[#B45309]">
              Zéro débit réel
            </span>
          </div>

          {/* Choix opérateur MTN MoMo vs Airtel Money */}
          <div className="space-y-1.5">
            <span className="block text-xs font-bold text-[#111827]">
              1. Choisir l’opérateur Mobile Money
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(['MTN MoMo', 'Airtel Money'] as const).map((op) => {
                const selected = operator === op;
                return (
                  <button
                    key={op}
                    type="button"
                    onClick={() => setOperator(op)}
                    aria-pressed={selected}
                    className={`p-3 min-h-[52px] rounded-xl border-2 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#F8FAFC] border-[#DCE6E0] text-[#B45309]'
                        : 'bg-[#F8FAFC] border-[#DCE6E0] text-[#111827] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Smartphone className="w-4 h-4 shrink-0 text-[#111827]" aria-hidden="true" />
                      <div>
                        <p className="text-xs sm:text-sm font-bold">{op}</p>
                        <p className="text-[11px] text-[#4B5563]">
                          {op === 'MTN MoMo' ? 'Congo · Simulation USSD/App' : 'Congo · Simulation Airtel'}
                        </p>
                      </div>
                    </div>
                    {selected && <CheckCircle2 className="w-4 h-4 text-[#111827]" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Choix du motif */}
          <div className="space-y-2">
            <label htmlFor="pay-motive" className="block text-xs font-bold text-[#111827]">
              2. Motif du paiement (démonstration)
            </label>
            <select
              id="pay-motive"
              value={motive}
              onChange={(e) => setMotive(e.target.value as AfriPayMotive)}
              className="w-full px-3 py-2.5 min-h-[42px] bg-white border border-emerald-700 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 rounded-xl text-xs sm:text-sm font-semibold text-[#111827]"
            >
              {AFRI_PAY_MOTIVES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            {motive === 'Autre motif personnalisé' && (
              <input
                type="text"
                value={customMotive}
                onChange={(e) => setCustomMotive(e.target.value)}
                placeholder="Précisez l’objet du paiement de démonstration *"
                required
                className="w-full px-3 py-2 min-h-[40px] bg-white border border-emerald-700 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 rounded-xl text-xs"
              />
            )}
          </div>

          {/* Montant en FCFA + Numéro test */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="pay-amount" className="block text-xs font-bold text-[#111827]">
                3. Montant en FCFA
              </label>
              <input
                id="pay-amount"
                type="number"
                min={100}
                step={100}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                required
                className="w-full px-3 py-2.5 min-h-[42px] bg-white border border-emerald-700 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 rounded-xl text-xs sm:text-sm font-mono-num font-bold text-[#111827]"
              />
              <div className="flex flex-wrap gap-1.5">
                {QUICK_AMOUNTS_FCFA.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmountInput(String(preset))}
                    className="px-2 py-1 rounded-md bg-[#F8FAFC] hover:bg-[#EBF7F0] border border-[#DCE6E0] text-[11px] font-mono-num font-semibold text-[#111827] cursor-pointer"
                  >
                    {formatFcfa(preset)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pay-phone" className="block text-xs font-bold text-[#4B5563]">
                Numéro Mobile Money fictif (optionnel)
              </label>
              <input
                id="pay-phone"
                type="tel"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="Ex. +242 06 000 00 00 (test)"
                className="w-full px-3 py-2.5 min-h-[42px] bg-white border border-emerald-700 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-400/30 rounded-xl text-xs"
              />
              <p className="text-[11px] text-[#4B5563]">
                Aucune requête réseau ni prélèvement n’est déclenché.
              </p>
            </div>
          </div>

          {/* Consentement transparent */}
          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#F8FAFC] border border-[#DCE6E0] text-xs text-[#111827] cursor-pointer">
            <input
              type="checkbox"
              checked={confirmedConsent}
              onChange={(e) => setConfirmedConsent(e.target.checked)}
              className="w-4 h-4 mt-0.5 accent-[#087443] shrink-0"
            />
            <span>
              Je confirme qu’il s’agit d’un test en <strong>Mode Démonstration</strong> et qu’aucune somme réelle ne sera débitée.
            </span>
          </label>

          <button
            type="submit"
            disabled={isSubmitDisabled}
            className="w-full px-5 py-3 min-h-[46px] bg-[#14532d] hover:bg-[#0f3d22] disabled:opacity-45 text-white font-bold text-xs sm:text-sm rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <QrCode className="w-4 h-4" aria-hidden="true" />
            <span>Simuler le paiement et générer le reçu SPECIMEN / DÉMO</span>
          </button>
        </form>

        {/* Aperçu du reçu de simulation vérifiable avec QR code et mention SPECIMEN / DÉMO */}
        <div className="lg:col-span-5 bg-white border-2 border-[#0B5D3B] ring-1 ring-amber-400/40 rounded-2xl overflow-hidden shadow-xs">
          <div className="bg-white text-[#111827] px-4 py-3.5 flex items-center justify-between gap-2 border-b border-[#DCE6E0]">
            <div>
              <span className="inline-block px-2 py-0.5 rounded bg-[#d97706] text-white text-[10px] font-extrabold uppercase tracking-wider">
                SPECIMEN / DÉMO
              </span>
              <p className="font-display text-sm font-bold text-[#111827] mt-1">
                Reçu de simulation vérifiable
              </p>
            </div>
            <ShieldCheck className="w-6 h-6 text-[#B45309] shrink-0" aria-hidden="true" />
          </div>

          {activeReceipt ? (
            <div className="p-4 space-y-3.5 text-xs">
              <div className="flex items-center justify-between gap-3 bg-[#F8FAFC] border border-[#DCE6E0] rounded-xl p-3">
                <div className="space-y-1 min-w-0">
                  <p className="text-[11px] font-bold text-[#B45309] uppercase">
                    Référence fictive
                  </p>
                  <p
                    data-testid="active-receipt-ref"
                    className="font-mono-num font-extrabold text-[#111827] break-normal hyphens-none max-w-full overflow-x-auto"
                  >
                    {activeReceipt.reference}
                  </p>
                  <p className="text-[11px] font-bold text-[#B45309] bg-[#F8FAFC] border border-[#DCE6E0] inline-block px-2 py-0.5 rounded">
                    {activeReceipt.specimenLabel}
                  </p>
                </div>

                {/* QR code SVG généré localement */}
                <div className="shrink-0 bg-white p-2 rounded-lg border border-[#DCE6E0] text-center">
                  <svg
                    role="img"
                    aria-label={`Code QR de vérification ${activeReceipt.specimenLabel} ${activeReceipt.reference}`}
                    viewBox="0 0 15 15"
                    className="w-20 h-20"
                    shapeRendering="crispEdges"
                  >
                    <rect width="15" height="15" fill="#FFFFFF" />
                    {qrMatrix.map((row, r) =>
                      row.map((cell, c) =>
                        cell ? (
                          <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#145B3B" />
                        ) : null
                      )
                    )}
                  </svg>
                  <p className="text-[9px] font-bold text-[#B45309] mt-1">QR DÉMO</p>
                </div>
              </div>

              <div className="divide-y divide-[#E5E7EB] bg-white border border-[#DCE6E0] rounded-xl px-3">
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-[#4B5563]">Opérateur</span>
                  <span className="font-bold text-[#111827]">{activeReceipt.operator}</span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-[#4B5563]">Motif</span>
                  <span className="font-bold text-[#111827] text-right">{activeReceipt.motive}</span>
                </div>
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-[#4B5563]">Montant simulé</span>
                  <span className="font-extrabold font-mono-num text-[#111827] text-sm">
                    {formatFcfa(activeReceipt.amountFcfa)}
                  </span>
                </div>
                {activeReceipt.testPhone && (
                  <div className="py-2 flex justify-between gap-2">
                    <span className="text-[#4B5563]">Numéro test</span>
                    <span className="font-mono-num text-[#111827]">{activeReceipt.testPhone}</span>
                  </div>
                )}
                <div className="py-2 flex justify-between gap-2">
                  <span className="text-[#4B5563]">Date &amp; heure</span>
                  <span className="font-mono-num text-[#4B5563]">{activeReceipt.dateLabel}</span>
                </div>
              </div>

              <p className="text-[11px] font-mono-num text-[#4B5563] bg-[#F8FAFC] border border-[#DCE6E0] rounded-lg p-2 break-normal hyphens-none max-w-full overflow-x-auto">
                Clé de contrôle : {activeReceipt.verificationCode}
              </p>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyReceipt()}
                  className="flex-1 px-3 py-2 min-h-[40px] bg-[#14532d] hover:bg-[#0f3d22] text-white font-bold text-xs rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedReceipt ? (
                    <>
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>Copié !</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" aria-hidden="true" />
                      <span>Copier le reçu</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void handleShareReceipt()}
                  className="flex-1 px-3 py-2 min-h-[40px] bg-[#14532d] hover:bg-[#0f3d22] text-white border border-[#14532d] font-bold text-xs rounded-xl inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-4 h-4" aria-hidden="true" />
                  <span>Partager</span>
                </button>
              </div>

              {shareMsg && (
                <p className="text-[11px] font-semibold text-[#111827] text-center">{shareMsg}</p>
              )}
            </div>
          ) : (
            <div className="p-5 text-center text-xs text-[#4B5563]">
              Générez un paiement simulé pour visualiser votre reçu vérifiable SPECIMEN / DÉMO.
            </div>
          )}
        </div>
      </div>

      {/* 3. Journal des reçus de test sauvegardé localement (localStorage) */}
      <div className="bg-white border-2 border-[#0B5D3B] ring-1 ring-amber-400/40 rounded-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#DCE6E0] flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC]">
          <h3 className="font-display text-sm font-bold text-[#111827] inline-flex items-center gap-2">
            <Receipt className="w-4 h-4 text-[#111827]" aria-hidden="true" />
            <span>Journal des reçus de test (sauvegarde locale)</span>
          </h3>
          <span className="text-xs text-[#4B5563] font-mono-num font-semibold">
            {receipts.length} reçu(s) SPECIMEN / DÉMO
          </span>
        </div>

        {receipts.length === 0 ? (
          <p className="p-5 text-xs text-[#4B5563] text-center">
            Aucun reçu de démonstration enregistré dans le journal local.
          </p>
        ) : (
          <div className="divide-y divide-[#E5E7EB]">
            {receipts.map((item) => {
              const isSelected = activeReceipt?.id === item.id;
              return (
                <div
                  key={item.id}
                  className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                    isSelected ? 'bg-[#F8FAFC]' : ''
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-[#F8FAFC] border border-[#DCE6E0] text-[10px] font-extrabold text-[#B45309]">
                        {item.specimenLabel}
                      </span>
                      <span className="font-bold text-[#111827]">{item.motive}</span>
                    </div>
                    <p className="text-[#4B5563] font-mono-num">
                      {item.reference} · {item.operator} · {item.dateLabel}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 sm:justify-end shrink-0">
                    <span className="font-extrabold text-sm font-mono-num text-[#111827]">
                      {formatFcfa(item.amountFcfa)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveReceiptId(item.id)}
                      className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-bold border cursor-pointer ${
                        isSelected
                          ? 'bg-[#14532d] text-white border-[#14532d]'
                          : 'bg-white text-[#111827] border-[#DCE6E0] hover:bg-[#EBF7F0]'
                      }`}
                    >
                      {isSelected ? 'Affiché' : 'Voir QR / Reçu'}
                    </button>
                    {!item.isSeedDemo && (
                      <button
                        type="button"
                        onClick={() => handleDeleteReceipt(item.id)}
                        aria-label={`Supprimer le reçu ${item.reference}`}
                        className="p-1.5 text-[#4B5563] hover:text-[#B91C1C] rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <UpcomingFeatureModal
        open={showStep3Modal}
        step={3}
        featureTitle="Paiements Mobile Money réels (MTN MoMo & Airtel Money)"
        onClose={() => setShowStep3Modal(false)}
      />
    </div>
  );
}
