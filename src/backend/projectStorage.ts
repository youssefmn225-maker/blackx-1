import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { ProfileSettings, ProjectShard } from '../types';
import { EIGHT_OBSIDIAN_PROJECTS } from '../data/projects';
import { DEFAULT_CARD_ICON_BY_ID, DEFAULT_CARD_ICON_BY_INDEX } from '../components/ProjectIcon';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

const PROJECTS_STORAGE_KEY = 'black_x_admin_projects_v2';
const PROFILE_STORAGE_KEY = 'black_x_admin_profile_v1';
const PROJECTS_COLLECTION = 'projects';
const SETTINGS_COLLECTION = 'site_settings';
const PROFILE_DOC_ID = 'profile';

export const DEFAULT_CARD_IMAGES: Record<string, string> = {
  'contact-hub': 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=900&q=80&auto=format&fit=crop',
  'active-challenges': 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=900&q=80&auto=format&fit=crop',
  'world-games': '/wg.jpg',
  'nexus-payment': '/ecommerce-showcase.jpg',
  'restaurant-system': '/food.jpg',
  'data-nebula': 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=900&q=80&auto=format&fit=crop',
  'ai-neural-core': 'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=900&q=80&auto=format&fit=crop',
  'member-portal': 'https://images.unsplash.com/photo-1563986768609-322da13575f3?w=900&q=80&auto=format&fit=crop',
};

export const FALLBACK_CARD_IMAGE =
  'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=900&q=80&auto=format&fit=crop';

export const DEFAULT_PROFILE_SETTINGS: ProfileSettings = {
  name: 'BLACK-X Admin',
  email: 'admin@blackx.io',
  avatar:
    'https://ik.imagekit.io/aitoolkit/Miscellaneous/Avatars/Silhouette%20Profile%20Against%20Gradient%20Background%201.webp',
  socials: [
    {
      id: 'whatsapp',
      title: 'WhatsApp',
      subtitle: 'محادثة فورية واستشارات سريعة للمشاريع عبر واتساب.',
      cta: 'تواصل واتساب',
      href: 'https://wa.me/201098765432?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%D9%8b%20%D8%A8%D9%84%D8%A7%D9%83%20%D8%A5%D9%83%D8%B3',
    },
    {
      id: 'instagram',
      title: 'Instagram',
      subtitle: 'معرض الهويات البصرية وواجهات المستخدم وكواليس العمل.',
      cta: 'زيارة إنستجرام',
      href: 'https://instagram.com',
    },
    {
      id: 'telegram',
      title: 'Telegram',
      subtitle: 'الدعم الفني المباشر واستقبال استفسارات المشاريع فوراً.',
      cta: 'مراسلة تليجرام',
      href: 'https://t.me/BlackXOfficial_bot',
    },
    {
      id: 'facebook',
      title: 'Facebook',
      subtitle: 'الصفحة الرسمية لمتابعة أحدث الإطلاقات والأخبار.',
      cta: 'صفحة فيسبوك',
      href: 'https://facebook.com',
    },
  ],
};

function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val : fallback;
  return str.length > maxLen ? str.slice(0, maxLen) : str;
}

function normalizeProject(project: ProjectShard, index: number): ProjectShard {
  return {
    ...project,
    cardImageUrl: project.cardImageUrl || DEFAULT_CARD_IMAGES[project.id] || FALLBACK_CARD_IMAGE,
    cardIcon:
      project.cardIcon ||
      DEFAULT_CARD_ICON_BY_ID[project.id] ||
      DEFAULT_CARD_ICON_BY_INDEX[index % DEFAULT_CARD_ICON_BY_INDEX.length] ||
      'Sparkles',
    hidden: Boolean(project.hidden),
    backCtaLabel: project.backCtaLabel || 'عرض التفاصيل',
    overviewHeading: project.overviewHeading || 'نبذة شاملة عن النظام',
    featuresHeading: project.featuresHeading || 'أبرز المزايا والخصائص التقنية',
    ctaButtonLabel: project.ctaButtonLabel || 'التواصل مع الدعم',
  };
}

function normalizeProfile(parsed: Partial<ProfileSettings> | null | undefined): ProfileSettings {
  if (parsed && typeof parsed === 'object') {
    const mergedSocials = DEFAULT_PROFILE_SETTINGS.socials.map((def) => {
      const match = parsed.socials?.find((s) => s.id === def.id);
      return match ? { ...def, ...match } : def;
    });
    return {
      name: parsed.name || DEFAULT_PROFILE_SETTINGS.name,
      email: parsed.email || DEFAULT_PROFILE_SETTINGS.email,
      avatar: parsed.avatar || DEFAULT_PROFILE_SETTINGS.avatar,
      socials: mergedSocials,
    };
  }
  return JSON.parse(JSON.stringify(DEFAULT_PROFILE_SETTINGS)) as ProfileSettings;
}

function sanitizeProjectForFirestore(project: ProjectShard, sortOrder: number) {
  const safeId = clampStr(project.id, 128, `project-${sortOrder}`).replace(/[^a-zA-Z0-9_-]/g, '-');
  const validCategories = ['web', 'mobile', 'fullstack', 'ai', 'fintech'] as const;
  const validDemos = ['fintech', 'saas', 'health', 'creative', 'logistics', 'ecommerce'] as const;

  const category = validCategories.includes(project.category) ? project.category : 'web';
  const interactiveDemoType = validDemos.includes(project.interactiveDemoType)
    ? project.interactiveDemoType
    : 'saas';

  const payload: Record<string, unknown> = {
    id: safeId,
    sortOrder,
    title: clampStr(project.title, 200, `مشروع ${sortOrder + 1}`),
    titleEn: clampStr(project.titleEn, 200, `PROJECT ${sortOrder + 1}`),
    category,
    categoryLabel: clampStr(project.categoryLabel, 200, 'منصة رقمية متكاملة'),
    year: clampStr(project.year, 20, String(new Date().getFullYear())),
    client: clampStr(project.client, 200, 'BLACK-X Studio'),
    tagline: clampStr(project.tagline, 500, ''),
    description: clampStr(project.description, 4000, ''),
    fullOverview: clampStr(project.fullOverview, 6000, ''),
    tags: Array.isArray(project.tags)
      ? project.tags.slice(0, 30).map((t) => clampStr(t, 80))
      : [],
    colorAccent: clampStr(project.colorAccent, 32, '#a855f7'),
    shardAngle: typeof project.shardAngle === 'number' ? project.shardAngle : 0,
    aspectRatio: clampStr(project.aspectRatio, 20, '16/11'),
    clipPathIndex: typeof project.clipPathIndex === 'number' ? project.clipPathIndex : sortOrder % 8,
    metrics: Array.isArray(project.metrics) ? project.metrics.slice(0, 15) : [],
    features: Array.isArray(project.features)
      ? project.features.slice(0, 20).map((f) => ({
          title: clampStr(f?.title, 200),
          description: clampStr(f?.description, 1000),
          iconName: clampStr(f?.iconName, 64, 'Sparkles'),
        }))
      : [],
    interactiveDemoType,
    hidden: Boolean(project.hidden),
    updatedAt: serverTimestamp(),
  };

  const optionalStrings: Array<[keyof ProjectShard, number]> = [
    ['mockupUrl', 2000],
    ['cardImageUrl', 740000],
    ['cardIcon', 64],
    ['backCtaLabel', 120],
    ['overviewHeading', 200],
    ['featuresHeading', 200],
    ['ctaTitle', 250],
    ['ctaSubtitle', 500],
    ['ctaButtonLabel', 120],
    ['qrImageUrl', 740000],
    ['projectUrl', 2000],
    ['telegramChatUrl', 2000],
  ];

  for (const [key, maxLen] of optionalStrings) {
    const val = project[key];
    if (typeof val === 'string') {
      if (val.length > maxLen) {
        throw new Error(
          `حجم حقل (${String(key)}) في كارت "${project.title}" كبير جداً على قاعدة البيانات. يرجى تصغير الصورة أو استخدام رابط مباشر.`
        );
      }
      payload[key] = val;
    }
  }

  if (typeof project.projectCode === 'number' && !Number.isNaN(project.projectCode)) {
    payload.projectCode = project.projectCode;
  }

  if (project.quote && typeof project.quote === 'object') {
    payload.quote = {
      text: clampStr(project.quote.text, 1000),
      author: clampStr(project.quote.author, 120),
      role: clampStr(project.quote.role, 120),
    };
  }

  return { safeId, payload };
}

function sanitizeProfileForFirestore(profile: ProfileSettings) {
  const avatar = clampStr(profile.avatar, 740000, DEFAULT_PROFILE_SETTINGS.avatar);
  if (typeof profile.avatar === 'string' && profile.avatar.length > 740000) {
    throw new Error('حجم صورة البروفايل كبير جداً على قاعدة البيانات. اختر صورة أصغر.');
  }

  return {
    name: clampStr(profile.name, 120, DEFAULT_PROFILE_SETTINGS.name),
    email: clampStr(profile.email, 180, DEFAULT_PROFILE_SETTINGS.email),
    avatar,
    socials: (profile.socials || DEFAULT_PROFILE_SETTINGS.socials).slice(0, 10).map((s) => ({
      id: s.id,
      title: clampStr(s.title, 100),
      subtitle: clampStr(s.subtitle, 400),
      cta: clampStr(s.cta, 100),
      href: clampStr(s.href, 2000),
    })),
    updatedAt: serverTimestamp(),
  };
}

export const getStoredProjects = (): ProjectShard[] => {
  try {
    const raw = localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((p, idx) => normalizeProject(p, idx));
      }
    }
  } catch (e) {
    console.error('Error loading stored projects', e);
  }
  return EIGHT_OBSIDIAN_PROJECTS.map((p, idx) => normalizeProject(p, idx));
};

export const saveStoredProjects = (projects: ProjectShard[]): boolean => {
  try {
    localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
    return true;
  } catch (e) {
    console.error('Error saving projects', e);
    return false;
  }
};

export const resetStoredProjects = (): ProjectShard[] => {
  try {
    localStorage.removeItem(PROJECTS_STORAGE_KEY);
  } catch (e) {
    console.error('Error resetting projects', e);
  }
  return EIGHT_OBSIDIAN_PROJECTS.map((p, idx) => normalizeProject(p, idx));
};

export const createNewProject = (existingProjects: ProjectShard[]): ProjectShard => {
  const maxCode = existingProjects.reduce(
    (max, item) => Math.max(max, item.projectCode || 880),
    887
  );
  const nextCode = maxCode + 1;

  return {
    id: `custom-project-${Date.now()}`,
    title: `مشروع جديد ${nextCode}`,
    titleEn: `PROJECT ${nextCode}`,
    category: 'web',
    categoryLabel: 'منصة رقمية متكاملة',
    year: String(new Date().getFullYear()),
    client: 'BLACK-X Studio',
    tagline: 'وصف مختصر يظهر في ضهر الكارت وتحت الاسم في صفحة التفاصيل',
    description: 'تفاصيل إضافية حول المشروع والخدمات المقدمة فيه.',
    fullOverview: 'نبذة شاملة عن فكرة المشروع وأهم الإمكانيات التقنية التي يقدمها للمستخدمين.',
    tags: ['Web App', 'React', 'Modern UI'],
    colorAccent: '#a855f7',
    shardAngle: 0,
    aspectRatio: '16/11',
    clipPathIndex: existingProjects.length % 8,
    metrics: [],
    features: [
      {
        title: 'تصميم عصري متجاوب',
        description: 'واجهة مستخدم سريعة وسلسة متوافقة مع الهاتف والكمبيوتر.',
        iconName: 'Sparkles',
      },
      {
        title: 'حماية وأداء عالي',
        description: 'بنية تقنية سريعة وآمنة لضمان استقرار التشغيل.',
        iconName: 'ShieldCheck',
      },
      {
        title: 'تكامل مرن',
        description: 'إمكانية ربط الروابط والدعم المباشر بسهولة تامة.',
        iconName: 'Globe',
      },
    ],
    interactiveDemoType: 'saas',
    cardImageUrl: FALLBACK_CARD_IMAGE,
    cardIcon: 'Sparkles',
    hidden: false,
    backCtaLabel: 'عرض التفاصيل',
    overviewHeading: 'نبذة شاملة عن النظام',
    featuresHeading: 'أبرز المزايا والخصائص التقنية',
    ctaTitle: '',
    ctaSubtitle: 'تواصل مع فريق الدعم الفني مباشرة لتفاصيل المواصفات وبدء التنفيذ فوراً.',
    ctaButtonLabel: 'التواصل مع الدعم',
    projectCode: nextCode,
    projectUrl: 'https://aha-studio.digital',
    telegramChatUrl: `https://t.me/BlackXOfficial_bot?start=${nextCode}`,
    qrImageUrl: '',
  };
};

export const getStoredProfile = (): ProfileSettings => {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ProfileSettings>;
      return normalizeProfile(parsed);
    }
  } catch (e) {
    console.error('Error loading stored profile', e);
  }
  return normalizeProfile(null);
};

export const saveStoredProfile = (profile: ProfileSettings): boolean => {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    return true;
  } catch (e) {
    console.error('Error saving profile', e);
    return false;
  }
};

export const resetStoredProfile = (): ProfileSettings => {
  try {
    localStorage.removeItem(PROFILE_STORAGE_KEY);
  } catch (e) {
    console.error('Error resetting profile', e);
  }
  return normalizeProfile(null);
};

export function subscribeCloudProjects(
  onProjects: (projects: ProjectShard[], hasCloudData: boolean) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, PROJECTS_COLLECTION), orderBy('sortOrder', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onProjects(getStoredProjects(), false);
        return;
      }
      const list = snapshot.docs.map((docSnap, idx) => {
        const raw = docSnap.data() as ProjectShard & { updatedAt?: unknown; sortOrder?: number };
        const { updatedAt: _u, sortOrder: _s, ...rest } = raw;
        return normalizeProject({ ...rest, id: docSnap.id }, idx);
      });
      saveStoredProjects(list);
      onProjects(list, true);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, PROJECTS_COLLECTION);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    }
  );
}

export function subscribeCloudProfile(
  onProfile: (profile: ProfileSettings, hasCloudData: boolean) => void,
  onError?: (err: unknown) => void
): () => void {
  const ref = doc(db, SETTINGS_COLLECTION, PROFILE_DOC_ID);
  return onSnapshot(
    ref,
    (snapshot) => {
      if (!snapshot.exists()) {
        onProfile(getStoredProfile(), false);
        return;
      }
      const raw = snapshot.data() as Partial<ProfileSettings> & { updatedAt?: unknown };
      const { updatedAt: _u, ...rest } = raw;
      const normalized = normalizeProfile(rest);
      saveStoredProfile(normalized);
      onProfile(normalized, true);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, `${SETTINGS_COLLECTION}/${PROFILE_DOC_ID}`);
      } catch (wrapped) {
        onError?.(wrapped);
      }
    }
  );
}

export async function saveCloudProjects(projects: ProjectShard[]): Promise<void> {
  try {
    const existingSnap = await getDocs(collection(db, PROJECTS_COLLECTION));
    const batch = writeBatch(db);
    const keepIds = new Set<string>();

    projects.forEach((proj, index) => {
      const { safeId, payload } = sanitizeProjectForFirestore(proj, index);
      keepIds.add(safeId);
      batch.set(doc(db, PROJECTS_COLLECTION, safeId), payload);
    });

    existingSnap.forEach((docSnap) => {
      if (!keepIds.has(docSnap.id)) {
        batch.delete(docSnap.ref);
      }
    });

    await batch.commit();
    saveStoredProjects(projects);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, PROJECTS_COLLECTION);
  }
}

export async function saveCloudProfile(profile: ProfileSettings): Promise<void> {
  try {
    const payload = sanitizeProfileForFirestore(profile);
    await setDoc(doc(db, SETTINGS_COLLECTION, PROFILE_DOC_ID), payload);
    saveStoredProfile(profile);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${SETTINGS_COLLECTION}/${PROFILE_DOC_ID}`);
  }
}

export async function resetCloudProjects(): Promise<ProjectShard[]> {
  const defaults = resetStoredProjects();
  await saveCloudProjects(defaults);
  return defaults;
}

export async function resetCloudProfile(): Promise<ProfileSettings> {
  const defaults = resetStoredProfile();
  await saveCloudProfile(defaults);
  return defaults;
}

export const compressImageToDataUrl = (
  file: File,
  maxDimension = 760,
  preservePng = false
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة.'));
    reader.onload = () => {
      const src = String(reader.result || '');
      if (!src) {
        reject(new Error('ملف الصورة فارغ.'));
        return;
      }

      // If SVG or tiny file (< 40KB), keep crisp directly
      if (file.type === 'image/svg+xml' || file.size < 40 * 1024) {
        resolve(src);
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('الملف المحدد ليس صورة صالحة.'));
      img.onload = () => {
        const encode = (limitDim: number, mimeType: string, quality: number) => {
          const width = img.naturalWidth || img.width;
          const height = img.naturalHeight || img.height;
          const ratio = Math.min(1, limitDim / Math.max(width, height, 1));
          const targetW = Math.max(1, Math.round(width * ratio));
          const targetH = Math.max(1, Math.round(height * ratio));

          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) return src;
          ctx.drawImage(img, 0, 0, targetW, targetH);
          return canvas.toDataURL(mimeType, quality);
        };

        const primaryMime = preservePng && file.type === 'image/png' ? 'image/png' : 'image/webp';
        let result = encode(maxDimension, primaryMime, 0.82);

        // Keep comfortably within Firestore's 1MB per-document cap
        if (result.length > 650000) {
          result = encode(Math.min(maxDimension, 560), 'image/webp', 0.74);
        }
        if (result.length > 650000) {
          result = encode(420, 'image/webp', 0.65);
        }

        resolve(result);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
};
