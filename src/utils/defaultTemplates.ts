import type { MessageTemplate, TemplateCategory } from '../types';

export const TEMPLATE_CATEGORIES: TemplateCategory[] = [
  'Prospection',
  'Accueil & Connexion',
  'Paiement & Activation',
  'Avis & Parrainage',
  'Relances',
  'SAV',
  'Perso',
];

export const TEMPLATE_CATEGORY_COLORS: Record<TemplateCategory, string> = {
  Prospection: '#F47521',
  'Accueil & Connexion': '#3B82F6',
  'Paiement & Activation': '#22C55E',
  'Avis & Parrainage': '#F2C94C',
  Relances: '#EAB308',
  SAV: '#EF4444',
  Perso: '#A855F7',
};

export const DEFAULT_TEMPLATES: MessageTemplate[] = [
  // [Catégorie : Prospection]
  {
    key: 'reveil',
    title: '0A. Réveil des contacts (WhatsApp)',
    description: 'Relance chaleureuse pour réactiver d’anciens contacts.',
    category: 'Prospection',
    shortcut: '/reveil',
    recommendedImage: 'Affiche tarifs',
    images: [],
    content: `👀 Ne me dis pas que tu avais déjà oublié AccountZone !
Ça fait un moment que je ne t'ai pas écrit, mais je suis officiellement de retour — et pas les mains vides 🔥
Pour profiter de tes films, séries et animés en 4K sans te ruiner, j'ai sorti de nouvelles offres (tout est sur l'affiche juste au-dessus 👆).
Comme toujours avec moi, zéro risque : je te connecte d'abord, tu testes tout tranquillement, et tu paies après ✅
Si tu veux lancer ton accès aujourd'hui, réponds simplement à ce message, je m'occupe de toi tout de suite 🎬⚡`,
  },
  {
    key: 'fb',
    title: '0B. Publication Groupes Facebook',
    description: 'Annonce prête à poster dans les groupes Facebook.',
    category: 'Prospection',
    shortcut: '/fb',
    recommendedImage: 'Affiche tarifs',
    images: [],
    content: `🔥 BON PLAN STREAMING 4K — ACCOUNTZONE 🎬🍿
Arrêtez de payer plein tarif pour vos soirées films et animés :
• Netflix (Profil privé 4K) 👉 1 500 F CFA / mois
• Prime Video 👉 1 600 F CFA / mois
• Crunchyroll 👉 1 600 F CFA / mois
✅ Connexion et test complet AVANT paiement (zéro stress)
📺 TV • PC • Tablette • Téléphone
💳 Orange Money • MTN Money • Wave
📲 Écris-moi directement sur WhatsApp : +225 05-66-44-36-48 (dispo 24h/24)`,
  },

  // [Catégorie : Accueil & Connexion]
  {
    key: 'accueil',
    title: '1. Accueil 1er contact',
    description: 'Premier message d’accueil avec les tarifs mensuels.',
    category: 'Accueil & Connexion',
    shortcut: '/accueil',
    images: [],
    content: `Bienvenue chez AccountZone ! 🎬✨
Voici nos offres mensuelles en qualité 4K Ultra HD (TV • PC • Tablette • Téléphone) :
• Netflix (Profil privé) 👉 1 500 F CFA / mois
• Prime Video 👉 1 600 F CFA / mois
• Crunchyroll 👉 1 600 F CFA / mois
✅ Zéro risque : Je vous connecte d'abord, vous testez la qualité, et vous payez après.
💳 Paiement : Orange Money • MTN Money • Wave
⚡ Assistance : Disponible 24h/24 et 7j/7
Quelle plateforme souhaitez-vous activer aujourd'hui ? 🍿`,
  },
  {
    key: 'appareil',
    title: "2. Choix de l'appareil",
    description: 'Demande le type d’appareil pour envoyer le bon guide.',
    category: 'Accueil & Connexion',
    shortcut: '/appareil',
    images: [],
    content: `Parfait ! Pour vous envoyer la bonne méthode de connexion, sur quel type d'appareil souhaitez-vous connecter votre compte ? 👇
1️⃣ Téléphone (Android / iPhone)
2️⃣ Télévision (Smart TV)
3️⃣ Ordinateur (PC / Mac)
4️⃣ Tablette
Répondez simplement avec le chiffre ou le nom de votre appareil 📲✨`,
  },
  {
    key: 'code',
    title: '3A. Connexion par code — Netflix',
    description: 'Instructions de connexion Netflix avec code 4 chiffres.',
    category: 'Accueil & Connexion',
    shortcut: '/code',
    recommendedImage: 'Guide Code Téléphone ou Guide PC',
    images: [],
    content: `Super ! Suivez les étapes simples sur l'image juste au-dessus 👆
📧 Adresse e-mail à saisir :
{email}
Dès que Netflix vous demande le code à 4 chiffres, écrivez-moi « C'est bon » ici et patientez 1 minute : je vous envoie votre code immédiatement ⚡🎬`,
  },
  {
    key: 'moncode',
    title: '3B. Envoi du code de connexion',
    description: 'Envoi express du code d’identification temporaire.',
    category: 'Accueil & Connexion',
    shortcut: '/moncode',
    images: [],
    content: `🔑 Voici votre code d'identification : [CODE]
Saisissez-le maintenant et confirmez-moi dès que vous voyez les profils apparaître ✅`,
  },
  {
    key: 'login',
    title: '3C. Connexion E-mail & MDP (Prime / Crunchyroll)',
    description: 'Identifiants complets pour Prime Video ou Crunchyroll.',
    category: 'Accueil & Connexion',
    shortcut: '/login',
    recommendedImage: 'Guide Prime Video ou Crunchyroll',
    images: [],
    content: `Super ! Suivez les étapes sur l'image juste au-dessus 👆
📧 Adresse e-mail : {email}
🔐 Mot de passe : {mdp}
Si un code de sécurité est demandé à l'écran, écrivez-moi « Code » et patientez 1 minute sans fermer l'application : je vous l'envoie tout de suite ⚡🎬`,
  },
  {
    key: 'tv',
    title: '3D. Connexion Smart TV (QR / Code)',
    description: 'Procédure d’association d’une télévision par code QR.',
    category: 'Accueil & Connexion',
    shortcut: '/tv',
    recommendedImage: 'Guide TV Netflix, Prime Video ou Crunchyroll',
    images: [],
    content: `Parfait pour la télévision ! 📺 Suivez simplement les étapes sur l'image juste au-dessus 👆
1. Ouvrez l'application sur votre TV
2. Sélectionnez Connexion par Code QR ou Code d'identification
3. Prenez une photo bien nette de l'écran (avec le code bien visible) et envoyez-la-moi ici 📸
Ne quittez pas l'écran : je valide votre TV en moins de 2 minutes ⚡`,
  },
  {
    key: 'tvok',
    title: '3E. Confirmation TV connectée',
    description: 'Message court après validation de la Smart TV.',
    category: 'Accueil & Connexion',
    shortcut: '/tvok',
    images: [],
    content: `✅ C'est validé ! Regardez votre écran de télévision, votre compte vient de se connecter tout seul 📺✨`,
  },

  // [Catégorie : Paiement & Activation]
  {
    key: 'paiement',
    title: '4. Passage au paiement',
    description: 'Invite le client à régler après le test 4K.',
    category: 'Paiement & Activation',
    shortcut: '/paiement',
    recommendedImage: 'Moyens de paiement',
    images: [],
    content: `Top, vous êtes bien connecté ! 🎉
Prenez un instant pour lancer un film et vérifier la qualité 4K. Dès que c'est bon pour vous, choisissez votre moyen de paiement sur l'image ci-dessus (Orange Money, MTN Money ou Wave) pour finaliser votre accès 💳✨`,
  },
  {
    key: 'numeros',
    title: '5. Envoi des numéros de paiement',
    description: 'Envoie les numéros Wave, Orange Money et MTN Money.',
    category: 'Paiement & Activation',
    shortcut: '/numeros',
    images: [],
    content: `C'est noté ! 👌 Voici le numéro pour finaliser votre règlement :
📲 Wave : {wave}
📲 Orange Money : {orange}
📲 MTN Money : {mtn}
👤 Nom : Aboubacar Barro
Merci de m'envoyer la capture d'écran dès le dépôt effectué pour confirmation rapide ✅🎬`,
  },
  {
    key: 'bienvenue',
    title: '6. Félicitations & Infos du profil',
    description: 'Envoi des accès définitifs juste après activation.',
    category: 'Paiement & Activation',
    shortcut: '/bienvenue',
    recommendedImage: 'Les règles à respecter',
    images: [],
    content: `🎉 Félicitations ! Votre abonnement AccountZone est activé ✅
👤 Profil : N° {profil}
🔐 Mot de passe / Code PIN : {pin}
• Durée : {duree}
📅 Date de début : {date_debut}
⏳ Date de fin : {date_fin}
⚠️ Merci de bien respecter les règles sur l'image ci-dessus pour garder votre accès fluide tout le mois.
Bon visionnage et excellentes séances ! 🎬🍿✨`,
  },

  // [Catégorie : Avis & Parrainage]
  {
    key: 'avis',
    title: '7A. Demander un avis (2h-24h)',
    description: 'Demande de retour rapide après activation.',
    category: 'Avis & Parrainage',
    shortcut: '/avis',
    images: [],
    content: `Salut ! 👋 J'espère que la qualité 4K passe nickel sur ton écran 🎬
Si tout fonctionne bien pour toi, un petit mot rapide ici (« Bien connecté, merci ! ») m'aide beaucoup à rassurer les nouveaux abonnés 🙏✨`,
  },
  {
    key: 'parrainage',
    title: '7B. Proposer le parrainage -500 F',
    description: 'Présente la remise fidélité parrainage de -500 F.',
    category: 'Avis & Parrainage',
    shortcut: '/parrainage',
    images: [],
    content: `Merci beaucoup pour ton retour ! 🙌🔥
Au passage, profite de notre offre parrainage : si tu recommandes AccountZone à un ami et qu'il prend son abonnement, tu gagnes -500 F sur ton prochain mois 👇
• Netflix 4K : 1 000 F au lieu de 1 500 F
• Prime Video / Crunchyroll : 1 100 F au lieu de 1 600 F
Il lui suffit juste de m'écrire en précisant qu'il vient de ta part 😉✨`,
  },
  {
    key: 'bonus',
    title: '7C. Confirmer le bonus -500 F',
    description: 'Confirme le crédit du bonus parrainage sur le prochain mois.',
    category: 'Avis & Parrainage',
    shortcut: '/bonus',
    images: [],
    content: `Bonne nouvelle ! 🎉 Ton ami vient de valider son abonnement grâce à toi.
Ton bonus -500 F est bien enregistré pour ton prochain renouvellement (tu paieras seulement 1 000 F sur Netflix ou 1 100 F sur Prime/Crunchyroll) ✅
Merci pour ta confiance ! Si tu veux recommander d'autres proches, l'offre reste ouverte 🎬🔥`,
  },

  // [Catégorie : Relances]
  {
    key: 'rappel_j1',
    title: "8A. Rappel fin d'abonnement (Veille J-1)",
    description: 'Relance douce la veille de l’échéance.',
    category: 'Relances',
    shortcut: '/rappel1',
    images: [],
    content: `✨ ACCOUNTZONE — INFO ABONNEMENT ✨
Bonjour cher abonné(e) 👋
Votre mois d'accès arrive bientôt à sa fin : votre abonnement se termine demain.
Pour éviter toute coupure en plein épisode ou film, vous pouvez déjà renouveler votre accès dès aujourd'hui 🍿
💳 Paiement : Orange Money • MTN Money • Wave
Dites-moi simplement si vous souhaitez prolonger, votre profil reste réservé pour vous ✅`,
  },
  {
    key: 'rappel_jour_j',
    title: "8B. Rappel fin d'abonnement (Jour J)",
    description: 'Relance le jour exact de la fin de l’abonnement.',
    category: 'Relances',
    shortcut: '/fin',
    images: [],
    content: `✨ ACCOUNTZONE — RAPPEL D'ÉCHÉANCE ✨
Bonjour cher abonné(e) 👋
Nous espérons que vous avez passé un excellent mois de cinéma et de divertissement avec nous 🎬🍿
Votre abonnement mensuel ({plateforme}) arrive à son terme aujourd'hui.
Pour conserver votre profil, votre historique et profiter de vos films sans aucune coupure, il vous suffit de confirmer votre renouvellement pour le mois à venir 🔄
💳 Règlement rapide : Orange Money • MTN Money • Wave
⚡ Réactivation : Immédiate dès réception
Souhaitez-vous prolonger votre accès dès maintenant ? Répondez simplement à ce message, nous nous occupons de tout ✨
Merci pour votre confiance !
L'équipe AccountZone — Disponible 24h/24`,
  },
  {
    key: 'renouvellement',
    title: '9. Confirmation de renouvellement',
    description: 'Reçu envoyé après validation d’un renouvellement.',
    category: 'Relances',
    shortcut: '/renouvellement',
    images: [],
    content: `✅ Paiement bien reçu, merci pour votre fidélité ! 🎉
Votre abonnement {plateforme} est officiellement prolongé pour un nouveau mois sur votre profil actuel.
📅 Nouvelle date de fin : {date_fin}
Rien ne change sur votre appareil, continuez simplement à profiter de vos films et séries ! 🎬🍿✨
— L'équipe AccountZone`,
  },
  {
    key: 'pause',
    title: '10. Mise en pause (J+1 sans réponse)',
    description: 'Informe de la mise en pause temporaire après échéance.',
    category: 'Relances',
    shortcut: '/pause',
    images: [],
    content: `Bonjour 👋
Votre abonnement mensuel étant arrivé à échéance hier sans confirmation de renouvellement, nous avons mis votre accès en pause pour le moment ⏳
Pas d'inquiétude : si vous souhaitez reprendre aujourd'hui ou plus tard dans le mois, il vous suffit de nous écrire ici et nous réactivons votre accès en quelques minutes ⚡
Merci d'avoir choisi AccountZone et à très vite ! 🎬✨`,
  },

  // [Catégorie : SAV]
  {
    key: 'foyer',
    title: '11A. SAV Express — Foyer Netflix',
    description: 'Déblocage rapide de la vérification Foyer Netflix.',
    category: 'SAV',
    shortcut: '/foyer',
    images: [],
    content: `Pas de souci, c'est une simple vérification de sécurité de Netflix 🔒
Appuyez sur « Je voyage » ou « Envoyer le code par e-mail », puis écrivez-moi « C'est fait » ici et patientez 1 minute : je vous envoie immédiatement le code pour débloquer votre écran ⚡`,
  },
  {
    key: 'ecran',
    title: '11B. SAV Express — Écran occupé',
    description: 'Réponse rapide en cas de flux simultané saturé.',
    category: 'SAV',
    shortcut: '/ecran',
    images: [],
    content: `Merci pour l'alerte ! 🙏 Un autre appareil vient de monopoliser l'accès.
Je vérifie et libère votre écran tout de suite. Patientez 2 petites minutes puis relancez votre film, je vous confirme dès que c'est réglé ⚡`,
  },
  {
    key: 'sav',
    title: '11C. SAV Express — Autre souci',
    description: 'Demande de capture d’écran pour diagnostiquer un blocage.',
    category: 'SAV',
    shortcut: '/sav',
    images: [],
    content: `Pas d'inquiétude, on règle ça tout de suite 🛠️
Envoyez-moi simplement une photo ou une capture d'écran du message affiché sur votre appareil pour que je vous débloque immédiatement ✅`,
  },
];

const DEFAULT_TEMPLATE_MAP = new Map<string, MessageTemplate>(
  DEFAULT_TEMPLATES.map((t) => [t.key, t])
);

const VALID_CATEGORIES = new Set<TemplateCategory>(TEMPLATE_CATEGORIES);

function normalizeCategory(
  value: unknown,
  fallback: TemplateCategory = 'Perso'
): TemplateCategory {
  return typeof value === 'string' && VALID_CATEGORIES.has(value as TemplateCategory)
    ? (value as TemplateCategory)
    : fallback;
}

function normalizeShortcut(value: unknown, fallback?: string): string {
  const raw = typeof value === 'string' ? value.trim() : '';
  const candidate = raw || fallback || '';
  if (!candidate) return '';
  return candidate.startsWith('/') ? candidate : `/${candidate}`;
}

function normalizeImages(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (img): img is NonNullable<MessageTemplate['images']>[number] =>
        Boolean(img) &&
        typeof img === 'object' &&
        typeof (img as { id?: unknown }).id === 'string' &&
        typeof (img as { url?: unknown }).url === 'string'
    )
    .map((img) => ({
      id: img.id,
      label: typeof img.label === 'string' ? img.label : 'Image guide',
      url: img.url,
      path: typeof img.path === 'string' ? img.path : '',
    }));
}

/**
 * Normalizes templates loaded from legacy Supabase/localStorage snapshots:
 * - Initializes missing category, shortcut, recommendedImage, images safely.
 * - Appends any missing default templates from the 22 built-in ones.
 * - Preserves all existing custom templates and attached images.
 */
export function normalizeTemplates(rawTemplates: MessageTemplate[] | undefined | null): MessageTemplate[] {
  const existing = Array.isArray(rawTemplates) ? rawTemplates : [];
  const existingByKey = new Map<string, MessageTemplate>();
  for (const tpl of existing) {
    if (tpl && typeof tpl === 'object' && typeof tpl.key === 'string') {
      existingByKey.set(tpl.key, {
        ...tpl,
        title: typeof tpl.title === 'string' ? tpl.title : '',
        description: typeof tpl.description === 'string' ? tpl.description : '',
        content: typeof tpl.content === 'string' ? tpl.content : '',
        shortcut: typeof tpl.shortcut === 'string' ? tpl.shortcut : '',
        images: Array.isArray(tpl.images) ? tpl.images : [],
      });
    }
  }

  const mergedDefaults: MessageTemplate[] = DEFAULT_TEMPLATES.map((def) => {
    const saved = existingByKey.get(def.key);
    if (!saved) {
      return { ...def, images: [] };
    }
    let resolvedContent =
      typeof saved.content === 'string' && saved.content.length > 0 ? saved.content : def.content;
    if (
      def.key === 'bienvenue' &&
      !resolvedContent.includes('{duree}') &&
      resolvedContent.includes('Votre abonnement AccountZone est activé') &&
      resolvedContent.includes('{date_debut}')
    ) {
      resolvedContent = resolvedContent.replace(
        /^.*\{date_debut\}.*$/m,
        (line) => `• Durée : {duree}\n${line}`
      );
    }
    return {
      ...def,
      ...saved,
      title: saved.title?.trim() || def.title,
      description: typeof saved.description === 'string' ? saved.description : def.description,
      content: resolvedContent,
      category: normalizeCategory(saved.category, def.category ?? 'Perso'),
      shortcut: normalizeShortcut(saved.shortcut, def.shortcut),
      recommendedImage: saved.recommendedImage ?? def.recommendedImage,
      images: normalizeImages(saved.images),
      isCustom: false,
    };
  });

  const customList: MessageTemplate[] = existing
    .filter(
      (tpl) =>
        Boolean(tpl) &&
        typeof tpl === 'object' &&
        typeof tpl.key === 'string' &&
        !DEFAULT_TEMPLATE_MAP.has(tpl.key)
    )
    .map((tpl) => ({
      ...tpl,
      title: (typeof tpl.title === 'string' ? tpl.title.trim() : '') || 'Modèle personnalisé',
      description: typeof tpl.description === 'string' ? tpl.description : 'Réponse rapide personnalisée',
      content: typeof tpl.content === 'string' ? tpl.content : '',
      category: normalizeCategory(tpl.category, 'Perso'),
      shortcut: normalizeShortcut(tpl.shortcut),
      images: normalizeImages(tpl.images),
      isCustom: true,
    }));

  return [...mergedDefaults, ...customList];
}

/**
 * Restores all 22 default template texts/metadata while preserving
 * any attached images and all custom user-created templates.
 */
export function restoreDefaultTemplates(currentTemplates: MessageTemplate[]): MessageTemplate[] {
  const safeCurrent = Array.isArray(currentTemplates) ? currentTemplates : [];
  const currentByKey = new Map(
    safeCurrent
      .filter((t): t is MessageTemplate => Boolean(t) && typeof t.key === 'string')
      .map((t) => [t.key, t])
  );
  const restoredDefaults: MessageTemplate[] = DEFAULT_TEMPLATES.map((def) => {
    const existing = currentByKey.get(def.key);
    return {
      ...def,
      images: normalizeImages(existing?.images),
      isCustom: false,
    };
  });
  const customs = safeCurrent
    .filter((t): t is MessageTemplate => Boolean(t) && typeof t.key === 'string' && !DEFAULT_TEMPLATE_MAP.has(t.key))
    .map((t) => ({
      ...t,
      title: (typeof t.title === 'string' ? t.title.trim() : '') || 'Modèle personnalisé',
      content: typeof t.content === 'string' ? t.content : '',
      category: normalizeCategory(t.category, 'Perso'),
      shortcut: normalizeShortcut(t.shortcut),
      images: normalizeImages(t.images),
    }));
  return [...restoredDefaults, ...customs];
}

export function filterTemplates(
  templates: MessageTemplate[],
  category: TemplateCategory | 'Tous',
  query: string
): MessageTemplate[] {
  const list = Array.isArray(templates) ? templates : [];
  const q = (typeof query === 'string' ? query : '').trim().toLowerCase();
  return list.filter((tpl) => {
    if (!tpl || typeof tpl !== 'object') return false;
    const tplCat = normalizeCategory(tpl.category, 'Perso');
    if (category !== 'Tous' && tplCat !== category) return false;
    if (!q) return true;
    const title = typeof tpl.title === 'string' ? tpl.title : '';
    const shortcut = typeof tpl.shortcut === 'string' ? tpl.shortcut : '';
    const content = typeof tpl.content === 'string' ? tpl.content : '';
    return (
      title.toLowerCase().includes(q) ||
      shortcut.toLowerCase().includes(q) ||
      content.toLowerCase().includes(q) ||
      tplCat.toLowerCase().includes(q)
    );
  });
}

export function buildShortcutSlug(raw: string): string {
  const cleaned = (typeof raw === 'string' ? raw : '')
    .trim()
    .toLowerCase()
    .replace(/^\/+/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]/g, '');
  return cleaned ? `/${cleaned}` : '';
}
