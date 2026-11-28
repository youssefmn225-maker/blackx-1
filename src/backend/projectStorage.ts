import { ProfileSettings, ProjectShard } from '../types';
import { EIGHT_OBSIDIAN_PROJECTS } from '../data/projects';
import { DEFAULT_CARD_ICON_BY_ID, DEFAULT_CARD_ICON_BY_INDEX } from '../components/ProjectIcon';

const PROJECTS_STORAGE_KEY = 'black_x_admin_projects_v2';
const PROFILE_STORAGE_KEY = 'black_x_admin_profile_v1';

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
    }
  } catch (e) {
    console.error('Error loading stored profile', e);
  }
  return JSON.parse(JSON.stringify(DEFAULT_PROFILE_SETTINGS)) as ProfileSettings;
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
  return JSON.parse(JSON.stringify(DEFAULT_PROFILE_SETTINGS)) as ProfileSettings;
};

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
        const width = img.naturalWidth || img.width;
        const height = img.naturalHeight || img.height;
        const ratio = Math.min(1, maxDimension / Math.max(width, height, 1));
        const targetW = Math.max(1, Math.round(width * ratio));
        const targetH = Math.max(1, Math.round(height * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const mime = preservePng && file.type === 'image/png' ? 'image/png' : 'image/webp';
        const result = canvas.toDataURL(mime, 0.82);
        resolve(result);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
};
