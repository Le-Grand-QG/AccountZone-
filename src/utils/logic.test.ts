import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysISO,
  addMonthsISO,
  buildAlerts,
  buildEvolution30DaysSeries,
  buildMasterAccountExpenseLabel,
  buildPlatformStats,
  buildWhatsAppUrl,
  calculateSubscriptionAmount,
  computePeriodSummary,
  computeSubscriberStatus,
  diffDaysISO,
  findLinkedMasterAccount,
  formatCFA,
  formatDateFR,
  formatDaysCountdown,
  formatDurationFR,
  generateSubscribersCSV,
  getAlertCategory,
  getMasterAccountUsage,
  getPlatformColor,
  interpolateTemplate,
  mergeServices,
  MISSING_MASTER_ACCOUNT_LABEL,
  previewAccountRenewal,
  previewSubscriberRenewal,
  renewSubscriberCalculation,
  renderQuickReplyText,
  resolveTemplateMessage,
  templateUsesMasterAccountCredentials,
  validateImportedData,
  validateNewService,
} from './logic';
import { createDemoData, DEFAULT_SETTINGS } from './seedData';
import { normalizeAppData } from './normalizeAppData';
import { filterTemplates } from './defaultTemplates';

test('formatCFA formats French thousands separator and F CFA suffix', () => {
  assert.equal(formatCFA(1500), '1 500 F CFA');
  assert.equal(formatCFA(1250000), '1 250 000 F CFA');
  assert.equal(formatCFA(-500), '-500 F CFA');
  assert.equal(formatCFA(0), '0 F CFA');
});

test('formatDateFR converts YYYY-MM-DD to JJ/MM/AAAA', () => {
  assert.equal(formatDateFR('2026-12-27'), '27/12/2026');
  assert.equal(formatDateFR('2026-01-05'), '05/01/2026');
});

test('calculateSubscriptionAmount applies referral bonus -500 F accurately', () => {
  assert.equal(calculateSubscriptionAmount('Netflix', false, DEFAULT_SETTINGS), 1500);
  assert.equal(calculateSubscriptionAmount('Netflix', true, DEFAULT_SETTINGS), 1000);
  assert.equal(calculateSubscriptionAmount('Prime Video', false, DEFAULT_SETTINGS), 1600);
  assert.equal(calculateSubscriptionAmount('Prime Video', true, DEFAULT_SETTINGS), 1100);
  assert.equal(calculateSubscriptionAmount('Crunchyroll', true, DEFAULT_SETTINGS), 1100);
});

test('computeSubscriberStatus handles all 6 statuses deterministically', () => {
  const today = '2026-06-15';
  assert.equal(computeSubscriberStatus({ paymentStatus: 'Payé', endDate: '2026-06-30' }, today, 3), 'Actif');
  assert.equal(computeSubscriberStatus({ paymentStatus: 'Payé', endDate: '2026-06-18' }, today, 3), 'Expire bientôt');
  assert.equal(computeSubscriberStatus({ paymentStatus: 'Payé', endDate: '2026-06-15' }, today, 3), "Expire aujourd'hui");
  assert.equal(computeSubscriberStatus({ paymentStatus: 'Payé', endDate: '2026-06-14' }, today, 3), 'Expiré');
  assert.equal(computeSubscriberStatus({ paymentStatus: 'En attente', endDate: '2026-07-01' }, today, 3), 'Attente paiement');
  assert.equal(computeSubscriberStatus({ paymentStatus: 'En pause', endDate: '2026-06-10' }, today, 3), 'En pause');
  assert.equal(formatDaysCountdown({ paymentStatus: 'Payé', endDate: '2026-06-18' }, today), 'J-3');
  assert.equal(formatDaysCountdown({ paymentStatus: 'Payé', endDate: '2026-06-12' }, today), 'Expiré depuis 3 j');
});

test('date math helpers add and diff days cleanly', () => {
  assert.equal(addDaysISO('2026-06-15', 30), '2026-07-15');
  assert.equal(diffDaysISO('2026-06-18', '2026-06-15'), 3);
  assert.equal(diffDaysISO('2026-06-11', '2026-06-15'), -4);
});

test('demo data generates all alert types and respects master account usage', () => {
  const ref = new Date(2026, 5, 15, 12, 0, 0);
  const demo = createDemoData(ref);
  const alerts = buildAlerts(demo, '2026-06-15');

  const kinds = new Set(alerts.map((a) => a.kind));
  assert.equal(kinds.has('jour_j'), true);
  assert.equal(kinds.has('bientot'), true);
  assert.equal(kinds.has('expire'), true);
  assert.equal(kinds.has('attente'), true);
  assert.equal(kinds.has('fournisseur_echeance'), true);

  const netflix = demo.masterAccounts[0];
  const usage = getMasterAccountUsage(netflix, demo.subscribers);
  assert.equal(usage.occupied, 3);
  assert.equal(usage.remaining, 2);
  assert.equal(usage.isFull, false);
});

test('renewSubscriberCalculation extends date +30j, creates income tx, and consumes bonus', () => {
  const ref = new Date(2026, 5, 15, 12, 0, 0);
  const demo = createDemoData(ref);
  const aminata = demo.subscribers.find((s) => s.id === 'sub_2')!; // hasReferralBonus: true, J-2 (2026-06-17)

  const { updatedSubscriber, transaction } = renewSubscriberCalculation(
    aminata,
    demo.settings,
    'Orange Money',
    '2026-06-15'
  );

  assert.equal(updatedSubscriber.startDate, '2026-06-17');
  assert.equal(updatedSubscriber.endDate, '2026-07-17');
  assert.equal(updatedSubscriber.hasReferralBonus, false);
  assert.equal(updatedSubscriber.amount, 1500);
  assert.equal(transaction.type, 'recette');
  assert.equal(transaction.amount, 1000);
  assert.equal(transaction.paymentMethod, 'Orange Money');
});

test('computePeriodSummary calculates profit/loss and payment breakdown with no Moov', () => {
  const summary = computePeriodSummary(
    [
      { id: '1', type: 'recette', label: 'A', amount: 1500, date: '2026-06-10', paymentMethod: 'Wave', category: 'Abonnement' },
      { id: '2', type: 'recette', label: 'B', amount: 1600, date: '2026-06-11', paymentMethod: 'Orange Money', category: 'Abonnement' },
      { id: '3', type: 'depense', label: 'C', amount: 5000, date: '2026-06-12', paymentMethod: 'MTN Money', category: 'Internet/Data' },
    ],
    '2026-06'
  );

  assert.equal(summary.revenue, 3100);
  assert.equal(summary.expenses, 5000);
  assert.equal(summary.net, -1900);
  assert.deepEqual(
    summary.byPaymentMethod.map((m) => m.name),
    ['Orange Money', 'MTN Money', 'Wave']
  );
});

test('interpolateTemplate and buildWhatsAppUrl format message cleanly', () => {
  const msg = interpolateTemplate(
    'Bonjour {nom}, {plateforme} {profil} PIN {pin} fin {date_fin} ({montant})',
    {
      fullName: 'Kouassi Yao',
      platform: 'Netflix',
      profileName: 'Profil 1',
      profilePin: '4821',
      endDate: '2026-07-03',
      amount: 1500,
    },
    DEFAULT_SETTINGS
  );
  assert.equal(msg, 'Bonjour Kouassi Yao, Netflix Profil 1 PIN 4821 fin 03/07/2026 (1 500 F CFA)');
  const url = buildWhatsAppUrl('+225 07 48 11 22 33', msg);
  assert.equal(url.startsWith('https://wa.me/2250748112233?text='), true);
});

test('generateSubscribersCSV exports semicolon-delimited French CSV', () => {
  const demo = createDemoData(new Date(2026, 5, 15, 12, 0, 0));
  const csv = generateSubscribersCSV(demo.subscribers, demo.masterAccounts, '2026-06-15', 3);
  assert.equal(csv.includes('Nom;WhatsApp;Plateforme'), true);
  assert.equal(csv.includes('Kouassi Yao'), true);
});

test('mergeServices keeps 3 default services and appends unique custom services with synced prices', () => {
  const merged = mergeServices(
    [
      { id: 'srv_1', name: 'Spotify', defaultPrice: 2000, color: '#1DB954' },
      { id: 'srv_dup', name: 'netflix', defaultPrice: 9999, color: '#000000' },
      { id: 'srv_2', name: 'Disney+', defaultPrice: 2500, color: '#113CCF' },
    ],
    {
      Netflix: 1500,
      'Prime Video': 1600,
      Crunchyroll: 1600,
      Spotify: 2200,
    }
  );
  assert.deepEqual(
    merged.map((s) => s.name),
    ['Netflix', 'Prime Video', 'Crunchyroll', 'Spotify', 'Disney+']
  );
  assert.equal(merged[0].isDefault, true);
  assert.equal(merged[3].isDefault, false);
  assert.equal(merged[3].defaultPrice, 2200);
  assert.equal(merged[4].defaultPrice, 2500);
});

test('validateNewService validates name, duplicates, price, and color', () => {
  const defaults = mergeServices([], DEFAULT_SETTINGS.prices);
  assert.equal(validateNewService('   ', '2000', '#1DB954', defaults).ok, false);
  assert.equal(validateNewService('netflix', '2000', '#1DB954', defaults).ok, false);
  assert.equal(validateNewService('Spotify', '-500', '#1DB954', defaults).ok, false);
  assert.equal(validateNewService('Spotify', 'abc', '#1DB954', defaults).ok, false);
  assert.equal(validateNewService('A'.repeat(33), '2000', '#1DB954', defaults).ok, false);

  const valid = validateNewService('  Spotify  ', '2000', '#1DB954', defaults);
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.service.name, 'Spotify');
    assert.equal(valid.service.defaultPrice, 2000);
    assert.equal(valid.service.color, '#1DB954');
    assert.equal(valid.service.isDefault, false);
  }
});

test('getPlatformColor resolves custom service color, default color, and gold fallback', () => {
  const services = mergeServices(
    [{ id: 'srv_1', name: 'Spotify', defaultPrice: 2000, color: '#1DB954' }],
    DEFAULT_SETTINGS.prices
  );
  assert.equal(getPlatformColor('Spotify', services), '#1DB954');
  assert.equal(getPlatformColor('spotify', services), '#1DB954');
  assert.equal(getPlatformColor('Netflix', services), '#E50914');
  assert.equal(getPlatformColor('Inconnu', services), '#F2C94C');
});

test('buildPlatformStats includes custom services with accurate count, revenue, and color', () => {
  const ref = new Date(2026, 5, 15, 12, 0, 0);
  const demo = createDemoData(ref);
  const services = mergeServices(
    [{ id: 'srv_spotify', name: 'Spotify', defaultPrice: 2000, color: '#1DB954' }],
    { ...demo.settings.prices, Spotify: 2000 }
  );
  const subscribers = [
    ...demo.subscribers,
    {
      ...demo.subscribers[0],
      id: 'sub_spotify',
      platform: 'Spotify',
      paymentStatus: 'Payé' as const,
      amount: 2000,
    },
  ];
  const transactions = [
    ...demo.transactions,
    {
      id: 'tx_spotify',
      type: 'recette' as const,
      label: 'Spotify test',
      amount: 2000,
      date: '2026-06-15',
      paymentMethod: 'Wave' as const,
      category: 'Abonnement' as const,
      platform: 'Spotify',
    },
  ];

  const stats = buildPlatformStats(subscribers, transactions, '2026-06', services);
  assert.equal(stats.length, 4);
  const spotifyStat = stats.find((s) => s.platform === 'Spotify');
  assert.ok(spotifyStat);
  assert.equal(spotifyStat.count, 1);
  assert.equal(spotifyStat.revenue, 2000);
  assert.equal(spotifyStat.color, '#1DB954');
});

test('validateImportedData defaults missing readAlertIds and dismissedAlertIds to empty arrays', () => {
  const demo = createDemoData(new Date(2026, 5, 15, 12, 0, 0));
  const legacyPayload = {
    version: 1,
    subscribers: demo.subscribers,
    masterAccounts: demo.masterAccounts,
    transactions: demo.transactions,
    templates: demo.templates,
    settings: demo.settings,
  };
  const valid = validateImportedData(legacyPayload);
  assert.ok(valid);
  assert.deepEqual(valid.readAlertIds, []);
  assert.deepEqual(valid.dismissedAlertIds, []);
});

test('buildAlerts uses unique date-scoped IDs and getAlertCategory categorizes correctly', () => {
  const ref = new Date(2026, 5, 15, 12, 0, 0);
  const demo = createDemoData(ref);
  const alerts1 = buildAlerts(demo, '2026-06-15');

  const renew1 = alerts1.find((a) => a.kind === 'fournisseur_echeance');
  assert.ok(renew1);
  assert.equal(renew1.id.includes(demo.masterAccounts[0].renewalDate), true);
  assert.equal(getAlertCategory(renew1), 'comptes');

  const attente = alerts1.find((a) => a.kind === 'attente');
  assert.ok(attente);
  assert.equal(getAlertCategory(attente), 'en_attente');

  const echeance = alerts1.find((a) => a.kind === 'jour_j');
  assert.ok(echeance);
  assert.equal(getAlertCategory(echeance), 'echeances');

  const movedAccount = {
    ...demo,
    masterAccounts: demo.masterAccounts.map((a, idx) =>
      idx === 0 ? { ...a, renewalDate: '2026-06-16' } : a
    ),
  };
  const alerts2 = buildAlerts(movedAccount, '2026-06-15');
  const renew2 = alerts2.find((a) => a.kind === 'fournisseur_echeance');
  assert.ok(renew2);
  assert.notEqual(renew1.id, renew2.id);
});

test('buildMasterAccountExpenseLabel formats labels cleanly without duplicating Compte', () => {
  assert.equal(buildMasterAccountExpenseLabel('Netflix N°1', 'Netflix'), 'Compte Netflix N°1');
  assert.equal(buildMasterAccountExpenseLabel('Compte Prime Famille', 'Prime Video'), 'Compte Prime Famille');
  assert.equal(buildMasterAccountExpenseLabel('', 'Crunchyroll'), 'Compte Crunchyroll');
});

test('computePeriodSummary counts Espèces expenses in total expenses and net without breaking Mobile Money donut', () => {
  const summary = computePeriodSummary(
    [
      { id: '1', type: 'recette', label: 'Sub', amount: 1500, date: '2026-06-10', paymentMethod: 'Wave', category: 'Abonnement' },
      { id: '2', type: 'depense', label: 'Compte Netflix', amount: 4500, date: '2026-06-10', paymentMethod: 'Espèces', category: 'Achat/Renouvellement Comptes' },
    ],
    '2026-06'
  );
  assert.equal(summary.revenue, 1500);
  assert.equal(summary.expenses, 4500);
  assert.equal(summary.net, -3000);
  assert.deepEqual(
    summary.byPaymentMethod.map((m) => m.name),
    ['Orange Money', 'MTN Money', 'Wave']
  );
});

test('buildEvolution30DaysSeries returns 30 days with daily revenues/expenses and cumulative net profit', () => {
  const series = buildEvolution30DaysSeries(
    [
      { id: 't-old', type: 'recette', label: 'Hors fenêtre', amount: 9000, date: '2026-05-01', paymentMethod: 'Wave', category: 'Abonnement' },
      { id: 't-1', type: 'depense', label: 'Achat Netflix', amount: 4000, date: '2026-06-10', paymentMethod: 'Wave', category: 'Achat/Renouvellement Comptes' },
      { id: 't-2', type: 'recette', label: 'Client A', amount: 1500, date: '2026-06-12', paymentMethod: 'Orange Money', category: 'Abonnement' },
      { id: 't-3', type: 'recette', label: 'Client B', amount: 3000, date: '2026-06-15', paymentMethod: 'MTN Money', category: 'Abonnement' },
    ],
    '2026-06-15'
  );

  assert.equal(series.length, 30);
  assert.equal(series[0].dateKey, '2026-05-17');
  assert.equal(series[29].dateKey, '2026-06-15');
  assert.equal(series[29].fullLabel, '15/06/2026');

  const day10 = series.find((d) => d.dateKey === '2026-06-10');
  const day12 = series.find((d) => d.dateKey === '2026-06-12');
  const day15 = series.find((d) => d.dateKey === '2026-06-15');
  assert.ok(day10 && day12 && day15);
  assert.equal(day10.Dépenses, 4000);
  assert.equal(day10.Recettes, 0);
  assert.equal(day10.Bénéfice, -4000);
  assert.equal(day12.Recettes, 1500);
  assert.equal(day12.Bénéfice, -2500);
  assert.equal(day15.Recettes, 3000);
  assert.equal(day15.Bénéfice, 500);
});

test('previewSubscriberRenewal matches renewSubscriberCalculation for active, expired, and referral bonus cases', () => {
  const ref = new Date(2026, 5, 15, 12, 0, 0);
  const demo = createDemoData(ref);
  const activeBonus = demo.subscribers.find((s) => s.id === 'sub_2')!; // endDate 2026-06-17, hasReferralBonus: true
  const previewActive = previewSubscriberRenewal(activeBonus, demo.settings, '2026-06-15');
  assert.equal(previewActive.nextEndDate, '2026-07-17');
  assert.equal(previewActive.chargedAmount, 1000);

  const expiredSub = {
    ...activeBonus,
    endDate: '2026-06-10',
    hasReferralBonus: false,
  };
  const previewExpired = previewSubscriberRenewal(expiredSub, demo.settings, '2026-06-15');
  assert.equal(previewExpired.nextEndDate, '2026-07-15');
  assert.equal(previewExpired.chargedAmount, 1500);

  const pausedSub = {
    ...activeBonus,
    endDate: '2026-06-25',
    paymentStatus: 'En pause' as const,
    hasReferralBonus: false,
  };
  const previewPaused = previewSubscriberRenewal(pausedSub, demo.settings, '2026-06-15');
  assert.equal(previewPaused.nextEndDate, '2026-07-15');
});

test('previewAccountRenewal extends future date or uses today for overdue master accounts', () => {
  const future = previewAccountRenewal(
    { renewalDate: '2026-06-20', monthlyCost: 6500 },
    '2026-06-15'
  );
  assert.equal(future.nextRenewalDate, '2026-07-20');
  assert.equal(future.amount, 6500);

  const overdue = previewAccountRenewal(
    { renewalDate: '2026-06-01', monthlyCost: 4500 },
    '2026-06-15'
  );
  assert.equal(overdue.nextRenewalDate, '2026-07-15');
  assert.equal(overdue.amount, 4500);
});

test('normalizeAppData guarantees safe arrays, templates, settings, and mediaLibrary for legacy or partial payloads', () => {
  const normalized = normalizeAppData({
    accounts: [{ id: 'acc_legacy', platform: 'Netflix', label: 'N1', email: 'a@b.c' }],
    templates: [
      { key: 'custom_broken', title: undefined, content: undefined, images: 'not-an-array' },
      null,
    ],
    readAlertIds: 'invalid',
    dismissedAlertIds: null,
    mediaLibrary: undefined,
  });

  assert.equal(Array.isArray(normalized.subscribers), true);
  assert.equal(Array.isArray(normalized.masterAccounts), true);
  assert.equal(normalized.masterAccounts.length, 1);
  assert.equal(normalized.masterAccounts[0].email, 'a@b.c');
  assert.equal(Array.isArray(normalized.transactions), true);
  assert.equal(Array.isArray(normalized.readAlertIds), true);
  assert.equal(Array.isArray(normalized.dismissedAlertIds), true);
  assert.equal(Array.isArray(normalized.mediaLibrary), true);

  const custom = normalized.templates.find((t) => t.key === 'custom_broken');
  assert.ok(custom);
  assert.equal(Array.isArray(custom.images), true);
  assert.equal(custom.category, 'Perso');
  assert.equal(custom.shortcut, '');
  assert.equal(custom.content, '');

  // filterTemplates must never crash on malformed entries
  const filtered = filterTemplates(
    [
      { key: 'x', title: undefined as unknown as string, description: '', content: undefined as unknown as string },
    ],
    'Tous',
    'test'
  );
  assert.deepEqual(filtered, []);
});

test('addMonthsISO adds exact calendar months with rollover and month-end clamping', () => {
  assert.equal(addMonthsISO('2026-12-28', 3), '2027-03-28');
  assert.equal(addMonthsISO('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonthsISO('2028-01-31', 1), '2028-02-29');
  assert.equal(addMonthsISO('2026-06-15', 6), '2026-12-15');
  assert.equal(addMonthsISO('2026-06-15', 12), '2027-06-15');
  assert.equal(formatDurationFR(undefined), '1 mois');
  assert.equal(formatDurationFR(1), '1 mois');
  assert.equal(formatDurationFR(3), '3 mois');
});

test('calculateSubscriptionAmount and renewSubscriberCalculation support multi-month packs and custom override', () => {
  assert.equal(calculateSubscriptionAmount('Prime Video', false, DEFAULT_SETTINGS, 3), 4800);
  assert.equal(calculateSubscriptionAmount('Prime Video', true, DEFAULT_SETTINGS, 3), 4300);
  assert.equal(calculateSubscriptionAmount('Prime Video', false, DEFAULT_SETTINGS, 3, 4500), 4500);
  assert.equal(calculateSubscriptionAmount('Netflix', false, DEFAULT_SETTINGS, 6), 9000);

  const ref = new Date(2026, 11, 28, 12, 0, 0); // 2026-12-28
  const demo = createDemoData(ref);
  const sub = {
    ...demo.subscribers[0],
    platform: 'Prime Video',
    startDate: '2026-12-28',
    endDate: '2026-12-28',
    durationMonths: 3,
    hasReferralBonus: false,
    paymentStatus: 'Payé' as const,
    amount: 4800,
  };

  const preview = previewSubscriberRenewal(sub, demo.settings, '2026-12-28', 3);
  assert.equal(preview.nextEndDate, '2027-03-28');
  assert.equal(preview.chargedAmount, 4800);
  assert.equal(preview.durationMonths, 3);

  const { updatedSubscriber, transaction } = renewSubscriberCalculation(
    sub,
    demo.settings,
    'Wave',
    '2026-12-28',
    3
  );
  assert.equal(updatedSubscriber.endDate, '2027-03-28');
  assert.equal(updatedSubscriber.durationMonths, 3);
  assert.equal(updatedSubscriber.amount, 4800);
  assert.equal(transaction.amount, 4800);
  assert.equal(transaction.label.includes('3 mois'), true);
});

test('interpolateTemplate and renderQuickReplyText replace {duree} and linked master account credentials', () => {
  const tpl = 'Client {nom} | {plateforme} | {duree} | {montant} | {email} | {mdp}';
  const sub = {
    fullName: 'Awa Koné',
    platform: 'Prime Video',
    durationMonths: 3,
    amount: 4800,
    startDate: '2026-12-28',
    endDate: '2027-03-28',
  };
  const acc = { email: 'prime@accountzone.ci', password: 'PassWord123' };

  const out1 = interpolateTemplate(tpl, sub, DEFAULT_SETTINGS, acc);
  assert.equal(
    out1,
    'Client Awa Koné | Prime Video | 3 mois | 4 800 F CFA | prime@accountzone.ci | PassWord123'
  );

  const out2 = renderQuickReplyText(tpl, DEFAULT_SETTINGS, sub, acc);
  assert.equal(out2, out1);
});

test('normalizeAppData defaults durationMonths to 1 on legacy subscribers without touching dates or amounts', () => {
  const normalized = normalizeAppData({
    subscribers: [
      {
        id: 'legacy_sub_1',
        fullName: 'Client Ancien',
        whatsapp: '2250700000000',
        platform: 'Prime Video',
        device: 'Smart TV',
        masterAccountId: 'acc_1',
        profileName: 'Profil 2',
        profilePin: '9999',
        startDate: '2026-05-01',
        endDate: '2026-08-01',
        hasReferralBonus: false,
        amount: 4500,
        paymentMethod: 'Wave',
        paymentStatus: 'Payé',
        notes: 'Ancienne fiche',
        createdAt: '2026-05-01T10:00:00.000Z',
      },
    ],
  });

  assert.equal(normalized.subscribers.length, 1);
  assert.equal(normalized.subscribers[0].durationMonths, 1);
  assert.equal(normalized.subscribers[0].startDate, '2026-05-01');
  assert.equal(normalized.subscribers[0].endDate, '2026-08-01');
  assert.equal(normalized.subscribers[0].amount, 4500);
});

test('resolveTemplateMessage auto-resolves master account by masterAccountId, legacy accountId, or email and replaces all aliases case-insensitively', () => {
  const accounts = [
    {
      id: 'acc_pv1',
      label: 'PV N°1',
      email: 'prime1@accountzone.ci',
      password: 'P@$$&1Word',
      platform: 'Prime Video',
      maxProfiles: 5,
      monthlyCost: 4000,
      renewalDate: '2027-01-15',
      notes: '',
    },
  ];
  const sub = {
    fullName: 'Abonné B9',
    whatsapp: '+225 07 11 22 33 44',
    platform: 'Prime Video',
    device: 'Smart TV' as const,
    masterAccountId: 'acc_pv1',
    profileName: 'Profil 3',
    profilePin: '8822',
    durationMonths: 3,
    amount: 4800,
    startDate: '2026-12-28',
    endDate: '2027-03-28',
  };

  // Standard 3A / 3C & alias variables including uppercase, bracketed placeholders, curly apostrophe, and $ in password
  const tpl =
    "{NOM} | {Telephone} | {WHATSAPP} | {Plateforme} | {APPAREIL} | {DUREE} | {PROFIL} | {PIN} | {DATE_DEBUT} -> {DATE_FIN} | {MONTANT} | {REMISE} | {NOM_COMPTE} | {MAIL} | {GMAIL} | [COLLER L'ADRESSE GMAIL ICI] | [COLLER L’ADRESSE E-MAIL ICI] | {MOT_DE_PASSE} | {PASSWORD} | [COLLER LE MOT DE PASSE ICI] | {OM} | {ORANGE} | {MTN} | {WAVE}";

  const resolved = resolveTemplateMessage(tpl, {
    subscriber: sub,
    accounts,
    settings: DEFAULT_SETTINGS,
  });

  assert.equal(resolved.includes('Abonné B9'), true);
  assert.equal(resolved.includes('+225 07 11 22 33 44'), true);
  assert.equal(resolved.includes('Smart TV'), true);
  assert.equal(resolved.includes('3 mois'), true);
  assert.equal(resolved.includes('4 800 F CFA'), true);
  assert.equal(resolved.includes('28/12/2026 -> 28/03/2027'), true);
  assert.equal(resolved.includes('PV N°1'), true);
  assert.equal(resolved.includes('prime1@accountzone.ci'), true);
  assert.equal(resolved.includes('P@$$&1Word'), true);
  assert.equal(resolved.includes(DEFAULT_SETTINGS.paymentNumbers['Orange Money']), true);
  assert.equal(resolved.includes(DEFAULT_SETTINGS.paymentNumbers['MTN Money']), true);
  assert.equal(resolved.includes(DEFAULT_SETTINGS.paymentNumbers.Wave), true);
  // Zero raw placeholders left behind
  assert.equal(/\{|\}|\[COLLER/i.test(resolved), false);

  // Legacy accountId fallback
  const foundLegacyId = findLinkedMasterAccount({ accountId: 'acc_pv1' } as never, accounts);
  assert.equal(foundLegacyId?.email, 'prime1@accountzone.ci');

  // Legacy email fallback (case-insensitive)
  const foundByEmail = findLinkedMasterAccount(
    { accountEmail: 'PRIME1@ACCOUNTZONE.CI' } as never,
    accounts
  );
  assert.equal(foundByEmail?.id, 'acc_pv1');
});

test('resolveTemplateMessage shows clear warning label when subscriber has no linked master account', () => {
  const tpl = '📧 {email}\n🔐 {mdp}\nCompte : {nom_compte}';
  assert.equal(templateUsesMasterAccountCredentials(tpl), true);
  assert.equal(templateUsesMasterAccountCredentials('Bonjour {nom} !'), false);

  const outWithSub = resolveTemplateMessage(tpl, {
    subscriber: { fullName: 'Client Sans Compte', masterAccountId: '' },
    accounts: [],
    settings: DEFAULT_SETTINGS,
  });
  assert.equal(outWithSub.includes('{email}'), false);
  assert.equal(outWithSub.includes('{mdp}'), false);
  assert.equal(outWithSub.includes(MISSING_MASTER_ACCOUNT_LABEL), true);

  // When NO subscriber is selected at all, keep readable placeholders
  const outNoSub = resolveTemplateMessage(tpl, {
    subscriber: null,
    accounts: [],
    settings: DEFAULT_SETTINGS,
  });
  assert.equal(outNoSub.includes('{email}'), true);
  assert.equal(outNoSub.includes('{mdp}'), true);
});

