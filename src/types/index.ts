export type Platform = string;

export interface ServiceDefinition {
  id: string;
  name: string;
  defaultPrice: number;
  color: string;
  isDefault?: boolean;
}

export type PaymentMethod = 'Orange Money' | 'MTN Money' | 'Wave' | 'En attente';

export type PaidPaymentMethod = Exclude<PaymentMethod, 'En attente'>;

export type TransactionPaymentMethod = PaidPaymentMethod | 'Espèces';

export type DeviceType = 'Téléphone' | 'Smart TV' | 'PC / Mac' | 'Tablette';

export type SubscriberPaymentStatus = 'Payé' | 'En attente' | 'En pause';

export type ComputedStatus =
  | 'Actif'
  | 'Expire bientôt'
  | "Expire aujourd'hui"
  | 'Expiré'
  | 'Attente paiement'
  | 'En pause';

export type ExpenseCategory =
  | 'Achat/Renouvellement Comptes'
  | 'Internet/Data'
  | 'Publicité Facebook/WhatsApp'
  | 'Frais mobile money'
  | 'Autres';

export type TransactionType = 'recette' | 'depense';

export type TabId = 'bord' | 'abonnes' | 'comptes' | 'finances' | 'parametres' | 'alertes';

export type AlertsSubTab = 'notifications' | 'modeles' | 'parametres';

export type SettingsSubTab = 'parametres' | 'modeles';

export type CoreTemplateKey =
  | 'accueil'
  | 'bienvenue'
  | 'rappel_j1'
  | 'rappel_jour_j'
  | 'renouvellement'
  | 'pause'
  | 'parrainage';

export type TemplateKey = CoreTemplateKey | (string & {});

export type TemplateCategory =
  | 'Prospection'
  | 'Accueil & Connexion'
  | 'Paiement & Activation'
  | 'Avis & Parrainage'
  | 'Relances'
  | 'SAV'
  | 'Perso';

export interface TemplateImage {
  id: string;
  label: string;
  url: string;
  path: string;
}

export interface Subscriber {
  id: string;
  fullName: string;
  whatsapp: string;
  platform: Platform;
  device: DeviceType;
  masterAccountId: string;
  profileName: string;
  profilePin: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  durationMonths?: number; // Default 1 on legacy records
  hasReferralBonus: boolean;
  referredById?: string;
  referralRewarded?: boolean;
  amount: number; // Calculated or custom total F CFA
  customAmount?: number; // Optional manual promo pack override
  paymentMethod: PaymentMethod;
  paymentStatus: SubscriberPaymentStatus;
  notes: string;
  createdAt: string; // ISO
}

export interface MasterAccount {
  id: string;
  platform: Platform;
  label: string;
  email: string;
  password: string;
  maxProfiles: number;
  monthlyCost: number;
  renewalDate: string; // YYYY-MM-DD
  notes: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  label: string;
  amount: number;
  date: string; // YYYY-MM-DD
  paymentMethod: TransactionPaymentMethod;
  category: ExpenseCategory | 'Abonnement';
  subscriberId?: string;
  masterAccountId?: string;
  platform?: Platform;
  notes?: string;
}

export interface MessageTemplate {
  key: TemplateKey;
  title: string;
  description: string;
  content: string;
  category?: TemplateCategory;
  shortcut?: string;
  recommendedImage?: string;
  images?: TemplateImage[];
  isCustom?: boolean;
}

export interface AppSettings {
  prices: Record<Platform, number>;
  referralDiscount: number;
  defaultDurationDays: number;
  alertThresholdDays: number;
  managerName: string;
  paymentNumbers: Record<PaidPaymentMethod, string>;
  pinEnabled: boolean;
  pinCode: string; // 4 digits when enabled
  hidePasswordsByDefault: boolean;
  browserNotificationsEnabled: boolean;
}

export interface AppData {
  version: number;
  subscribers: Subscriber[];
  masterAccounts: MasterAccount[];
  transactions: Transaction[];
  templates: MessageTemplate[];
  settings: AppSettings;
  readAlertIds: string[];
  dismissedAlertIds?: string[];
  mediaLibrary?: TemplateImage[];
}

export type AlertPriority = 1 | 2 | 3 | 4 | 5;

export interface AlertItem {
  id: string;
  kind: 'jour_j' | 'bientot' | 'expire' | 'attente' | 'fournisseur_echeance' | 'fournisseur_complet';
  priority: AlertPriority;
  title: string;
  subtitle: string;
  badgeLabel: string;
  color: string;
  subscriberId?: string;
  masterAccountId?: string;
  daysDiff?: number;
}
