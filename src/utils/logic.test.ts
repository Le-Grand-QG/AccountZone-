import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysISO,
  buildAlerts,
  buildWhatsAppUrl,
  calculateSubscriptionAmount,
  computePeriodSummary,
  computeSubscriberStatus,
  diffDaysISO,
  formatCFA,
  formatDateFR,
  formatDaysCountdown,
  generateSubscribersCSV,
  getMasterAccountUsage,
  interpolateTemplate,
  renewSubscriberCalculation,
} from './logic';
import { createDemoData, DEFAULT_SETTINGS } from './seedData';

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
