import React, { useState, useEffect, useRef } from 'react';
import { ProfileSettings, ProjectFeature, ProjectShard, SocialPlatformId } from '../types';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  getStoredProjects,
  saveStoredProjects,
  resetStoredProjects,
  getStoredProfile,
  saveStoredProfile,
  resetStoredProfile,
  saveCloudProjects,
  saveCloudProfile,
  resetCloudProjects,
  resetCloudProfile,
  createNewProject,
  compressImageToDataUrl,
  DEFAULT_CARD_IMAGES,
  FALLBACK_CARD_IMAGE,
} from './projectStorage';
import {
  ADMIN_EMAIL,
  isAuthorizedAdmin,
  signInAdminWithGoogle,
  signOutAdmin,
  subscribeAuthState,
} from '../lib/firebase';
import { ICON_OPTIONS, ProjectIcon } from '../components/ProjectIcon';
import { SocialBrandIcon } from '../components/SocialGlassCards';
import {
  KeyRound,
  Search,
  Edit3,
  Save,
  RotateCcw,
  X,
  CheckCircle,
  ShieldCheck,
  Layers,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Upload,
  Link2,
  User,
  Monitor,
  FlipHorizontal2,
  FileText,
  Sparkles,
  ExternalLink,
  AlertCircle,
  Send,
  Cloud,
  LogIn,
  LogOut,
  Loader2,
} from 'lucide-react';

interface BackendAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProjectsUpdated: () => void;
  onProfileUpdated?: () => void;
}

type MainSectionTab = 'home' | 'profile';
type PreviewTarget = { type: 'project'; project: ProjectShard } | { type: 'profile'; profile: ProfileSettings } | null;
type ProjectPreviewTab = 'front' | 'back' | 'details';

interface EditableFieldCardProps {
  id: string;
  label: string;
  valuePreview: string;
  badge?: string;
  activeField: string | null;
  onToggle: (id: string) => void;
  buttonLabel?: string;
  children: React.ReactNode;
}

const EditableFieldCard: React.FC<EditableFieldCardProps> = ({
  id,
  label,
  valuePreview,
  badge,
  activeField,
  onToggle,
  buttonLabel = 'تعديل',
  children,
}) => {
  const isEditing = activeField === id;

  return (
    <div
      className={`rounded-xl border transition-all ${
        isEditing
          ? 'bg-purple-950/35 border-purple-500/60 shadow-[0_0_20px_rgba(168,85,247,0.18)]'
          : 'bg-black/45 border-purple-900/35 hover:border-purple-700/50'
      }`}
    >
      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
        <div className="min-w-0 flex-1 text-right">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-white">{label}</span>
            {badge && (
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-900/50 text-purple-300 border border-purple-700/40">
                {badge}
              </span>
            )}
          </div>
          {!isEditing && (
            <p className="text-[11px] text-slate-400 truncate mt-0.5" dir="auto">
              {valuePreview || 'غير محدد'}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => onToggle(id)}
          className={`shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
            isEditing
              ? 'bg-white/10 text-white border border-white/20 hover:bg-white/15'
              : 'bg-purple-600/25 text-purple-200 border border-purple-500/40 hover:bg-purple-600/40'
          }`}
        >
          <Edit3 className="w-3 h-3" />
          <span>{isEditing ? 'إغلاق' : buttonLabel}</span>
        </button>
      </div>

      {isEditing && <div className="px-3.5 pb-3.5 pt-1 border-t border-purple-900/30">{children}</div>}
    </div>
  );
};

export const BackendAdminModal: React.FC<BackendAdminModalProps> = ({
  isOpen,
  onClose,
  onProjectsUpdated,
  onProfileUpdated,
}) => {
  const [activeTab, setActiveTab] = useState<MainSectionTab>('home');
  const [projects, setProjects] = useState<ProjectShard[]>(() => getStoredProjects());
  const [profile, setProfile] = useState<ProfileSettings>(() => getStoredProfile());

  const [selectedProjectId, setSelectedProjectId] = useState<string>(() => {
    const initial = getStoredProjects();
    return initial[0]?.id || '';
  });
  const [searchCode, setSearchCode] = useState<string>('');
  const [activeField, setActiveField] = useState<string | null>(null);
  const [activeSocialId, setActiveSocialId] = useState<SocialPlatformId | null>(null);
  const [newTagInput, setNewTagInput] = useState<string>('');
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  const [hasUnsavedProjects, setHasUnsavedProjects] = useState<boolean>(false);
  const [hasUnsavedProfile, setHasUnsavedProfile] = useState<boolean>(false);

  const [confirmResetProjects, setConfirmResetProjects] = useState<boolean>(false);
  const [confirmResetProfile, setConfirmResetProfile] = useState<boolean>(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [previewTarget, setPreviewTarget] = useState<PreviewTarget>(null);
  const [projectPreviewTab, setProjectPreviewTab] = useState<ProjectPreviewTab>('front');

  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [adminUser, setAdminUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [isSyncingCloud, setIsSyncingCloud] = useState<boolean>(false);

  const cardFileInputRef = useRef<HTMLInputElement>(null);
  const qrFileInputRef = useRef<HTMLInputElement>(null);
  const avatarFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsub = subscribeAuthState((u) => setAdminUser(u));
    return () => unsub();
  }, []);

  useEffect(() => {
    if (isOpen) {
      const freshProjects = getStoredProjects();
      const freshProfile = getStoredProfile();
      setProjects(freshProjects);
      setProfile(freshProfile);
      setSelectedProjectId((prev) =>
        freshProjects.some((p) => p.id === prev) ? prev : freshProjects[0]?.id || ''
      );
      setHasUnsavedProjects(false);
      setHasUnsavedProfile(false);
      setActiveField(null);
      setActiveSocialId(null);
      setConfirmResetProjects(false);
      setConfirmResetProfile(false);
      setConfirmDeleteId(null);
      setPreviewTarget(null);
      setStatusMessage(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const isCloudReady = isAuthorizedAdmin(adminUser);
  const selectedProject = projects.find((p) => p.id === selectedProjectId) || null;

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setStatusMessage({ type, text });
    setTimeout(() => {
      setStatusMessage((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const formatCloudError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('auth/unauthorized-domain')) {
      return 'الدومين الحالي غير مضاف في Firebase Authorized Domains. أضف رابط الموقع في Firebase Console -> Authentication -> Settings.';
    }
    if (msg.includes('auth/popup-closed-by-user')) {
      return 'تم إغلاق نافذة تسجيل الدخول قبل إكمالها. التعديل محفوظ على هذا الجهاز فقط.';
    }
    if (msg.includes('Missing or insufficient permissions') || msg.includes('PERMISSION_DENIED')) {
      return `صلاحية النشر مرفوضة. تأكد من تسجيل الدخول بحساب الأدمن: ${ADMIN_EMAIL}`;
    }
    return msg;
  };

  const ensureAdminAuth = async (): Promise<boolean> => {
    if (isAuthorizedAdmin(adminUser)) return true;
    setAuthLoading(true);
    try {
      const user = await signInAdminWithGoogle();
      setAdminUser(user);
      return true;
    } catch (err) {
      showToast(formatCloudError(err), 'error');
      return false;
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminGoogleSignIn = async () => {
    const ok = await ensureAdminAuth();
    if (ok) {
      showToast('تم ربط حساب الأدمن بنجاح! تقدر تنشر التعديلات الآن على الموبايل وكل الأجهزة.');
    }
  };

  const handleAdminSignOut = async () => {
    try {
      await signOutAdmin();
      showToast('تم تسجيل الخروج من حساب المزامنة.');
    } catch (err) {
      showToast(formatCloudError(err), 'error');
    }
  };

  const handleSyncAllToCloud = async () => {
    const authed = await ensureAdminAuth();
    if (!authed) return;
    setIsSyncingCloud(true);
    try {
      await Promise.all([saveCloudProjects(projects), saveCloudProfile(profile)]);
      setHasUnsavedProjects(false);
      setHasUnsavedProfile(false);
      onProjectsUpdated();
      onProfileUpdated?.();
      showToast('تمت مزامنة كل تعديلات الكروت والبروفايل على السيرفر والموبايل بنجاح!');
    } catch (err) {
      showToast(formatCloudError(err), 'error');
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const toggleField = (id: string) => {
    setActiveField((prev) => (prev === id ? null : id));
  };

  const updateSelectedProject = (updater: (proj: ProjectShard) => ProjectShard) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === selectedProjectId ? updater(p) : p))
    );
    setHasUnsavedProjects(true);
  };

  const handleSaveProjects = async () => {
    const okLocal = saveStoredProjects(projects);
    if (!okLocal) {
      showToast('المساحة التخزينية في المتصفح ممتلئة. جرب تقليل حجم الصور المرفوعة.', 'error');
      return;
    }
    onProjectsUpdated();

    const authed = await ensureAdminAuth();
    if (!authed) return;

    setIsSyncingCloud(true);
    try {
      await saveCloudProjects(projects);
      setHasUnsavedProjects(false);
      onProjectsUpdated();
      showToast('تم حفظ الكروت ونشرها على السيرفر — هتسمّع فوراً على الموبايل وكل الأجهزة!');
    } catch (err) {
      showToast(formatCloudError(err), 'error');
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const handleSaveProfile = async () => {
    const okLocal = saveStoredProfile(profile);
    if (!okLocal) {
      showToast('تعذر حفظ الصورة لأن حجمها كبير على مساحة المتصفح.', 'error');
      return;
    }
    onProfileUpdated?.();

    const authed = await ensureAdminAuth();
    if (!authed) return;

    setIsSyncingCloud(true);
    try {
      await saveCloudProfile(profile);
      setHasUnsavedProfile(false);
      onProfileUpdated?.();
      showToast('تم حفظ البروفايل ونشره على السيرفر — هيسمّع فوراً على الموبايل وكل الأجهزة!');
    } catch (err) {
      showToast(formatCloudError(err), 'error');
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const handleAddProject = () => {
    const newProj = createNewProject(projects);
    setProjects((prev) => [...prev, newProj]);
    setSelectedProjectId(newProj.id);
    setActiveField('front-title-ar');
    setHasUnsavedProjects(true);
    showToast(`تم إنشاء كارت جديد (#${newProj.projectCode}). عدله وعاينه ثم اضغط حفظ التعديلات.`);
  };

  const handleDeleteProject = (id: string) => {
    if (projects.length <= 1) {
      showToast('لا يمكن حذف آخر كارت متبقي في الصفحة الرئيسية.', 'error');
      setConfirmDeleteId(null);
      return;
    }
    const nextList = projects.filter((p) => p.id !== id);
    setProjects(nextList);
    if (selectedProjectId === id) {
      setSelectedProjectId(nextList[0]?.id || '');
    }
    setConfirmDeleteId(null);
    setHasUnsavedProjects(true);
    showToast('تم حذف الكارت من المسودة. اضغط "حفظ التعديلات" لاعتماد الحذف.');
  };

  const handleMoveProject = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= projects.length) return;
    const next = [...projects];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    setProjects(next);
    setHasUnsavedProjects(true);
  };

  const handleToggleHidden = (id: string) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === id ? { ...p, hidden: !p.hidden } : p))
    );
    setHasUnsavedProjects(true);
  };

  const handleConfirmResetProjects = async () => {
    const authed = await ensureAdminAuth();
    setConfirmResetProjects(false);
    if (!authed) {
      const defaults = resetStoredProjects();
      setProjects(defaults);
      setSelectedProjectId(defaults[0]?.id || '');
      setHasUnsavedProjects(false);
      onProjectsUpdated();
      return;
    }
    setIsSyncingCloud(true);
    try {
      const defaults = await resetCloudProjects();
      setProjects(defaults);
      setSelectedProjectId(defaults[0]?.id || '');
      setHasUnsavedProjects(false);
      onProjectsUpdated();
      showToast('تمت استعادة الكروت للوضع الافتراضي على السيرفر وكل الأجهزة.');
    } catch (err) {
      showToast(formatCloudError(err), 'error');
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const handleConfirmResetProfile = async () => {
    const authed = await ensureAdminAuth();
    setConfirmResetProfile(false);
    if (!authed) {
      const defaults = resetStoredProfile();
      setProfile(defaults);
      setHasUnsavedProfile(false);
      onProfileUpdated?.();
      return;
    }
    setIsSyncingCloud(true);
    try {
      const defaults = await resetCloudProfile();
      setProfile(defaults);
      setHasUnsavedProfile(false);
      onProfileUpdated?.();
      showToast('تمت استعادة البروفايل للوضع الافتراضي على السيرفر وكل الأجهزة.');
    } catch (err) {
      showToast(formatCloudError(err), 'error');
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const handleImageUpload = async (
    file: File | undefined,
    target: 'card' | 'qr' | 'avatar'
  ) => {
    if (!file) return;
    setUploadingKey(target);
    try {
      const dataUrl = await compressImageToDataUrl(
        file,
        target === 'avatar' ? 420 : 760,
        target === 'qr'
      );
      if (target === 'card') {
        updateSelectedProject((p) => ({ ...p, cardImageUrl: dataUrl }));
        showToast('تم رفع صورة الكارت بنجاح! اضغط معاينة أو حفظ.');
      } else if (target === 'qr') {
        updateSelectedProject((p) => ({ ...p, qrImageUrl: dataUrl }));
        showToast('تم رفع صورة الـ QR بنجاح! اضغط معاينة أو حفظ.');
      } else if (target === 'avatar') {
        setProfile((prev) => ({ ...prev, avatar: dataUrl }));
        setHasUnsavedProfile(true);
        showToast('تم رفع صورة البروفايل بنجاح! اضغط معاينة أو حفظ.');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'حدث خطأ أثناء معالجة الصورة.', 'error');
    } finally {
      setUploadingKey(null);
    }
  };

  const handleUpdateFeature = (
    idx: number,
    patch: Partial<ProjectFeature>
  ) => {
    updateSelectedProject((p) => {
      const nextFeatures = [...(p.features || [])];
      nextFeatures[idx] = { ...nextFeatures[idx], ...patch };
      return { ...p, features: nextFeatures };
    });
  };

  const handleAddFeature = () => {
    updateSelectedProject((p) => ({
      ...p,
      features: [
        ...(p.features || []),
        {
          title: 'ميزة تقنية جديدة',
          description: 'وصف تفصيلي للميزة يظهر داخل صفحة تفاصيل المشروع.',
          iconName: 'Sparkles',
        },
      ],
    }));
  };

  const handleRemoveFeature = (idx: number) => {
    updateSelectedProject((p) => ({
      ...p,
      features: (p.features || []).filter((_, i) => i !== idx),
    }));
  };

  const handleUpdateTag = (idx: number, val: string) => {
    updateSelectedProject((p) => {
      const nextTags = [...(p.tags || [])];
      nextTags[idx] = val;
      return { ...p, tags: nextTags };
    });
  };

  const handleAddTag = () => {
    const clean = newTagInput.trim();
    if (!clean) return;
    updateSelectedProject((p) => ({
      ...p,
      tags: [...(p.tags || []), clean],
    }));
    setNewTagInput('');
  };

  const handleRemoveTag = (idx: number) => {
    updateSelectedProject((p) => ({
      ...p,
      tags: (p.tags || []).filter((_, i) => i !== idx),
    }));
  };

  const handleUpdateSocial = (
    id: SocialPlatformId,
    patch: { title?: string; subtitle?: string; cta?: string; href?: string }
  ) => {
    setProfile((prev) => ({
      ...prev,
      socials: prev.socials.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
    setHasUnsavedProfile(true);
  };

  const filteredProjects = searchCode.trim()
    ? projects.filter(
        (p) =>
          String(p.projectCode || '').includes(searchCode.trim()) ||
          p.title.toLowerCase().includes(searchCode.trim().toLowerCase()) ||
          p.titleEn.toLowerCase().includes(searchCode.trim().toLowerCase())
      )
    : projects;

  const isSearching = Boolean(searchCode.trim());

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md select-none"
      dir="rtl"
      style={{ fontFamily: "'Cairo', sans-serif" }}
    >
      <div className="relative w-full max-w-6xl h-[92vh] bg-gradient-to-br from-[#0c051a] via-[#05020c] to-[#020005] border border-purple-500/40 rounded-2xl shadow-[0_0_50px_rgba(168,85,247,0.35)] flex flex-col overflow-hidden text-right">
        {/* Top Admin Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-purple-900/40 bg-purple-950/25">
          <div className="flex items-center gap-2.5 text-purple-200">
            <div className="w-8 h-8 rounded-xl bg-purple-600/25 border border-purple-500/40 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-purple-300" />
            </div>
            <div>
              <h2 className="font-black text-sm sm:text-base text-white">
                لوحة تحكم الباك إند الكاملة (UI &amp; UX Control)
              </h2>
              <p className="text-[11px] text-purple-300/70">
                تحكم كامل في الصفحة الرئيسية، وش وضهر الكروت، التفاصيل الداخلية، وصفحة البروفايل
              </p>
            </div>
          </div>

          {/* Section Switcher + Close */}
          <div className="flex items-center gap-2">
            <div className="flex items-center rounded-xl bg-black/60 border border-purple-900/50 p-1">
              <button
                type="button"
                onClick={() => setActiveTab('home')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                  activeTab === 'home'
                    ? 'bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white shadow-md'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>الصفحة الرئيسية والكروت</span>
                {hasUnsavedProjects && (
                  <span className="w-2 h-2 rounded-full bg-amber-400" title="تعديلات غير محفوظة" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                  activeTab === 'profile'
                    ? 'bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white shadow-md'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>صفحة البروفايل</span>
                {hasUnsavedProfile && (
                  <span className="w-2 h-2 rounded-full bg-amber-400" title="تعديلات غير محفوظة" />
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
              title="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Cloud Sync Bar */}
        <div className="px-4 sm:px-6 py-2 border-b border-purple-900/30 bg-black/45 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <Cloud className={`w-4 h-4 ${isCloudReady ? 'text-emerald-400' : 'text-amber-300'}`} />
            {isCloudReady ? (
              <span className="text-emerald-200 font-semibold">
                متصل بالسيرفر ({adminUser?.email}) — الحفظ ينشر على الموبايل وكل الأجهزة
              </span>
            ) : (
              <span className="text-amber-200/90">
                لظهور تعديلاتك على الموبايل وكل الأجهزة، سجل دخول بحساب الأدمن ({ADMIN_EMAIL})
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isCloudReady ? (
              <>
                <button
                  type="button"
                  disabled={isSyncingCloud}
                  onClick={handleSyncAllToCloud}
                  className="px-3 py-1 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/40 text-emerald-100 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isSyncingCloud ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Cloud className="w-3.5 h-3.5" />
                  )}
                  <span>رفع تعديلات هذا الجهاز للسيرفر</span>
                </button>
                <button
                  type="button"
                  onClick={handleAdminSignOut}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-[11px] flex items-center gap-1 cursor-pointer"
                >
                  <LogOut className="w-3 h-3" />
                  <span>خروج</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                onClick={handleAdminGoogleSignIn}
                className="px-3 py-1 rounded-lg bg-purple-600/35 hover:bg-purple-600/55 border border-purple-400/50 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {authLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LogIn className="w-3.5 h-3.5" />
                )}
                <span>تسجيل دخول Google للمزامنة</span>
              </button>
            )}
          </div>
        </div>

        {/* Status Banner */}
        {statusMessage && (
          <div
            className={`mx-4 sm:mx-6 mt-3 px-4 py-2.5 rounded-xl border text-xs flex items-center gap-2 ${
              statusMessage.type === 'error'
                ? 'bg-red-950/50 border-red-500/50 text-red-200'
                : 'bg-purple-600/25 border-purple-400/50 text-purple-100 shadow-[0_0_15px_rgba(168,85,247,0.25)]'
            }`}
          >
            {statusMessage.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            ) : (
              <CheckCircle className="w-4 h-4 text-purple-300 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* ==================== TAB 1: HOME PAGE & CARDS ==================== */}
        {activeTab === 'home' && (
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
            {/* Sidebar: Cards List, Search, Reorder, Hide/Show, Add New */}
            <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-l border-purple-900/35 p-4 flex flex-col gap-3 min-h-0 max-h-[38vh] lg:max-h-full bg-black/25">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-purple-200">
                  كروت المشاريع ({projects.filter((p) => !p.hidden).length} ظاهر / {projects.length} إجمالي)
                </span>
                <button
                  type="button"
                  onClick={handleAddProject}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-[0_0_15px_rgba(168,85,247,0.4)] cursor-pointer transition-all"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة كارت جديد</span>
                </button>
              </div>

              <div className="relative">
                <Search className="absolute right-3 top-2.5 w-4 h-4 text-purple-400" />
                <input
                  type="text"
                  placeholder="ابحث بكود المشروع (مثل 882) أو الاسم..."
                  value={searchCode}
                  onChange={(e) => setSearchCode(e.target.value)}
                  className="w-full bg-black/60 border border-purple-900/50 rounded-xl pr-9 pl-3 py-2 text-xs text-white placeholder-purple-400/45 focus:outline-none focus:border-purple-500"
                />
              </div>

              {/* Project List */}
              <div className="flex-1 overflow-y-auto space-y-2 pl-1">
                {filteredProjects.map((p) => {
                  const realIndex = projects.findIndex((item) => item.id === p.id);
                  const isSelected = selectedProject?.id === p.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => {
                        setSelectedProjectId(p.id);
                        setActiveField(null);
                        setConfirmDeleteId(null);
                      }}
                      className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-purple-900/40 border-purple-400 shadow-[0_0_15px_rgba(168,85,247,0.25)]'
                          : 'bg-black/45 border-purple-900/30 hover:border-purple-600/50'
                      } ${p.hidden ? 'opacity-65' : ''}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className="w-8 h-8 rounded-lg bg-purple-950/70 border border-purple-700/40 flex items-center justify-center shrink-0">
                          <ProjectIcon name={p.cardIcon} className="w-4 h-4 text-purple-200" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-mono text-purple-400">
                              #{p.projectCode}
                            </span>
                            {p.hidden && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                مخفي
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-bold text-white truncate">{p.title}</div>
                          <div className="text-[10px] font-mono text-slate-400 truncate">
                            {p.titleEn}
                          </div>
                        </div>
                      </div>

                      {/* Quick Reorder & Hide/Show Controls */}
                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {!isSearching && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleMoveProject(realIndex, -1)}
                              disabled={realIndex === 0}
                              title="تحريك لأعلى"
                              className="p-1 rounded-md bg-white/5 hover:bg-white/15 disabled:opacity-25 text-slate-300 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveProject(realIndex, 1)}
                              disabled={realIndex === projects.length - 1}
                              title="تحريك لأسفل"
                              className="p-1 rounded-md bg-white/5 hover:bg-white/15 disabled:opacity-25 text-slate-300 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => handleToggleHidden(p.id)}
                          title={p.hidden ? 'إظهار في الصفحة الرئيسية' : 'إخفاء من الصفحة الرئيسية'}
                          className={`p-1 rounded-md cursor-pointer transition-colors ${
                            p.hidden
                              ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                              : 'bg-white/5 text-slate-300 hover:bg-white/15'
                          }`}
                        >
                          {p.hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Reset Projects */}
              <div className="pt-2 border-t border-purple-900/30">
                {confirmResetProjects ? (
                  <div className="p-2.5 rounded-xl bg-red-950/40 border border-red-500/40 flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-red-200">تأكيد استعادة الافتراضي؟</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleConfirmResetProjects}
                        className="px-2.5 py-1 rounded-lg bg-red-600 text-white font-bold cursor-pointer"
                      >
                        نعم
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetProjects(false)}
                        className="px-2.5 py-1 rounded-lg bg-white/10 text-slate-200 cursor-pointer"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmResetProjects(true)}
                    className="w-full px-3 py-2 rounded-xl bg-red-950/25 border border-red-800/40 text-red-300 hover:bg-red-900/35 text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>استعادة الكروت الافتراضية</span>
                  </button>
                )}
              </div>
            </aside>

            {/* Main Editor Panel: Step 1 -> Step 2 -> Step 3 */}
            <main className="lg:col-span-8 flex flex-col min-h-0 overflow-hidden">
              {selectedProject ? (
                <>
                  {/* Sticky Action Bar */}
                  <div className="px-4 sm:px-6 py-3 border-b border-purple-900/35 bg-[#070211] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-purple-900/50 text-purple-200 border border-purple-700/40">
                        #{selectedProject.projectCode}
                      </span>
                      <span className="text-sm font-black text-white">{selectedProject.title}</span>
                      {selectedProject.hidden && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          مخفي من الرئيسية
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleHidden(selectedProject.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border cursor-pointer transition-all ${
                          selectedProject.hidden
                            ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                            : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        {selectedProject.hidden ? (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>إظهار الكارت</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>إخفاء الكارت</span>
                          </>
                        )}
                      </button>

                      {confirmDeleteId === selectedProject.id ? (
                        <div className="flex items-center gap-1 bg-red-950/60 border border-red-500/50 rounded-xl px-2 py-1">
                          <span className="text-[10px] text-red-200">حذف؟</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteProject(selectedProject.id)}
                            className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold cursor-pointer"
                          >
                            تأكيد
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-0.5 rounded bg-white/10 text-slate-200 text-[10px] cursor-pointer"
                          >
                            لا
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(selectedProject.id)}
                          className="p-1.5 rounded-xl bg-red-950/30 border border-red-800/40 text-red-300 hover:bg-red-900/40 cursor-pointer"
                          title="حذف الكارت"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setProjectPreviewTab('front');
                          setPreviewTarget({ type: 'project', project: selectedProject });
                        }}
                        className="px-3 py-1.5 rounded-xl bg-cyan-600/20 hover:bg-cyan-600/35 border border-cyan-400/40 text-cyan-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all"
                      >
                        <Monitor className="w-3.5 h-3.5" />
                        <span>معاينة قبل الحفظ</span>
                      </button>

                      <button
                        type="button"
                        disabled={isSyncingCloud || authLoading}
                        onClick={handleSaveProjects}
                        className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 text-white text-xs font-bold shadow-[0_0_15px_rgba(168,85,247,0.45)] flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-60"
                      >
                        {isSyncingCloud ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        <span>{isSyncingCloud ? 'جاري النشر...' : 'حفظ ونشر للجميع'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Scrollable Sequential Steps */}
                  <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
                    {/* Hidden File Inputs */}
                    <input
                      ref={cardFileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        handleImageUpload(e.target.files?.[0], 'card');
                        e.target.value = '';
                      }}
                    />
                    <input
                      ref={qrFileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        handleImageUpload(e.target.files?.[0], 'qr');
                        e.target.value = '';
                      }}
                    />

                    {/* ==================== STEP 1: CARD FRONT ==================== */}
                    <section className="rounded-2xl border border-purple-500/25 bg-purple-950/15 p-4 space-y-3">
                      <div className="flex items-center justify-between border-b border-purple-900/35 pb-2.5">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-purple-600 text-white text-xs font-black flex items-center justify-center">
                            ١
                          </span>
                          <div>
                            <h3 className="text-sm font-black text-white">وش الكارت (الواجهة الأمامية)</h3>
                            <p className="text-[11px] text-purple-300/70">
                              الكود والاسم الإنجليزي والعربي هنا مرتبطين تلقائياً بضهر الكارت وصفحة التفاصيل
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        <EditableFieldCard
                          id="front-code"
                          label="كود المشروع (#)"
                          badge="وش + ضهر + تفاصيل"
                          valuePreview={`#${selectedProject.projectCode || 880}`}
                          activeField={activeField}
                          onToggle={toggleField}
                        >
                          <input
                            type="number"
                            value={selectedProject.projectCode || 880}
                            onChange={(e) =>
                              updateSelectedProject((p) => ({
                                ...p,
                                projectCode: parseInt(e.target.value, 10) || 880,
                              }))
                            }
                            className="w-full mt-2 bg-black/70 border border-purple-700/50 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400"
                          />
                        </EditableFieldCard>

                        <EditableFieldCard
                          id="front-title-en"
                          label="اسم الموقع / الكارت (إنجليزي)"
                          badge="وش + ضهر + تفاصيل"
                          valuePreview={selectedProject.titleEn}
                          activeField={activeField}
                          onToggle={toggleField}
                        >
                          <input
                            type="text"
                            dir="ltr"
                            value={selectedProject.titleEn}
                            onChange={(e) =>
                              updateSelectedProject((p) => ({ ...p, titleEn: e.target.value }))
                            }
                            className="w-full mt-2 bg-black/70 border border-purple-700/50 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400"
                          />
                        </EditableFieldCard>

                        <EditableFieldCard
                          id="front-title-ar"
                          label="اسم الموقع / الكارت (عربي)"
                          badge="وش + ضهر + تفاصيل"
                          valuePreview={selectedProject.title}
                          activeField={activeField}
                          onToggle={toggleField}
                        >
                          <input
                            type="text"
                            value={selectedProject.title}
                            onChange={(e) =>
                              updateSelectedProject((p) => ({ ...p, title: e.target.value }))
                            }
                            className="w-full mt-2 bg-black/70 border border-purple-700/50 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400"
                          />
                        </EditableFieldCard>

                        <EditableFieldCard
                          id="front-image"
                          label="صورة الكارت من بره"
                          badge="وش الكارت"
                          valuePreview={
                            selectedProject.cardImageUrl?.startsWith('data:')
                              ? 'صورة مرفوعة من الجهاز'
                              : selectedProject.cardImageUrl || ''
                          }
                          activeField={activeField}
                          onToggle={toggleField}
                          buttonLabel="رفع / تعديل الصورة"
                        >
                          <div className="mt-2 flex flex-col sm:flex-row items-start sm:items-center gap-3">
                            <img
                              src={
                                selectedProject.cardImageUrl ||
                                DEFAULT_CARD_IMAGES[selectedProject.id] ||
                                FALLBACK_CARD_IMAGE
                              }
                              alt={selectedProject.title}
                              className="w-28 h-20 rounded-xl object-cover border border-purple-500/40 shrink-0"
                            />
                            <div className="flex-1 w-full space-y-2">
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => cardFileInputRef.current?.click()}
                                  disabled={uploadingKey === 'card'}
                                  className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                                >
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>
                                    {uploadingKey === 'card' ? 'جاري الضغط والرفع...' : 'رفع صورة من الجهاز'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateSelectedProject((p) => ({
                                      ...p,
                                      cardImageUrl:
                                        DEFAULT_CARD_IMAGES[p.id] || FALLBACK_CARD_IMAGE,
                                    }))
                                  }
                                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs cursor-pointer"
                                >
                                  استعادة الافتراضية
                                </button>
                              </div>
                              <input
                                type="text"
                                dir="ltr"
                                placeholder="أو الصق رابط الصورة هنا..."
                                value={
                                  selectedProject.cardImageUrl?.startsWith('data:')
                                    ? ''
                                    : selectedProject.cardImageUrl || ''
                                }
                                onChange={(e) =>
                                  updateSelectedProject((p) => ({
                                    ...p,
                                    cardImageUrl: e.target.value,
                                  }))
                                }
                                className="w-full bg-black/70 border border-purple-700/50 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400"
                              />
                            </div>
                          </div>
                        </EditableFieldCard>

                        <EditableFieldCard
                          id="front-icon"
                          label="الأيقونة على وش الكارت"
                          badge="وش الكارت"
                          valuePreview={selectedProject.cardIcon || 'Sparkles'}
                          activeField={activeField}
                          onToggle={toggleField}
                          buttonLabel="تغيير الأيقونة"
                        >
                          <div className="mt-2 grid grid-cols-4 sm:grid-cols-7 gap-2">
                            {ICON_OPTIONS.map((opt) => {
                              const active = selectedProject.cardIcon === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() =>
                                    updateSelectedProject((p) => ({ ...p, cardIcon: opt.value }))
                                  }
                                  className={`p-2 rounded-xl border flex flex-col items-center gap-1 cursor-pointer transition-all ${
                                    active
                                      ? 'bg-purple-600/35 border-purple-400 text-white'
                                      : 'bg-black/50 border-purple-900/40 text-slate-300 hover:border-purple-600/50'
                                  }`}
                                >
                                  <ProjectIcon name={opt.value} className="w-4 h-4" />
                                  <span className="text-[9px] truncate w-full text-center">
                                    {opt.label}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </EditableFieldCard>
                      </div>
                    </section>

                    {/* ==================== STEP 2: CARD BACK ==================== */}
                    <section className="rounded-2xl border border-purple-500/25 bg-purple-950/15 p-4 space-y-3">
                      <div className="flex items-center justify-between border-b border-purple-900/35 pb-2.5">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-fuchsia-600 text-white text-xs font-black flex items-center justify-center">
                            ٢
                          </span>
                          <div>
                            <h3 className="text-sm font-black text-white">ضهر الكارت (عند الضغط لقلبه)</h3>
                            <p className="text-[11px] text-purple-300/70">
                              الكود (#{selectedProject.projectCode}) والاسم ({selectedProject.titleEn} /{' '}
                              {selectedProject.title}) مربوطين بالخطوة الأولى
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        <EditableFieldCard
                          id="back-tagline"
                          label="الوصف المختصر على ضهر الكارت"
                          badge="ضهر الكارت + شريط التفاصيل"
                          valuePreview={selectedProject.tagline}
                          activeField={activeField}
                          onToggle={toggleField}
                        >
                          <textarea
                            rows={2}
                            value={selectedProject.tagline}
                            onChange={(e) =>
                              updateSelectedProject((p) => ({ ...p, tagline: e.target.value }))
                            }
                            className="w-full mt-2 bg-black/70 border border-purple-700/50 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400 resize-none"
                          />
                        </EditableFieldCard>

                        <EditableFieldCard
                          id="back-tags"
                          label="التاجات (أول 3 يظهروا على الضهر والباقي في التفاصيل)"
                          badge="ضهر + تفاصيل"
                          valuePreview={(selectedProject.tags || []).join(' • ')}
                          activeField={activeField}
                          onToggle={toggleField}
                          buttonLabel="تعديل التاجات"
                        >
                          <div className="mt-2 space-y-2.5">
                            <div className="flex flex-wrap gap-2">
                              {(selectedProject.tags || []).map((tag, idx) => (
                                <div
                                  key={idx}
                                  className="flex items-center gap-1 bg-purple-950/60 border border-purple-700/50 rounded-lg px-2 py-1"
                                >
                                  <input
                                    type="text"
                                    value={tag}
                                    onChange={(e) => handleUpdateTag(idx, e.target.value)}
                                    className="bg-transparent text-xs text-purple-100 w-28 focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveTag(idx)}
                                    className="text-red-400 hover:text-red-300 cursor-pointer"
                                    title="حذف التاج"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                placeholder="أضف تاج جديد..."
                                value={newTagInput}
                                onChange={(e) => setNewTagInput(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleAddTag();
                                  }
                                }}
                                className="flex-1 bg-black/70 border border-purple-700/50 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400"
                              />
                              <button
                                type="button"
                                onClick={handleAddTag}
                                className="px-3 py-1.5 rounded-xl bg-purple-600 text-white text-xs font-bold cursor-pointer"
                              >
                                إضافة
                              </button>
                            </div>
                          </div>
                        </EditableFieldCard>

                        <EditableFieldCard
                          id="back-cta"
                          label="نص زرار فتح التفاصيل على الضهر"
                          badge="ضهر الكارت"
                          valuePreview={selectedProject.backCtaLabel || 'عرض التفاصيل'}
                          activeField={activeField}
                          onToggle={toggleField}
                        >
                          <input
                            type="text"
                            value={selectedProject.backCtaLabel || 'عرض التفاصيل'}
                            onChange={(e) =>
                              updateSelectedProject((p) => ({ ...p, backCtaLabel: e.target.value }))
                            }
                            className="w-full mt-2 bg-black/70 border border-purple-700/50 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400"
                          />
                        </EditableFieldCard>
                      </div>
                    </section>

                    {/* ==================== STEP 3: PROJECT DETAILS MODAL ==================== */}
                    <section className="rounded-2xl border border-purple-500/25 bg-purple-950/15 p-4 space-y-3">
                      <div className="flex items-center justify-between border-b border-purple-900/35 pb-2.5">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-cyan-600 text-white text-xs font-black flex items-center justify-center">
                            ٣
                          </span>
                          <div>
                            <h3 className="text-sm font-black text-white">
                              صفحة تفاصيل الموقع (بعد الضغط على عرض التفاصيل)
                            </h3>
                            <p className="text-[11px] text-purple-300/70">
                              كل نص أو ميزة أو صورة QR أو لينك زرار جوه صفحة المشروع ليه زرار تعديل خاص بيه
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        {/* Meta Row */}
                        <EditableFieldCard
                          id="det-category"
                          label="بادج التصنيف العلوي (شمال/يمين فوق الاسم)"
                          badge="صفحة التفاصيل"
                          valuePreview={selectedProject.categoryLabel}
                          activeField={activeField}
                          onToggle={toggleField}
                        >
                          <input
                            type="text"
                            value={selectedProject.categoryLabel}
                            onChange={(e) =>
                              updateSelectedProject((p) => ({
                                ...p,
                                categoryLabel: e.target.value,
                              }))
                            }
                            className="w-full mt-2 bg-black/70 border border-purple-700/50 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400"
                          />
                        </EditableFieldCard>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <EditableFieldCard
                            id="det-year"
                            label="السنة"
                            badge="صفحة التفاصيل"
                            valuePreview={selectedProject.year}
                            activeField={activeField}
                            onToggle={toggleField}
                          >
                            <input
                              type="text"
                              value={selectedProject.year}
                              onChange={(e) =>
                                updateSelectedProject((p) => ({ ...p, year: e.target.value }))
                              }
                              className="w-full mt-2 bg-black/70 border border-purple-700/50 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400"
                            />
                          </EditableFieldCard>

                          <EditableFieldCard
                            id="det-client"
                            label="العميل / الاستوديو (شمال البادج)"
                            badge="صفحة التفاصيل"
                            valuePreview={selectedProject.client}
                            activeField={activeField}
                            onToggle={toggleField}
                          >
                            <input
                              type="text"
                              value={selectedProject.client}
                              onChange={(e) =>
                                updateSelectedProject((p) => ({ ...p, client: e.target.value }))
                              }
                              className="w-full mt-2 bg-black/70 border border-purple-700/50 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400"
                            />
                          </EditableFieldCard>
                        </div>

                        {/* Overview Section */}
                        <EditableFieldCard
                          id="det-overview"
                          label="نبذة شاملة عن النظام (العنوان + الفقرتين)"
                          badge="صفحة التفاصيل"
                          valuePreview={selectedProject.fullOverview}
                          activeField={activeField}
                          onToggle={toggleField}
                        >
                          <div className="mt-2 space-y-2.5">
                            <div>
                              <label className="block text-[11px] text-purple-300 mb-1">
                                عنوان قسم النبذة
                              </label>
                              <input
                                type="text"
                                value={selectedProject.overviewHeading || 'نبذة شاملة عن النظام'}
                                onChange={(e) =>
                                  updateSelectedProject((p) => ({
                                    ...p,
                                    overviewHeading: e.target.value,
                                  }))
                                }
                                className="w-full bg-black/70 border border-purple-700/50 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-purple-300 mb-1">
                                الفقرة الأولى (النبذة الشاملة)
                              </label>
                              <textarea
                                rows={3}
                                value={selectedProject.fullOverview || ''}
                                onChange={(e) =>
                                  updateSelectedProject((p) => ({
                                    ...p,
                                    fullOverview: e.target.value,
                                  }))
                                }
                                className="w-full bg-black/70 border border-purple-700/50 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400 resize-none"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-purple-300 mb-1">
                                الفقرة الثانية (الوصف التفصيلي)
                              </label>
                              <textarea
                                rows={3}
                                value={selectedProject.description}
                                onChange={(e) =>
                                  updateSelectedProject((p) => ({
                                    ...p,
                                    description: e.target.value,
                                  }))
                                }
                                className="w-full bg-black/70 border border-purple-700/50 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400 resize-none"
                              />
                            </div>
                          </div>
                        </EditableFieldCard>

                        {/* Features Heading */}
                        <EditableFieldCard
                          id="det-features-heading"
                          label="عنوان قسم أبرز المزايا والخصائص التقنية"
                          badge="صفحة التفاصيل"
                          valuePreview={
                            selectedProject.featuresHeading || 'أبرز المزايا والخصائص التقنية'
                          }
                          activeField={activeField}
                          onToggle={toggleField}
                        >
                          <input
                            type="text"
                            value={
                              selectedProject.featuresHeading || 'أبرز المزايا والخصائص التقنية'
                            }
                            onChange={(e) =>
                              updateSelectedProject((p) => ({
                                ...p,
                                featuresHeading: e.target.value,
                              }))
                            }
                            className="w-full mt-2 bg-black/70 border border-purple-700/50 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400"
                          />
                        </EditableFieldCard>

                        {/* Individual Feature Editors */}
                        <div className="rounded-xl border border-purple-900/40 bg-black/35 p-3 space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-purple-200">
                              مربعات المزايا التقنية ({(selectedProject.features || []).length})
                            </span>
                            <button
                              type="button"
                              onClick={handleAddFeature}
                              className="px-2.5 py-1 rounded-lg bg-purple-600/30 hover:bg-purple-600/50 border border-purple-500/40 text-purple-100 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>إضافة ميزة</span>
                            </button>
                          </div>

                          {(selectedProject.features || []).map((feat, idx) => (
                            <EditableFieldCard
                              key={idx}
                              id={`det-feat-${idx}`}
                              label={`ميزة #${idx + 1}: ${feat.title}`}
                              valuePreview={feat.description}
                              activeField={activeField}
                              onToggle={toggleField}
                            >
                              <div className="mt-2 space-y-2">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                  <div className="sm:col-span-2">
                                    <label className="block text-[10px] text-purple-300 mb-1">
                                      عنوان الميزة
                                    </label>
                                    <input
                                      type="text"
                                      value={feat.title}
                                      onChange={(e) =>
                                        handleUpdateFeature(idx, { title: e.target.value })
                                      }
                                      className="w-full bg-black/70 border border-purple-700/50 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[10px] text-purple-300 mb-1">
                                      أيقونة الميزة
                                    </label>
                                    <select
                                      value={feat.iconName}
                                      onChange={(e) =>
                                        handleUpdateFeature(idx, { iconName: e.target.value })
                                      }
                                      className="w-full bg-black/70 border border-purple-700/50 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400"
                                    >
                                      {ICON_OPTIONS.map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                          {opt.label} ({opt.value})
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>
                                <div>
                                  <label className="block text-[10px] text-purple-300 mb-1">
                                    وصف الميزة
                                  </label>
                                  <textarea
                                    rows={2}
                                    value={feat.description}
                                    onChange={(e) =>
                                      handleUpdateFeature(idx, { description: e.target.value })
                                    }
                                    className="w-full bg-black/70 border border-purple-700/50 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400 resize-none"
                                  />
                                </div>
                                <div className="flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveFeature(idx)}
                                    className="px-2.5 py-1 rounded-lg bg-red-950/50 border border-red-700/40 text-red-300 text-[11px] flex items-center gap-1 cursor-pointer hover:bg-red-900/50"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    <span>حذف الميزة</span>
                                  </button>
                                </div>
                              </div>
                            </EditableFieldCard>
                          ))}
                        </div>

                        {/* QR Image Upload + Project Link */}
                        <EditableFieldCard
                          id="det-qr-image"
                          label="صورة الـ QR Code"
                          badge="صفحة التفاصيل"
                          valuePreview={
                            selectedProject.qrImageUrl
                              ? selectedProject.qrImageUrl.startsWith('data:')
                                ? 'صورة QR مرفوعة من الجهاز'
                                : selectedProject.qrImageUrl
                              : 'الكارت التفاعلي الافتراضي (بدون صورة QR)'
                          }
                          activeField={activeField}
                          onToggle={toggleField}
                          buttonLabel="رفع / تعديل QR"
                        >
                          <div className="mt-2 flex flex-col sm:flex-row items-start sm:items-center gap-3">
                            {selectedProject.qrImageUrl ? (
                              <img
                                src={selectedProject.qrImageUrl}
                                alt="QR Preview"
                                className="w-20 h-20 rounded-xl object-contain bg-black/60 border border-purple-500/40 p-1 shrink-0"
                              />
                            ) : (
                              <div className="w-20 h-20 rounded-xl bg-purple-950/40 border border-purple-700/40 flex items-center justify-center text-[10px] text-purple-300 text-center p-1 shrink-0">
                                بدون صورة QR
                              </div>
                            )}
                            <div className="flex-1 w-full space-y-2">
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => qrFileInputRef.current?.click()}
                                  disabled={uploadingKey === 'qr'}
                                  className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                                >
                                  <Upload className="w-3.5 h-3.5" />
                                  <span>
                                    {uploadingKey === 'qr' ? 'جاري الرفع...' : 'رفع صورة QR من الجهاز'}
                                  </span>
                                </button>
                                {selectedProject.qrImageUrl && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateSelectedProject((p) => ({ ...p, qrImageUrl: '' }))
                                    }
                                    className="px-3 py-1.5 rounded-xl bg-red-950/40 border border-red-700/40 text-red-200 text-xs cursor-pointer"
                                  >
                                    إزالة صورة الـ QR
                                  </button>
                                )}
                              </div>
                              <input
                                type="text"
                                dir="ltr"
                                placeholder="أو الصق رابط صورة QR..."
                                value={
                                  selectedProject.qrImageUrl?.startsWith('data:')
                                    ? ''
                                    : selectedProject.qrImageUrl || ''
                                }
                                onChange={(e) =>
                                  updateSelectedProject((p) => ({ ...p, qrImageUrl: e.target.value }))
                                }
                                className="w-full bg-black/70 border border-purple-700/50 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400"
                              />
                            </div>
                          </div>
                        </EditableFieldCard>

                        {/* Action Button Links */}
                        <EditableFieldCard
                          id="det-project-url"
                          label="لينك زرار الموقع / الـ QR (عند الضغط عليه)"
                          badge="لينك قابل للضغط"
                          valuePreview={selectedProject.projectUrl || ''}
                          activeField={activeField}
                          onToggle={toggleField}
                          buttonLabel="تعديل اللينك"
                        >
                          <div className="mt-2 flex items-center gap-2">
                            <Link2 className="w-4 h-4 text-cyan-400 shrink-0" />
                            <input
                              type="url"
                              dir="ltr"
                              placeholder="https://..."
                              value={selectedProject.projectUrl || ''}
                              onChange={(e) =>
                                updateSelectedProject((p) => ({ ...p, projectUrl: e.target.value }))
                              }
                              className="w-full bg-black/70 border border-purple-700/50 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                            />
                          </div>
                        </EditableFieldCard>

                        <EditableFieldCard
                          id="det-support-link"
                          label={`زرار "${selectedProject.ctaButtonLabel || 'التواصل مع الدعم'}" (اللينك والنص)`}
                          badge="لينك الدعم"
                          valuePreview={selectedProject.telegramChatUrl || ''}
                          activeField={activeField}
                          onToggle={toggleField}
                          buttonLabel="تعديل اللينك"
                        >
                          <div className="mt-2 space-y-2">
                            <div>
                              <label className="block text-[10px] text-cyan-300 mb-1">
                                رابط التواصل (Telegram / WhatsApp / أي رابط)
                              </label>
                              <input
                                type="url"
                                dir="ltr"
                                placeholder="https://t.me/..."
                                value={selectedProject.telegramChatUrl || ''}
                                onChange={(e) =>
                                  updateSelectedProject((p) => ({
                                    ...p,
                                    telegramChatUrl: e.target.value,
                                  }))
                                }
                                className="w-full bg-black/70 border border-purple-700/50 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-purple-300 mb-1">
                                نص الزرار
                              </label>
                              <input
                                type="text"
                                value={selectedProject.ctaButtonLabel || 'التواصل مع الدعم'}
                                onChange={(e) =>
                                  updateSelectedProject((p) => ({
                                    ...p,
                                    ctaButtonLabel: e.target.value,
                                  }))
                                }
                                className="w-full bg-black/70 border border-purple-700/50 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400"
                              />
                            </div>
                          </div>
                        </EditableFieldCard>

                        <EditableFieldCard
                          id="det-cta-texts"
                          label="عنوان ووصف قسم التواصل أسفل الصفحة"
                          badge="صفحة التفاصيل"
                          valuePreview={
                            selectedProject.ctaTitle ||
                            `بدء التواصل المباشر حول ${selectedProject.title}`
                          }
                          activeField={activeField}
                          onToggle={toggleField}
                        >
                          <div className="mt-2 space-y-2">
                            <div>
                              <label className="block text-[10px] text-purple-300 mb-1">
                                العنوان الرئيسي أسفل الصفحة
                              </label>
                              <input
                                type="text"
                                placeholder={`بدء التواصل المباشر حول ${selectedProject.title}`}
                                value={selectedProject.ctaTitle || ''}
                                onChange={(e) =>
                                  updateSelectedProject((p) => ({ ...p, ctaTitle: e.target.value }))
                                }
                                className="w-full bg-black/70 border border-purple-700/50 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-purple-300 mb-1">
                                النص التوضيحي تحت العنوان
                              </label>
                              <input
                                type="text"
                                value={
                                  selectedProject.ctaSubtitle ||
                                  'تواصل مع فريق الدعم الفني مباشرة لتفاصيل المواصفات وبدء التنفيذ فوراً.'
                                }
                                onChange={(e) =>
                                  updateSelectedProject((p) => ({
                                    ...p,
                                    ctaSubtitle: e.target.value,
                                  }))
                                }
                                className="w-full bg-black/70 border border-purple-700/50 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400"
                              />
                            </div>
                          </div>
                        </EditableFieldCard>
                      </div>
                    </section>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-center py-16 text-purple-300/50">
                  <KeyRound className="w-12 h-12 mb-3 opacity-40" />
                  <p className="text-xs">اختر كارت من القائمة الجانبية أو أنشئ كارتاً جديداً.</p>
                </div>
              )}
            </main>
          </div>
        )}

        {/* ==================== TAB 2: PROFILE PAGE EDITOR ==================== */}
        {activeTab === 'profile' && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Sticky Profile Action Bar */}
            <div className="px-4 sm:px-6 py-3 border-b border-purple-900/35 bg-[#070211] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <img
                  src={profile.avatar}
                  alt={profile.name}
                  className="w-9 h-9 rounded-full object-cover border border-purple-500/50"
                />
                <div>
                  <div className="text-sm font-black text-white">{profile.name}</div>
                  <div className="text-[11px] text-slate-400">{profile.email}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {confirmResetProfile ? (
                  <div className="flex items-center gap-1.5 bg-red-950/50 border border-red-500/40 rounded-xl px-2.5 py-1 text-[11px]">
                    <span className="text-red-200">استعادة الافتراضي؟</span>
                    <button
                      type="button"
                      onClick={handleConfirmResetProfile}
                      className="px-2 py-0.5 rounded bg-red-600 text-white font-bold cursor-pointer"
                    >
                      نعم
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetProfile(false)}
                      className="px-2 py-0.5 rounded bg-white/10 text-slate-200 cursor-pointer"
                    >
                      لا
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmResetProfile(true)}
                    className="px-3 py-1.5 rounded-xl bg-red-950/25 border border-red-800/40 text-red-300 hover:bg-red-900/35 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>استعادة الافتراضي</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setPreviewTarget({ type: 'profile', profile })}
                  className="px-3 py-1.5 rounded-xl bg-cyan-600/20 hover:bg-cyan-600/35 border border-cyan-400/40 text-cyan-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>معاينة قبل الحفظ</span>
                </button>

                <button
                  type="button"
                  disabled={isSyncingCloud || authLoading}
                  onClick={handleSaveProfile}
                  className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 text-white text-xs font-bold shadow-[0_0_15px_rgba(168,85,247,0.45)] flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {isSyncingCloud ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  <span>{isSyncingCloud ? 'جاري النشر...' : 'حفظ ونشر البروفايل'}</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
              <input
                ref={avatarFileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  handleImageUpload(e.target.files?.[0], 'avatar');
                  e.target.value = '';
                }}
              />

              {/* Profile Header Info */}
              <section className="rounded-2xl border border-purple-500/25 bg-purple-950/15 p-4 space-y-3">
                <h3 className="text-sm font-black text-white border-b border-purple-900/35 pb-2">
                  ١. بيانات الحساب أعلى صفحة البروفايل
                </h3>

                <EditableFieldCard
                  id="prof-avatar"
                  label="صورة البروفايل (الأفاتار الدائرية)"
                  valuePreview={
                    profile.avatar.startsWith('data:') ? 'صورة مرفوعة من الجهاز' : profile.avatar
                  }
                  activeField={activeField}
                  onToggle={toggleField}
                  buttonLabel="رفع / تغيير الصورة"
                >
                  <div className="mt-2 flex flex-col sm:flex-row items-start sm:items-center gap-3">
                    <img
                      src={profile.avatar}
                      alt={profile.name}
                      className="w-16 h-16 rounded-full object-cover border-2 border-purple-500/50 shrink-0"
                    />
                    <div className="flex-1 w-full space-y-2">
                      <button
                        type="button"
                        onClick={() => avatarFileInputRef.current?.click()}
                        disabled={uploadingKey === 'avatar'}
                        className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {uploadingKey === 'avatar' ? 'جاري الرفع...' : 'رفع صورة جديدة من الجهاز'}
                        </span>
                      </button>
                      <input
                        type="text"
                        dir="ltr"
                        placeholder="أو الصق رابط الصورة هنا..."
                        value={profile.avatar.startsWith('data:') ? '' : profile.avatar}
                        onChange={(e) => {
                          setProfile((prev) => ({ ...prev, avatar: e.target.value }));
                          setHasUnsavedProfile(true);
                        }}
                        className="w-full bg-black/70 border border-purple-700/50 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400"
                      />
                    </div>
                  </div>
                </EditableFieldCard>

                <EditableFieldCard
                  id="prof-name"
                  label="الاسم (BLACK-X Admin)"
                  valuePreview={profile.name}
                  activeField={activeField}
                  onToggle={toggleField}
                >
                  <input
                    type="text"
                    value={profile.name}
                    onChange={(e) => {
                      setProfile((prev) => ({ ...prev, name: e.target.value }));
                      setHasUnsavedProfile(true);
                    }}
                    className="w-full mt-2 bg-black/70 border border-purple-700/50 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400"
                  />
                </EditableFieldCard>

                <EditableFieldCard
                  id="prof-email"
                  label="الإيميل تحت الاسم (admin@blackx.io)"
                  valuePreview={profile.email}
                  activeField={activeField}
                  onToggle={toggleField}
                >
                  <input
                    type="email"
                    dir="ltr"
                    value={profile.email}
                    onChange={(e) => {
                      setProfile((prev) => ({ ...prev, email: e.target.value }));
                      setHasUnsavedProfile(true);
                    }}
                    className="w-full mt-2 bg-black/70 border border-purple-700/50 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-400"
                  />
                </EditableFieldCard>
              </section>

              {/* 4 Social Orbital Links */}
              <section className="rounded-2xl border border-purple-500/25 bg-purple-950/15 p-4 space-y-3">
                <h3 className="text-sm font-black text-white border-b border-purple-900/35 pb-2">
                  ٢. روابط وكروت المدار الأربعة (واتساب – إنستجرام – تليجرام – فيسبوك)
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {profile.socials.map((social) => {
                    const isOpenSocial = activeSocialId === social.id;
                    return (
                      <div
                        key={social.id}
                        className={`rounded-xl border p-3.5 transition-all ${
                          isOpenSocial
                            ? 'bg-purple-950/40 border-purple-400/60'
                            : 'bg-black/45 border-purple-900/35'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <SocialBrandIcon id={social.id} size={30} />
                            <div className="min-w-0">
                              <div className="text-xs font-black text-white">{social.title}</div>
                              <div
                                className="text-[10px] font-mono text-cyan-300/80 truncate"
                                dir="ltr"
                              >
                                {social.href}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveSocialId((prev) => (prev === social.id ? null : social.id))
                            }
                            className="shrink-0 px-3 py-1.5 rounded-lg bg-purple-600/25 hover:bg-purple-600/40 border border-purple-500/40 text-purple-100 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>{isOpenSocial ? 'إغلاق' : 'تعديل اللينك'}</span>
                          </button>
                        </div>

                        {isOpenSocial && (
                          <div className="mt-3 pt-3 border-t border-purple-900/35 space-y-2.5">
                            <div>
                              <label className="block text-[10px] text-cyan-300 mb-1">
                                رابط {social.title} (URL)
                              </label>
                              <input
                                type="url"
                                dir="ltr"
                                value={social.href}
                                onChange={(e) =>
                                  handleUpdateSocial(social.id, { href: e.target.value })
                                }
                                className="w-full bg-black/75 border border-purple-700/50 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="block text-[10px] text-purple-300 mb-1">
                                  اسم المنصة
                                </label>
                                <input
                                  type="text"
                                  value={social.title}
                                  onChange={(e) =>
                                    handleUpdateSocial(social.id, { title: e.target.value })
                                  }
                                  className="w-full bg-black/75 border border-purple-700/50 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] text-purple-300 mb-1">
                                  نص زرار الكارت
                                </label>
                                <input
                                  type="text"
                                  value={social.cta}
                                  onChange={(e) =>
                                    handleUpdateSocial(social.id, { cta: e.target.value })
                                  }
                                  className="w-full bg-black/75 border border-purple-700/50 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="block text-[10px] text-purple-300 mb-1">
                                وصف الكارت
                              </label>
                              <textarea
                                rows={2}
                                value={social.subtitle}
                                onChange={(e) =>
                                  handleUpdateSocial(social.id, { subtitle: e.target.value })
                                }
                                className="w-full bg-black/75 border border-purple-700/50 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-purple-400 resize-none"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        )}
      </div>

      {/* ==================== PREVIEW BEFORE SAVE OVERLAY ==================== */}
      {previewTarget && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6 bg-black/90 backdrop-blur-md"
          dir="rtl"
        >
          <div className="relative w-full max-w-4xl max-h-[90vh] rounded-2xl border border-cyan-500/40 bg-[#080314] shadow-[0_0_50px_rgba(34,211,238,0.25)] flex flex-col overflow-hidden">
            {/* Preview Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-white/10 bg-black/40">
              <div className="flex items-center gap-2 text-cyan-200">
                <Monitor className="w-4 h-4" />
                <span className="text-sm font-black">معاينة مباشرة قبل الحفظ</span>
              </div>

              {previewTarget.type === 'project' && (
                <div className="flex items-center gap-1 rounded-xl bg-white/5 p-1 border border-white/10">
                  <button
                    type="button"
                    onClick={() => setProjectPreviewTab('front')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                      projectPreviewTab === 'front'
                        ? 'bg-purple-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>وش الكارت</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setProjectPreviewTab('back')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                      projectPreviewTab === 'back'
                        ? 'bg-purple-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <FlipHorizontal2 className="w-3.5 h-3.5" />
                    <span>ضهر الكارت</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setProjectPreviewTab('details')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                      projectPreviewTab === 'details'
                        ? 'bg-purple-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>صفحة التفاصيل</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setPreviewTarget(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Preview Content */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-8 flex items-center justify-center">
              {previewTarget.type === 'project' && projectPreviewTab === 'front' && (
                <div className="relative w-72 h-[220px] rounded-[18px] overflow-hidden border border-purple-500/40 shadow-[0_20px_50px_rgba(0,0,0,0.85)]">
                  <img
                    src={
                      previewTarget.project.cardImageUrl ||
                      DEFAULT_CARD_IMAGES[previewTarget.project.id] ||
                      FALLBACK_CARD_IMAGE
                    }
                    alt={previewTarget.project.title}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#020005]/95 via-[#020005]/50 to-transparent" />
                  <div className="absolute inset-0 bg-purple-950/20" />
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                    <div className="w-8 h-8 rounded-xl bg-black/80 border border-purple-500/40 flex items-center justify-center">
                      <ProjectIcon
                        name={previewTarget.project.cardIcon}
                        className="w-4 h-4 text-purple-200"
                      />
                    </div>
                    <span className="text-[10px] font-mono tracking-widest text-purple-300/80 bg-black/60 px-2 py-0.5 rounded-md border border-purple-900/40">
                      #{previewTarget.project.projectCode}
                    </span>
                  </div>
                  <div className="absolute bottom-3 left-3 right-3 text-right">
                    <span className="text-[10px] font-mono tracking-widest text-purple-300/70 uppercase block">
                      {previewTarget.project.titleEn}
                    </span>
                    <h3 className="text-lg font-bold text-white mt-0.5">
                      {previewTarget.project.title}
                    </h3>
                  </div>
                </div>
              )}

              {previewTarget.type === 'project' && projectPreviewTab === 'back' && (
                <div className="relative w-72 h-[220px] rounded-[18px] p-4 flex flex-col justify-between bg-gradient-to-br from-[#0c051a] via-[#05020c] to-[#020005] border border-purple-500/35 shadow-[0_20px_50px_rgba(0,0,0,0.85)] text-right">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-purple-400/80 bg-purple-950/60 px-2 py-0.5 rounded-md border border-purple-800/40">
                      CODE #{previewTarget.project.projectCode}
                    </span>
                    <div className="flex items-center gap-1.5 text-slate-400 text-[11px] font-mono">
                      <span>{previewTarget.project.titleEn}</span>
                      <div className="w-1.5 h-1.5 rounded-full bg-purple-400" />
                    </div>
                  </div>
                  <div className="my-auto py-2">
                    <h4 className="text-white font-bold text-base mb-1">
                      {previewTarget.project.title}
                    </h4>
                    <p className="text-slate-300/80 text-xs leading-relaxed line-clamp-3">
                      {previewTarget.project.tagline || previewTarget.project.description}
                    </p>
                    <div className="flex flex-wrap gap-1.5 mt-2 justify-end">
                      {(previewTarget.project.tags || []).slice(0, 3).map((t, i) => (
                        <span
                          key={i}
                          className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-purple-900/40 text-purple-200 border border-purple-700/30"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-purple-900/30">
                    <span className="text-[10px] text-purple-300/50 font-mono">قلب الكارت</span>
                    <span className="px-3 py-1 rounded-lg bg-gradient-to-r from-purple-600 to-fuchsia-600 text-white text-xs font-semibold flex items-center gap-1">
                      <span>{previewTarget.project.backCtaLabel || 'عرض التفاصيل'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              )}

              {previewTarget.type === 'project' && projectPreviewTab === 'details' && (
                <div className="w-full grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                  <div className="md:col-span-5 flex flex-col items-center gap-3">
                    {previewTarget.project.qrImageUrl ? (
                      <img
                        src={previewTarget.project.qrImageUrl}
                        alt={previewTarget.project.title}
                        className="w-56 h-56 object-contain rounded-2xl bg-black/50 border border-purple-500/30 p-2"
                      />
                    ) : (
                      <div className="w-56 h-56 rounded-2xl border border-purple-500/40 bg-[#0d041d] flex flex-col items-center justify-center p-4 text-center">
                        <Sparkles className="w-8 h-8 text-purple-300 mb-2" />
                        <div className="text-sm font-bold text-white">
                          {previewTarget.project.title}
                        </div>
                        <div className="text-[11px] font-mono text-purple-300/70">
                          {previewTarget.project.titleEn}
                        </div>
                      </div>
                    )}
                    <div className="text-[11px] text-cyan-300 font-mono break-all text-center" dir="ltr">
                      {previewTarget.project.projectUrl}
                    </div>
                  </div>

                  <div className="md:col-span-7 space-y-4 text-right">
                    <div className="flex flex-wrap gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-900/60 border border-purple-400/40 text-purple-200">
                        {previewTarget.project.categoryLabel}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-white/5 border border-purple-500/30 text-purple-300">
                        {previewTarget.project.year}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono text-purple-300/80">
                        {previewTarget.project.client}
                      </span>
                    </div>

                    <div>
                      <h2 className="text-2xl font-black text-white">
                        {previewTarget.project.title}
                      </h2>
                      <div className="text-xs text-purple-300 mt-1">
                        {previewTarget.project.titleEn} • {previewTarget.project.tagline}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-purple-950/35 border border-purple-500/30 space-y-2">
                      <div className="text-xs font-bold text-purple-200">
                        {previewTarget.project.overviewHeading || 'نبذة شاملة عن النظام'}
                      </div>
                      <p className="text-xs text-purple-100/90 leading-relaxed">
                        {previewTarget.project.fullOverview}
                      </p>
                      <p className="text-[11px] text-purple-200/75 leading-relaxed">
                        {previewTarget.project.description}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="text-xs font-bold text-purple-300">
                        {previewTarget.project.featuresHeading || 'أبرز المزايا والخصائص التقنية'}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(previewTarget.project.features || []).map((f, i) => (
                          <div
                            key={i}
                            className="p-2.5 rounded-xl bg-purple-950/40 border border-purple-500/25"
                          >
                            <div className="flex items-center gap-1.5 text-xs font-bold text-white mb-1">
                              <ProjectIcon name={f.iconName} className="w-3.5 h-3.5 text-purple-300" />
                              <span>{f.title}</span>
                            </div>
                            <p className="text-[11px] text-purple-200/75">{f.description}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-cyan-950/25 border border-cyan-500/30 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-white">
                          {previewTarget.project.ctaTitle ||
                            `بدء التواصل المباشر حول ${previewTarget.project.title}`}
                        </div>
                        <div className="text-[10px] text-cyan-200/70">
                          {previewTarget.project.ctaSubtitle ||
                            'تواصل مع فريق الدعم الفني مباشرة لتفاصيل المواصفات وبدء التنفيذ فوراً.'}
                        </div>
                      </div>
                      <span className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#229ED9] to-purple-600 text-white text-xs font-bold flex items-center gap-1.5">
                        <Send className="w-3.5 h-3.5" />
                        <span>{previewTarget.project.ctaButtonLabel || 'التواصل مع الدعم'}</span>
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {previewTarget.type === 'profile' && (
                <div className="w-full space-y-6">
                  <div className="flex items-center justify-end gap-3 pb-4 border-b border-white/10">
                    <div className="text-right">
                      <div className="text-lg font-black text-white">
                        {previewTarget.profile.name}
                      </div>
                      <div className="text-xs text-white/60">{previewTarget.profile.email}</div>
                    </div>
                    <img
                      src={previewTarget.profile.avatar}
                      alt={previewTarget.profile.name}
                      className="w-14 h-14 rounded-full object-cover border-2 border-purple-500/50"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {previewTarget.profile.socials.map((s) => (
                      <div
                        key={s.id}
                        className="rounded-2xl p-4 bg-white/[0.06] border border-white/15 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-white">{s.title}</span>
                          <SocialBrandIcon id={s.id} size={28} />
                        </div>
                        <p className="text-xs text-white/60">{s.subtitle}</p>
                        <div className="flex items-center justify-between rounded-xl px-3 py-2 bg-white/10 border border-white/15 text-xs text-white font-semibold">
                          <span>{s.cta}</span>
                          <span className="text-[10px] font-mono text-cyan-300 truncate max-w-[140px]" dir="ltr">
                            {s.href}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Preview Footer Actions */}
            <div className="px-5 py-3 border-t border-white/10 bg-black/40 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setPreviewTarget(null)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold cursor-pointer"
              >
                رجوع للتعديل
              </button>
              <button
                type="button"
                disabled={isSyncingCloud || authLoading}
                onClick={async () => {
                  if (previewTarget.type === 'project') await handleSaveProjects();
                  else await handleSaveProfile();
                  setPreviewTarget(null);
                }}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-fuchsia-600 hover:from-purple-500 hover:to-fuchsia-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isSyncingCloud ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>{isSyncingCloud ? 'جاري النشر...' : 'تأكيد وحفظ ونشر الآن'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
