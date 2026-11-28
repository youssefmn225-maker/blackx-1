import React from 'react';
import {
  MessageCircle,
  Swords,
  Clapperboard,
  ShoppingCart,
  Utensils,
  Database,
  Brain,
  KeyRound,
  Sparkles,
  Package,
  ClipboardList,
  Palette,
  Share2,
  ShieldCheck,
  Trophy,
  Cpu,
  Gamepad2,
  Film,
  Headphones,
  CreditCard,
  Zap,
  Type,
  Monitor,
  Globe,
  Search,
  Workflow,
  Fingerprint,
  Receipt,
  Key,
  Layers,
} from 'lucide-react';

export const ICON_OPTIONS: { value: string; label: string }[] = [
  { value: 'MessageCircle', label: 'محادثة' },
  { value: 'Swords', label: 'تحديات' },
  { value: 'Clapperboard', label: 'سينما' },
  { value: 'ShoppingCart', label: 'متجر' },
  { value: 'Utensils', label: 'مطعم' },
  { value: 'Database', label: 'بيانات' },
  { value: 'Brain', label: 'ذكاء اصطناعي' },
  { value: 'KeyRound', label: 'مفتاح / بوابة' },
  { value: 'Globe', label: 'موقع ويب' },
  { value: 'ShieldCheck', label: 'حماية' },
  { value: 'Package', label: 'منتجات' },
  { value: 'Palette', label: 'تصميم' },
  { value: 'ClipboardList', label: 'طلبات' },
  { value: 'Share2', label: 'تواصل' },
  { value: 'Trophy', label: 'بطولة' },
  { value: 'Cpu', label: 'نظام تقني' },
  { value: 'Gamepad2', label: 'ألعاب' },
  { value: 'Film', label: 'فيديو' },
  { value: 'Headphones', label: 'دعم صوتي' },
  { value: 'CreditCard', label: 'دفع إلكتروني' },
  { value: 'Zap', label: 'سرعة' },
  { value: 'Monitor', label: 'شاشة' },
  { value: 'Search', label: 'بحث' },
  { value: 'Workflow', label: 'أتمتة' },
  { value: 'Fingerprint', label: 'بصمة' },
  { value: 'Receipt', label: 'فواتير' },
  { value: 'Layers', label: 'طبقات' },
  { value: 'Sparkles', label: 'مميز' },
];

export const DEFAULT_CARD_ICON_BY_ID: Record<string, string> = {
  'contact-hub': 'MessageCircle',
  'active-challenges': 'Swords',
  'world-games': 'Clapperboard',
  'nexus-payment': 'ShoppingCart',
  'restaurant-system': 'Utensils',
  'data-nebula': 'Database',
  'ai-neural-core': 'Brain',
  'member-portal': 'KeyRound',
};

export const DEFAULT_CARD_ICON_BY_INDEX = [
  'MessageCircle',
  'Swords',
  'Clapperboard',
  'ShoppingCart',
  'Utensils',
  'Database',
  'Brain',
  'KeyRound',
];

export const ProjectIcon: React.FC<{ name?: string; className?: string }> = ({
  name,
  className = 'w-4 h-4',
}) => {
  switch (name) {
    case 'Package':
      return <Package className={className} />;
    case 'ClipboardList':
      return <ClipboardList className={className} />;
    case 'Palette':
      return <Palette className={className} />;
    case 'MessageCircle':
      return <MessageCircle className={className} />;
    case 'Share2':
      return <Share2 className={className} />;
    case 'ShieldCheck':
      return <ShieldCheck className={className} />;
    case 'Swords':
      return <Swords className={className} />;
    case 'Trophy':
      return <Trophy className={className} />;
    case 'Cpu':
      return <Cpu className={className} />;
    case 'Gamepad2':
      return <Gamepad2 className={className} />;
    case 'Clapperboard':
      return <Clapperboard className={className} />;
    case 'Film':
      return <Film className={className} />;
    case 'Headphones':
      return <Headphones className={className} />;
    case 'CreditCard':
      return <CreditCard className={className} />;
    case 'Zap':
      return <Zap className={className} />;
    case 'Type':
      return <Type className={className} />;
    case 'Monitor':
      return <Monitor className={className} />;
    case 'Globe':
      return <Globe className={className} />;
    case 'Database':
      return <Database className={className} />;
    case 'Brain':
      return <Brain className={className} />;
    case 'Search':
      return <Search className={className} />;
    case 'Workflow':
      return <Workflow className={className} />;
    case 'Fingerprint':
      return <Fingerprint className={className} />;
    case 'Receipt':
      return <Receipt className={className} />;
    case 'Key':
      return <Key className={className} />;
    case 'KeyRound':
      return <KeyRound className={className} />;
    case 'Utensils':
      return <Utensils className={className} />;
    case 'Layers':
      return <Layers className={className} />;
    default:
      return <Sparkles className={className} />;
  }
};
