import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildShortcutSlug,
  DEFAULT_TEMPLATES,
  filterTemplates,
  normalizeTemplates,
  restoreDefaultTemplates,
} from './defaultTemplates';
import { renderQuickReplyText } from './logic';
import {
  buildStoragePath,
  isImageSharedAcrossTemplates,
  listLibraryImages,
  sanitizeFileName,
} from '../lib/media';
import { DEFAULT_SETTINGS } from './seedData';
import type { MessageTemplate } from '../types';

test('DEFAULT_TEMPLATES includes all 22 templates, keeps 7 core keys, and marks recommended images', () => {
  assert.equal(DEFAULT_TEMPLATES.length, 22);

  const keys = new Set(DEFAULT_TEMPLATES.map((t) => t.key));
  assert.equal(keys.size, 22);

  for (const coreKey of [
    'accueil',
    'bienvenue',
    'rappel_j1',
    'rappel_jour_j',
    'renouvellement',
    'pause',
    'parrainage',
  ]) {
    assert.ok(keys.has(coreKey), `Missing core template key: ${coreKey}`);
  }

  for (const visualKey of ['reveil', 'fb', 'code', 'login', 'tv', 'paiement', 'bienvenue']) {
    const tpl = DEFAULT_TEMPLATES.find((t) => t.key === visualKey);
    assert.ok(tpl?.recommendedImage, `Expected recommendedImage on ${visualKey}`);
  }

  // Exact emoji preservation check
  assert.ok(DEFAULT_TEMPLATES.find((t) => t.key === 'reveil')?.content.includes('👀'));
  assert.ok(DEFAULT_TEMPLATES.find((t) => t.key === 'fb')?.content.includes('🔥'));
  assert.ok(DEFAULT_TEMPLATES.find((t) => t.key === 'sav')?.content.includes('🛠️'));
});

test('normalizeTemplates migrates legacy 7-template payload and preserves custom templates and images', () => {
  const legacy: MessageTemplate[] = [
    {
      key: 'accueil',
      title: 'Mon Accueil Perso',
      description: 'Desc',
      content: 'Bonjour personnalisé',
      images: [
        { id: 'img_1', label: 'Affiche', url: 'https://example.com/a.jpg', path: 'u/1_a.jpg' },
      ],
    },
    {
      key: 'tpl_custom_1',
      title: 'Promo Ramadan',
      description: '',
      content: 'Offre spéciale',
    },
  ];

  const normalized = normalizeTemplates(legacy);
  assert.equal(normalized.length, 23);

  const accueil = normalized.find((t) => t.key === 'accueil');
  assert.ok(accueil);
  assert.equal(accueil.title, 'Mon Accueil Perso');
  assert.equal(accueil.content, 'Bonjour personnalisé');
  assert.equal(accueil.category, 'Accueil & Connexion');
  assert.equal(accueil.shortcut, '/accueil');
  assert.equal(accueil.images?.length, 1);

  const custom = normalized.find((t) => t.key === 'tpl_custom_1');
  assert.ok(custom);
  assert.equal(custom.category, 'Perso');
  assert.equal(custom.isCustom, true);
  assert.deepEqual(custom.images, []);
});

test('restoreDefaultTemplates reloads 22 defaults while keeping attached images and custom templates', () => {
  const modified: MessageTemplate[] = [
    {
      key: 'tv',
      title: 'TV modifié',
      description: '',
      content: 'Texte écrasé',
      category: 'SAV',
      shortcut: '/old',
      images: [
        { id: 'img_tv', label: 'Guide TV Netflix', url: 'https://example.com/tv.webp', path: 'u/tv.webp' },
      ],
    },
    {
      key: 'tpl_perso',
      title: 'Mon modèle',
      description: '',
      content: 'Texte perso',
      category: 'Perso',
      shortcut: '/perso',
      isCustom: true,
      images: [],
    },
  ];

  const restored = restoreDefaultTemplates(modified);
  assert.equal(restored.length, 23);

  const tv = restored.find((t) => t.key === 'tv');
  assert.ok(tv);
  assert.equal(tv.shortcut, '/tv');
  assert.equal(tv.category, 'Accueil & Connexion');
  assert.equal(tv.images?.length, 1);
  assert.equal(tv.images?.[0].label, 'Guide TV Netflix');
  assert.ok(tv.content.includes('Parfait pour la télévision'));

  assert.ok(restored.some((t) => t.key === 'tpl_perso' && t.content === 'Texte perso'));
});

test('filterTemplates and buildShortcutSlug filter accurately by category, shortcut, and text', () => {
  assert.equal(buildShortcutSlug('Écran TV!'), '/ecrantv');
  assert.equal(buildShortcutSlug('/offre'), '/offre');
  assert.equal(buildShortcutSlug('   '), '');

  const byCat = filterTemplates(DEFAULT_TEMPLATES, 'SAV', '');
  assert.equal(byCat.length, 3);

  const byShortcut = filterTemplates(DEFAULT_TEMPLATES, 'Tous', '/foyer');
  assert.equal(byShortcut.length, 1);
  assert.equal(byShortcut[0].key, 'foyer');

  const byContent = filterTemplates(DEFAULT_TEMPLATES, 'Prospection', 'facebook');
  assert.equal(byContent.length, 1);
  assert.equal(byContent[0].key, 'fb');
});

test('renderQuickReplyText replaces settings always and subscriber/account variables when provided', () => {
  const sample =
    'Wave: {wave} | {plateforme} | {profil} | {pin} | {email} | {mdp} | {date_fin}';

  const noSelection = renderQuickReplyText(sample, DEFAULT_SETTINGS, null, null);
  assert.ok(noSelection.includes(DEFAULT_SETTINGS.paymentNumbers.Wave));
  assert.ok(noSelection.includes('{email}'));
  assert.ok(noSelection.includes('{plateforme}'));

  const withSelection = renderQuickReplyText(
    sample,
    DEFAULT_SETTINGS,
    {
      fullName: 'Awa',
      platform: 'Netflix',
      profileName: 'Profil 2',
      profilePin: '4321',
      endDate: '2026-07-15',
      amount: 1500,
    },
    {
      email: 'vip@accountzone.ci',
      password: 'SecretPassword!',
    }
  );
  assert.ok(withSelection.includes('Netflix'));
  assert.ok(withSelection.includes('Profil 2'));
  assert.ok(withSelection.includes('4321'));
  assert.ok(withSelection.includes('vip@accountzone.ci'));
  assert.ok(withSelection.includes('SecretPassword!'));
  assert.ok(withSelection.includes('15/07/2026'));
});

test('media helpers sanitize filenames, scope paths by userId, and deduplicate shared library images', () => {
  assert.equal(sanitizeFileName('Guide TV (Netflix) éà.png'), 'Guide_TV_Netflix_ea');
  const path = buildStoragePath('uid-123', 'Affiche Tarifs 4K.JPG', 'webp');
  assert.match(path, /^uid-123\/\d+_Affiche_Tarifs_4K\.webp$/);

  const sharedImg = {
    id: 'i1',
    label: 'Affiche tarifs',
    url: 'https://cdn.test/affiche.webp',
    path: 'uid-123/affiche.webp',
  };
  const templates: MessageTemplate[] = [
    { key: 'reveil', title: '0A', description: '', content: '', images: [sharedImg] },
    {
      key: 'fb',
      title: '0B',
      description: '',
      content: '',
      images: [{ ...sharedImg, id: 'i2' }],
    },
  ];

  assert.equal(listLibraryImages(templates).length, 1);
  assert.equal(isImageSharedAcrossTemplates(templates, 'uid-123/affiche.webp', 'reveil'), true);
  assert.equal(isImageSharedAcrossTemplates(templates, 'uid-123/unique.webp', 'reveil'), false);
});

test('default bienvenue includes {duree} and legacy bienvenue upgrades without losing attached images', () => {
  const defBienvenue = DEFAULT_TEMPLATES.find((t) => t.key === 'bienvenue');
  assert.ok(defBienvenue);
  assert.ok(defBienvenue.content.includes('{duree}'));

  const legacyBienvenue: MessageTemplate[] = [
    {
      key: 'bienvenue',
      title: '6. Félicitations & Infos du profil',
      description: 'Ancien',
      content: `🎉 Félicitations ! Votre abonnement AccountZone est activé ✅
👤 Profil : N° {profil}
🔐 Mot de passe / Code PIN : {pin}
📅 Date de début : {date_debut}
⏳ Date de fin : {date_fin}`,
      images: [
        { id: 'img_rules', label: 'Règles', url: 'https://cdn.test/rules.webp', path: 'u/rules.webp' },
      ],
    },
  ];
  const migrated = normalizeTemplates(legacyBienvenue);
  const b = migrated.find((t) => t.key === 'bienvenue');
  assert.ok(b);
  assert.ok(b.content.includes('• Durée : {duree}'));
  assert.equal(b.images?.length, 1);
  assert.equal(b.images?.[0].label, 'Règles');
});

