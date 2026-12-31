import { StoreCategoryMeta, CATEGORY_META } from '../data/defaultCatalog';
import { DepositMethodMeta, DEPOSIT_METHODS } from './paymentProof';

export interface SiteBannerConfig {
  showHeroBanner: boolean;
  showTopStrip: boolean;
  showTopStripWhatsapp?: boolean;
  rgbBorderEnabled: boolean;
  topStripTitle: string;
  // Portrait Avatar & Orbit Badges
  showPortraitPhoto?: boolean;
  portraitUrl: string;
  showPortraitOrbitBadges?: boolean;
  orbitBadge1Enabled?: boolean;
  orbitBadge1Title?: string;
  orbitBadge1Sub?: string;
  orbitBadge2Enabled?: boolean;
  orbitBadge2Title?: string;
  orbitBadge2Sub?: string;
  orbitBadge3Enabled?: boolean;
  orbitBadge3Title?: string;
  orbitBadge3Sub?: string;
  orbitBadge4Enabled?: boolean;
  orbitBadge4Title?: string;
  orbitBadge4Sub?: string;
  // Content Texts & Granular Toggles
  showBadgeText?: boolean;
  badgeText: string;
  showMainTitle?: boolean;
  mainTitle: string;
  highlightTitle: string;
  showDescription?: boolean;
  description: string;
  showHeroFeaturePills?: boolean;
}

export interface SiteContactConfig {
  whatsappNumberClean: string;
  whatsappNumberDisplay: string;
  whatsappDefaultMessage: string;
  supportEmail: string;
  officialWebsiteUrl: string;
  officialWebsiteLabel: string;
  whatsappWidgetEnabled?: boolean;
  whatsappWidgetName?: string;
  whatsappWidgetAvatar?: string;
  whatsappWidgetGreeting?: string;
  whatsappWidgetGreetingUr?: string;
  whatsappWidgetStatus?: string;
}

export interface SocialPlatformItem {
  id: string;
  platform: string;
  label: string;
  handle: string;
  url: string;
  enabled: boolean;
  icon?: string;
  colorGrad?: string;
}

export interface SiteSocialsConfig {
  instagramUrl: string;
  instagramHandle: string;
  tiktokUrl: string;
  tiktokHandle: string;
  facebookUrl: string;
  facebookName: string;
  snapchatUrl: string;
  snapchatHandle: string;
  platforms?: SocialPlatformItem[];
}

export const DEFAULT_SOCIAL_PLATFORMS: SocialPlatformItem[] = [
  {
    id: 'instagram',
    platform: 'instagram',
    label: 'Instagram',
    handle: '@sohaibagencyhub1',
    url: 'https://www.instagram.com/sohaibagencyhub1',
    enabled: true,
    icon: 'fa-brands fa-instagram',
    colorGrad: 'from-amber-300 via-pink-500 to-purple-600'
  },
  {
    id: 'tiktok',
    platform: 'tiktok',
    label: 'TikTok',
    handle: '@sohaibagencyhub1',
    url: 'https://www.tiktok.com/@sohaibagencyhub1',
    enabled: true,
    icon: 'fa-brands fa-tiktok',
    colorGrad: 'from-slate-900 to-slate-800'
  },
  {
    id: 'facebook',
    platform: 'facebook',
    label: 'Facebook',
    handle: 'Sohaib Agency Hub',
    url: 'https://www.facebook.com/sohaibagencyhub',
    enabled: true,
    icon: 'fa-brands fa-facebook-f',
    colorGrad: 'from-blue-600 to-indigo-600'
  },
  {
    id: 'snapchat',
    platform: 'snapchat',
    label: 'Snapchat',
    handle: '',
    url: '',
    enabled: false,
    icon: 'fa-brands fa-snapchat',
    colorGrad: 'from-amber-400 to-yellow-500'
  },
  {
    id: 'youtube',
    platform: 'youtube',
    label: 'YouTube',
    handle: '@sohaibagencyhub',
    url: 'https://www.youtube.com/@sohaibagencyhub',
    enabled: true,
    icon: 'fa-brands fa-youtube',
    colorGrad: 'from-red-500 to-rose-600'
  },
  {
    id: 'telegram',
    platform: 'telegram',
    label: 'Telegram',
    handle: '',
    url: '',
    enabled: false,
    icon: 'fa-brands fa-telegram',
    colorGrad: 'from-sky-400 to-blue-500'
  },
  {
    id: 'whatsapp_channel',
    platform: 'whatsapp_channel',
    label: 'WhatsApp Channel',
    handle: '',
    url: '',
    enabled: false,
    icon: 'fa-brands fa-whatsapp',
    colorGrad: 'from-emerald-500 to-teal-600'
  },
  {
    id: 'github',
    platform: 'github',
    label: 'GitHub',
    handle: '',
    url: '',
    enabled: false,
    icon: 'fa-brands fa-github',
    colorGrad: 'from-slate-800 to-slate-950'
  },
  {
    id: 'twitter',
    platform: 'twitter',
    label: 'X (Twitter)',
    handle: '@sohaibagencyhub',
    url: 'https://x.com/sohaibagencyhub',
    enabled: true,
    icon: 'fa-brands fa-x-twitter',
    colorGrad: 'from-zinc-800 to-black'
  },
  {
    id: 'pinterest',
    platform: 'pinterest',
    label: 'Pinterest',
    handle: '@sohaibagencyhub',
    url: 'https://www.pinterest.com/sohaibagencyhub',
    enabled: true,
    icon: 'fa-brands fa-pinterest',
    colorGrad: 'from-red-600 to-rose-700'
  },
  {
    id: 'discord',
    platform: 'discord',
    label: 'Discord Server',
    handle: '',
    url: '',
    enabled: false,
    icon: 'fa-brands fa-discord',
    colorGrad: 'from-indigo-500 to-purple-600'
  }
];

// Correct agency profiles. Saved config from the previous owner still holds
// legacy handles, so repair those at read time; admin edits to any other
// value are left untouched.
const CORRECT_SOCIAL_PROFILES: Record<string, { handle: string; url: string }> = {
  instagram: { handle: '@sohaibagencyhub1', url: 'https://www.instagram.com/sohaibagencyhub1' },
  tiktok: { handle: '@sohaibagencyhub1', url: 'https://www.tiktok.com/@sohaibagencyhub1' },
  facebook: { handle: 'Sohaib Agency Hub', url: 'https://www.facebook.com/sohaibagencyhub' },
  youtube: { handle: '@sohaibagencyhub', url: 'https://www.youtube.com/@sohaibagencyhub' },
  twitter: { handle: '@sohaibagencyhub', url: 'https://x.com/sohaibagencyhub' },
  pinterest: { handle: '@sohaibagencyhub', url: 'https://www.pinterest.com/sohaibagencyhub' },
};
const LEGACY_SOCIAL_MARKERS = ['mrsaqib242', 'saqibvisuals'];

export function getActiveSocialPlatforms(socials?: SiteSocialsConfig): SocialPlatformItem[] {
  const source =
    socials?.platforms && Array.isArray(socials.platforms) && socials.platforms.length > 0
      ? socials.platforms
      : DEFAULT_SOCIAL_PLATFORMS;
  const repaired = source.map((item) => {
    const key = (item.platform || item.id || '').toLowerCase();
    const isLegacy = LEGACY_SOCIAL_MARKERS.some(
      (marker) => (item.url || '').toLowerCase().includes(marker) || (item.handle || '').toLowerCase().includes(marker)
    );
    if (!isLegacy) return item;
    const correct = CORRECT_SOCIAL_PROFILES[key];
    if (correct) return { ...item, handle: correct.handle, url: correct.url };
    // No valid agency account for this platform yet (incl. WhatsApp Channel,
    // which is still pending) — hide it instead of linking a wrong profile.
    return { ...item, enabled: false };
  });
  if (!repaired.some((item) => (item.platform || item.id) === 'pinterest')) {
    const pin = DEFAULT_SOCIAL_PLATFORMS.find((item) => item.id === 'pinterest');
    if (pin) repaired.push(pin);
  }
  return repaired;
}

export interface SiteFooterConfig {
  brandName: string;
  copyrightTagline: string;
  showQuickLinks: boolean;
}

export interface SitePoliciesConfig {
  termsTitle: string;
  termsBody: string;
  refundTitle: string;
  refundBody: string;
  lastUpdated: string;
}

export const DEFAULT_SITE_POLICIES: SitePoliciesConfig = {
  termsTitle: 'Terms & Conditions',
  termsBody: [
    'Welcome to 𝙈𝙧 𝙎𝙊𝙃𝘼𝙄𝘽 (sohaibagencyhub.site), operated from Lahore, Pakistan. By using this website and placing an order, you agree to these Terms & Conditions.',
    '## Services',
    'We sell digital services and digital products listed on this website. Product details, package options and prices in Pakistani Rupees (PKR) are shown on each product card before you order. Please check the package details carefully before paying.',
    '## Orders and delivery',
    'After your payment is confirmed, your order is delivered through your account on this website, by email, or on WhatsApp, depending on the service. Delivery time can vary by service; if there is a delay, contact us on WhatsApp at +92 306 9120355 or by email at sohaibagencyhubofficial@gmail.com.',
    '## Payments',
    'Payments are accepted through the payment methods shown on this website at the time of payment. Please pay the exact amount shown and keep your payment receipt or transaction ID until your order is delivered.',
    '## Wallet balance',
    'If you add balance to your wallet on this website, that balance can be used to buy services on this website. Wallet balance is not a bank account and cannot be withdrawn as cash, except where a refund is approved under our Refund Policy.',
    '## Your responsibilities',
    'You are responsible for giving correct contact details and correct information for your order. Do not share your account password or one-time codes with anyone. We will never ask for your card PIN, bank password or one-time code.',
    '## Fair use',
    'Do not misuse this website, attempt to break its security, or use our services for unlawful purposes. We may refuse or cancel an order that appears fraudulent or unlawful, and refund any payment taken for a cancelled order under our Refund Policy.',
    '## Changes',
    'We may update these Terms & Conditions from time to time. The version published on this page at the time of your order applies to that order.',
    '## Contact',
    '𝙈𝙧 𝙎𝙊𝙃𝘼𝙄𝘽, Lahore, Pakistan. WhatsApp: +92 306 9120355. Email: sohaibagencyhubofficial@gmail.com.'
  ].join('\n\n'),
  refundTitle: 'Refund Policy',
  refundBody: [
    'This Refund Policy applies to orders placed on sohaibagencyhub.site (𝙈𝙧 𝙎𝙊𝙃𝘼𝙄𝘽, Lahore, Pakistan).',
    '## When you can get a refund',
    'You can request a full refund if: (1) you paid but your order was not delivered; (2) we cannot deliver the service you ordered; (3) the delivered service is faulty or materially different from what was described on the product card and we cannot fix or replace it; or (4) you were charged twice for the same order.',
    '## Digital products',
    'Because our products are digital, an order that has been delivered correctly and used cannot normally be refunded for change of mind. This does not affect your right to a refund if the service was not delivered, was faulty, or was not as described.',
    '## Wallet balance top-ups',
    'If you added wallet balance by mistake and it has not been spent, contact us within 7 days and we will refund the unused amount to your original payment method. Spent wallet balance follows the order rules above.',
    '## How to request a refund',
    'Message us on WhatsApp at +92 306 9120355 or email sohaibagencyhubofficial@gmail.com within 7 days of payment. Please share your order details and payment transaction ID so we can find your payment. Never share your card PIN, bank password or one-time code.',
    '## Refund timing and method',
    'We review refund requests within 3 business days. Approved refunds are sent back to the original payment method where possible, or to your wallet balance if you prefer. Bank or wallet processing time after we send the refund is outside our control.',
    '## Contact',
    '𝙈𝙧 𝙎𝙊𝙃𝘼𝙄𝘽, Lahore, Pakistan. WhatsApp: +92 306 9120355. Email: sohaibagencyhubofficial@gmail.com.'
  ].join('\n\n'),
  lastUpdated: '23 December 2026'
};

export interface SiteVisibilityConfig {
  showMarqueeBanner: boolean;
  showStoreWalletBar: boolean;
  showSearchAndCategoryBar: boolean;
  showPortraitOrbitBadges: boolean;
  showHeroFeaturePills: boolean;
  showWebToolsOnStore: boolean;
  showReviewsSection: boolean;
  showFloatingWhatsApp: boolean;
  showFloatingScrollTop: boolean;
  showHeaderRgbToggle: boolean;
  showHeaderWalletPill: boolean;
  showHeaderCartButton: boolean;
  showMobileBottomDock: boolean;
  showMobileQuickBar: boolean;
  showSimDatabaseTracker: boolean;
  showToolsTab: boolean;
  showAboutTab: boolean;
  showFaqsTab: boolean;
  showContactTab: boolean;
  showLoginTab: boolean;
  showPromoBanners?: boolean;
}

export const DEFAULT_SITE_VISIBILITY: SiteVisibilityConfig = {
  showMarqueeBanner: true,
  showStoreWalletBar: true,
  showSearchAndCategoryBar: true,
  showPortraitOrbitBadges: true,
  showHeroFeaturePills: true,
  showWebToolsOnStore: true,
  showReviewsSection: true,
  showFloatingWhatsApp: true,
  showFloatingScrollTop: true,
  showHeaderRgbToggle: true,
  showHeaderWalletPill: true,
  showHeaderCartButton: true,
  showMobileBottomDock: true,
  showMobileQuickBar: true,
  showSimDatabaseTracker: true,
  showToolsTab: true,
  showAboutTab: true,
  showFaqsTab: true,
  showContactTab: true,
  showLoginTab: true,
  showPromoBanners: true
};

export interface SiteSeoConfig {
  metaTitle: string;
  metaDescription: string;
  keywords: string;
  author: string;
  canonicalUrl: string;
  robotsIndex: boolean;
  robotsFollow: boolean;
  ogType: string;
  ogTitle: string;
  ogDescription: string;
  ogImageUrl: string;
  twitterCard: string;
  twitterCreator: string;
  schemaType: string;
}

export const DEFAULT_SITE_SEO: SiteSeoConfig = {
  metaTitle: 'Sohaib Digital Store — Digital & AI Services, SMM Store & Web Tools',
  metaDescription: 'Instant CapCut Pro, Lovable Pro, Gemini 18M, ChatGPT Plus, TikTok UK/USA Agency Accounts, SMM Services by Muhammad Saqib.',
  keywords: 'Muhammad Saqib, Saqib Visuals, CapCut Pro Pakistan, SMM Panel Pakistan, Lovable Pro Account, Gemini 18M Pro, ChatGPT Plus & Claude, TikTok Agency Accounts UK USA, Fast EasyPaisa Delivery',
  author: 'Sohaib Digital Store',
  canonicalUrl: 'https://sohaibagencyhub.vercel.app',
  robotsIndex: true,
  robotsFollow: true,
  ogType: 'website',
  ogTitle: 'Sohaib Digital Store — Digital & AI Services, SMM Store & Web Tools',
  ogDescription: 'Instant CapCut Pro, Lovable Pro, Gemini 18M, ChatGPT Plus, TikTok UK/USA Agency Accounts, SMM Services by Muhammad Saqib.',
  ogImageUrl: 'https://ik.imagekit.io/mrsaqib/mrsaqib242-img25_7oG52NZUY.png',
  twitterCard: 'summary_large_image',
  twitterCreator: '@sohaibagencyhub',
  schemaType: 'WebApplication'
};

export interface SiteStoreBarsConfig {
  showStatusPulseBar?: boolean;
  statusPanelTitle?: string;
  statusPanelBadge?: string;
  chip1Enabled?: boolean;
  chip1Label?: string;
  chip1Value?: string;
  chip2Enabled?: boolean;
  chip2Label?: string;
  chip2Value?: string;
  chip3Enabled?: boolean;
  chip3Label?: string;
  chip3Value?: string;

  showMarquee?: boolean;

  showWalletBar?: boolean;
  walletBalanceLabel?: string;
  walletInstructionText?: string;
  showWalletInstruction?: boolean;
  addPaymentBtnLabel?: string;
  showAddPaymentBtn?: boolean;
  historyBtnLabel?: string;
  showHistoryBtn?: boolean;
  showPendingProofBadge?: boolean;
  currencyPrefix?: string;
  headerPillAddLabel?: string;
  showHeaderWalletPill?: boolean;

  showAcceptedGatewaysCard?: boolean;
  acceptedGatewaysTitle?: string;
  acceptedGatewaysSubtitle?: string;
  showGatewaysWhatsappButton?: boolean;
  showAccountNumbersInCard?: boolean;

  minDepositAmount?: number;
  depositModalTitle?: string;
  depositModalSubtitle?: string;

  showSearchBox?: boolean;
  searchPlaceholder?: string;
  showServicesCountBadge?: boolean;
  showHotSearches?: boolean;
  hotSearchesList?: string;
  showCategoryTabs?: boolean;
}

export const DEFAULT_STORE_BARS_CONFIG: SiteStoreBarsConfig = {
  showStatusPulseBar: true,
  statusPanelTitle: '𝙈𝙧 𝙎𝙊𝙃𝘼𝙄𝘽 LIVE PANEL STATUS:',
  statusPanelBadge: 'ALL 3 SERVERS 99.9% ONLINE',
  chip1Enabled: true,
  chip1Label: 'AI Pro Server:',
  chip1Value: '3 Min Avg',
  chip2Enabled: true,
  chip2Label: 'SMM Turbo API:',
  chip2Value: 'Instant Start',
  chip3Enabled: true,
  chip3Label: '2026 AI Tools Desk:',
  chip3Value: '15 Min PDF',

  showMarquee: true,

  showWalletBar: true,
  walletBalanceLabel: '● LIVE ACCOUNT BALANCE:',
  walletInstructionText: 'Add balance via EasyPaisa / JazzCash / Bank (Enter Amount → Select Method → Upload SS → Instant Balance!)',
  showWalletInstruction: true,
  addPaymentBtnLabel: '+ Add Payment / Balance',
  showAddPaymentBtn: true,
  historyBtnLabel: 'History',
  showHistoryBtn: true,
  showPendingProofBadge: true,
  currencyPrefix: 'Rs.',
  headerPillAddLabel: '+Add',
  showHeaderWalletPill: true,

  showAcceptedGatewaysCard: true,
  acceptedGatewaysTitle: 'Accepted Payment Gateways',
  acceptedGatewaysSubtitle: '100% Secure Local & Crypto Verification',
  showGatewaysWhatsappButton: true,
  showAccountNumbersInCard: true,

  minDepositAmount: 50,
  depositModalTitle: 'Add Funds / Top-Up Wallet Balance',
  depositModalSubtitle: 'Enter Amount → Select EasyPaisa/JazzCash → Submit Account Name & Screenshot',

  showSearchBox: true,
  searchPlaceholder: 'Search any service (e.g. Lovable Pro, Gemini 18M, ElevenLabs, Hostinger)...',
  showServicesCountBadge: true,
  showHotSearches: true,
  hotSearchesList: 'CapCut Pro, Lovable Pro, Gemini 18M, Muse AI 1B, ElevenLabs 300k, TikTok UK/USA, Ad Agency, Hostinger 12M, ',
  showCategoryTabs: true
};

export type PromoBannerStyle = 'rose' | 'dark' | 'emerald' | 'amber' | 'cyan' | 'purple';

export interface SitePromoBannerItem {
  id: string;
  enabled: boolean;
  badgeIcon?: string;
  badgeText: string;
  title: string;
  description: string;
  style: PromoBannerStyle;
  position?: 'below_services' | 'above_services' | 'both';
  
  primaryBtnEnabled: boolean;
  primaryBtnText: string;
  primaryBtnAction: 'whatsapp' | 'webtools' | 'addfunds' | 'custom_url';
  primaryBtnCustomUrl?: string;
  primaryBtnIcon?: string;
  
  secondaryBtnEnabled: boolean;
  secondaryBtnText: string;
  secondaryBtnAction: 'webtools' | 'whatsapp' | 'addfunds' | 'custom_url';
  secondaryBtnCustomUrl?: string;
  secondaryBtnIcon?: string;

  imageUrl?: string;
}

export const DEFAULT_PROMO_BANNERS: SitePromoBannerItem[] = [
  {
    id: 'promo-deal-1',
    enabled: true,
    badgeIcon: 'fa-solid fa-bolt',
    badgeText: 'ALL SERVICES AVAILABLE HERE',
    title: 'Need Custom AI Credits, Ad Agency Accounts, Custom Services?',
    description: 'Message Muhammad Saqib directly on WhatsApp (+92 347 8936242) for wholesale reseller rates, JazzCash / EasyPaisa payment, and instant delivery.',
    style: 'rose',
    position: 'below_services',
    primaryBtnEnabled: true,
    primaryBtnText: 'Deal on WhatsApp',
    primaryBtnAction: 'whatsapp',
    primaryBtnIcon: 'fa-brands fa-whatsapp',
    secondaryBtnEnabled: true,
    secondaryBtnText: 'Open Web Tools Hub',
    secondaryBtnAction: 'webtools',
    secondaryBtnIcon: 'fa-solid fa-screwdriver-wrench'
  }
];

export interface SitePromoPopupConfig {
  enabled: boolean;
  popupType?: 'discount' | 'welcome' | 'notice' | 'custom';
  badgeText: string;
  title: string;
  description: string;
  imageUrl?: string;
  showImage?: boolean;
  couponCode?: string;
  showCoupon?: boolean;
  countdownMinutes?: number;
  showCountdown?: boolean;
  primaryBtnText: string;
  primaryBtnAction: 'whatsapp' | 'addfunds' | 'custom_url';
  primaryBtnUrl?: string;
  secondaryBtnText?: string;
  showOncePerSession: boolean;
}

export const DEFAULT_PROMO_POPUP_CONFIG: SitePromoPopupConfig = {
  enabled: false,
  popupType: 'discount',
  badgeText: '🔥 SPECIAL 20% DISCOUNT',
  title: 'Limited Time Flash Offer — Save 20% Today!',
  description: 'Order any AI Pro Tool, CapCut Pro, or TikTok Agency Account right now and enjoy an instant 20% discount on your first order. WhatsApp Saqib directly!',
  imageUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80',
  showImage: true,
  couponCode: 'SAQIB20',
  showCoupon: true,
  countdownMinutes: 15,
  showCountdown: true,
  primaryBtnText: 'Claim 20% Off on WhatsApp',
  primaryBtnAction: 'whatsapp',
  secondaryBtnText: 'Maybe Later',
  showOncePerSession: true,
};

export interface SiteSettingsConfig {
  promoPopup?: SitePromoPopupConfig;
  banner: SiteBannerConfig;
  promoBanners?: SitePromoBannerItem[];
  storeBars?: SiteStoreBarsConfig;
  contact: SiteContactConfig;
  socials: SiteSocialsConfig;
  footer: SiteFooterConfig;
  policies?: SitePoliciesConfig;
  paymentMethods: DepositMethodMeta[];
  categories: StoreCategoryMeta[];
  visibility?: SiteVisibilityConfig;
  seo?: SiteSeoConfig;
  authorizedDomains?: string[];
}

export const SITE_CONFIG_STORAGE_KEY = 'saqib_visuals_site_config_v1';

export const DEFAULT_SITE_CONFIG: SiteSettingsConfig = {
  banner: {
    showHeroBanner: true,
    showTopStrip: true,
    showTopStripWhatsapp: true,
    rgbBorderEnabled: true,
    topStripTitle: '𝙈𝙧 𝙎𝙊𝙃𝘼𝙄𝘽',
    showPortraitPhoto: true,
    portraitUrl: 'https://ik.imagekit.io/mrsaqib/mrsaqib242-img25_7oG52NZUY.png',
    showPortraitOrbitBadges: true,
    orbitBadge1Enabled: true,
    orbitBadge1Title: 'CapCut & Lovable',
    orbitBadge1Sub: 'PRO UNLOCKED',
    orbitBadge2Enabled: true,
    orbitBadge2Title: 'AI Suite',
    orbitBadge2Sub: 'GEMINI • CLAUDE',
    orbitBadge3Enabled: true,
    orbitBadge3Title: 'TikTok UK/USA',
    orbitBadge3Sub: 'ADS & BOOST',
    orbitBadge4Enabled: true,
    orbitBadge4Title: 'AI Tools',
    orbitBadge4Sub: 'PRO • LIVE',
    showBadgeText: true,
    badgeText: 'ALL DIGITAL, AI & SMM SERVICES AVAILABLE',
    showMainTitle: true,
    mainTitle: '𝙈𝙧 𝙎𝙊𝙃𝘼𝙄𝘽',
    highlightTitle: '',
    showDescription: true,
    description:
      'Get Instant CapCut Pro, Lovable Pro, Gemini 18M, ChatGPT, Claude, Muse AI 1B & ElevenLabs, TikTok UK/USA & Ad Agency Accounts, Video/Graphics!',
    showHeroFeaturePills: true
  },
  promoBanners: DEFAULT_PROMO_BANNERS,
  promoPopup: DEFAULT_PROMO_POPUP_CONFIG,
  storeBars: DEFAULT_STORE_BARS_CONFIG,
  contact: {
    whatsappNumberClean: '923478936242',
    whatsappNumberDisplay: '+92 347 8936242',
    whatsappDefaultMessage: 'Assalam-o-Alaikum 𝙈𝙧 𝙎𝙊𝙃𝘼𝙄𝘽! Mujhe apki services chahiye.',
    supportEmail: 'support@saqibvisuals.com',
    officialWebsiteUrl: 'https://sohaibagencyhub.vercel.app',
    officialWebsiteLabel: 'sohaibagencyhub.vercel.app',
    whatsappWidgetEnabled: true,
    whatsappWidgetName: '𝙈𝙧 𝙎𝙊𝙃𝘼𝙄𝘽',
    whatsappWidgetAvatar: 'https://sohaibagencyhub.vercel.app/saqib-pic.png',
    whatsappWidgetGreeting: 'Assalam-o-Alaikum! 👋 Welcome to 𝙈𝙧 𝙎𝙊𝙃𝘼𝙄𝘽.<br/>How can I help you today with CapCut Pro, AI Tools, TikTok Ads or other services?',
    whatsappWidgetGreetingUr: 'السلام علیکم! 👋 𝙈𝙧 𝙎𝙊𝙃𝘼𝙄𝘽 میں خوش آمدید۔<br/>آج میں کیپ کٹ پرو، اے آئی ٹولز، ٹک ٹاک ایڈز یا دیگر سروسز میں آپ کی کیا مدد کر سکتا ہوں؟',
    whatsappWidgetStatus: 'Typically replies in ~2 minutes ⚡'
  },
  socials: {
    instagramUrl: 'https://www.instagram.com/sohaibagencyhub1',
    instagramHandle: '@sohaibagencyhub1',
    tiktokUrl: 'https://www.tiktok.com/@sohaibagencyhub1',
    tiktokHandle: '@sohaibagencyhub1',
    facebookUrl: 'https://www.facebook.com/sohaibagencyhub',
    facebookName: 'Sohaib Agency Hub',
    snapchatUrl: 'https://snapchat.com/',
    snapchatHandle: '',
    platforms: DEFAULT_SOCIAL_PLATFORMS
  },
  footer: {
    brandName: '𝙈𝙧 𝙎𝙊𝙃𝘼𝙄𝘽',
    copyrightTagline: '24/7 Instant Delivery • 100% Full Replacement Warranty',
    showQuickLinks: true
  },
  policies: DEFAULT_SITE_POLICIES,
  paymentMethods: DEPOSIT_METHODS,
  categories: CATEGORY_META,
  visibility: DEFAULT_SITE_VISIBILITY,
  seo: DEFAULT_SITE_SEO
};



export const SITE_BRAND_NAME = '𝙈𝙧 𝙎𝙊𝙃𝘼𝙄𝘽';

// The shop was renamed to SITE_BRAND_NAME (2026-12-31). Saved admin/Supabase
// config may still hold the old brand in headings, footer, policies and
// WhatsApp templates, so repair those strings at read time; the next admin
// save then persists the new name. SEO, social profiles and payment methods
// are deliberately left untouched.
function renameLegacyBrand(value: unknown): unknown {
  if (typeof value === 'string') {
    return value
      .replace(/صہیب ایجنسی(?:\s+ہب)?/g, SITE_BRAND_NAME)
      .replace(/𝙎𝙊𝙃𝘼𝙄𝘽\s+𝘼𝙂𝙀𝙉𝘾𝙔(?:\s+𝙃𝙐𝘽)?/g, SITE_BRAND_NAME)
      .replace(/sohaib\s+agency(?:\s+hub)?/gi, SITE_BRAND_NAME)
      .replace(new RegExp(`🚀\\s*${SITE_BRAND_NAME}`, 'g'), SITE_BRAND_NAME)
      .replace(`${SITE_BRAND_NAME} • OFFICIAL HUB`, SITE_BRAND_NAME);
  }
  if (Array.isArray(value)) return value.map(renameLegacyBrand);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, renameLegacyBrand(v)])
    );
  }
  return value;
}

export function deepMergeSiteConfig(raw: unknown): SiteSettingsConfig {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_SITE_CONFIG;
  }
  const obj = raw as Partial<SiteSettingsConfig>;

  const merged: SiteSettingsConfig = {
    banner: {
      ...DEFAULT_SITE_CONFIG.banner,
      ...(obj.banner || {}),
    },
        promoPopup: {
      ...DEFAULT_PROMO_POPUP_CONFIG,
      ...(obj.promoPopup || {}),
    },
    promoBanners: Array.isArray(obj.promoBanners) && obj.promoBanners.length > 0 
      ? obj.promoBanners 
      : DEFAULT_SITE_CONFIG.promoBanners,
    storeBars: {
      ...DEFAULT_SITE_CONFIG.storeBars,
      ...(obj.storeBars || {}),
    },
    contact: {
      ...DEFAULT_SITE_CONFIG.contact,
      ...(obj.contact || {}),
    },
    socials: {
      ...DEFAULT_SITE_CONFIG.socials,
      ...(obj.socials || {}),
      platforms: Array.isArray(obj.socials?.platforms) && obj.socials.platforms.length > 0
        ? obj.socials.platforms
        : DEFAULT_SOCIAL_PLATFORMS,
    },
    footer: {
      ...DEFAULT_SITE_CONFIG.footer,
      ...(obj.footer || {}),
    },
    policies: {
      ...DEFAULT_SITE_POLICIES,
      ...(obj.policies || {}),
    },
    paymentMethods: Array.isArray(obj.paymentMethods) && obj.paymentMethods.length > 0
      ? obj.paymentMethods
      : DEFAULT_SITE_CONFIG.paymentMethods,
    categories: Array.isArray(obj.categories) && obj.categories.length > 0
      ? obj.categories
      : DEFAULT_SITE_CONFIG.categories,
    visibility: {
      ...DEFAULT_SITE_CONFIG.visibility,
      ...(obj.visibility || {}),
    },
    seo: {
      ...DEFAULT_SITE_CONFIG.seo,
      ...(obj.seo || {}),
    },
    authorizedDomains: Array.isArray(obj.authorizedDomains) && obj.authorizedDomains.length > 0
      ? obj.authorizedDomains
      : ['localhost', '127.0.0.1', 'sohaibagencyhub.site', 'www.sohaibagencyhub.site', 'sohaibagencyhub.vercel.app', 'mrsaqib242.vercel.app'],
  };

  const renamed = {
    ...merged,
    banner: renameLegacyBrand(merged.banner) as SiteSettingsConfig['banner'],
    promoPopup: renameLegacyBrand(merged.promoPopup) as SiteSettingsConfig['promoPopup'],
    promoBanners: renameLegacyBrand(merged.promoBanners) as SiteSettingsConfig['promoBanners'],
    storeBars: renameLegacyBrand(merged.storeBars) as SiteSettingsConfig['storeBars'],
    contact: renameLegacyBrand(merged.contact) as SiteSettingsConfig['contact'],
    footer: renameLegacyBrand(merged.footer) as SiteSettingsConfig['footer'],
    policies: renameLegacyBrand(merged.policies) as SiteSettingsConfig['policies'],
  };
  // Old config split the brand across mainTitle + highlightTitle
  // (e.g. main "…AGENCY", highlight "HUB"); collapse to the single new name.
  if (/agency|ایجنسی/i.test(merged.banner?.mainTitle || '') || /^(hub|agency hub)$/i.test((merged.banner?.highlightTitle || '').trim()) || renamed.banner.mainTitle === SITE_BRAND_NAME) {
    renamed.banner = { ...renamed.banner, mainTitle: SITE_BRAND_NAME, highlightTitle: '' };
  }
  if ((merged.footer?.brandName || '').includes('Agency') || renamed.footer.brandName === SITE_BRAND_NAME) {
    renamed.footer = { ...renamed.footer, brandName: SITE_BRAND_NAME };
  }
  if ((merged.contact?.whatsappWidgetName || '').includes('Agency')) {
    renamed.contact = { ...renamed.contact, whatsappWidgetName: SITE_BRAND_NAME };
  }
  return renamed;
}
