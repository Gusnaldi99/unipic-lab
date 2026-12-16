'use client';

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  FileText,
  BookOpen,
  Sparkles,
  CheckCircle2,
  Copy,
  Check,
  PlusCircle,
  AlertTriangle,
  Flame,
  ArrowRight,
  ShieldCheck,
  TrendingUp,
  Clock,
  Layers,
  Search,
  Eye,
  Table,
  VolumeX,
  Download,
  ChevronDown,
  ChevronUp,
  Info,
  Target,
  Activity,
  RotateCcw,
  Printer,
  KeyRound,
  FolderCheck,
  ExternalLink,
  X,
} from 'lucide-react';
import {
  HOOK_CATEGORIES,
  SCRIPT_BEATS_GUIDE,
  HOOK_RUBRIC_DIMENSIONS,
  ANTI_PATTERNS,
  QC_CHECKLIST,
  SOP_CHAPTERS,
  BRAND_SOP_PROFILES,
  BrandSopProfile,
  ScriptPreset,
  calculateScriptPacing,
  scanAntiPatterns,
  checkTripleMention,
  STANDARD_DURATION_CHOICES,
  HOOK_VISUAL_CHOICES,
  HOOK_EMOTION_CHOICES,
  BRIDGE_VISUAL_CHOICES,
  BRIDGE_EMOTION_CHOICES,
  BODY_VISUAL_CHOICES,
  BODY_EMOTION_CHOICES,
  CTA_VISUAL_CHOICES,
  CTA_EMOTION_CHOICES,
  getBrandFieldChoices,
  getHookPrimaryChoices,
  getCtaAudioChoices,
} from '@/data/scriptSopData';
import { FULL_SOP_DOCUMENT_TEXT } from '@/data/sopContentGuide';
import { BrandProfile, ContentCardItem } from '@/types/dashboard';

type ChoiceOption =
  | string
  | {
      value: string;
      label: string;
      description?: string;
      badge?: string;
    };

interface MultipleChoiceSelectorProps {
  options: ChoiceOption[];
  selectedValue: string;
  onSelect: (val: string) => void;
  layout?: 'pills' | 'stack';
  variant?: 'dropdown' | 'text';
  triggerLabel?: string;
  placeholder?: string;
  sheetTitle?: string;
  align?: 'left' | 'right';
  allowAiAuto?: boolean;
}

const MultipleChoiceSelector: React.FC<MultipleChoiceSelectorProps> = ({
  options,
  selectedValue,
  onSelect,
  variant = 'dropdown',
  triggerLabel,
  placeholder = 'Pilih opsi',
  sheetTitle = 'Pilih Opsi',
  align,
  allowAiAuto,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const showAiAutoOption = allowAiAuto ?? variant === 'text';

  const normalizedOptions = useMemo(() => {
    const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
    const mapped = (options || []).map((opt, idx) =>
      typeof opt === 'string'
        ? {
            value: opt,
            label: opt,
            description: undefined,
            badge: letters[idx] || `${idx + 1}`,
          }
        : {
            value: opt.value,
            label: opt.label,
            description: opt.description,
            badge: opt.badge || letters[idx] || `${idx + 1}`,
          }
    );
    if (!showAiAutoOption) return mapped;
    return [
      {
        value: '',
        label:
          variant === 'dropdown'
            ? 'Otomatis oleh AI (Sesuai isi brief)'
            : 'Serahkan ke AI (Kosongkan kolom ini)',
        description: 'Biarkan Gemini menentukan pilihan paling cocok sesuai profil klien dan SOP',
        badge: 'AI',
      },
      ...mapped,
    ];
  }, [options, showAiAutoOption]);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const items = listRef.current?.querySelectorAll<HTMLButtonElement>('button[role="option"]');
        if (!items || items.length === 0) return;
        e.preventDefault();
        const currentIndex = Array.from(items).findIndex((el) => el === document.activeElement);
        const nextIndex =
          e.key === 'ArrowDown'
            ? (currentIndex + 1 + items.length) % items.length
            : (currentIndex - 1 + items.length) % items.length;
        items[nextIndex]?.focus();
      }
    };

    const handlePointerDown = (e: MouseEvent) => {
      if (!isMobile && rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);

    // Kunci scroll halaman latar saat Bottom Sheet mobile terbuka.
    const prevOverflow = document.body.style.overflow;
    if (isMobile) {
      document.body.style.overflow = 'hidden';
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
      if (isMobile) {
        document.body.style.overflow = prevOverflow;
      }
    };
  }, [isOpen, isMobile]);

  if (normalizedOptions.length === 0) return null;

  const selectedOption = normalizedOptions.find(
    (opt) => opt.value.trim().toLowerCase() === selectedValue.trim().toLowerCase()
  );
  const resolvedAlign = align ?? (variant === 'text' ? 'right' : 'left');
  const displayText =
    variant === 'text'
      ? `${triggerLabel || 'Pilih opsi'} (${normalizedOptions.length})`
      : selectedOption?.label || selectedValue.trim() || triggerLabel || placeholder;
  const isPlaceholder = variant === 'dropdown' && !selectedOption && !selectedValue.trim();

  const handleChoose = (val: string) => {
    onSelect(val);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const renderOptionButtons = () =>
    normalizedOptions.map((opt, idx) => {
      const isSelected = opt.value.trim().toLowerCase() === selectedValue.trim().toLowerCase();
      return (
        <button
          key={`${opt.value}-${idx}`}
          type="button"
          role="option"
          aria-selected={isSelected}
          className={`choice-option-item ${isSelected ? 'is-selected' : ''}`}
          onClick={() => handleChoose(opt.value)}
        >
          <span className="choice-option-badge" aria-hidden="true">
            {isSelected ? <Check size={12} strokeWidth={3} /> : opt.badge}
          </span>
          <span className="choice-option-content">
            <span>{opt.label}</span>
            {opt.description && <span className="choice-option-sub">{opt.description}</span>}
          </span>
        </button>
      );
    });

  return (
    <div
      ref={rootRef}
      className={`choice-selector-root ${variant === 'dropdown' ? 'is-block' : ''}`}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`choice-trigger-btn ${
          variant === 'text' ? 'choice-trigger-text' : 'choice-trigger-dropdown'
        } ${isOpen ? 'is-open' : ''}`}
      >
        <span className={`choice-trigger-label ${isPlaceholder ? 'is-placeholder' : ''}`}>
          {displayText}
        </span>
        <ChevronDown size={16} className="choice-trigger-chevron" aria-hidden="true" />
      </button>

      {isOpen && !isMobile && (
        <div
          className={`choice-popover ${resolvedAlign === 'right' ? 'align-right' : ''} ${
            variant === 'dropdown' ? 'is-full-width' : ''
          }`}
          role="listbox"
          aria-label={sheetTitle}
        >
          <div className="choice-popover-header">
            <span>{sheetTitle}</span>
            <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
              {normalizedOptions.length} opsi
            </span>
          </div>
          <div ref={listRef} className="choice-options-list">
            {renderOptionButtons()}
          </div>
        </div>
      )}

      {isOpen &&
        isMobile &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="choice-sheet-backdrop"
            role="presentation"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setIsOpen(false);
                triggerRef.current?.focus();
              }
            }}
          >
            <div
              className="choice-sheet-panel"
              role="dialog"
              aria-modal="true"
              aria-label={sheetTitle}
            >
              <div className="choice-sheet-handle" aria-hidden="true" />
              <div className="choice-sheet-header">
                <h4 className="choice-sheet-title">{sheetTitle}</h4>
                <button
                  type="button"
                  className="choice-sheet-close"
                  aria-label="Tutup pilihan"
                  onClick={() => {
                    setIsOpen(false);
                    triggerRef.current?.focus();
                  }}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
              <div ref={listRef} className="choice-sheet-body" role="listbox" aria-label={sheetTitle}>
                {renderOptionButtons()}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};


interface AiStructuredBeat {
  duration: string;
  visual: string;
  audio: string;
  emotion: string;
}

interface AiStructuredSop {
  topicTitle: string;
  pillar?: string;
  objective?: 'awareness' | 'engagement' | 'conversion';
  keyword: string;
  targetDuration: string;
  pacingNote: string;
  hooks: {
    optionA: string;
    optionB: string;
    optionC: string;
    retentionReason: string;
  };
  scriptTable: {
    hook: AiStructuredBeat;
    bridge: AiStructuredBeat;
    body: AiStructuredBeat;
    cta: AiStructuredBeat;
  };
  qcEvaluations: {
    code: string;
    label: string;
    passed: boolean;
    note: string;
  }[];
  kpiRows: {
    component: string;
    detail: string;
    note: string;
  }[];
  distributionPlan: {
    level1: string;
    level2: string;
    level3: string;
    coverThumbnailText: string;
    pinnedCommentText: string;
  };
  captions: {
    optionA: string;
    optionB: string;
  };
  approvalSheet: {
    statusSummary: string;
    revisionRule: string;
    productionNotes: string[];
  };
}

interface ScriptDraftSnapshot {
  title: string;
  pillar: string;
  targetAudience: string;
  objective: 'awareness' | 'conversion' | 'engagement';
  targetDuration: string;
  targetKeyword: string;
  selectedHookType: string;
  hookPrimary: string;
  hookAlt1: string;
  hookAlt2: string;
  hookVisualText: string;
  hookEmotion: string;
  bridgeVisualText: string;
  bridgeAudio: string;
  bridgeEmotion: string;
  bodyVisualText: string;
  bodyAudio: string;
  bodyEmotion: string;
  ctaVisualText: string;
  ctaAudio: string;
  ctaEmotion: string;
  aiBriefNotes: string;
  aiGeneratedOutput: string;
  aiStructuredSop?: AiStructuredSop | null;
  aiUsedModel: string;
  outputSourceMode: 'local' | 'ai';
}

interface ScriptBuilderProps {
  currentBrand: BrandProfile;
  brands: BrandProfile[];
  savedCards?: ContentCardItem[];
  onSelectBrand?: (brandId: string) => void;
  onCreateCard?: (newCard: ContentCardItem) => void;
  onUpdateCard?: (updatedCard: ContentCardItem) => void;
  onOpenCardDetail?: (card: ContentCardItem) => void;
  onNavigateToCalendar?: () => void;
}

const FREE_KEY_STORAGE = 'unipic_gemini_free_key_v1';
const SCRIPT_DRAFTS_STORAGE = 'unipic_script_drafts_v1';

const DEFAULT_FALLBACK_PILLARS = [
  'Edukasi & Tips',
  'Problem Solving',
  'Social Proof & Case Study',
  'Behind The Scenes',
  'Promosi & Penawaran',
];

const PROMO_SIGNAL_RE =
  /\b(promo|promosi|sales|diskon|potongan|membership|penawaran|booking|bundling|event|harga|hemat|murah|paket|voucher|cashback|slot|kuota|daftar|join|beli|order|trial|gratis|penjualan)\b|\b\d+\s?(rb|ribu|jt|juta|k|%)\b/i;

function normalizeBrandText(value?: string): string {
  return (value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function extractSocialHandle(value?: string): string {
  if (!value) return '';
  const cleaned = value
    .trim()
    .replace(/^https?:\/\/(www\.)?[^/]+\//i, '')
    .replace(/[?#].*$/, '')
    .replace(/^@+/, '')
    .replace(/\/+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '');
  return cleaned;
}

function inferContentPillar(
  availablePillars: string[],
  signalText: string,
  isPromo: boolean
): string {
  const pillars = availablePillars.length > 0 ? availablePillars : DEFAULT_FALLBACK_PILLARS;
  if (isPromo) {
    const promoPillar = pillars.find((p) =>
      /promo|sales|membership|penawaran|bundling|booking|paket|produk/i.test(p)
    );
    return promoPillar || 'Promosi & Penawaran';
  }
  const normalizedSignal = normalizeBrandText(signalText);
  if (normalizedSignal) {
    const matched = pillars.find((p) =>
      normalizeBrandText(p)
        .split(' ')
        .some((word) => word.length >= 4 && normalizedSignal.includes(word))
    );
    if (matched) return matched;
  }
  return pillars[0];
}

function readDraftSnapshot(cardId: string): ScriptDraftSnapshot | null {
  try {
    const raw = localStorage.getItem(SCRIPT_DRAFTS_STORAGE);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, ScriptDraftSnapshot>;
    return map?.[cardId] || null;
  } catch {
    return null;
  }
}

function writeDraftSnapshot(cardId: string, snapshot: ScriptDraftSnapshot): void {
  try {
    const raw = localStorage.getItem(SCRIPT_DRAFTS_STORAGE);
    const map = raw ? (JSON.parse(raw) as Record<string, ScriptDraftSnapshot>) : {};
    map[cardId] = snapshot;
    localStorage.setItem(SCRIPT_DRAFTS_STORAGE, JSON.stringify(map));
  } catch {
    // Abaikan jika kapasitas localStorage penuh.
  }
}

export const ScriptBuilder: React.FC<ScriptBuilderProps> = ({
  currentBrand,
  brands,
  savedCards = [],
  onSelectBrand,
  onCreateCard,
  onUpdateCard,
  onOpenCardDetail,
  onNavigateToCalendar,
}) => {
  // Navigation State
  const [activeTab, setActiveTab] = useState<'builder' | 'handbook' | 'rubric' | 'kpi'>('builder');
  const [editorViewMode, setEditorViewMode] = useState<'form' | 'table' | 'muted'>('form');
  const [showBrandGuidelines, setShowBrandGuidelines] = useState(false);

  // Search & Filter State
  const [selectedHookType, setSelectedHookType] = useState<string>('pain-point');
  const [searchHookQuery, setSearchHookQuery] = useState<string>('');
  const [copiedScript, setCopiedScript] = useState<boolean>(false);
  const [copiedTable, setCopiedTable] = useState<boolean>(false);
  const [copiedPrompt, setCopiedPrompt] = useState<boolean>(false);
  const [copiedFullSop, setCopiedFullSop] = useState<boolean>(false);
  const [copiedCaptionKey, setCopiedCaptionKey] = useState<string>('');
  const [copiedSavedCardId, setCopiedSavedCardId] = useState<string>('');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string>('');
  const [saveErrorMsg, setSaveErrorMsg] = useState<string>('');

  const [outputSourceMode, setOutputSourceMode] = useState<'local' | 'ai'>('local');
  const [activeSopSectionFilter, setActiveSopSectionFilter] = useState<number>(0);
  const [serverHasGeminiKey, setServerHasGeminiKey] = useState<boolean>(false);
  const [localGeminiKey, setLocalGeminiKey] = useState<string>('');
  const [draftKeyInput, setDraftKeyInput] = useState<string>('');
  const [showKeyDrawer, setShowKeyDrawer] = useState<boolean>(false);
  const [keySavedNotice, setKeySavedNotice] = useState<string>('');
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string>('');
  const [aiGeneratedOutput, setAiGeneratedOutput] = useState<string>('');
  const [aiStructuredSop, setAiStructuredSop] = useState<AiStructuredSop | null>(null);
  const [aiUsedModel, setAiUsedModel] = useState<string>('');
  const [aiGeneratedAt, setAiGeneratedAt] = useState<string>('');
  const [aiBriefNotes, setAiBriefNotes] = useState<string>('');
  const [fullAiModeNotice, setFullAiModeNotice] = useState<string>('');
  const [isScriptGenerated, setIsScriptGenerated] = useState<boolean>(false);
  const [generatedSourceLabel, setGeneratedSourceLabel] = useState<string>('');
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [recalledNotice, setRecalledNotice] = useState<string>('');

  // Brand Context Discovery (cocokkan ID, nama yang dinormalisasi tanpa tanda baca, atau handle IG)
  const activeBrandProfile: BrandSopProfile | undefined = useMemo(() => {
    if (!currentBrand?.id && !currentBrand?.name) return undefined;
    if (currentBrand.id && BRAND_SOP_PROFILES[currentBrand.id]) {
      return BRAND_SOP_PROFILES[currentBrand.id];
    }
    const normCurrentName = normalizeBrandText(currentBrand.name);
    const currentHandle = extractSocialHandle(currentBrand.socialUrl);
    return Object.values(BRAND_SOP_PROFILES).find((b) => {
      const normProfileName = normalizeBrandText(b.brandName);
      const profileHandle = extractSocialHandle(b.handle);
      const nameMatch =
        Boolean(normCurrentName) &&
        (normProfileName === normCurrentName ||
          normProfileName.includes(normCurrentName) ||
          normCurrentName.includes(normProfileName));
      const handleMatch =
        Boolean(currentHandle) && Boolean(profileHandle) && currentHandle === profileHandle;
      return nameMatch || handleMatch;
    });
  }, [currentBrand]);

  const availablePillars = useMemo(
    () => activeBrandProfile?.pillars || DEFAULT_FALLBACK_PILLARS,
    [activeBrandProfile]
  );

  // Pilihan Ganda Relevan Klien & Format (Multiple Choice Recommendations)
  const brandChoices = useMemo(() => {
    return getBrandFieldChoices(activeBrandProfile?.id || currentBrand?.id || '');
  }, [activeBrandProfile?.id, currentBrand?.id]);

  // Content Brief Form State
  const [title, setTitle] = useState('');
  const [pillar, setPillar] = useState('');
  const [pillarTouched, setPillarTouched] = useState(false);
  const [targetAudience, setTargetAudience] = useState('');
  const [objective, setObjective] = useState<'awareness' | 'conversion' | 'engagement'>('awareness');
  const [objectiveTouched, setObjectiveTouched] = useState(false);
  const [targetDuration, setTargetDuration] = useState('15–35 detik (Sweet spot)');
  const [targetKeyword, setTargetKeyword] = useState('');

  // 1. Hook (0–3s)
  const [hookPrimary, setHookPrimary] = useState('');
  const [hookAlt1, setHookAlt1] = useState('');
  const [hookAlt2, setHookAlt2] = useState('');
  const [hookVisualText, setHookVisualText] = useState('');
  const [hookEmotion, setHookEmotion] = useState('Tegas, menusuk masalah');

  // 2. Bridge (3–8s)
  const [bridgeVisualText, setBridgeVisualText] = useState('Talent menunjuk layar + transisi SFX whoosh');
  const [bridgeAudio, setBridgeAudio] = useState('');
  const [bridgeEmotion, setBridgeEmotion] = useState('Misterius, menahan jawaban');

  // 3. Body (8–50s)
  const [bodyVisualText, setBodyVisualText] = useState('B-roll footage pendukung + teks poin 1-2-3 muncul tiap 3 detik');
  const [bodyAudio, setBodyAudio] = useState('');
  const [bodyEmotion, setBodyEmotion] = useState('Edukatif, santai namun berbobot');

  // 4. CTA & Loop (50–60s)
  const [ctaVisualText, setCtaVisualText] = useState('Talent menunjuk tombol CTA + animasi loop ke frame 1');
  const [ctaAudio, setCtaAudio] = useState('');
  const [ctaEmotion, setCtaEmotion] = useState('Persuasif, personal');

  // Interactive QC Checklist
  const [checkedQc, setCheckedQc] = useState<Record<string, boolean>>({});

  // Rubric Interactive Scores (0, 1, 2)
  const [rubricScores, setRubricScores] = useState<Record<string, number>>({
    gap: 1,
    specificity: 1,
    truth: 2,
    fit: 2,
    voice: 1,
    pull: 2,
  });

  // Saat brand berganti, reset status generate dan draf aktif agar tidak salah simpan lintas klien.
  useEffect(() => {
    setIsScriptGenerated(false);
    setGeneratedSourceLabel('');
    setAiGeneratedOutput('');
    setAiStructuredSop(null);
    setAiGeneratedAt('');
    setEditingCardId(null);
    setRecalledNotice('');
    setOutputSourceMode('local');
    setPillar('');
    setPillarTouched(false);
    setObjective('awareness');
    setObjectiveTouched(false);
  }, [currentBrand?.id]);

  // Saat brand berganti, otomatis sesuaikan target audiens jika form masih kosong
  useEffect(() => {
    if (activeBrandProfile) {
      if (!targetAudience) {
        setTargetAudience(activeBrandProfile.targetAudience);
      }
    }
  }, [activeBrandProfile]);

  useEffect(() => {
    try {
      const storedKey = localStorage.getItem(FREE_KEY_STORAGE) || '';
      if (storedKey) {
        setLocalGeminiKey(storedKey);
        setDraftKeyInput(storedKey);
      }
    } catch {
      // Abaikan jika browser membatasi akses localStorage.
    }

    fetch('/api/generate-script')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.configured === 'boolean') {
          setServerHasGeminiKey(data.configured);
        }
      })
      .catch(() => {});
  }, []);

  // Hook meta info
  const activeHookMeta = useMemo(() => {
    return HOOK_CATEGORIES.find((h) => h.id === selectedHookType) || HOOK_CATEGORIES[0];
  }, [selectedHookType]);

  // Pilihan Ganda Hook Utama & CTA Audio Relevan
  const hookPrimaryChoices = useMemo(() => {
    return getHookPrimaryChoices(currentBrand?.id || '', selectedHookType);
  }, [currentBrand?.id, selectedHookType]);

  const ctaAudioChoices = useMemo(() => {
    return getCtaAudioChoices(currentBrand?.id || '', objective);
  }, [currentBrand?.id, objective]);

  // Filtered hooks in handbook tab
  const filteredHooks = useMemo(() => {
    if (!searchHookQuery.trim()) return HOOK_CATEGORIES;
    const q = searchHookQuery.toLowerCase();
    return HOOK_CATEGORIES.filter(
      (h) =>
        h.title.toLowerCase().includes(q) ||
        h.tagline.toLowerCase().includes(q) ||
        h.formula.toLowerCase().includes(q) ||
        h.suitableFor.some((s) => s.toLowerCase().includes(q))
    );
  }, [searchHookQuery]);

  // Combined Spoken Script Text for Word Count & Pacing
  const combinedSpokenText = useMemo(() => {
    return `${hookPrimary} ${bridgeAudio} ${bodyAudio} ${ctaAudio}`.trim();
  }, [hookPrimary, bridgeAudio, bodyAudio, ctaAudio]);

  const pacingInfo = useMemo(() => {
    return calculateScriptPacing(combinedSpokenText);
  }, [combinedSpokenText]);

  // Combined Screen Text for Muted & SEO checks
  const combinedScreenText = useMemo(() => {
    return `${hookVisualText} ${bridgeVisualText} ${bodyVisualText} ${ctaVisualText}`.trim();
  }, [hookVisualText, bridgeVisualText, bodyVisualText, ctaVisualText]);

  // Anti-Pattern Scanner on Hook
  const antiPatternResult = useMemo(() => {
    return scanAntiPatterns(hookPrimary);
  }, [hookPrimary]);

  // Triple Mention SEO Checker
  const seoCheck = useMemo(() => {
    return checkTripleMention(targetKeyword, combinedSpokenText, combinedScreenText, ctaAudio);
  }, [targetKeyword, combinedSpokenText, combinedScreenText, ctaAudio]);

  // QC Stats
  const qcTotal = QC_CHECKLIST.length;
  const qcPassedCount = Object.values(checkedQc).filter(Boolean).length;
  const qcPercentage = Math.round((qcPassedCount / qcTotal) * 100);

  const handleToggleQc = (id: string) => {
    setCheckedQc((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleCheckAllQc = () => {
    const allChecked: Record<string, boolean> = {};
    QC_CHECKLIST.forEach((item) => {
      allChecked[item.id] = true;
    });
    setCheckedQc(allChecked);
  };

  const handleResetQc = () => {
    setCheckedQc({});
  };

  // Rubric Gatekeeper evaluation
  const truthScore = rubricScores['truth'] ?? 0;
  const pullScore = rubricScores['pull'] ?? 0;
  const totalRubricScore = Object.values(rubricScores).reduce((a, b) => a + b, 0);
  const isRubricPass = truthScore > 0 && pullScore > 0 && totalRubricScore >= 8;

  // Load Preset Blueprint into Form
  const handleLoadPreset = (preset: ScriptPreset) => {
    setTitle(preset.title);
    setPillar(preset.pillar);
    setPillarTouched(true);
    setObjective(preset.objective);
    setObjectiveTouched(true);
    setSelectedHookType(preset.hookTypeId);
    setTargetDuration(preset.targetDuration);
    setTargetAudience(preset.targetAudience);
    setTargetKeyword(preset.targetKeyword || '');

    setHookPrimary(preset.hookAudio);
    setHookVisualText(preset.hookVisual);
    setHookEmotion(preset.hookEmotion);
    setHookAlt1(preset.hookAlt1);
    setHookAlt2(preset.hookAlt2);

    setBridgeAudio(preset.bridgeAudio);
    setBridgeVisualText(preset.bridgeVisual);
    setBridgeEmotion(preset.bridgeEmotion);

    setBodyAudio(preset.bodyAudio);
    setBodyVisualText(preset.bodyVisual);
    setBodyEmotion(preset.bodyEmotion);

    setCtaAudio(preset.ctaAudio);
    setCtaVisualText(preset.ctaVisual);
    setCtaEmotion(preset.ctaEmotion);

    // Otomatis centang QC dasar
    handleCheckAllQc();
  };

  // Generate Standard Text Script
  const generateFormattedScript = () => {
    return `=== SKRIP KONTEN VIDEO PENDEK (SOP v2.0) ===
Klien: ${currentBrand?.name || 'Umum'} (${activeBrandProfile?.handle || ''})
Judul: ${title || 'Untitled Script'}
Pilar: ${pillar || 'Edukasi'} | Tujuan: ${objective.toUpperCase()} | Durasi Target: ${targetDuration}
SEO Keyword: ${targetKeyword || '-'}
Jenis Hook: ${activeHookMeta.title} (${activeHookMeta.number})
Estimasi Pacing: ±${pacingInfo.totalWords} kata (~${pacingInfo.estimatedSeconds} detik)

[1. HOOK (0–3 detik)]
• Visual & Teks Layar (Muted-First): ${hookVisualText || activeHookMeta.tagline}
• Audio / Lisan: "${hookPrimary || activeHookMeta.examples[0]}"
• Cadangan A/B: ${hookAlt1 ? `[Cadangan 1] ${hookAlt1}` : '-'} ${hookAlt2 ? `| [Cadangan 2] ${hookAlt2}` : ''}
• Emosi Target: ${hookEmotion}

[2. BRIDGE (3–8 detik)]
• Visual & Teks Layar: ${bridgeVisualText}
• Audio / Lisan: "${bridgeAudio || '...kuncinya ada di satu langkah ini.'}"
• Emosi Target: ${bridgeEmotion}

[3. BODY (8–50 detik)]
• Visual & Teks Layar: ${bodyVisualText}
• Audio / Lisan:
${bodyAudio || 'Poin 1: ...\nPoin 2: ...\nPoin 3: ...'}
• Emosi Target: ${bodyEmotion}

[4. CTA & LOOP (50–60 detik)]
• Visual & Loop Ending: ${ctaVisualText}
• Audio / Lisan: "${ctaAudio || 'Follow untuk kelanjutan tips praktis berikutnya!'}"
• Emosi Target: ${ctaEmotion}

[QC Mandiri Penulis: ${qcPassedCount}/${qcTotal} poin lolos (${qcPercentage}%)]
Status: Siap Review Creative Director (SLA: Maks. 1 Hari Kerja)
`;
  };

  // Generate Markdown Table format (BAB 3.2)
  const generateMarkdownTable = () => {
    return `### Naskah Konten: ${title || 'Untitled'}
**Klien:** ${currentBrand?.name || 'Umum'} | **Pilar:** ${pillar} | **Durasi:** ${targetDuration}

| Bagian | Durasi | Visual & Teks Layar | Audio / Dialog / VO | Catatan Emosi |
|---|---|---|---|---|
| **1. HOOK** | 0–3 dtk | ${hookVisualText || '-'} | "${hookPrimary || '-'}" | ${hookEmotion} |
| **2. BRIDGE** | 3–8 dtk | ${bridgeVisualText || '-'} | "${bridgeAudio || '-'}" | ${bridgeEmotion} |
| **3. BODY** | 8–50 dtk | ${bodyVisualText || '-'} | "${bodyAudio.replace(/\n/g, ' ') || '-'}" | ${bodyEmotion} |
| **4. CTA** | 50–60 dtk | ${ctaVisualText || '-'} | "${ctaAudio || '-'}" | ${ctaEmotion} |

*Estimasi Pacing:* ${pacingInfo.totalWords} kata (~${pacingInfo.estimatedSeconds} dtk) | *QC Check:* ${qcPassedCount}/${qcTotal} poin.
`;
  };

  // Generate Master AI Prompt (Dynamic for ANY Selected Brand & Content Brief)
  const generateAiMasterPrompt = () => {
    const brandName = currentBrand?.name || activeBrandProfile?.brandName || 'Brand Klien';
    const brandCategory = activeBrandProfile?.category || currentBrand?.category || 'Kategori Industri Klien';
    const brandPositioning = activeBrandProfile?.usp?.join('; ') || currentBrand?.references || 'Positioning dan keunggulan kompetitif brand';
    const brandVoice = activeBrandProfile?.voiceTone || 'Santai, akrab, solutif, dan profesional sesuai target audiens';
    const brandAudience = targetAudience || activeBrandProfile?.targetAudience || 'Target audiens spesifik brand';
    const brandDos = activeBrandProfile?.dos?.join(', ') || 'Gunakan sapaan persona yang akrab, cantumkan CTA jelas, buka dengan situasi relatable';
    const brandDonts = activeBrandProfile?.donts?.join(', ') || 'Jangan overclaim, dilarang menyerang kompetitor, hindari bahasa kaku';
    const brandHandle = activeBrandProfile?.handle || currentBrand?.socialUrl || '@brandklien';

    // Perlakukan kolom kosong atau frasa generik seperti "{buatkan yang bagus}" sebagai perintah agar AI merancang penuh.
    const resolveAiField = (raw: string, autoDirective: string) => {
      const cleaned = raw.trim();
      const isGenericAuto =
        !cleaned ||
        /^[\{\[]?\s*(buatkan(\s+yang\s+bagus)?|bebas|terserah(\s+ai)?|auto|serahkan\s+ke\s+ai|kosong)\s*[\}\]]?$/i.test(
          cleaned
        );
      return isGenericAuto ? `[OTOMATIS OLEH AI: ${autoDirective}]` : cleaned;
    };

    const briefSignal = [pillarTouched ? pillar : '', title, aiBriefNotes, ctaAudio].join(' ');
    const isPromoContent =
      (objectiveTouched && objective === 'conversion') || PROMO_SIGNAL_RE.test(briefSignal);
    const effectiveObjective: 'awareness' | 'engagement' | 'conversion' = objectiveTouched
      ? objective
      : isPromoContent
        ? 'conversion'
        : objective;
    const effectivePillar =
      pillarTouched && pillar.trim()
        ? pillar.trim()
        : isPromoContent
          ? inferContentPillar(availablePillars, briefSignal, true)
          : '';

    const resolvedTitle = resolveAiField(
      title,
      `Rancang 1 ide topik dan judul video paling menarik bagi ${brandAudience} yang selaras dengan arahan user, daftar pilar brand (${availablePillars.join(', ')}), dan Tujuan ${effectiveObjective.toUpperCase()}.`
    );
    const resolvedPillarDirective = effectivePillar
      ? effectivePillar
      : `[OTOMATIS OLEH AI: Pilih 1 pilar paling sesuai dengan arahan/isi naskah dari daftar pilar brand: ${availablePillars.join(', ')}. Jangan pakai "Edukasi" bila isinya promo, harga, membership, atau showcase fasilitas.]`;
    const resolvedKeyword = resolveAiField(
      targetKeyword,
      `Tentukan 1 keyword pencarian TikTok/Reels paling relevan untuk ${brandName} lalu terapkan Triple Mention (audio, teks layar, caption).`
    );
    const resolvedHook = resolveAiField(
      hookPrimary,
      `Tulis sendiri kalimat hook paling kuat dari nol memakai formula ${activeHookMeta.title} (${activeHookMeta.formula}) sesuai karakter ${brandName}.`
    );
    const resolvedHookVisual = resolveAiField(
      hookVisualText,
      'Rancang visual frame 0-3 detik dan Text on Screen singkat yang terbaca saat video dimute.'
    );
    const resolvedBridge = resolveAiField(
      bridgeAudio,
      'Tulis jembatan 3-8 detik yang menyambungkan masalah di hook ke pembahasan tanpa membocorkan jawaban utama.'
    );
    const resolvedBody = resolveAiField(
      bodyAudio,
      'Susun isi utama 8-50 detik (Poin 1, 2, 3) secara conversational, bernilai praktis, dan sesuai Brand Do\'s & Don\'ts.'
    );
    const resolvedCta = resolveAiField(
      ctaAudio,
      `Tulis 1 instruksi CTA tegas yang sesuai tujuan ${effectiveObjective.toUpperCase()} beserta alasan nyata untuk bertindak.`
    );

    return `# PERAN & IDENTITAS
Kamu adalah Senior Content Writer dan Short-Form Video Strategist yang bekerja menggunakan modul resmi: "STANDAR OPERASIONAL PROSEDUR (SOP) STRATEGI PENULISAN KONTEN KREATIF v2.0". Tugasmu adalah menulis skrip video pendek yang dirancang khusus untuk mempertahankan retensi audiens tinggi (Watch-Through Rate) dan memicu aksi nyata.

⚠️ PANDUAN ACUAN LENGKAP SUDAH TERSEDIA DI DALAM PROMPT INI:
Seluruh dokumen modul panduan resmi (BAB 1 sampai BAB 11: filosofi konten, formula 9 hook, struktur 4 bagian skrip, checklist QC, hierarki KPI, hingga strategi distribusi) TELAH DILAMPIRKAN SECARA LENGKAP PADA BAGIAN BAWAH PROMPT INI. Kamu tidak perlu menanyakan letak panduannya atau meminta dokumen eksternal, cukup baca dan patuhi lampiran SOP tersebut secara ketat. Dilarang menambahkan angka fiktif, klaim ilmiah tanpa dasar, atau data statistik yang tidak tercantum dalam input saya.

# ATURAN KOLOM KOSONG (MODE AUTO-AI)
Jika ada bagian pada Data Konten Brief yang bertanda [OTOMATIS OLEH AI: ...], kamu WAJIB merancangnya sendiri secara kreatif dan spesifik dari nol mengikuti Profil Brand, Arahan Singkat User, dan SOP. Jangan pernah meminta user mengisi ulang atau membiarkan bagian tersebut kosong.

---

# DATA PROFIL BRAND (BRAND PROFILE)
Tulis seluruh naskah mengikuti karakter dan batasan brand berikut:
- Nama Brand: ${brandName}
- Kategori Industri: ${brandCategory}
- Positioning & Nilai Unik: ${brandPositioning}
- Tone of Voice: ${brandVoice}
- Target Persona Audiens: ${brandAudience}
- Kata Kunci / Hal Wajib Dilakukan (Brand Do's): ${brandDos}
- Kata Terlarang / Hal Dilarang (Brand Don'ts): ${brandDonts}
- Akun Media Sosial: ${brandHandle}

---

# DATA KONTEN BRIEF
- Tanggal Hari Ini (WAJIB dipakai untuk Tanggal Produksi & Approval): ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
${aiBriefNotes.trim() ? `- Arahan Singkat / Ide Mentah User (PRIORITAS UTAMA): ${aiBriefNotes.trim()}\n` : ''}- Judul / Topik: ${resolvedTitle}
- Platform Utama: TikTok / Instagram Reels (Format Vertikal 9:16)
- Target Total Durasi: ${targetDuration || '15-35 detik (Sweet spot)'}
- Daftar Pilar Resmi Brand (pilih salah satu untuk field pillar): ${availablePillars.join(' | ')}
- Kategori / Pilar Konten: ${resolvedPillarDirective}
- Tujuan Konten: ${effectiveObjective.toUpperCase()}${!objectiveTouched && !isPromoContent ? ' (ubah ke CONVERSION jika naskahmu memuat promo/harga/membership/penawaran, atau ENGAGEMENT jika fokus interaksi)' : ''}
- Target Audiens Spesifik: ${brandAudience}
- Keyword SEO (Triple Mention): ${resolvedKeyword}
- Draft Hook Utama: ${resolvedHook}
- Draft Visual Hook: ${resolvedHookVisual}
- Intonasi Delivery Hook: ${hookEmotion || '[OTOMATIS OLEH AI: Pilih intonasi paling pas untuk hook]'}
- Draft Bridge: ${resolvedBridge}
- Draft Body:
${resolvedBody}
- Draft CTA: ${resolvedCta}

---

# ATURAN WAJIB STRUKTUR SKRIP (FORMULA 4 BAGIAN - BAB 3.1)
1. Hook (0-3s): 3 kata pertama menusuk keresahan/masalah tanpa salam basi. Jenis Hook: ${activeHookMeta.title} (${activeHookMeta.number}). Formula: ${activeHookMeta.formula}.
2. Bridge (3-8s): Sambungkan masalah di hook dengan solusi secara natural, tunda jawaban untuk tahan drop-off penonton.
3. Body (8-50s): Sampaikan poin terstruktur (Poin 1, Poin 2, Poin 3) dengan transisi percakapan mengalir (conversational). Pacing 2.2-2.5 kata/detik.
4. CTA (50-60s): SATU instruksi jelas + alasan bernilai + loop visual yang memancing replay.

---

# STANDAR INTEGRITAS DATA & ANTI-SLOP (HUMAN-FIRST)
- Larangan Halusinasi: Dilarang mengarang angka statistik yang tidak ada di input. Jika butuh pembuktian yang belum disediakan, tulis [DATA PERLU DIVERIFIKASI].
- Larangan Karakter Em Dash: Dilarang menggunakan karakter em dash. Gunakan koma, titik dua, tanda kurung, atau titik.
- Bebas Buzzword Kosong: Hindari kata klise AI seperti 'solusi revolusioner', 'game-changer', 'cutting-edge', 'seamless', 'unlock potensi'.
- Rhythm Percakapan: Tulis kalimat yang enak dibaca bersuara dengan variasi panjang pendek yang wajar.

---

# TARGET KPI MINIMUM SEBELUM PRODUKSI (STANDAR SOP BAB 4.1 & 4.2)
Gunakan patokan minimum modul SOP berikut (dilarang mengarang angka target fiktif di luar data input atau baseline akun):
- Watch-Through Rate (WTR): > 40% (video pendek < 35 dtk) atau > 25% (video panjang)
- Engagement Rate (ER): > 5% di TikTok atau > 3% di Reels
- Reach & Impression: 3x dari rata-rata reach normal akun
- Follower Growth: Min. 50 follower baru per konten viral
- Evaluasi pasca-tayang wajib 2 tahap (24 jam & 7 hari sesuai BAB 4.3)

# ATURAN KETAT DISTRIBUSI KONTEN (MATRIKS BAB 5.2, 5.3, 5.4)
${
  isPromoContent || effectiveObjective === 'conversion'
    ? '- STATUS KONTEN INI: PROMOSI / SALES. Wajib pilih pilar Promosi/Sales, tujuan CONVERSION, dan tayang di Channel Utama SAJA. Level 2 Clipper = TIDAK, Infiapop = TIDAK, Dagelan = TIDAK (larangan BAB 5.2).'
    : '- STATUS KONTEN INI: NON-PROMO (Edukasi / Engagement / Awareness), kecuali jika isi naskah akhir memuat harga/promo/diskon/membership maka WAJIB ubah status menjadi PROMOSI / SALES (Channel Utama SAJA, Level 2 Clipper/Infiapop/Dagelan = TIDAK). Untuk konten non-promo: Level 2 Clipper hanya boleh jika tayang minimal 3 jam DAN (WTR >= 40% ATAU >= 10.000 views organik) dengan format asli ber-watermark. Media Promote Infiapop/Dagelan hanya jika ER > 5% di 6 jam pertama, bebas masalah hak cipta, dan atas persetujuan Creative Director (sesuai Matriks BAB 5.2).'
}

---

# FORMAT OUTPUT YANG WAJIB DIBERIKAN (7 BAGIAN LENGKAP SECARA BERURUTAN)
Sajikan hasil akhir secara berurutan dalam 7 bagian terstruktur berikut:
1. Tiga Pilihan Hook (Alternatif A/B/C) dengan formula ${activeHookMeta.title} + 1 Pilihan Terbaik + Alasan Psikologis Retensi 3 Detik Awal.
2. Skrip Lengkap Format Tabel Produksi Standar BAB 3.2 (5 Kolom: Bagian, Durasi, Visual & TOS, Audio/Dialog/VO, Catatan Emosi & Delivery).
3. Checklist Evaluasi Skrip QC Mandiri Standar BAB 3.3 (12 Poin Wajib Inti #1-12 + 8 Poin Retensi & Kepatuhan #13-20) dengan format [Ya/Tidak] + Catatan Evaluasi; sebutkan revisi wajib bila ada satu pun poin bernilai [Tidak].
4. Tabel Pengisian KPI Sebelum Produksi Format Standar BAB 4.2 (wajib memuat 11 baris: Judul Konten, Tanggal Produksi, Platform Utama, Jenis Hook, Target Audiens, Tujuan Konten, Target WTR, Target ER, Target Reach, Target Follower Growth, Strategi Distribusi Tambahan).
5. Rekomendasi Distribusi Strategi 3 Level sesuai Matriks BAB 5.2-5.4 (Level 1 Channel Utama & Golden Hour, Level 2 Clipper & Media Promote Infiapop/Dagelan mengikuti status konten di atas, Level 3 WhatsApp & Komunitas, plus Teks Cover Thumbnail dan Draft Pinned Comment).
6. Caption Siap Posting TikTok/Reels (Opsi A Ringkas & Opsi B Storytelling/Interaktif + 3-5 Hashtag Relevan).
7. Lembar Ringkasan Penyerahan & Approval Creative Director (status kesiapan QC, batas revisi maks. 2x sesuai BAB 1.2, SLA approval maks. 1 hari kerja; tidak perlu membuat file PDF karena pencetakan PDF dilakukan dari tombol web).

---

# DOKUMEN PANDUAN UTAMA: MODUL STANDAR OPERASIONAL PROSEDUR (SOP) STRATEGI PENULISAN KONTEN KREATIF v2.0
Jadikan dokumen panduan resmi SOP di bawah ini sebagai landasan filosofi konten, mekanisme 9 hook, formula penulisan skrip, rubrik penilaian, target KPI, dan strategi distribusi:

${FULL_SOP_DOCUMENT_TEXT}
`;
  };

  // Rakit 7 Bagian Output SOP secara lokal dari form dan profil klien agar langsung tampil tanpa butuh API key.
  const sopSevenParts = useMemo(() => {
    const brandName = currentBrand?.name || activeBrandProfile?.brandName || 'Klien Aktif';
    const handle = activeBrandProfile?.handle || currentBrand?.socialUrl || '@akunbrand';
    const audienceText = targetAudience || activeBrandProfile?.targetAudience || 'Audiens sasaran brand';
    const topicText = title.trim() || brandChoices.titles[0] || 'Topik Konten Utama';
    const localSignalText = `${pillar} ${topicText} ${aiBriefNotes} ${ctaAudio}`;
    const isPromoOrSales =
      (objectiveTouched && objective === 'conversion') || PROMO_SIGNAL_RE.test(localSignalText);
    const localObjective = objectiveTouched ? objective : isPromoOrSales ? 'conversion' : objective;
    const pillarText =
      pillar.trim() || inferContentPillar(availablePillars, localSignalText, isPromoOrSales);
    const keywordText = targetKeyword.trim() || brandChoices.keywords[0] || pillarText.toLowerCase();

    const hookA = hookPrimary.trim() || hookPrimaryChoices[0] || activeHookMeta.examples[0];
    const fallbackB = hookPrimaryChoices.find((c) => c !== hookA) || activeHookMeta.examples[1] || activeHookMeta.examples[0];
    const hookB = hookAlt1.trim() || fallbackB;
    const fallbackC =
      hookPrimaryChoices.find((c) => c !== hookA && c !== hookB) ||
      `Khusus ${audienceText.split(',')[0]}: jangan lewati langkah di detik ke-5 tentang ${keywordText}.`;
    const hookC = hookAlt2.trim() || fallbackC;

    const hookVis = hookVisualText.trim() || `Frame pembuka fokus ekspresi tegas dengan teks layar besar: "${topicText.toUpperCase().slice(0, 42)}" di safe zone.`;
    const bridgeAud = bridgeAudio.trim() || `Masalahnya bukan di niatnya, tapi kebanyakan orang melewatkan satu urutan dasar tentang ${keywordText}.`;
    const bodyAud =
      bodyAudio.trim() ||
      `Pertama, kenali akar masalah pada ${keywordText}.\nKedua, terapkan langkah koreksi sesuai standar ${brandName}.\nKetiga, evaluasi hasilnya secara konsisten tanpa langkah berlebihan.`;
    const ctaAud = ctaAudio.trim() || ctaAudioChoices[0] || `Simpan video ini sebagai panduan ${keywordText} dan cek info lengkap di profil ${handle}.`;

    const retentionReason = `Opsi A dipilih sebagai hook utama menggunakan mekanisme ${activeHookMeta.title} (Formula: ${activeHookMeta.formula}). Kalimat pembuka langsung menyasar ${audienceText.split(',')[0]} dalam 3 detik pertama tanpa sapaan basa-basi, dipadukan dengan teks layar kontras untuk penonton tanpa suara (Muted-First).`;

    const qcEvaluations = [
      {
        code: 'a',
        label: '3 kata pertama langsung masuk ke inti topik tanpa sapaan basa-basi',
        passed: !antiPatternResult.found && Boolean(hookPrimary.trim() || hookA),
        note: antiPatternResult.found
          ? `Terdeteksi kata anti-pattern: "${antiPatternResult.matches[0]}"`
          : 'Kalimat pembuka langsung membuka konteks masalah/klaim.',
      },
      {
        code: 'b',
        label: 'Catatan intonasi dan emosi penyampaian hook sudah ditetapkan',
        passed: Boolean(hookEmotion.trim()),
        note: hookEmotion.trim() ? `Delivery: ${hookEmotion}` : 'Isi emosi target hook terlebih dahulu.',
      },
      {
        code: 'c',
        label: 'Layered Hook aktif (Visual + Teks Layar + Audio selaras di 0-3 detik)',
        passed: Boolean(hookVisualText.trim() && (hookPrimary.trim() || hookA)),
        note: hookVisualText.trim()
          ? 'Visual frame pertama dan audio sudah terisi.'
          : 'Menggunakan saran visual default, disarankan mengisi teks layar spesifik.',
      },
      {
        code: 'd',
        label: 'Lolos gerbang Rubrik Hook (Truth > 0, Pull > 0, Total >= 8/12)',
        passed: isRubricPass,
        note: `Skor rubrik saat ini ${totalRubricScore}/12 (Truth: ${truthScore}, Pull: ${pullScore}).`,
      },
      {
        code: 'e',
        label: 'Bridge (3-8 dtk) menyambungkan masalah dan menahan jawaban utama',
        passed: Boolean(bridgeAudio.trim()),
        note: bridgeAudio.trim() ? 'Kalimat transisi bridge sudah terisi.' : 'Masih memakai draft bridge standar.',
      },
      {
        code: 'f',
        label: 'Body (8-50 dtk) mengalir terstruktur dan selaras Tone of Voice klien',
        passed: Boolean(bodyAudio.trim()),
        note: bodyAudio.trim()
          ? `Sesuai karakter ${activeBrandProfile?.voiceTone.split('.')[0] || 'percakapan natural'}.`
          : 'Isi poin utama body agar siap masuk tahap rekaman.',
      },
      {
        code: 'g',
        label: 'Bebas klaim tanpa bukti dan mematuhi batasan Brand Don\'ts',
        passed: Boolean(checkedQc['qc-10'] || checkedQc['qc-18'] || activeBrandProfile),
        note: activeBrandProfile?.donts[0]
          ? `Batas utama klien: ${activeBrandProfile.donts[0]}`
          : 'Pastikan setiap klaim fakta memiliki rujukan nyata.',
      },
      {
        code: 'h',
        label: 'CTA hanya memuat satu instruksi jelas beserta alasan bertindak',
        passed: Boolean(ctaAudio.trim()),
        note: ctaAudio.trim() ? 'Instruksi CTA sudah spesifik.' : 'Pilih atau tulis satu kalimat CTA utama.',
      },
      {
        code: 'i',
        label: 'Akhir video memiliki transisi loop kembali ke frame awal',
        passed: /loop|awal|frame 1|kembali/i.test(ctaVisualText),
        note: /loop|awal|frame 1|kembali/i.test(ctaVisualText)
          ? 'Arahan visual loop ending sudah tercatat.'
          : 'Tambahkan arahan sambungan visual ke frame pertama.',
      },
      {
        code: 'j',
        label: 'Pacing kata dan estimasi durasi sesuai rentang retensi video pendek',
        passed: pacingInfo.totalWords >= 25 && pacingInfo.estimatedSeconds <= 60,
        note: `${pacingInfo.totalWords} kata (~${pacingInfo.estimatedSeconds} detik): ${pacingInfo.statusLabel}.`,
      },
      {
        code: 'k',
        label: 'Lulus uji tampilan tanpa suara (Muted-First 4 bagian)',
        passed: Boolean(hookVisualText.trim() && bridgeVisualText.trim() && bodyVisualText.trim() && ctaVisualText.trim()),
        note: hookVisualText.trim()
          ? 'Keempat blok visual & teks layar sudah memiliki arahan.'
          : 'Lengkapi teks layar pada blok Hook agar pesan terbaca saat dimute.',
      },
      {
        code: 'l',
        label: 'SEO Sosmed Triple Mention (Audio + Teks Layar + CTA/Caption)',
        passed: seoCheck.isTripleMentionMet,
        note: targetKeyword.trim()
          ? `Keyword "${targetKeyword}": Audio (${seoCheck.inAudio ? 'Ada' : 'Belum'}), Layar (${seoCheck.inScreen ? 'Ada' : 'Belum'}), CTA (${seoCheck.inCaption ? 'Ada' : 'Belum'}).`
          : 'Isi kolom Target Keyword SEO untuk mengaktifkan pengecekan 3 titik.',
      },
    ];

    const productionDateText = new Date().toISOString().split('T')[0];
    const extraDistributionSummary = isPromoOrSales
      ? 'Channel Utama SAJA (Promo/Sales dilarang ke Clipper, Infiapop, dan Dagelan sesuai BAB 5.2)'
      : 'Kondisional Clipper (min. 3 jam, WTR >= 40% atau 10.000 views) / Infiapop (ER > 5% di 6 jam pertama, approval CD)';

    const kpiRows = [
      { component: 'Judul Konten', detail: topicText, note: `Pilar: ${pillarText}` },
      { component: 'Tanggal Produksi', detail: productionDateText, note: 'Sesuaikan jadwal kalender produksi' },
      { component: 'Platform Utama', detail: 'TikTok / Instagram Reels / YouTube Shorts', note: 'Format vertikal 9:16' },
      { component: 'Jenis Hook yang Digunakan', detail: `${activeHookMeta.title} (${activeHookMeta.number})`, note: activeHookMeta.formula },
      { component: 'Target Audiens', detail: audienceText, note: 'Persona spesifik brand' },
      { component: 'Tujuan Konten', detail: localObjective.toUpperCase(), note: 'Aturan BAB 1.2: 1 skrip = 1 tujuan' },
      { component: 'Target Watch Through Rate (WTR)', detail: '> 40% (pendek) / > 25% (panjang)', note: 'Standar minimum Primary KPI BAB 4.1' },
      { component: 'Target Engagement Rate (ER)', detail: '> 5% (TikTok) / > 3% (Reels)', note: 'Standar minimum Primary KPI BAB 4.1' },
      { component: 'Target Reach & Impression', detail: '3x rata-rata reach normal akun', note: 'Mengacu baseline historis akun' },
      { component: 'Target Follower Growth', detail: 'Min. 50 follower baru / konten viral', note: 'Standar minimum Primary KPI BAB 4.1' },
      { component: 'Strategi Distribusi Tambahan', detail: extraDistributionSummary, note: 'Evaluasi pasca-tayang 24 jam & 7 hari (BAB 4.3)' },
    ];

    const rawTags = [
      ...(currentBrand?.mandatoryHashtags || []),
      `#${brandName.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}`,
      `#${keywordText.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}`,
      `#${pillarText.split(' ')[0].replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}`,
    ].filter((tag) => tag.length > 2);
    const hashtagLine = Array.from(new Set(rawTags.map((t) => (t.startsWith('#') ? t : `#${t}`)))).slice(0, 5).join(' ');

    const captionA = `${hookA}\n\nInti pembahasannya: ${topicText} (${keywordText}).\n\n${ctaAud}\n\n${hashtagLine}`;
    const bodyPreviewLine = bodyAud
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 3)
      .join('\n');
    const captionB = `${hookB}\n\n${bridgeAud}\n\n${bodyPreviewLine}\n\nBagian mana yang paling sering kamu alami soal ${keywordText}? Tulis di kolom komentar atau simpan postingan ini buat rujukan nanti.\n${ctaAud}\n\n${hashtagLine}`;

    const coverThumbnailText = (title.trim() || hookA).slice(0, 48).toUpperCase();
    const pinnedCommentText = `Buat yang mau tanya detail soal ${keywordText}, tulis pertanyaanmu di balasan komentar ini atau cek tautan resmi di bio ${handle}.`;

    const distributionPlan = {
      level1: `WAJIB tayang pertama di akun utama ${handle} (${activeBrandProfile?.dominantFormat || 'TikTok & Instagram Reels 9:16'}) pada jam aktif ${audienceText.split(',')[0]}. Aktifkan Golden Hour 30-60 menit pertama untuk balas komentar organik.`,
      level2: isPromoOrSales
        ? 'TIDAK DIREKOMENDASIKAN (Channel Utama SAJA). Sesuai Matriks SOP BAB 5.2, konten Promosi/Sales tidak boleh dikirim ke Clipper, Infiapop, maupun Dagelan.'
        : 'KONDISIONAL: Clipper hanya setelah min. 3 jam tayang dengan WTR >= 40% atau >= 10.000 views organik (format asli ber-watermark). Media Promote (Infiapop/Dagelan) hanya jika ER > 5% di 6 jam pertama, bebas isu hak cipta, dan atas persetujuan Creative Director (BAB 5.3-5.4).',
      level3: isPromoOrSales
        ? `OPSIONAL: WhatsApp Story / Broadcast resmi ${brandName} untuk pelanggan existing yang relevan dengan penawaran ini.`
        : `OPSIONAL: Bagikan tautan video ke WhatsApp Broadcast atau grup komunitas relevan dengan kategori ${activeBrandProfile?.category || currentBrand?.category || 'klien'}.`,
      coverThumbnailText,
      pinnedCommentText,
    };

    const qcPassTotal = qcEvaluations.filter((q) => q.passed).length;

    const fullDocumentText = `DOKUMEN PRODUKSI SKRIP VIDEO PENDEK (SOP KONTEN KREATIF v2.0)
Klien: ${brandName} (${handle})
Judul: ${topicText}
Pilar: ${pillarText} | Tujuan: ${localObjective.toUpperCase()} | Target Durasi: ${targetDuration}
Target Audiens: ${audienceText}
Keyword SEO (Triple Mention): ${keywordText}
Estimasi Pacing: ${pacingInfo.totalWords} kata (~${pacingInfo.estimatedSeconds} detik, ${pacingInfo.statusLabel})

====================================================================
BAGIAN 1: TIGA PILIHAN HOOK & ANALISIS RETENSI 3 DETIK AWAL
====================================================================
Formula Hook: ${activeHookMeta.title} (${activeHookMeta.number}) - ${activeHookMeta.formula}
- Opsi A (Pilihan Utama): "${hookA}"
- Opsi B (Alternatif 1): "${hookB}"
- Opsi C (Alternatif 2): "${hookC}"
Alasan Pemilihan Retensi:
${retentionReason}

====================================================================
BAGIAN 2: SKRIP LENGKAP TABEL PRODUKSI (STANDAR BAB 3.2)
====================================================================
1. HOOK (0-3 dtk)
   - Visual & Teks Layar: ${hookVis}
   - Audio / Dialog / VO: "${hookA}"
   - Catatan Emosi: ${hookEmotion}

2. BRIDGE (3-8 dtk)
   - Visual & Teks Layar: ${bridgeVisualText}
   - Audio / Dialog / VO: "${bridgeAud}"
   - Catatan Emosi: ${bridgeEmotion}

3. BODY (8-50 dtk)
   - Visual & Teks Layar: ${bodyVisualText}
   - Audio / Dialog / VO:
${bodyAud}
   - Catatan Emosi: ${bodyEmotion}

4. CTA & LOOP (50-60 dtk)
   - Visual & Teks Layar: ${ctaVisualText}
   - Audio / Dialog / VO: "${ctaAud}"
   - Catatan Emosi: ${ctaEmotion}

====================================================================
BAGIAN 3: EVALUASI QC SKRIP (${qcPassTotal}/${qcEvaluations.length} POIN TERPENUHI)
====================================================================
${qcEvaluations.map((q) => `[${q.passed ? 'YA' : 'CEK'}] (${q.code}) ${q.label} -> ${q.note}`).join('\n')}

====================================================================
BAGIAN 4: TABEL PENGISIAN KPI SEBELUM PRODUKSI (STANDAR BAB 4.2)
====================================================================
${kpiRows.map((r) => `- ${r.component}: ${r.detail} (${r.note})`).join('\n')}

====================================================================
BAGIAN 5: STRATEGI DISTRIBUSI 3 LEVEL & SEO SOSMED (BAB 5)
====================================================================
- Level 1 (Akun Utama & Golden Hour): ${distributionPlan.level1}
- Level 2 (Clipper & Media Promote): ${distributionPlan.level2}
- Level 3 (WhatsApp & Komunitas): ${distributionPlan.level3}
- Teks Cover Thumbnail: "${coverThumbnailText}"
- Pinned Comment: "${pinnedCommentText}"

====================================================================
BAGIAN 6: CAPTION SIAP POSTING TIKTOK & REELS
====================================================================
[OPSI A: RINGKAS & DIRECT SEO]
${captionA}

[OPSI B: STORYTELLING & INTERAKTIF]
${captionB}

====================================================================
BAGIAN 7: STATUS PENYERAHAN BERKAS PRODUKSI
====================================================================
Status Naskah: Siap Review Creative Director (SLA Maks. 1 Hari Kerja)
Checklist Mandiri Form: ${qcPassedCount}/${qcTotal} poin dicentang (${qcPercentage}%)
`;

    return {
      brandName,
      handle,
      topicText,
      pillarText,
      localObjective,
      audienceText,
      keywordText,
      hookA,
      hookB,
      hookC,
      hookVis,
      bridgeAud,
      bodyAud,
      ctaAud,
      retentionReason,
      qcEvaluations,
      qcPassTotal,
      kpiRows,
      distributionPlan,
      captionA,
      captionB,
      fullDocumentText,
    };
  }, [
    currentBrand,
    activeBrandProfile,
    targetAudience,
    title,
    brandChoices,
    pillar,
    targetKeyword,
    hookPrimary,
    hookPrimaryChoices,
    activeHookMeta,
    hookAlt1,
    hookAlt2,
    hookVisualText,
    bridgeAudio,
    bodyAudio,
    ctaAudio,
    ctaAudioChoices,
    antiPatternResult,
    hookEmotion,
    isRubricPass,
    totalRubricScore,
    truthScore,
    pullScore,
    checkedQc,
    ctaVisualText,
    pacingInfo,
    bridgeVisualText,
    bodyVisualText,
    seoCheck,
    objective,
    objectiveTouched,
    aiBriefNotes,
    availablePillars,
    targetDuration,
    bridgeEmotion,
    bodyEmotion,
    ctaEmotion,
    qcPassedCount,
    qcTotal,
    qcPercentage,
  ]);

  // Gabungkan sumber aktif (Hasil AI terstruktur vs Generator Lokal SOP) ke satu model tampilan yang sama rapi.
  const displaySop = useMemo(() => {
    if (outputSourceMode === 'ai' && aiStructuredSop) {
      const qcList = Array.isArray(aiStructuredSop.qcEvaluations) ? aiStructuredSop.qcEvaluations : [];
      const qcPassTotal = qcList.filter((q) => q.passed).length;
      const kpiList = Array.isArray(aiStructuredSop.kpiRows) ? aiStructuredSop.kpiRows : sopSevenParts.kpiRows;
      const prodNotes = Array.isArray(aiStructuredSop.approvalSheet?.productionNotes)
        ? aiStructuredSop.approvalSheet.productionNotes
        : [];
      const aiSignalText = [
        aiStructuredSop.topicTitle || '',
        aiStructuredSop.scriptTable?.hook?.audio || '',
        aiStructuredSop.scriptTable?.body?.audio || '',
        aiStructuredSop.scriptTable?.cta?.audio || '',
        aiBriefNotes,
      ].join(' ');
      const aiIsPromo =
        aiStructuredSop.objective === 'conversion' || PROMO_SIGNAL_RE.test(aiSignalText);
      const aiPillarText =
        (pillarTouched && pillar.trim()) ||
        aiStructuredSop.pillar?.trim() ||
        inferContentPillar(availablePillars, aiSignalText, aiIsPromo);
      const aiObjectiveText =
        (objectiveTouched ? objective : aiStructuredSop.objective) ||
        (aiIsPromo ? 'conversion' : objective);

      const aiPlainDoc = `DOKUMEN PRODUKSI SKRIP VIDEO PENDEK (SOP KONTEN KREATIF v2.0 - GEMINI AI)
Klien: ${sopSevenParts.brandName} (${sopSevenParts.handle})
Judul: ${aiStructuredSop.topicTitle || sopSevenParts.topicText}
Pilar: ${aiPillarText} | Tujuan: ${aiObjectiveText.toUpperCase()}
Keyword SEO: ${aiStructuredSop.keyword || sopSevenParts.keywordText}
Target Durasi: ${aiStructuredSop.targetDuration || targetDuration} | ${aiStructuredSop.pacingNote || ''}

====================================================================
BAGIAN 1: TIGA PILIHAN HOOK & ANALISIS RETENSI 3 DETIK AWAL
====================================================================
- Opsi A (Pilihan Utama): "${aiStructuredSop.hooks?.optionA || ''}"
- Opsi B (Alternatif Uji A/B): "${aiStructuredSop.hooks?.optionB || ''}"
- Opsi C (Sudut Pandang Cadangan): "${aiStructuredSop.hooks?.optionC || ''}"
Alasan Psikologis Retensi:
${aiStructuredSop.hooks?.retentionReason || ''}

====================================================================
BAGIAN 2: SKRIP LENGKAP TABEL PRODUKSI (STANDAR BAB 3.2)
====================================================================
1. HOOK (${aiStructuredSop.scriptTable?.hook?.duration || '0-3 dtk'})
   - Visual & TOS: ${aiStructuredSop.scriptTable?.hook?.visual || '-'}
   - Audio / VO: "${aiStructuredSop.scriptTable?.hook?.audio || '-'}"
   - Emosi & Delivery: ${aiStructuredSop.scriptTable?.hook?.emotion || '-'}

2. BRIDGE (${aiStructuredSop.scriptTable?.bridge?.duration || '3-8 dtk'})
   - Visual & TOS: ${aiStructuredSop.scriptTable?.bridge?.visual || '-'}
   - Audio / VO: "${aiStructuredSop.scriptTable?.bridge?.audio || '-'}"
   - Emosi & Delivery: ${aiStructuredSop.scriptTable?.bridge?.emotion || '-'}

3. BODY (${aiStructuredSop.scriptTable?.body?.duration || '8-50 dtk'})
   - Visual & TOS: ${aiStructuredSop.scriptTable?.body?.visual || '-'}
   - Audio / VO:
${aiStructuredSop.scriptTable?.body?.audio || '-'}
   - Emosi & Delivery: ${aiStructuredSop.scriptTable?.body?.emotion || '-'}

4. CTA & LOOP (${aiStructuredSop.scriptTable?.cta?.duration || '50-60 dtk'})
   - Visual & TOS: ${aiStructuredSop.scriptTable?.cta?.visual || '-'}
   - Audio / VO: "${aiStructuredSop.scriptTable?.cta?.audio || '-'}"
   - Emosi & Delivery: ${aiStructuredSop.scriptTable?.cta?.emotion || '-'}

====================================================================
BAGIAN 3: EVALUASI QC SKRIP (${qcPassTotal}/${qcList.length} POIN TERPENUHI)
====================================================================
${qcList.map((q) => `[${q.passed ? 'YA' : 'PERLU CEK'}] (${q.code}) ${q.label} -> ${q.note}`).join('\n')}

====================================================================
BAGIAN 4: TABEL PENGISIAN KPI SEBELUM PRODUKSI (STANDAR BAB 4.2)
====================================================================
${kpiList.map((r) => `- ${r.component}: ${r.detail} (${r.note})`).join('\n')}

====================================================================
BAGIAN 5: STRATEGI DISTRIBUSI 3 LEVEL & SEO SOSMED (BAB 5)
====================================================================
- Level 1 (Akun Utama): ${aiStructuredSop.distributionPlan?.level1 || '-'}
- Level 2 (Clipper & Media Promote): ${aiStructuredSop.distributionPlan?.level2 || '-'}
- Level 3 (WhatsApp & Komunitas): ${aiStructuredSop.distributionPlan?.level3 || '-'}
- Teks Cover Thumbnail: "${aiStructuredSop.distributionPlan?.coverThumbnailText || '-'}"
- Pinned Comment: "${aiStructuredSop.distributionPlan?.pinnedCommentText || '-'}"

====================================================================
BAGIAN 6: CAPTION SIAP POSTING TIKTOK & REELS
====================================================================
[OPSI A: RINGKAS & DIRECT SEO]
${aiStructuredSop.captions?.optionA || ''}

[OPSI B: STORYTELLING & INTERAKTIF]
${aiStructuredSop.captions?.optionB || ''}

====================================================================
BAGIAN 7: LEMBAR APPROVAL CREATIVE DIRECTOR & CATATAN PRODUKSI
====================================================================
Status: ${aiStructuredSop.approvalSheet?.statusSummary || 'Siap Review Creative Director'}
Ketentuan Revisi: ${aiStructuredSop.approvalSheet?.revisionRule || 'Maks. 2x revisi, SLA Approval 1 hari kerja (BAB 1.2)'}
${prodNotes.map((n) => `- ${n}`).join('\n')}
`;

      return {
        isAiStructured: true,
        brandName: sopSevenParts.brandName,
        handle: sopSevenParts.handle,
        topicText: aiStructuredSop.topicTitle || sopSevenParts.topicText,
        pillarText: aiPillarText,
        objectiveText: aiObjectiveText,
        keywordText: aiStructuredSop.keyword || sopSevenParts.keywordText,
        pacingLabel: aiStructuredSop.pacingNote || `${aiStructuredSop.targetDuration || targetDuration}`,
        hookA: aiStructuredSop.hooks?.optionA || sopSevenParts.hookA,
        hookB: aiStructuredSop.hooks?.optionB || sopSevenParts.hookB,
        hookC: aiStructuredSop.hooks?.optionC || sopSevenParts.hookC,
        retentionReason: aiStructuredSop.hooks?.retentionReason || sopSevenParts.retentionReason,
        beats: {
          hook: {
            duration: aiStructuredSop.scriptTable?.hook?.duration || '0-3 dtk',
            visual: aiStructuredSop.scriptTable?.hook?.visual || sopSevenParts.hookVis,
            audio: aiStructuredSop.scriptTable?.hook?.audio || sopSevenParts.hookA,
            emotion: aiStructuredSop.scriptTable?.hook?.emotion || hookEmotion,
          },
          bridge: {
            duration: aiStructuredSop.scriptTable?.bridge?.duration || '3-8 dtk',
            visual: aiStructuredSop.scriptTable?.bridge?.visual || bridgeVisualText,
            audio: aiStructuredSop.scriptTable?.bridge?.audio || sopSevenParts.bridgeAud,
            emotion: aiStructuredSop.scriptTable?.bridge?.emotion || bridgeEmotion,
          },
          body: {
            duration: aiStructuredSop.scriptTable?.body?.duration || '8-50 dtk',
            visual: aiStructuredSop.scriptTable?.body?.visual || bodyVisualText,
            audio: aiStructuredSop.scriptTable?.body?.audio || sopSevenParts.bodyAud,
            emotion: aiStructuredSop.scriptTable?.body?.emotion || bodyEmotion,
          },
          cta: {
            duration: aiStructuredSop.scriptTable?.cta?.duration || '50-60 dtk',
            visual: aiStructuredSop.scriptTable?.cta?.visual || ctaVisualText,
            audio: aiStructuredSop.scriptTable?.cta?.audio || sopSevenParts.ctaAud,
            emotion: aiStructuredSop.scriptTable?.cta?.emotion || ctaEmotion,
          },
        },
        qcEvaluations: qcList.length > 0 ? qcList : sopSevenParts.qcEvaluations,
        qcPassTotal: qcList.length > 0 ? qcPassTotal : sopSevenParts.qcPassTotal,
        kpiRows: kpiList,
        distributionPlan: {
          level1: aiStructuredSop.distributionPlan?.level1 || sopSevenParts.distributionPlan.level1,
          level2: aiStructuredSop.distributionPlan?.level2 || sopSevenParts.distributionPlan.level2,
          level3: aiStructuredSop.distributionPlan?.level3 || sopSevenParts.distributionPlan.level3,
          coverThumbnailText:
            aiStructuredSop.distributionPlan?.coverThumbnailText || sopSevenParts.distributionPlan.coverThumbnailText,
          pinnedCommentText:
            aiStructuredSop.distributionPlan?.pinnedCommentText || sopSevenParts.distributionPlan.pinnedCommentText,
        },
        captionA: aiStructuredSop.captions?.optionA || sopSevenParts.captionA,
        captionB: aiStructuredSop.captions?.optionB || sopSevenParts.captionB,
        approvalSheet: {
          statusSummary:
            aiStructuredSop.approvalSheet?.statusSummary ||
            'Siap Review Creative Director (SLA Approval Maks. 1 Hari Kerja)',
          revisionRule:
            aiStructuredSop.approvalSheet?.revisionRule ||
            'Maksimal 2x putaran revisi per skrip sebelum briefing ulang (SOP BAB 1.2).',
          productionNotes:
            prodNotes.length > 0
              ? prodNotes
              : [
                  'Gunakan format vertikal 9:16 dengan teks layar di area safe zone (Muted-First).',
                  'Pastikan seluruh klaim produk dan lisensi musik telah terverifikasi sebelum tayang.',
                ],
        },
        fullDocumentText: aiPlainDoc,
      };
    }

    return {
      isAiStructured: false,
      brandName: sopSevenParts.brandName,
      handle: sopSevenParts.handle,
      topicText: sopSevenParts.topicText,
      pillarText: sopSevenParts.pillarText,
      objectiveText: sopSevenParts.localObjective,
      keywordText: sopSevenParts.keywordText,
      pacingLabel: `${pacingInfo.totalWords} kata (~${pacingInfo.estimatedSeconds} dtk)`,
      hookA: sopSevenParts.hookA,
      hookB: sopSevenParts.hookB,
      hookC: sopSevenParts.hookC,
      retentionReason: sopSevenParts.retentionReason,
      beats: {
        hook: { duration: '0-3 dtk', visual: sopSevenParts.hookVis, audio: sopSevenParts.hookA, emotion: hookEmotion },
        bridge: { duration: '3-8 dtk', visual: bridgeVisualText, audio: sopSevenParts.bridgeAud, emotion: bridgeEmotion },
        body: { duration: '8-50 dtk', visual: bodyVisualText, audio: sopSevenParts.bodyAud, emotion: bodyEmotion },
        cta: { duration: '50-60 dtk', visual: ctaVisualText, audio: sopSevenParts.ctaAud, emotion: ctaEmotion },
      },
      qcEvaluations: sopSevenParts.qcEvaluations,
      qcPassTotal: sopSevenParts.qcPassTotal,
      kpiRows: sopSevenParts.kpiRows,
      distributionPlan: sopSevenParts.distributionPlan,
      captionA: sopSevenParts.captionA,
      captionB: sopSevenParts.captionB,
      approvalSheet: {
        statusSummary: `Siap Review Creative Director (Checklist Mandiri: ${qcPassedCount}/${qcTotal} poin dicentang)`,
        revisionRule: 'Maksimal 2x putaran revisi per skrip, SLA Approval CD maks. 1 hari kerja (SOP BAB 1.2).',
        productionNotes: [
          'Verifikasi teks layar pada simulasi Muted-First agar 100% pesan terbaca tanpa suara.',
          'Lakukan evaluasi pasca-tayang 24 jam dan 7 hari sesuai SOP BAB 4.3.',
        ],
      },
      fullDocumentText: sopSevenParts.fullDocumentText,
    };
  }, [
    outputSourceMode,
    aiStructuredSop,
    sopSevenParts,
    availablePillars,
    pillar,
    pillarTouched,
    objective,
    objectiveTouched,
    aiBriefNotes,
    targetDuration,
    hookEmotion,
    bridgeVisualText,
    bridgeEmotion,
    bodyVisualText,
    bodyEmotion,
    ctaVisualText,
    ctaEmotion,
    pacingInfo,
    qcPassedCount,
    qcTotal,
  ]);

  const activeFullOutputText =
    outputSourceMode === 'ai' && !aiStructuredSop && aiGeneratedOutput.trim()
      ? aiGeneratedOutput
      : displaySop.fullDocumentText;

  const hasAnyGeminiKey = serverHasGeminiKey || Boolean(localGeminiKey.trim());

  const handleSaveLocalKey = () => {
    const cleaned = draftKeyInput.trim();
    setLocalGeminiKey(cleaned);
    try {
      if (cleaned) {
        localStorage.setItem(FREE_KEY_STORAGE, cleaned);
        setKeySavedNotice('Free Key Gemini tersimpan di browser perangkat ini.');
      } else {
        localStorage.removeItem(FREE_KEY_STORAGE);
        setKeySavedNotice('Key lokal dihapus dari browser.');
      }
    } catch {
      setKeySavedNotice('Key aktif untuk sesi ini.');
    }
    setAiError('');
    setTimeout(() => setKeySavedNotice(''), 3000);
  };

  const handleClearLocalKey = () => {
    setDraftKeyInput('');
    setLocalGeminiKey('');
    try {
      localStorage.removeItem(FREE_KEY_STORAGE);
    } catch {}
    setKeySavedNotice('Key lokal berhasil dihapus.');
    setTimeout(() => setKeySavedNotice(''), 2500);
  };

  const handleClearForFullAi = () => {
    setTitle('');
    setPillar('');
    setPillarTouched(false);
    setObjective('awareness');
    setObjectiveTouched(false);
    setTargetKeyword('');
    setHookPrimary('');
    setHookAlt1('');
    setHookAlt2('');
    setHookVisualText('');
    setBridgeAudio('');
    setBridgeVisualText('');
    setBodyAudio('');
    setBodyVisualText('');
    setCtaAudio('');
    setCtaVisualText('');
    setAiGeneratedOutput('');
    setAiStructuredSop(null);
    setAiUsedModel('');
    setAiGeneratedAt('');
    setIsScriptGenerated(false);
    setGeneratedSourceLabel('');
    setEditingCardId(null);
    setRecalledNotice('');
    setOutputSourceMode('local');
    setSaveErrorMsg('');
    setFullAiModeNotice(
      'Seluruh draft teks dikosongkan dan status generate direset. Tulis arahan singkat (opsional) lalu klik Generate Variasi Gemini AI atau Generate Naskah Lokal SOP sebelum menyimpan.'
    );
    setTimeout(() => setFullAiModeNotice(''), 6000);
  };

  const handleGenerateLocalSop = () => {
    setOutputSourceMode('local');
    setIsScriptGenerated(true);
    setGeneratedSourceLabel('Naskah Lokal SOP 7 Bagian');
    setSaveErrorMsg('');
    const el = document.getElementById('sop-seven-part-output');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleRecallSavedDraft = (card: ContentCardItem) => {
    const snapshot = readDraftSnapshot(card.id);
    if (snapshot) {
      setTitle(snapshot.title);
      setPillar(snapshot.pillar);
      setPillarTouched(Boolean(snapshot.pillar));
      setTargetAudience(snapshot.targetAudience);
      setObjective(snapshot.objective);
      setObjectiveTouched(true);
      setTargetDuration(snapshot.targetDuration);
      setTargetKeyword(snapshot.targetKeyword);
      setSelectedHookType(snapshot.selectedHookType);
      setHookPrimary(snapshot.hookPrimary);
      setHookAlt1(snapshot.hookAlt1);
      setHookAlt2(snapshot.hookAlt2);
      setHookVisualText(snapshot.hookVisualText);
      setHookEmotion(snapshot.hookEmotion);
      setBridgeVisualText(snapshot.bridgeVisualText);
      setBridgeAudio(snapshot.bridgeAudio);
      setBridgeEmotion(snapshot.bridgeEmotion);
      setBodyVisualText(snapshot.bodyVisualText);
      setBodyAudio(snapshot.bodyAudio);
      setBodyEmotion(snapshot.bodyEmotion);
      setCtaVisualText(snapshot.ctaVisualText);
      setCtaAudio(snapshot.ctaAudio);
      setCtaEmotion(snapshot.ctaEmotion);
      setAiBriefNotes(snapshot.aiBriefNotes || '');
      setAiGeneratedOutput(snapshot.aiGeneratedOutput || '');
      setAiStructuredSop(snapshot.aiStructuredSop || null);
      setAiUsedModel(snapshot.aiUsedModel || '');
      setOutputSourceMode(snapshot.aiStructuredSop || snapshot.aiGeneratedOutput ? snapshot.outputSourceMode : 'local');
      setGeneratedSourceLabel(
        snapshot.outputSourceMode === 'ai' && (snapshot.aiStructuredSop || snapshot.aiGeneratedOutput)
          ? `Draf AI (${snapshot.aiUsedModel || 'gemini'})`
          : 'Draf Lokal SOP Tersimpan'
      );
    } else {
      // Fallback untuk kartu lama sebelum snapshot lokal tersedia.
      const rawCaption = card.caption || '';
      const hookMatch = rawCaption.match(/1\.\s*HOOK[\s\S]*?Audio\s*\/\s*(?:Dialog\s*\/\s*VO|Lisan):\s*"?([^"\n]+)"?/i);
      const bridgeMatch = rawCaption.match(/2\.\s*BRIDGE[\s\S]*?Audio\s*\/\s*(?:Dialog\s*\/\s*VO|Lisan):\s*"?([^"\n]+)"?/i);
      const ctaMatch = rawCaption.match(/4\.\s*CTA[\s\S]*?Audio\s*\/\s*(?:Dialog\s*\/\s*VO|Lisan):\s*"?([^"\n]+)"?/i);

      setTitle(card.title || '');
      if (card.pillar) {
        setPillar(card.pillar);
        setPillarTouched(true);
      }
      setHookPrimary(hookMatch?.[1]?.trim() || card.captionSnippet || '');
      setBridgeAudio(bridgeMatch?.[1]?.trim() || '');
      setCtaAudio(ctaMatch?.[1]?.trim() || '');
      setAiBriefNotes(card.notes || '');
      setAiGeneratedOutput(rawCaption);
      setAiStructuredSop(null);
      setAiUsedModel('arsip');
      setOutputSourceMode(rawCaption ? 'ai' : 'local');
      setGeneratedSourceLabel('Naskah Arsip Tersimpan');
    }

    setEditingCardId(card.id);
    setIsScriptGenerated(true);
    setActiveTab('builder');
    setEditorViewMode('form');
    setSaveErrorMsg('');
    setRecalledNotice(`Draf "${card.title}" berhasil dipanggil ke editor. Ubah isian atau generate ulang, lalu klik Perbarui Skrip Tersimpan.`);

    setTimeout(() => {
      const topEl = document.getElementById('script-builder-editor-top');
      if (topEl) topEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const handleApplyAiToForm = () => {
    if (!aiStructuredSop) return;
    if (aiStructuredSop.topicTitle) setTitle(aiStructuredSop.topicTitle);
    if (displaySop.pillarText) {
      setPillar(displaySop.pillarText);
      setPillarTouched(true);
    }
    if (
      aiStructuredSop.objective === 'awareness' ||
      aiStructuredSop.objective === 'engagement' ||
      aiStructuredSop.objective === 'conversion'
    ) {
      setObjective(aiStructuredSop.objective);
      setObjectiveTouched(true);
    }
    if (aiStructuredSop.keyword) setTargetKeyword(aiStructuredSop.keyword);
    if (aiStructuredSop.targetDuration) setTargetDuration(aiStructuredSop.targetDuration);
    if (aiStructuredSop.hooks?.optionA) setHookPrimary(aiStructuredSop.hooks.optionA);
    if (aiStructuredSop.hooks?.optionB) setHookAlt1(aiStructuredSop.hooks.optionB);
    if (aiStructuredSop.hooks?.optionC) setHookAlt2(aiStructuredSop.hooks.optionC);
    if (aiStructuredSop.scriptTable?.hook?.visual) setHookVisualText(aiStructuredSop.scriptTable.hook.visual);
    if (aiStructuredSop.scriptTable?.hook?.emotion) setHookEmotion(aiStructuredSop.scriptTable.hook.emotion);
    if (aiStructuredSop.scriptTable?.bridge?.audio) setBridgeAudio(aiStructuredSop.scriptTable.bridge.audio);
    if (aiStructuredSop.scriptTable?.bridge?.visual) setBridgeVisualText(aiStructuredSop.scriptTable.bridge.visual);
    if (aiStructuredSop.scriptTable?.bridge?.emotion) setBridgeEmotion(aiStructuredSop.scriptTable.bridge.emotion);
    if (aiStructuredSop.scriptTable?.body?.audio) setBodyAudio(aiStructuredSop.scriptTable.body.audio);
    if (aiStructuredSop.scriptTable?.body?.visual) setBodyVisualText(aiStructuredSop.scriptTable.body.visual);
    if (aiStructuredSop.scriptTable?.body?.emotion) setBodyEmotion(aiStructuredSop.scriptTable.body.emotion);
    if (aiStructuredSop.scriptTable?.cta?.audio) setCtaAudio(aiStructuredSop.scriptTable.cta.audio);
    if (aiStructuredSop.scriptTable?.cta?.visual) setCtaVisualText(aiStructuredSop.scriptTable.cta.visual);
    if (aiStructuredSop.scriptTable?.cta?.emotion) setCtaEmotion(aiStructuredSop.scriptTable.cta.emotion);
    setRecalledNotice('Hasil Gemini AI berhasil disalin ke seluruh kolom form editor di atas.');
    const topEl = document.getElementById('script-builder-editor-top');
    if (topEl) topEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleGenerateWithGemini = async () => {
    const outputEl = document.getElementById('sop-seven-part-output');
    if (outputEl) {
      outputEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    if (!hasAnyGeminiKey) {
      setShowKeyDrawer(true);
      setAiError(
        'Belum ada Free Key Gemini. Ambil key gratis tanpa kartu kredit di Google AI Studio lalu tempel di bawah, atau klik Generate Naskah Lokal SOP.'
      );
      return;
    }

    setAiLoading(true);
    setAiError('');
    try {
      const res = await fetch('/api/generate-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: generateAiMasterPrompt(),
          apiKey: localGeminiKey.trim() || undefined,
          structured: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || (!data?.structured && !data?.output)) {
        setAiError(data?.error || 'Gagal menghasilkan variasi AI. Kamu tetap bisa klik Generate Naskah Lokal SOP.');
        return;
      }
      const usedModel = data.model || 'gemini';
      const structuredData = (data.structured || null) as AiStructuredSop | null;
      setAiStructuredSop(structuredData);
      setAiGeneratedOutput(data.output || '');
      setAiUsedModel(usedModel);
      if (structuredData?.pillar?.trim() && (!pillarTouched || !pillar.trim())) {
        setPillar(structuredData.pillar.trim());
      }
      if (
        !objectiveTouched &&
        (structuredData?.objective === 'awareness' ||
          structuredData?.objective === 'engagement' ||
          structuredData?.objective === 'conversion')
      ) {
        setObjective(structuredData.objective);
      }
      setAiGeneratedAt(
        new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
      setOutputSourceMode('ai');
      setIsScriptGenerated(true);
      setGeneratedSourceLabel(`Hasil Gemini AI (${usedModel})`);
      setActiveSopSectionFilter(0);
      setSaveErrorMsg('');
    } catch {
      setAiError('Koneksi jaringan terputus saat menghubungi Gemini API. Kamu tetap bisa klik Generate Naskah Lokal SOP.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleCopyAiPrompt = () => {
    const promptText = generateAiMasterPrompt();
    navigator.clipboard.writeText(promptText);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2200);
  };

  const handleCopyFullSopOutput = () => {
    navigator.clipboard.writeText(activeFullOutputText);
    setCopiedFullSop(true);
    setTimeout(() => setCopiedFullSop(false), 2200);
  };

  const handleCopyCaptionOption = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCaptionKey(key);
    setTimeout(() => setCopiedCaptionKey(''), 2200);
  };

  const handleCopySavedCardScript = (card: ContentCardItem) => {
    navigator.clipboard.writeText(card.caption || card.captionSnippet || card.title);
    setCopiedSavedCardId(card.id);
    setTimeout(() => setCopiedSavedCardId(''), 2200);
  };

  const handleCopyScript = () => {
    const text = generateFormattedScript();
    navigator.clipboard.writeText(text);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2200);
  };

  const handleCopyTable = () => {
    const tableText = generateMarkdownTable();
    navigator.clipboard.writeText(tableText);
    setCopiedTable(true);
    setTimeout(() => setCopiedTable(false), 2200);
  };

  const handleDownloadScript = () => {
    const element = document.createElement('a');
    const file = new Blob([activeFullOutputText], { type: 'text/plain;charset=utf-8' });
    element.href = URL.createObjectURL(file);
    element.download = `sop-7-bagian-${(displaySop.topicText || title || 'konten').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const handlePrintSopDocument = () => {
    setActiveSopSectionFilter(0);
    setTimeout(() => {
      window.print();
    }, 80);
  };

  const handleSaveToCalendar = (forceCreateNew = false) => {
    setSaveErrorMsg('');
    if (!isScriptGenerated) {
      setSaveErrorMsg(
        'Naskah belum digenerate. Klik Generate Variasi Gemini AI atau Generate Naskah Lokal SOP terlebih dahulu agar status naskah jadi sebelum disimpan.'
      );
      return;
    }

    const resolvedTitle =
      (outputSourceMode === 'ai' && aiStructuredSop?.topicTitle?.trim()) ||
      title.trim() ||
      aiBriefNotes.trim().slice(0, 80) ||
      (aiGeneratedOutput.trim() ? `Skrip AI: ${pillar || 'Konten'} (${currentBrand?.name || 'Klien'})` : displaySop.topicText);

    if (!resolvedTitle) {
      setSaveErrorMsg('Isi Judul Konten atau Arahan Singkat AI terlebih dahulu sebelum menyimpan.');
      const titleInput = document.getElementById('script-builder-title-input');
      if (titleInput) titleInput.focus();
      return;
    }
    if (!onCreateCard || !currentBrand?.id) {
      setSaveErrorMsg('Pilih klien aktif terlebih dahulu sebelum menyimpan skrip.');
      return;
    }

    const resolvedPillar =
      (outputSourceMode === 'ai' ? displaySop.pillarText : pillar.trim() || sopSevenParts.pillarText) ||
      availablePillars[0] ||
      'Umum';
    const resolvedObjective =
      outputSourceMode === 'ai' &&
      (displaySop.objectiveText === 'awareness' ||
        displaySop.objectiveText === 'engagement' ||
        displaySop.objectiveText === 'conversion')
        ? displaySop.objectiveText
        : objective;

    const scriptText = activeFullOutputText;
    const snapshot: ScriptDraftSnapshot = {
      title: resolvedTitle,
      pillar: resolvedPillar,
      targetAudience,
      objective: resolvedObjective,
      targetDuration,
      targetKeyword,
      selectedHookType,
      hookPrimary,
      hookAlt1,
      hookAlt2,
      hookVisualText,
      hookEmotion,
      bridgeVisualText,
      bridgeAudio,
      bridgeEmotion,
      bodyVisualText,
      bodyAudio,
      bodyEmotion,
      ctaVisualText,
      ctaAudio,
      ctaEmotion,
      aiBriefNotes,
      aiGeneratedOutput,
      aiStructuredSop,
      aiUsedModel,
      outputSourceMode,
    };

    const existingCard =
      !forceCreateNew && editingCardId ? savedCards.find((c) => c.id === editingCardId) : undefined;

    if (existingCard && onUpdateCard) {
      const updatedCard: ContentCardItem = {
        ...existingCard,
        title: resolvedTitle,
        pillar: resolvedPillar || existingCard.pillar || availablePillars[0] || 'Umum',
        caption: scriptText,
        captionSnippet: displaySop.hookA.slice(0, 140),
        notes: `SOP 7 Bagian (${outputSourceMode === 'ai' ? `Gemini AI: ${aiUsedModel}` : 'Generator Lokal'}). Hook: ${activeHookMeta.title} (${activeHookMeta.number}). Pacing: ${displaySop.pacingLabel}. QC: ${displaySop.qcPassTotal}/${displaySop.qcEvaluations.length}.`,
      };
      writeDraftSnapshot(updatedCard.id, snapshot);
      onUpdateCard(updatedCard);
      setSaveSuccessMsg(`Perubahan skrip "${resolvedTitle}" berhasil diperbarui di Daftar Skrip dan Kalender.`);
    } else {
      const newId = `card-${Date.now()}`;
      const newCard: ContentCardItem = {
        id: newId,
        brandId: currentBrand.id,
        title: resolvedTitle,
        week: 'Week 1',
        format: 'Video',
        platform: 'TikTok & Reels',
        pillar: resolvedPillar,
        caption: scriptText,
        captionSnippet: displaySop.hookA.slice(0, 140),
        notes: `SOP 7 Bagian (${outputSourceMode === 'ai' ? `Gemini AI: ${aiUsedModel}` : 'Generator Lokal'}). Hook: ${activeHookMeta.title} (${activeHookMeta.number}). Pacing: ${displaySop.pacingLabel}. QC: ${displaySop.qcPassTotal}/${displaySop.qcEvaluations.length}.`,
        status: 'copywriting',
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        assignee: {
          name: 'Senior Writer',
          role: 'Script Writer',
          avatarBg: '#4338E8',
        },
      };
      writeDraftSnapshot(newId, snapshot);
      onCreateCard(newCard);
      setEditingCardId(newId);
      setSaveSuccessMsg('Skrip jadi tersimpan ke Daftar Skrip di bawah dan Kalender Produksi.');
    }

    setTimeout(() => {
      setSaveSuccessMsg('');
    }, 5000);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* =========================================================================
          TOP COMMAND BANNER (SOP STRATEGI PENULISAN KONTEN KREATIF v2.0)
          ========================================================================= */}
      <div
        className="no-print"
        style={{
          background: 'linear-gradient(135deg, #0B1038 0%, #161A42 50%, #232258 100%)',
          borderRadius: 'var(--radius-md)',
          padding: '22px 26px',
          color: '#FFFFFF',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          boxShadow: '0 4px 20px rgba(11, 16, 56, 0.15)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
              <span
                style={{
                  background: 'rgba(255, 255, 255, 0.15)',
                  padding: '4px 10px',
                  borderRadius: '12px',
                  fontSize: '12px',
                  fontWeight: 700,
                  letterSpacing: '0.5px',
                  textTransform: 'uppercase',
                }}
              >
                SOP KONTEN v2.0 & DATA AKUN MASTER
              </span>
              <span style={{ fontSize: '13px', color: '#B4B9DC' }}>Senior Writer & Creative Director</span>
            </div>
            <h2 style={{ fontSize: '22px', fontWeight: 800, margin: 0, letterSpacing: '-0.3px', color: '#FFFFFF' }}>
              Skrip Builder — Mesin Retensi Video Pendek
            </h2>
            <p style={{ fontSize: '14px', color: '#B4B9DC', margin: '6px 0 0', maxWidth: '640px', lineHeight: 1.5 }}>
              Standardisasi penulisan skenario video <strong>Formula 4-Bagian</strong> (Hook, Bridge, Body, CTA), 
              <strong> 9 Klasifikasi Hook</strong>, evaluasi retensi 3 detik pertama, dan panduan Do&apos;s & Don&apos;ts klien.
            </p>
          </div>

          <div style={{ background: 'rgba(255, 255, 255, 0.08)', padding: '12px 16px', borderRadius: '8px', minWidth: '250px' }}>
            <span style={{ display: 'block', fontSize: '12px', color: '#CBD5E1', marginBottom: '6px', textTransform: 'uppercase', fontWeight: 700 }}>
              Klien Aktif
            </span>
            <MultipleChoiceSelector
              variant="dropdown"
              sheetTitle="Pilih Klien Aktif"
              placeholder="Pilih Klien"
              options={brands.map((b) => ({
                value: b.id,
                label: `${b.name} (${b.code})`,
                description: b.category,
                badge: b.code.slice(0, 3),
              }))}
              selectedValue={currentBrand?.id || ''}
              onSelect={(brandId) => onSelectBrand && onSelectBrand(brandId)}
            />
            {activeBrandProfile && (
              <span style={{ display: 'block', fontSize: '12px', color: '#CBD5E1', marginTop: '6px' }}>
                {activeBrandProfile.handle} | {activeBrandProfile.category.split('(')[0]}
              </span>
            )}
          </div>
        </div>

        {/* Brand Context & Guidelines Accordion Bar */}
        {activeBrandProfile && (
          <div
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              borderRadius: '8px',
              padding: '12px 14px',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', flexWrap: 'wrap' }}>
                <span style={{ background: 'var(--primary-600)', padding: '3px 9px', borderRadius: '4px', fontWeight: 700, fontSize: '12px' }}>
                  BRAND INTELLIGENCE
                </span>
                <span><strong>Voice & Tone:</strong> {activeBrandProfile.voiceTone.split('.')[0]}</span>
                <span style={{ color: '#B4B9DC' }}>•</span>
                <span><strong>Format:</strong> {activeBrandProfile.dominantFormat}</span>
                <span style={{ color: '#B4B9DC' }}>•</span>
                <span><strong>Hook Rekomendasi:</strong> {activeBrandProfile.recommendedHook}</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {/* 1-Click Load Preset */}
                {activeBrandProfile.presets.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleLoadPreset(activeBrandProfile.presets[0])}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      background: 'rgba(255, 255, 255, 0.18)',
                      border: '1px solid rgba(255, 255, 255, 0.25)',
                      color: '#FFFFFF',
                      padding: '6px 12px',
                      borderRadius: '6px',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <Sparkles size={14} color="#F59E3F" />
                    <span>Muat Blueprint: {activeBrandProfile.presets[0].name}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowBrandGuidelines(!showBrandGuidelines)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    background: 'none',
                    border: 'none',
                    color: '#B4B9DC',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <span>{showBrandGuidelines ? 'Tutup Panduan' : 'Lihat Do’s & Don’ts'}</span>
                  {showBrandGuidelines ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
              </div>
            </div>

            {/* Expanded Brand Guidelines (Do's & Don'ts from dataAkun.md) */}
            {showBrandGuidelines && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                  gap: '12px',
                  paddingTop: '8px',
                  borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                  marginTop: '4px',
                }}
              >
                <div style={{ background: 'rgba(34, 160, 107, 0.12)', padding: '12px 14px', borderRadius: '6px', borderLeft: '3px solid #22A06B' }}>
                  <span style={{ fontSize: '13px', fontWeight: 800, color: '#34C77B', display: 'block', marginBottom: '6px' }}>
                    ✅ BRAND DO&apos;S ({activeBrandProfile.brandName})
                  </span>
                  <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '13px', color: '#F1F5F9', lineHeight: 1.5 }}>
                    {activeBrandProfile.dos.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>

                <div style={{ background: 'rgba(239, 68, 68, 0.12)', padding: '12px 14px', borderRadius: '6px', borderLeft: '3px solid #EF4444' }}>
                  <span style={{ fontSize: '13px', fontWeight: 800, color: '#F87171', display: 'block', marginBottom: '6px' }}>
                    ❌ BRAND DON&apos;TS (Wajib Dihindari)
                  </span>
                  <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '13px', color: '#F1F5F9', lineHeight: 1.5 }}>
                    {activeBrandProfile.donts.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* =========================================================================
          MAIN NAVIGATION SUB-TABS (MOBILE TOUCH FRIENDLY)
          ========================================================================= */}
      <div className="script-nav-tabs-wrapper no-print">
        <button
          type="button"
          onClick={() => setActiveTab('builder')}
          className="script-tab-btn"
          style={{
            background: activeTab === 'builder' ? 'var(--primary-600)' : 'transparent',
            color: activeTab === 'builder' ? '#FFFFFF' : 'var(--text-secondary)',
          }}
        >
          <FileText size={17} />
          <span>Editor Skrip & Pacing SOP</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('handbook')}
          className="script-tab-btn"
          style={{
            background: activeTab === 'handbook' ? 'var(--primary-600)' : 'transparent',
            color: activeTab === 'handbook' ? '#FFFFFF' : 'var(--text-secondary)',
          }}
        >
          <BookOpen size={17} />
          <span>9 Klasifikasi Hook & SOP Handbook</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('rubric')}
          className="script-tab-btn"
          style={{
            background: activeTab === 'rubric' ? 'var(--primary-600)' : 'transparent',
            color: activeTab === 'rubric' ? '#FFFFFF' : 'var(--text-secondary)',
          }}
        >
          <ShieldCheck size={17} />
          <span>Rubrik Skor Hook & Anti-Pattern</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('kpi')}
          className="script-tab-btn"
          style={{
            background: activeTab === 'kpi' ? 'var(--primary-600)' : 'transparent',
            color: activeTab === 'kpi' ? '#FFFFFF' : 'var(--text-secondary)',
          }}
        >
          <Target size={17} />
          <span>Target KPI & Diagnosis (BAB 4)</span>
        </button>
      </div>

      {/* =========================================================================
          TAB 1: SCRIPT BUILDER WORKSPACE
          ========================================================================= */}
      {activeTab === 'builder' && (
        <>
        <div className="script-builder-main-grid no-print">
          {/* Main Content Area */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* View Mode Toolbar: Form / Table / Muted Preview */}
            <div
              style={{
                background: '#FFFFFF',
                borderRadius: '8px',
                padding: '10px 14px',
                border: '1px solid var(--border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setEditorViewMode('form')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 14px',
                    borderRadius: '6px',
                    border: 'none',
                    background: editorViewMode === 'form' ? 'var(--primary-50)' : 'transparent',
                    color: editorViewMode === 'form' ? 'var(--primary-600)' : 'var(--text-secondary)',
                    fontWeight: 600,
                    fontSize: '13px',
                    cursor: 'pointer',
                    minHeight: '38px',
                  }}
                >
                  <FileText size={15} />
                  <span>Formulir Editor 4-Bagian</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEditorViewMode('table')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 14px',
                    borderRadius: '6px',
                    border: 'none',
                    background: editorViewMode === 'table' ? 'var(--primary-50)' : 'transparent',
                    color: editorViewMode === 'table' ? 'var(--primary-600)' : 'var(--text-secondary)',
                    fontWeight: 600,
                    fontSize: '13px',
                    cursor: 'pointer',
                    minHeight: '38px',
                  }}
                >
                  <Table size={15} />
                  <span>Tabel Standar SOP (BAB 3.2)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEditorViewMode('muted')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 14px',
                    borderRadius: '6px',
                    border: 'none',
                    background: editorViewMode === 'muted' ? 'var(--primary-50)' : 'transparent',
                    color: editorViewMode === 'muted' ? 'var(--primary-600)' : 'var(--text-secondary)',
                    fontWeight: 600,
                    fontSize: '13px',
                    cursor: 'pointer',
                    minHeight: '38px',
                  }}
                >
                  <VolumeX size={15} />
                  <span>Simulasi Muted-First (BAB 3.4)</span>
                </button>
              </div>

              {/* Word Count & Duration Indicator in Toolbar */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    padding: '4px 10px',
                    borderRadius: '12px',
                    background: pacingInfo.status === 'ideal' ? '#E6F7EE' : '#FFF4DC',
                    color: pacingInfo.status === 'ideal' ? '#22A06B' : '#F5A524',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                  }}
                >
                  <Clock size={13} />
                  {pacingInfo.totalWords} kata (~{pacingInfo.estimatedSeconds} dtk)
                </span>
              </div>
            </div>

            {/* ===================================================================
                VIEW MODE 1: FORMULIR EDITOR 4-BAGIAN
                =================================================================== */}
            {editorViewMode === 'form' && (
              <>
                {/* Step 1: Content Brief & Sasaran Video */}
                <div
                  id="script-builder-editor-top"
                  style={{
                    background: '#FFFFFF',
                    borderRadius: 'var(--radius-md)',
                    padding: '20px',
                    border: '1px solid var(--border)',
                    boxShadow: 'var(--shadow-sm)',
                  }}
                >
                  {editingCardId && (
                    <div
                      role="status"
                      style={{
                        background: '#EEF0FF',
                        border: '1px solid #4338E8',
                        color: 'var(--navy-900)',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        fontSize: '13px',
                        fontWeight: 600,
                        marginBottom: '14px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '10px',
                      }}
                    >
                      <span>
                        {recalledNotice ||
                          `Sedang mengedit draf tersimpan: "${title || sopSevenParts.topicText}". Klik Perbarui Skrip Tersimpan setelah selesai.`}
                      </span>
                      <button
                        type="button"
                        onClick={handleClearForFullAi}
                        style={{
                          background: '#FFFFFF',
                          color: 'var(--primary-600)',
                          border: '1px solid var(--primary-600)',
                          borderRadius: '6px',
                          padding: '6px 12px',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          minHeight: '44px',
                        }}
                      >
                        Buat Skrip Baru (Lepas Draf)
                      </button>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '12px', fontWeight: 800, color: 'var(--primary-600)', background: 'var(--primary-50)', padding: '3px 8px', borderRadius: '4px' }}>
                        LANGKAH 01
                      </span>
                      <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: 'var(--navy-900)' }}>
                        Content Brief & Pilar Sasaran
                      </h3>
                    </div>

                    <button
                      type="button"
                      className="sop-action-btn"
                      onClick={handleClearForFullAi}
                      title="Kosongkan seluruh kolom draft agar Gemini AI merancang topik, hook, body, dan CTA dari nol sesuai profil klien"
                      style={{
                        background: '#F8FAFC',
                        color: 'var(--navy-900)',
                        borderColor: '#CBD5E1',
                        padding: '8px 12px',
                        fontSize: '12px',
                      }}
                    >
                      <RotateCcw size={14} aria-hidden="true" />
                      <span>Mode Full AI (Kosongkan Draft)</span>
                    </button>
                  </div>

                  {fullAiModeNotice && (
                    <div
                      role="status"
                      style={{
                        background: 'var(--primary-50)',
                        border: '1px solid var(--primary-100)',
                        color: 'var(--navy-900)',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        fontSize: '13px',
                        fontWeight: 600,
                        marginBottom: '14px',
                      }}
                    >
                      {fullAiModeNotice}
                    </div>
                  )}

                  <div className="script-two-col-grid">
                    <div style={{ gridColumn: '1 / -1', background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: '8px', padding: '12px 14px' }}>
                      <label htmlFor="script-builder-ai-notes" style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: 'var(--navy-900)', marginBottom: '4px' }}>
                        Arahan Singkat / Ide Mentah untuk AI (Opsional)
                      </label>
                      <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '0 0 8px', lineHeight: 1.4 }}>
                        Bingung mengisi kolom di bawah? Tulis 1 kalimat santai di sini (atau kosongkan semua kolom di bawah), lalu langsung klik <strong>Generate Variasi Gemini AI</strong>.
                      </p>
                      <textarea
                        id="script-builder-ai-notes"
                        rows={2}
                        value={aiBriefNotes}
                        onChange={(e) => setAiBriefNotes(e.target.value)}
                        placeholder="Contoh: bahas promo akhir bulan buat mahasiswa yang males kena macet, gaya santai, jangan terlalu jualan..."
                        style={{
                          width: '100%',
                          padding: '10px 12px',
                          borderRadius: '6px',
                          border: '1px solid #CBD5E1',
                          background: '#FFFFFF',
                          fontSize: '13.5px',
                          lineHeight: 1.45,
                          resize: 'vertical',
                        }}
                      />
                    </div>

                    <div style={{ gridColumn: '1 / -1' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                        <label htmlFor="script-builder-title-input" style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
                          Judul Konten / Topik Utama (Opsional jika pakai AI)
                        </label>
                        <MultipleChoiceSelector
                          variant="text"
                          triggerLabel="Pilih judul"
                          sheetTitle="Pilih Rekomendasi Judul Konten"
                          options={brandChoices.titles}
                          selectedValue={title}
                          onSelect={(val) => {
                            setTitle(val);
                            setSaveErrorMsg('');
                          }}
                        />
                      </div>
                      <input
                        id="script-builder-title-input"
                        type="text"
                        value={title}
                        onChange={(e) => {
                          setTitle(e.target.value);
                          if (saveErrorMsg) setSaveErrorMsg('');
                        }}
                        placeholder="Kosongkan agar AI menentukan topik terbaik, atau ketik judul manual..."
                        style={{
                          width: '100%',
                          padding: '10px 14px',
                          borderRadius: '8px',
                          border: '1px solid var(--border)',
                          fontSize: '14px',
                          outline: 'none',
                        }}
                      />
                    </div>

                    <div>
                      <span style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px' }}>
                        Pilar Konten (SOP BAB 7)
                      </span>
                      <MultipleChoiceSelector
                        variant="dropdown"
                        allowAiAuto={true}
                        sheetTitle="Pilih Pilar Konten (SOP BAB 7)"
                        placeholder="Otomatis oleh AI (Sesuai isi brief)"
                        options={availablePillars}
                        selectedValue={pillar}
                        onSelect={(val) => {
                          setPillar(val);
                          setPillarTouched(Boolean(val));
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px' }}>
                        Tujuan Konten (Wajib SATU Tujuan)
                      </label>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        {(['awareness', 'engagement', 'conversion'] as const).map((obj) => (
                          <button
                            key={obj}
                            type="button"
                            onClick={() => {
                              setObjective(obj);
                              setObjectiveTouched(true);
                            }}
                            style={{
                              flex: 1,
                              padding: '8px 6px',
                              borderRadius: '6px',
                              border: objective === obj ? '1.5px solid var(--primary-600)' : '1px solid var(--border)',
                              background: objective === obj ? 'var(--primary-50)' : '#FFFFFF',
                              color: objective === obj ? 'var(--primary-600)' : 'var(--text-secondary)',
                              fontSize: '12px',
                              fontWeight: 700,
                              textTransform: 'capitalize',
                              cursor: 'pointer',
                              minHeight: '44px',
                            }}
                          >
                            {obj}
                          </button>
                        ))}
                      </div>
                      <div style={{ marginTop: '10px' }}>
                        <span style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                          Target Durasi Video
                        </span>
                        <MultipleChoiceSelector
                          variant="dropdown"
                          sheetTitle="Pilih Target Durasi Video"
                          placeholder="Pilih durasi"
                          options={STANDARD_DURATION_CHOICES}
                          selectedValue={targetDuration}
                          onSelect={(val) => setTargetDuration(val)}
                        />
                      </div>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                        <label htmlFor="script-builder-audience-input" style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
                          Target Audiens Spesifik (Persona)
                        </label>
                        <MultipleChoiceSelector
                          variant="text"
                          triggerLabel="Pilih persona"
                          sheetTitle="Pilih Target Audiens (Persona)"
                          options={brandChoices.audiences}
                          selectedValue={targetAudience}
                          onSelect={(val) => setTargetAudience(val)}
                        />
                      </div>
                      <input
                        id="script-builder-audience-input"
                        type="text"
                        value={targetAudience}
                        onChange={(e) => setTargetAudience(e.target.value)}
                        placeholder="Atau ketik persona spesifik di sini..."
                        style={{
                          width: '100%',
                          padding: '10px 14px',
                          borderRadius: '8px',
                          border: '1px solid var(--border)',
                          fontSize: '14px',
                          outline: 'none',
                        }}
                      />
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                        <label htmlFor="script-builder-keyword-input" style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
                          Keyword Utama (SEO Sosmed Triple Mention)
                        </label>
                        <MultipleChoiceSelector
                          variant="text"
                          triggerLabel="Pilih keyword"
                          sheetTitle="Pilih Keyword Utama SEO Sosmed"
                          options={brandChoices.keywords}
                          selectedValue={targetKeyword}
                          onSelect={(val) => setTargetKeyword(val)}
                        />
                      </div>
                      <input
                        id="script-builder-keyword-input"
                        type="text"
                        value={targetKeyword}
                        onChange={(e) => setTargetKeyword(e.target.value)}
                        placeholder="Kosongkan agar AI pilih keyword SEO otomatis, atau ketik manual..."
                        style={{
                          width: '100%',
                          padding: '10px 14px',
                          borderRadius: '8px',
                          border: '1px solid var(--border)',
                          fontSize: '14px',
                          outline: 'none',
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Step 2: Hook Selection & Layered Hook (0-3 detik) */}
                <div
                  style={{
                    background: '#FFFFFF',
                    borderRadius: 'var(--radius-md)',
                    padding: '20px',
                    border: '1px solid var(--border)',
                    boxShadow: 'var(--shadow-sm)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '12px', fontWeight: 800, color: '#F59E3F', background: '#FFF4DC', padding: '3px 8px', borderRadius: '4px' }}>
                        LANGKAH 02
                      </span>
                      <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: 'var(--navy-900)' }}>
                        Pilih Mekanisme Hook (SOP BAB 2)
                      </h3>
                    </div>
                    <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                      Tulis 5 opsi, pilih 1 terbaik + 2 cadangan
                    </span>
                  </div>

                  <div style={{ marginBottom: '14px' }}>
                    <span style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                      Mekanisme Hook Aktif (9 Klasifikasi SOP)
                    </span>
                    <MultipleChoiceSelector
                      variant="dropdown"
                      sheetTitle="Pilih Mekanisme Hook (SOP BAB 2)"
                      placeholder="Pilih mekanisme hook"
                      options={HOOK_CATEGORIES.map((hook) => ({
                        value: hook.id,
                        label: `${hook.number}. ${hook.title}`,
                        description: `${hook.tagline} | Risiko: ${hook.riskLevel}`,
                        badge: hook.number,
                      }))}
                      selectedValue={selectedHookType}
                      onSelect={(hookId) => setSelectedHookType(hookId)}
                    />
                  </div>

                  {/* Active Hook Formula Banner */}
                  <div
                    style={{
                      background: '#F7F8FC',
                      borderRadius: '8px',
                      padding: '12px 16px',
                      borderLeft: '4px solid var(--primary-600)',
                      marginBottom: '16px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--primary-600)' }}>
                        Formula: {activeHookMeta.formula}
                      </span>
                      <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                        Tingkat Risiko: {activeHookMeta.riskBadge}
                      </span>
                    </div>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '0 0 6px' }}>
                      {activeHookMeta.tagline} — {activeHookMeta.whenToUse}
                    </p>
                    <div style={{ fontSize: '11px', color: 'var(--navy-900)', background: '#FFFFFF', padding: '6px 10px', borderRadius: '4px', border: '1px solid var(--border)' }}>
                      <strong>Contoh SOP:</strong> &ldquo;{activeHookMeta.examples[0]}&rdquo;
                    </div>
                  </div>

                  {/* Anti-Pattern Alert if Detected */}
                  {antiPatternResult.found && (
                    <div
                      style={{
                        background: '#FDECEC',
                        borderRadius: '6px',
                        padding: '10px 14px',
                        border: '1px solid #FCA5A5',
                        marginBottom: '14px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <AlertTriangle size={16} color="#EF4444" />
                      <span style={{ fontSize: '12px', color: '#991B1B', fontWeight: 600 }}>
                        Peringatan Anti-Pattern (SOP BAB 2.8): Terdeteksi frasa terlarang &ldquo;{antiPatternResult.matches.join(', ')}&rdquo;. Hapus basa-basi dan langsung masuk ke poin utama!
                      </span>
                    </div>
                  )}

                  {/* Layered Hook Inputs (0-3 detik) */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                        <label htmlFor="script-builder-hook-input" style={{ fontSize: '13px', fontWeight: 700, color: 'var(--navy-900)' }}>
                          1. Hook Utama (Audio / Lisan) *
                        </label>
                        <MultipleChoiceSelector
                          variant="text"
                          triggerLabel="Pilih hook"
                          sheetTitle={`Pilih Rekomendasi ${activeHookMeta.title}`}
                          options={hookPrimaryChoices}
                          selectedValue={hookPrimary}
                          onSelect={(val) => setHookPrimary(val)}
                        />
                      </div>
                      <input
                        id="script-builder-hook-input"
                        type="text"
                        value={hookPrimary}
                        onChange={(e) => setHookPrimary(e.target.value)}
                        placeholder="Kosongkan agar AI rancang hook otomatis sesuai formula SOP, atau ketik manual..."
                        style={{
                          width: '100%',
                          padding: '10px 12px',
                          borderRadius: '6px',
                          border: '1px solid var(--border)',
                          fontSize: '14px',
                          outline: 'none',
                        }}
                      />
                    </div>

                    <div className="script-two-col-grid">
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                          <label htmlFor="script-builder-hook-visual" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                            Visual & Text on Screen (Muted-First)
                          </label>
                          <MultipleChoiceSelector
                            variant="text"
                            triggerLabel="Pilih visual"
                            sheetTitle="Pilih Visual & Teks Layar Hook"
                            options={HOOK_VISUAL_CHOICES}
                            selectedValue={hookVisualText}
                            onSelect={(val) => setHookVisualText(val)}
                          />
                        </div>
                        <input
                          id="script-builder-hook-visual"
                          type="text"
                          value={hookVisualText}
                          onChange={(e) => setHookVisualText(e.target.value)}
                          placeholder="Kosongkan agar AI rancang visual Muted-First, atau tulis manual..."
                          style={{
                            width: '100%',
                            padding: '10px 12px',
                            borderRadius: '6px',
                            border: '1px solid var(--border)',
                            fontSize: '13px',
                            outline: 'none',
                          }}
                        />
                      </div>

                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                          <label htmlFor="script-builder-hook-emotion" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                            Emosi Target & Intonasi
                          </label>
                          <MultipleChoiceSelector
                            variant="text"
                            triggerLabel="Pilih emosi"
                            sheetTitle="Pilih Emosi Target Hook"
                            options={HOOK_EMOTION_CHOICES}
                            selectedValue={hookEmotion}
                            onSelect={(val) => setHookEmotion(val)}
                          />
                        </div>
                        <input
                          id="script-builder-hook-emotion"
                          type="text"
                          value={hookEmotion}
                          onChange={(e) => setHookEmotion(e.target.value)}
                          placeholder="Atau ketik emosi target manual..."
                          style={{
                            width: '100%',
                            padding: '10px 12px',
                            borderRadius: '6px',
                            border: '1px solid var(--border)',
                            fontSize: '13px',
                            outline: 'none',
                          }}
                        />
                      </div>
                    </div>

                    <div style={{ background: '#F7F8FC', padding: '16px', borderRadius: '8px', display: 'flex', flexDirection: 'column', gap: '12px', border: '1px solid var(--border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                        <span style={{ fontSize: '12px', fontWeight: 800, color: 'var(--navy-900)', textTransform: 'uppercase' }}>
                          Kandidat Hook Cadangan (A/B Testing - SOP BAB 1.1)
                        </span>
                      </div>

                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                          <label htmlFor="script-builder-hook-alt1" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                            Cadangan 1
                          </label>
                          {hookPrimaryChoices.length > 1 && (
                            <MultipleChoiceSelector
                              variant="text"
                              triggerLabel="Pilih cadangan 1"
                              sheetTitle="Pilih Kandidat Hook Cadangan 1"
                              options={hookPrimaryChoices.slice(1, 4)}
                              selectedValue={hookAlt1}
                              onSelect={(val) => setHookAlt1(val)}
                            />
                          )}
                        </div>
                        <input
                          id="script-builder-hook-alt1"
                          type="text"
                          value={hookAlt1}
                          onChange={(e) => setHookAlt1(e.target.value)}
                          placeholder="Kandidat Hook Cadangan 1 (Mekanisme berbeda)"
                          style={{
                            width: '100%',
                            padding: '10px 12px',
                            borderRadius: '6px',
                            border: '1px solid var(--border)',
                            fontSize: '13px',
                            background: '#FFFFFF',
                            outline: 'none',
                          }}
                        />
                      </div>

                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                          <label htmlFor="script-builder-hook-alt2" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                            Cadangan 2
                          </label>
                          {hookPrimaryChoices.length > 2 && (
                            <MultipleChoiceSelector
                              variant="text"
                              triggerLabel="Pilih cadangan 2"
                              sheetTitle="Pilih Kandidat Hook Cadangan 2"
                              options={hookPrimaryChoices.slice(2, 5)}
                              selectedValue={hookAlt2}
                              onSelect={(val) => setHookAlt2(val)}
                            />
                          )}
                        </div>
                        <input
                          id="script-builder-hook-alt2"
                          type="text"
                          value={hookAlt2}
                          onChange={(e) => setHookAlt2(e.target.value)}
                          placeholder="Kandidat Hook Cadangan 2"
                          style={{
                            width: '100%',
                            padding: '10px 12px',
                            borderRadius: '6px',
                            border: '1px solid var(--border)',
                            fontSize: '13px',
                            background: '#FFFFFF',
                            outline: 'none',
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Step 3: Beat 2, 3, 4 (Bridge, Body, CTA) */}
                <div
                  style={{
                    background: '#FFFFFF',
                    borderRadius: 'var(--radius-md)',
                    padding: '20px',
                    border: '1px solid var(--border)',
                    boxShadow: 'var(--shadow-sm)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '18px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--primary-600)', background: 'var(--primary-50)', padding: '2px 8px', borderRadius: '4px' }}>
                      LANGKAH 03
                    </span>
                    <h3 style={{ fontSize: '15px', fontWeight: 700, margin: 0, color: 'var(--navy-900)' }}>
                      Penulisan Bridge, Body & CTA (SOP BAB 3)
                    </h3>
                  </div>

                  {/* BEAT 2: BRIDGE (3-8 dtk) */}
                  <div style={{ borderLeft: '3px solid #3B6EF5', paddingLeft: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--navy-900)' }}>
                        2. BRIDGE | 3–8 detik (Jembatan Rasa Penasaran)
                      </span>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Tunda jawaban, tahan drop-off penonton</span>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                        <label htmlFor="script-builder-bridge-audio" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                          Dialog / Audio Lisan (Bridge)
                        </label>
                        <MultipleChoiceSelector
                          variant="text"
                          triggerLabel="Pilih bridge"
                          sheetTitle="Pilih Rekomendasi Dialog Bridge"
                          options={brandChoices.bridgeAudios || []}
                          selectedValue={bridgeAudio}
                          onSelect={(val) => setBridgeAudio(val)}
                        />
                      </div>
                      <textarea
                        id="script-builder-bridge-audio"
                        rows={2}
                        value={bridgeAudio}
                        onChange={(e) => setBridgeAudio(e.target.value)}
                        placeholder="Kosongkan agar AI rancang dialog bridge otomatis, atau ketik manual..."
                        style={{ width: '100%', padding: '10px 12px', fontSize: '14px', borderRadius: '6px', border: '1px solid var(--border)', resize: 'vertical', lineHeight: 1.45 }}
                      />
                    </div>

                    <div className="script-two-col-grid">
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                          <label htmlFor="script-builder-bridge-visual" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                            Visual & Text on Screen
                          </label>
                          <MultipleChoiceSelector
                            variant="text"
                            triggerLabel="Pilih visual"
                            sheetTitle="Pilih Visual Bridge"
                            options={BRIDGE_VISUAL_CHOICES}
                            selectedValue={bridgeVisualText}
                            onSelect={(val) => setBridgeVisualText(val)}
                          />
                        </div>
                        <input
                          id="script-builder-bridge-visual"
                          type="text"
                          value={bridgeVisualText}
                          onChange={(e) => setBridgeVisualText(e.target.value)}
                          style={{ width: '100%', padding: '10px 12px', fontSize: '13px', borderRadius: '6px', border: '1px solid var(--border)' }}
                        />
                      </div>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                          <label htmlFor="script-builder-bridge-emotion" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                            Emosi Target
                          </label>
                          <MultipleChoiceSelector
                            variant="text"
                            triggerLabel="Pilih emosi"
                            sheetTitle="Pilih Emosi Target Bridge"
                            options={BRIDGE_EMOTION_CHOICES}
                            selectedValue={bridgeEmotion}
                            onSelect={(val) => setBridgeEmotion(val)}
                          />
                        </div>
                        <input
                          id="script-builder-bridge-emotion"
                          type="text"
                          value={bridgeEmotion}
                          onChange={(e) => setBridgeEmotion(e.target.value)}
                          style={{ width: '100%', padding: '10px 12px', fontSize: '13px', borderRadius: '6px', border: '1px solid var(--border)' }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* BEAT 3: BODY (8-50 dtk) */}
                  <div style={{ borderLeft: '3px solid #8B5CF6', paddingLeft: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                      <span style={{ fontSize: '14px', fontWeight: 800, color: 'var(--navy-900)' }}>
                        3. BODY | 8-50 detik (Penyampaian Nilai Utama)
                      </span>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Ganti visual tiap 2-4 dtk, lulus &apos;cut test&apos;</span>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                        <label htmlFor="script-builder-body-audio" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                          Isi Skrip Lisan (Body - Poin 1, 2, 3)
                        </label>
                        <MultipleChoiceSelector
                          variant="text"
                          triggerLabel="Pilih struktur body"
                          sheetTitle="Pilih Rekomendasi Struktur Body"
                          options={brandChoices.bodyAudios || []}
                          selectedValue={bodyAudio}
                          onSelect={(val) => setBodyAudio(val)}
                        />
                      </div>
                      <textarea
                        id="script-builder-body-audio"
                        rows={4}
                        value={bodyAudio}
                        onChange={(e) => setBodyAudio(e.target.value)}
                        placeholder="Kosongkan agar AI susun poin body otomatis sesuai SOP, atau tulis manual..."
                        style={{ width: '100%', padding: '10px 12px', fontSize: '14px', borderRadius: '6px', border: '1px solid var(--border)', resize: 'vertical', lineHeight: 1.45 }}
                      />
                    </div>

                    <div className="script-two-col-grid">
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                          <label htmlFor="script-builder-body-visual" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                            Arahan Visual / B-Roll / Teks Poin
                          </label>
                          <MultipleChoiceSelector
                            variant="text"
                            triggerLabel="Pilih visual"
                            sheetTitle="Pilih Visual Body"
                            options={BODY_VISUAL_CHOICES}
                            selectedValue={bodyVisualText}
                            onSelect={(val) => setBodyVisualText(val)}
                          />
                        </div>
                        <input
                          id="script-builder-body-visual"
                          type="text"
                          value={bodyVisualText}
                          onChange={(e) => setBodyVisualText(e.target.value)}
                          style={{ width: '100%', padding: '10px 12px', fontSize: '13px', borderRadius: '6px', border: '1px solid var(--border)' }}
                        />
                      </div>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                          <label htmlFor="script-builder-body-emotion" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                            Emosi Target
                          </label>
                          <MultipleChoiceSelector
                            variant="text"
                            triggerLabel="Pilih emosi"
                            sheetTitle="Pilih Emosi Target Body"
                            options={BODY_EMOTION_CHOICES}
                            selectedValue={bodyEmotion}
                            onSelect={(val) => setBodyEmotion(val)}
                          />
                        </div>
                        <input
                          id="script-builder-body-emotion"
                          type="text"
                          value={bodyEmotion}
                          onChange={(e) => setBodyEmotion(e.target.value)}
                          style={{ width: '100%', padding: '10px 12px', fontSize: '13px', borderRadius: '6px', border: '1px solid var(--border)' }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* BEAT 4: CTA & LOOP (50-60 dtk) */}
                  <div style={{ borderLeft: '3px solid #34C77B', paddingLeft: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                      <span style={{ fontSize: '14px', fontWeight: 800, color: 'var(--navy-900)' }}>
                        4. CTA & LOOP ENDING | 50-60 detik
                      </span>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>1 Instruksi jelas + alasan + loop balik ke frame 1</span>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                        <label htmlFor="script-builder-cta-audio" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                          Kalimat CTA (Tujuan: {objective.toUpperCase()})
                        </label>
                        <MultipleChoiceSelector
                          variant="text"
                          triggerLabel={`Pilih CTA (${objective})`}
                          sheetTitle={`Pilih Rekomendasi CTA (${objective.toUpperCase()})`}
                          options={ctaAudioChoices}
                          selectedValue={ctaAudio}
                          onSelect={(val) => setCtaAudio(val)}
                        />
                      </div>
                      <textarea
                        id="script-builder-cta-audio"
                        rows={2}
                        value={ctaAudio}
                        onChange={(e) => setCtaAudio(e.target.value)}
                        placeholder="Kosongkan agar AI rancang CTA otomatis sesuai tujuan, atau ketik manual..."
                        style={{ width: '100%', padding: '10px 12px', fontSize: '14px', borderRadius: '6px', border: '1px solid var(--border)', resize: 'vertical', lineHeight: 1.45 }}
                      />
                    </div>

                    <div className="script-two-col-grid">
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                          <label htmlFor="script-builder-cta-visual" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                            Visual & Loop Transition
                          </label>
                          <MultipleChoiceSelector
                            variant="text"
                            triggerLabel="Pilih visual"
                            sheetTitle="Pilih Visual & Loop CTA"
                            options={CTA_VISUAL_CHOICES}
                            selectedValue={ctaVisualText}
                            onSelect={(val) => setCtaVisualText(val)}
                          />
                        </div>
                        <input
                          id="script-builder-cta-visual"
                          type="text"
                          value={ctaVisualText}
                          onChange={(e) => setCtaVisualText(e.target.value)}
                          style={{ width: '100%', padding: '10px 12px', fontSize: '13px', borderRadius: '6px', border: '1px solid var(--border)' }}
                        />
                      </div>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '6px' }}>
                          <label htmlFor="script-builder-cta-emotion" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                            Emosi Target
                          </label>
                          <MultipleChoiceSelector
                            variant="text"
                            triggerLabel="Pilih emosi"
                            sheetTitle="Pilih Emosi Target CTA"
                            options={CTA_EMOTION_CHOICES}
                            selectedValue={ctaEmotion}
                            onSelect={(val) => setCtaEmotion(val)}
                          />
                        </div>
                        <input
                          id="script-builder-cta-emotion"
                          type="text"
                          value={ctaEmotion}
                          onChange={(e) => setCtaEmotion(e.target.value)}
                          style={{ width: '100%', padding: '10px 12px', fontSize: '13px', borderRadius: '6px', border: '1px solid var(--border)' }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="sop-action-btn"
                      onClick={handleGenerateWithGemini}
                      disabled={aiLoading}
                      style={{
                        background: aiStructuredSop || aiGeneratedOutput ? '#FFFFFF' : 'var(--primary-600)',
                        color: aiStructuredSop || aiGeneratedOutput ? 'var(--primary-600)' : '#FFFFFF',
                        borderColor: aiStructuredSop || aiGeneratedOutput ? 'var(--primary-600)' : 'transparent',
                      }}
                    >
                      {aiStructuredSop || aiGeneratedOutput ? (
                        <CheckCircle2 size={16} aria-hidden="true" />
                      ) : (
                        <Sparkles size={16} aria-hidden="true" />
                      )}
                      <span>
                        {aiLoading
                          ? 'Menyusun Variasi AI...'
                          : aiStructuredSop || aiGeneratedOutput
                          ? 'Generate Ulang Gemini AI (Sudah Jadi)'
                          : 'Generate Variasi Gemini AI (Free)'}
                      </span>
                    </button>

                    <button
                      type="button"
                      className="sop-action-btn"
                      onClick={handleGenerateLocalSop}
                      style={{
                        background: 'var(--navy-900)',
                        color: '#FFFFFF',
                      }}
                    >
                      <CheckCircle2 size={16} aria-hidden="true" />
                      <span>Generate Naskah Lokal (SOP 7 Bagian)</span>
                    </button>

                    <button
                      type="button"
                      className="sop-action-btn"
                      onClick={() => handleSaveToCalendar(false)}
                      disabled={!isScriptGenerated}
                      title={
                        isScriptGenerated
                          ? 'Simpan naskah jadi ke Daftar Skrip dan Kalender Produksi'
                          : 'Generate naskah (Gemini AI atau Lokal SOP) terlebih dahulu sebelum menyimpan'
                      }
                      style={{
                        background: '#166534',
                        color: '#FFFFFF',
                      }}
                    >
                      <PlusCircle size={16} aria-hidden="true" />
                      <span>
                        {editingCardId ? 'Perbarui Skrip Tersimpan' : 'Simpan ke Daftar Skrip & Kalender'}
                      </span>
                    </button>

                    {editingCardId && (
                      <button
                        type="button"
                        className="sop-action-btn"
                        onClick={() => handleSaveToCalendar(true)}
                        disabled={!isScriptGenerated}
                        style={{
                          background: '#FFFFFF',
                          color: '#166534',
                          borderColor: '#166534',
                        }}
                      >
                        <PlusCircle size={16} aria-hidden="true" />
                        <span>Simpan sebagai Baru</span>
                      </button>
                    )}

                    <button
                      type="button"
                      className="sop-action-btn"
                      onClick={handleCopyAiPrompt}
                      title="Salin teks prompt beserta lampiran modul SOP untuk ditempel manual ke chat AI luar bila diperlukan"
                      style={{
                        background: copiedPrompt ? '#166534' : '#FFFFFF',
                        color: copiedPrompt ? '#FFFFFF' : 'var(--navy-900)',
                        borderColor: '#CBD5E1',
                      }}
                    >
                      {copiedPrompt ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                      <span>{copiedPrompt ? 'Master Prompt Tersalin' : 'Salin Master Prompt Manual'}</span>
                    </button>
                  </div>

                  {(aiStructuredSop || aiGeneratedOutput) && !aiLoading && (
                    <div
                      role="status"
                      aria-live="polite"
                      style={{
                        background: '#E6F7EE',
                        border: '1px solid #86EFAC',
                        color: '#166534',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        fontSize: '13px',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '10px',
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <CheckCircle2 size={16} aria-hidden="true" />
                        <span>
                          Hasil Gemini AI ({aiUsedModel || 'gemini'}) sudah selesai digenerate
                          {aiGeneratedAt ? ` pukul ${aiGeneratedAt}` : ''}. Tidak perlu klik generate lagi kecuali ingin membuat versi baru.
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setOutputSourceMode('ai');
                          const el = document.getElementById('sop-seven-part-output');
                          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }}
                        style={{
                          background: '#166534',
                          color: '#FFFFFF',
                          border: 'none',
                          borderRadius: '6px',
                          padding: '8px 14px',
                          fontSize: '12px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          minHeight: '44px',
                        }}
                      >
                        Lihat Hasil AI di Bawah
                      </button>
                    </div>
                  )}

                  {!isScriptGenerated && (
                    <div
                      role="note"
                      style={{
                        background: '#FFF4DC',
                        border: '1px solid #FCD34D',
                        color: '#92400E',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        fontSize: '13px',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <Info size={16} aria-hidden="true" />
                      <span>
                        Tombol Simpan terkunci sampai naskah digenerate. Klik <strong>Generate Variasi Gemini AI</strong> atau <strong>Generate Naskah Lokal (SOP 7 Bagian)</strong> terlebih dahulu agar naskah berstatus jadi.
                      </span>
                    </div>
                  )}

                  {saveErrorMsg && (
                    <div
                      role="alert"
                      style={{
                        background: '#FDECEC',
                        border: '1px solid #FCA5A5',
                        color: '#991B1B',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        fontSize: '13px',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <AlertTriangle size={16} aria-hidden="true" />
                      <span>{saveErrorMsg}</span>
                    </div>
                  )}

                  {saveSuccessMsg && (
                    <div
                      role="status"
                      style={{
                        background: '#E6F7EE',
                        border: '1px solid #86EFAC',
                        color: '#166534',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        fontSize: '13px',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '10px',
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <CheckCircle2 size={16} aria-hidden="true" />
                        <span>{saveSuccessMsg}</span>
                      </span>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => {
                            const listEl = document.getElementById('saved-scripts-panel');
                            if (listEl) listEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                          style={{
                            background: '#FFFFFF',
                            color: '#166534',
                            border: '1px solid #166534',
                            borderRadius: '6px',
                            padding: '6px 12px',
                            fontSize: '12px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            minHeight: '44px',
                          }}
                        >
                          Lihat di Daftar Skrip
                        </button>
                        {onNavigateToCalendar && (
                          <button
                            type="button"
                            onClick={onNavigateToCalendar}
                            style={{
                              background: '#166534',
                              color: '#FFFFFF',
                              border: 'none',
                              borderRadius: '6px',
                              padding: '8px 14px',
                              fontSize: '12px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              minHeight: '44px',
                            }}
                          >
                            Buka Kalender Bulanan
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* ===================================================================
                VIEW MODE 2: TABEL STANDAR SOP (BAB 3.2)
                =================================================================== */}
            {editorViewMode === 'table' && (
              <div
                style={{
                  background: '#FFFFFF',
                  borderRadius: 'var(--radius-md)',
                  padding: '20px',
                  border: '1px solid var(--border)',
                  boxShadow: 'var(--shadow-sm)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '16px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <div>
                    <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: 'var(--navy-900)' }}>
                      Tabel Format Standar Skrip Video (BAB 3.2)
                    </h3>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '4px 0 0' }}>
                      Format resmi penyerahan naskah tim kreatif ke Creative Director dan tim produksi video.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyTable}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      background: copiedTable ? '#22A06B' : 'var(--navy-900)',
                      color: '#FFFFFF',
                      padding: '7px 14px',
                      borderRadius: '6px',
                      border: 'none',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {copiedTable ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copiedTable ? 'Tabel Markdown Tersalin!' : 'Salin Tabel Markdown'}</span>
                  </button>
                </div>

                {/* The 5-Column SOP Table */}
                <div className="script-table-container" style={{ border: '1px solid var(--border)', borderRadius: '6px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left', minWidth: '600px' }}>
                    <thead>
                      <tr style={{ background: '#F7F8FC', borderBottom: '1px solid var(--border)' }}>
                        <th style={{ padding: '12px 14px', fontWeight: 700, color: 'var(--navy-900)', width: '15%' }}>Bagian</th>
                        <th style={{ padding: '12px 14px', fontWeight: 700, color: 'var(--navy-900)', width: '12%' }}>Durasi</th>
                        <th style={{ padding: '12px 14px', fontWeight: 700, color: 'var(--navy-900)', width: '30%' }}>Visual & Teks Layar</th>
                        <th style={{ padding: '12px 14px', fontWeight: 700, color: 'var(--navy-900)', width: '30%' }}>Audio / Dialog / VO</th>
                        <th style={{ padding: '12px 14px', fontWeight: 700, color: 'var(--navy-900)', width: '13%' }}>Emosi</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr style={{ borderBottom: '1px solid var(--border)' }}>
                        <td style={{ padding: '12px 14px', fontWeight: 700, color: '#D97706' }}>1. HOOK</td>
                        <td style={{ padding: '12px 14px', color: 'var(--text-secondary)' }}>0–3 dtk</td>
                        <td style={{ padding: '12px 14px', color: 'var(--text-primary)' }}>{hookVisualText || '-'}</td>
                        <td style={{ padding: '12px 14px', color: 'var(--navy-900)', fontWeight: 600 }}>&ldquo;{hookPrimary || '-'}&rdquo;</td>
                        <td style={{ padding: '12px 14px', color: 'var(--text-secondary)' }}>{hookEmotion}</td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid var(--border)' }}>
                        <td style={{ padding: '12px 14px', fontWeight: 700, color: '#2563EB' }}>2. BRIDGE</td>
                        <td style={{ padding: '12px 14px', color: 'var(--text-secondary)' }}>3–8 dtk</td>
                        <td style={{ padding: '12px 14px', color: 'var(--text-primary)' }}>{bridgeVisualText || '-'}</td>
                        <td style={{ padding: '12px 14px', color: 'var(--navy-900)' }}>&ldquo;{bridgeAudio || '-'}&rdquo;</td>
                        <td style={{ padding: '12px 14px', color: 'var(--text-secondary)' }}>{bridgeEmotion}</td>
                      </tr>
                      <tr style={{ borderBottom: '1px solid var(--border)' }}>
                        <td style={{ padding: '12px 14px', fontWeight: 700, color: '#7C3AED' }}>3. BODY</td>
                        <td style={{ padding: '12px 14px', color: 'var(--text-secondary)' }}>8–50 dtk</td>
                        <td style={{ padding: '12px 14px', color: 'var(--text-primary)' }}>{bodyVisualText || '-'}</td>
                        <td style={{ padding: '12px 14px', color: 'var(--navy-900)', whiteSpace: 'pre-line' }}>{bodyAudio || '-'}</td>
                        <td style={{ padding: '12px 14px', color: 'var(--text-secondary)' }}>{bodyEmotion}</td>
                      </tr>
                      <tr>
                        <td style={{ padding: '12px 14px', fontWeight: 700, color: '#166534' }}>4. CTA & LOOP</td>
                        <td style={{ padding: '12px 14px', color: 'var(--text-secondary)' }}>50–60 dtk</td>
                        <td style={{ padding: '12px 14px', color: 'var(--text-primary)' }}>{ctaVisualText || '-'}</td>
                        <td style={{ padding: '12px 14px', color: 'var(--navy-900)', fontWeight: 600 }}>&ldquo;{ctaAudio || '-'}&rdquo;</td>
                        <td style={{ padding: '12px 14px', color: 'var(--text-secondary)' }}>{ctaEmotion}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ===================================================================
                VIEW MODE 3: SIMULASI MUTED-FIRST (BAB 3.4)
                =================================================================== */}
            {editorViewMode === 'muted' && (
              <div
                style={{
                  background: '#FFFFFF',
                  borderRadius: 'var(--radius-md)',
                  padding: '20px',
                  border: '1px solid var(--border)',
                  boxShadow: 'var(--shadow-sm)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '16px',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <VolumeX size={18} color="var(--primary-600)" />
                    <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0, color: 'var(--navy-900)' }}>
                      Simulasi Tampilan Tanpa Suara (Muted-First Preview)
                    </h3>
                  </div>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '4px 0 0' }}>
                    SOP BAB 3.4: ±80% audiens media sosial menonton video dalam kondisi mute. Pastikan visual dan teks layar di bawah ini mampu menyampaikan 100% inti pesan tanpa suara.
                  </p>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
                  {/* Frame 1: Hook */}
                  <div style={{ border: '2px solid #F59E3F', borderRadius: '8px', padding: '14px', background: '#FFFDF9' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <span style={{ fontSize: '11px', fontWeight: 800, color: '#F59E3F' }}>FRAME 1: 0–3 DETIK</span>
                      <span style={{ fontSize: '10px', background: '#FFF4DC', color: '#D97706', padding: '1px 6px', borderRadius: '4px', fontWeight: 700 }}>HOOK</span>
                    </div>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--navy-900)', minHeight: '44px', marginBottom: '8px' }}>
                      {hookVisualText || '[Belum diisi: Tulis teks layar besar di safe zone]'}
                    </div>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      Emosi: {hookEmotion}
                    </span>
                  </div>

                  {/* Frame 2: Bridge */}
                  <div style={{ border: '2px solid #3B6EF5', borderRadius: '8px', padding: '14px', background: '#F8FAFF' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <span style={{ fontSize: '11px', fontWeight: 800, color: '#3B6EF5' }}>FRAME 2: 3–8 DETIK</span>
                      <span style={{ fontSize: '10px', background: '#EBF2FE', color: '#2563EB', padding: '1px 6px', borderRadius: '4px', fontWeight: 700 }}>BRIDGE</span>
                    </div>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--navy-900)', minHeight: '44px', marginBottom: '8px' }}>
                      {bridgeVisualText || '[Belum diisi: Transisi visual & gerakan tangan]'}
                    </div>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      Emosi: {bridgeEmotion}
                    </span>
                  </div>

                  {/* Frame 3: Body */}
                  <div style={{ border: '2px solid #8B5CF6', borderRadius: '8px', padding: '14px', background: '#FAF8FF' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <span style={{ fontSize: '11px', fontWeight: 800, color: '#8B5CF6' }}>FRAME 3: 8–50 DETIK</span>
                      <span style={{ fontSize: '10px', background: '#F3E8FF', color: '#7C3AED', padding: '1px 6px', borderRadius: '4px', fontWeight: 700 }}>BODY</span>
                    </div>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--navy-900)', minHeight: '44px', marginBottom: '8px' }}>
                      {bodyVisualText || '[Belum diisi: B-roll dan teks poin bertahap]'}
                    </div>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      Emosi: {bodyEmotion}
                    </span>
                  </div>

                  {/* Frame 4: CTA */}
                  <div style={{ border: '2px solid #34C77B', borderRadius: '8px', padding: '14px', background: '#F8FDF9' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <span style={{ fontSize: '11px', fontWeight: 800, color: '#34C77B' }}>FRAME 4: 50–60 DETIK</span>
                      <span style={{ fontSize: '10px', background: '#E6F7EE', color: '#22A06B', padding: '1px 6px', borderRadius: '4px', fontWeight: 700 }}>CTA & LOOP</span>
                    </div>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--navy-900)', minHeight: '44px', marginBottom: '8px' }}>
                      {ctaVisualText || '[Belum diisi: Animasi tombol CTA & loop ke awal]'}
                    </div>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      Emosi: {ctaEmotion}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ===================================================================
              RIGHT SIDEBAR: PACING, SEO & QC CHECKLIST (SOP BAB 3.3)
              =================================================================== */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Pacing & Duration Calculator Card */}
            <div
              style={{
                background: '#FFFFFF',
                borderRadius: 'var(--radius-md)',
                padding: '18px',
                border: '1px solid var(--border)',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <h4 style={{ fontSize: '13px', fontWeight: 700, margin: 0, color: 'var(--navy-900)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Activity size={15} color="var(--primary-600)" />
                  <span>Kalkulator Pacing (BAB 3.4)</span>
                </h4>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '12px',
                    background: pacingInfo.status === 'ideal' ? '#E6F7EE' : '#FFF4DC',
                    color: pacingInfo.badgeColor,
                  }}
                >
                  {pacingInfo.estimatedSeconds}s / {pacingInfo.totalWords} kata
                </span>
              </div>

              <p style={{ fontSize: '11px', color: 'var(--text-secondary)', margin: '0 0 10px', lineHeight: 1.4 }}>
                SOP Sweet spot: <strong>15–35 detik</strong> (±75 kata ≈ 30 dtk dengan tempo 2.5 kata/detik).
              </p>

              {/* Pacing Status Bar */}
              <div style={{ width: '100%', height: '6px', background: '#ECEEF5', borderRadius: '3px', overflow: 'hidden', marginBottom: '8px' }}>
                <div
                  style={{
                    width: `${Math.min(100, (pacingInfo.estimatedSeconds / 50) * 100)}%`,
                    height: '100%',
                    background: pacingInfo.badgeColor,
                    transition: 'width 0.3s ease',
                  }}
                />
              </div>
              <span style={{ fontSize: '12px', fontWeight: 700, color: pacingInfo.badgeColor }}>
                Status: {pacingInfo.statusLabel}
              </span>
            </div>

            {/* Triple Mention SEO Sosmed Card (BAB 5.2) */}
            <div
              style={{
                background: '#FFFFFF',
                borderRadius: 'var(--radius-md)',
                padding: '18px',
                border: '1px solid var(--border)',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <h4 style={{ fontSize: '14px', fontWeight: 700, margin: 0, color: 'var(--navy-900)' }}>
                  SEO Sosmed Triple Mention
                </h4>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '3px 8px',
                    borderRadius: '4px',
                    background: seoCheck.isTripleMentionMet ? '#E6F7EE' : '#FFF4DC',
                    color: seoCheck.isTripleMentionMet ? '#22A06B' : '#F5A524',
                  }}
                >
                  {seoCheck.isTripleMentionMet ? '3/3 TERPENUHI' : 'BELUM LENGKAP'}
                </span>
              </div>

              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '0 0 10px', lineHeight: 1.45 }}>
                SOP BAB 5.2: Sebut keyword utama di 3 tempat sekaligus untuk memicu algoritma pencarian.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span>1. Audio / Lisan:</span>
                  <span style={{ fontWeight: 700, color: seoCheck.inAudio ? '#22A06B' : '#EF4444' }}>
                    {seoCheck.inAudio ? '✅ Ada' : '❌ Belum'}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span>2. Teks Layar:</span>
                  <span style={{ fontWeight: 700, color: seoCheck.inScreen ? '#22A06B' : '#EF4444' }}>
                    {seoCheck.inScreen ? '✅ Ada' : '❌ Belum'}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span>3. CTA / Caption:</span>
                  <span style={{ fontWeight: 700, color: seoCheck.inCaption ? '#22A06B' : '#EF4444' }}>
                    {seoCheck.inCaption ? '✅ Ada' : '❌ Belum'}
                  </span>
                </div>
              </div>
            </div>

            {/* Interactive QC Checklist (BAB 3.3) */}
            <div
              style={{
                background: '#FFFFFF',
                borderRadius: 'var(--radius-md)',
                padding: '18px',
                border: '1px solid var(--border)',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <h4 style={{ fontSize: '14px', fontWeight: 700, margin: 0, color: 'var(--navy-900)' }}>
                  Checklist QC Mandiri
                </h4>
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    padding: '3px 8px',
                    borderRadius: '12px',
                    background: qcPercentage >= 80 ? '#E6F7EE' : '#FFF4DC',
                    color: qcPercentage >= 80 ? '#22A06B' : '#F5A524',
                  }}
                >
                  {qcPassedCount}/{qcTotal} ({qcPercentage}%)
                </span>
              </div>

              {/* Progress Bar */}
              <div style={{ width: '100%', height: '6px', background: '#ECEEF5', borderRadius: '3px', overflow: 'hidden', marginBottom: '10px' }}>
                <div
                  style={{
                    width: `${qcPercentage}%`,
                    height: '100%',
                    background: qcPercentage >= 80 ? '#22A06B' : 'var(--primary-600)',
                    transition: 'width 0.3s ease',
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <button
                  type="button"
                  onClick={handleCheckAllQc}
                  style={{ background: 'none', border: 'none', color: 'var(--primary-600)', fontSize: '12px', fontWeight: 700, cursor: 'pointer', padding: 0 }}
                >
                  Centang Semua
                </button>
                <button
                  type="button"
                  onClick={handleResetQc}
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '12px', cursor: 'pointer', padding: 0 }}
                >
                  Reset
                </button>
              </div>

              {/* Checklist items */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '380px', overflowY: 'auto', paddingRight: '4px' }}>
                {QC_CHECKLIST.map((item) => (
                  <label
                    key={item.id}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '8px',
                      fontSize: '13px',
                      color: checkedQc[item.id] ? 'var(--text-muted)' : 'var(--text-primary)',
                      textDecoration: checkedQc[item.id] ? 'line-through' : 'none',
                      cursor: 'pointer',
                      padding: '4px 0',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={!!checkedQc[item.id]}
                      onChange={() => handleToggleQc(item.id)}
                      style={{ marginTop: '2px', accentColor: 'var(--primary-600)' }}
                    />
                    <span style={{ lineHeight: 1.4 }}>
                      <strong style={{ color: 'var(--primary-600)' }}>[{item.section}]</strong> {item.question}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Panel Output Jadi SOP 7 Bagian (Lokal Tanpa API + Opsi Free Key Gemini AI) */}
        <section id="sop-seven-part-output" className="sop-output-panel" aria-labelledby="sop-output-heading">
          <div className="sop-output-header">
            <div className="sop-output-header-top">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                  <span
                    style={{
                      background: isScriptGenerated ? '#166534' : '#92400E',
                      color: '#FFFFFF',
                      padding: '3px 10px',
                      borderRadius: '6px',
                      fontSize: '11px',
                      fontWeight: 800,
                      letterSpacing: '0.4px',
                      textTransform: 'uppercase',
                    }}
                  >
                    {isScriptGenerated
                      ? `Siap Disimpan: ${generatedSourceLabel || 'Naskah Jadi'}`
                      : 'Draft Preview: Belum Digenerate (Belum Bisa Disimpan)'}
                  </span>
                  <span style={{ fontSize: '12px', color: '#CBD5E1' }}>
                    {sopSevenParts.brandName} ({sopSevenParts.handle})
                  </span>
                </div>
                <h3 id="sop-output-heading" style={{ fontSize: '19px', fontWeight: 800, margin: 0, color: '#FFFFFF' }}>
                  Hasil Naskah Lengkap SOP 7 Bagian: {displaySop.topicText}
                </h3>
                <p style={{ fontSize: '13px', color: '#CBD5E1', margin: '4px 0 0', maxWidth: '720px', lineHeight: 1.45 }}>
                  {displaySop.isAiStructured
                    ? `Disusun otomatis oleh Gemini AI (${aiUsedModel}) mengikuti SOP v2.0. Pilar: ${displaySop.pillarText} | Tujuan: ${displaySop.objectiveText.toUpperCase()} | Keyword SEO: "${displaySop.keywordText}".`
                    : `Preview 7 bagian lokal (Pilar: ${displaySop.pillarText}). Klik Generate Variasi Gemini AI atau Generate Naskah Lokal SOP agar siap disimpan dan dicetak PDF.`}
                </p>
              </div>

              <div className="no-print" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="sop-action-btn"
                  onClick={handleCopyFullSopOutput}
                  style={{
                    background: copiedFullSop ? '#166534' : '#FFFFFF',
                    color: copiedFullSop ? '#FFFFFF' : 'var(--navy-900)',
                  }}
                >
                  {copiedFullSop ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                  <span>{copiedFullSop ? '7 Bagian Tersalin' : 'Salin 7 Bagian'}</span>
                </button>

                <button
                  type="button"
                  className="sop-action-btn"
                  onClick={handleDownloadScript}
                  disabled={!isScriptGenerated}
                  title={isScriptGenerated ? 'Unduh dokumen 7 bagian hasil akhir (.txt)' : 'Generate naskah terlebih dahulu sebelum mengunduh'}
                  style={{
                    background: 'rgba(255, 255, 255, 0.12)',
                    color: '#FFFFFF',
                    borderColor: 'rgba(255, 255, 255, 0.25)',
                  }}
                >
                  <Download size={16} aria-hidden="true" />
                  <span>Unduh TXT</span>
                </button>

                <button
                  type="button"
                  className="sop-action-btn"
                  onClick={handlePrintSopDocument}
                  disabled={!isScriptGenerated}
                  title={
                    isScriptGenerated
                      ? 'Cetak atau simpan hasil akhir 7 bagian ini menjadi PDF bersih'
                      : 'Generate naskah terlebih dahulu agar PDF mencetak hasil jadi (bukan draf)'
                  }
                  style={{
                    background: 'rgba(255, 255, 255, 0.12)',
                    color: '#FFFFFF',
                    borderColor: 'rgba(255, 255, 255, 0.25)',
                  }}
                >
                  <Printer size={16} aria-hidden="true" />
                  <span>Cetak / Simpan PDF</span>
                </button>

                <button
                  type="button"
                  className="sop-action-btn"
                  onClick={() => handleSaveToCalendar(false)}
                  disabled={!isScriptGenerated}
                  title={
                    isScriptGenerated
                      ? 'Simpan naskah jadi ke Daftar Skrip dan Kalender'
                      : 'Generate naskah (Gemini AI atau Lokal SOP) terlebih dahulu sebelum menyimpan'
                  }
                  style={{
                    background: 'var(--primary-600)',
                    color: '#FFFFFF',
                  }}
                >
                  <PlusCircle size={16} aria-hidden="true" />
                  <span>{editingCardId ? 'Perbarui Skrip' : 'Simpan Skrip'}</span>
                </button>
              </div>
            </div>

            {/* Bar Kontrol Mode Lokal vs Gemini Free Tier */}
            <div
              className="no-print"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '10px',
                paddingTop: '12px',
                borderTop: '1px solid rgba(255, 255, 255, 0.12)',
              }}
            >
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="sop-action-btn"
                  onClick={handleGenerateLocalSop}
                  style={{
                    background: outputSourceMode === 'local' && isScriptGenerated ? '#FFFFFF' : 'rgba(255, 255, 255, 0.08)',
                    color: outputSourceMode === 'local' && isScriptGenerated ? 'var(--navy-900)' : '#E2E8F0',
                    padding: '8px 14px',
                  }}
                >
                  <Layers size={15} aria-hidden="true" />
                  <span>Generate Naskah Lokal SOP (Rp 0)</span>
                </button>

                {(aiStructuredSop || aiGeneratedOutput) && (
                  <button
                    type="button"
                    className="sop-action-btn"
                    onClick={() => setOutputSourceMode('ai')}
                    style={{
                      background: outputSourceMode === 'ai' ? '#FFFFFF' : 'rgba(255, 255, 255, 0.08)',
                      color: outputSourceMode === 'ai' ? 'var(--navy-900)' : '#E2E8F0',
                      padding: '8px 14px',
                    }}
                  >
                    <Sparkles size={15} aria-hidden="true" />
                    <span>Hasil Variasi Gemini AI</span>
                  </button>
                )}

                {aiStructuredSop && (
                  <button
                    type="button"
                    className="sop-action-btn"
                    onClick={handleApplyAiToForm}
                    style={{
                      background: 'rgba(255, 255, 255, 0.12)',
                      color: '#FFFFFF',
                      borderColor: 'rgba(255, 255, 255, 0.25)',
                      padding: '8px 14px',
                    }}
                  >
                    <FileText size={15} aria-hidden="true" />
                    <span>Terapkan ke Form Editor</span>
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="sop-action-btn"
                  onClick={() => setShowKeyDrawer((prev) => !prev)}
                  style={{
                    background: 'rgba(255, 255, 255, 0.1)',
                    color: '#FFFFFF',
                    borderColor: 'rgba(255, 255, 255, 0.22)',
                    padding: '8px 14px',
                  }}
                >
                  <KeyRound size={15} aria-hidden="true" />
                  <span>
                    {serverHasGeminiKey
                      ? 'Key .env.local Terdeteksi'
                      : localGeminiKey
                      ? 'Free Key Tersimpan (Ubah)'
                      : 'Pasang Free Key AI Studio (Opsional)'}
                  </span>
                </button>

                <button
                  type="button"
                  className="sop-action-btn"
                  onClick={handleGenerateWithGemini}
                  disabled={aiLoading}
                  style={{
                    background: aiStructuredSop || aiGeneratedOutput ? 'rgba(255, 255, 255, 0.14)' : '#166534',
                    color: '#FFFFFF',
                    borderColor: aiStructuredSop || aiGeneratedOutput ? 'rgba(255, 255, 255, 0.35)' : 'transparent',
                    padding: '8px 16px',
                  }}
                >
                  {aiStructuredSop || aiGeneratedOutput ? (
                    <CheckCircle2 size={15} aria-hidden="true" />
                  ) : (
                    <Sparkles size={15} aria-hidden="true" />
                  )}
                  <span>
                    {aiLoading
                      ? 'Memproses...'
                      : aiStructuredSop || aiGeneratedOutput
                      ? 'Generate Ulang AI (Sudah Jadi)'
                      : 'Generate Variasi Gemini AI'}
                  </span>
                </button>
              </div>
            </div>

            {/* Laci Pengaturan Free Key Google AI Studio */}
            {showKeyDrawer && (
              <div
                className="no-print"
                style={{
                  background: '#FFFFFF',
                  color: 'var(--text-primary)',
                  padding: '14px 16px',
                  borderRadius: '8px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
                  <div>
                    <label htmlFor="gemini-free-key-input" style={{ fontSize: '13px', fontWeight: 700, color: 'var(--navy-900)', display: 'block' }}>
                      Kunci API Gratis Google AI Studio (Opsional, Disimpan Lokal di Browser)
                    </label>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '3px 0 0', lineHeight: 1.45 }}>
                      Login akun Google di{' '}
                      <a
                        href="https://aistudio.google.com/apikey"
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: 'var(--primary-600)', fontWeight: 700, textDecoration: 'underline' }}
                      >
                        aistudio.google.com/apikey
                      </a>
                      , klik Create API key (jalur Free Tier Rp 0 selama project tidak dihubungkan ke Cloud Billing), lalu tempel di bawah ini.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowKeyDrawer(false)}
                    style={{
                      background: '#F1F5F9',
                      color: 'var(--text-primary)',
                      border: '1px solid #CBD5E1',
                      borderRadius: '6px',
                      padding: '6px 12px',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      minHeight: '44px',
                    }}
                  >
                    Tutup
                  </button>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <input
                    id="gemini-free-key-input"
                    type="password"
                    value={draftKeyInput}
                    onChange={(e) => setDraftKeyInput(e.target.value)}
                    placeholder="Tempel kode AIzaSy... dari Google AI Studio"
                    style={{
                      flex: '1 1 260px',
                      minHeight: '44px',
                      padding: '10px 12px',
                      borderRadius: '6px',
                      border: '1px solid #CBD5E1',
                      fontSize: '13px',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <button
                    type="button"
                    className="sop-action-btn"
                    onClick={handleSaveLocalKey}
                    style={{ background: 'var(--primary-600)', color: '#FFFFFF' }}
                  >
                    Simpan Key di Browser
                  </button>
                  {localGeminiKey && (
                    <button
                      type="button"
                      className="sop-action-btn"
                      onClick={handleClearLocalKey}
                      style={{ background: '#FDECEC', color: '#991B1B', borderColor: '#FCA5A5' }}
                    >
                      Hapus Key
                    </button>
                  )}
                </div>

                {keySavedNotice && (
                  <span role="status" style={{ fontSize: '12px', fontWeight: 700, color: '#166534' }}>
                    {keySavedNotice}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Indikator Sukses, Loading & Error Gemini AI */}
          {!aiLoading && !aiError && outputSourceMode === 'ai' && (aiStructuredSop || aiGeneratedOutput) && (
            <div
              role="status"
              aria-live="polite"
              className="no-print"
              style={{
                padding: '12px 20px',
                background: '#E6F7EE',
                borderBottom: '1px solid #86EFAC',
                color: '#166534',
                fontSize: '13px',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                flexWrap: 'wrap',
              }}
            >
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>
                Hasil Gemini AI ({aiUsedModel || 'gemini'}) sudah jadi{aiGeneratedAt ? ` pukul ${aiGeneratedAt}` : ''} dan ditampilkan pada 7 bagian di bawah. Kamu bisa langsung klik Simpan Skrip atau Cetak / Simpan PDF.
              </span>
            </div>
          )}

          {aiLoading && (
            <div
              role="status"
              aria-live="polite"
              className="no-print"
              style={{
                padding: '14px 20px',
                background: 'var(--primary-50)',
                borderBottom: '1px solid var(--primary-100)',
                color: 'var(--navy-900)',
                fontSize: '13px',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <Clock size={16} color="var(--primary-600)" aria-hidden="true" />
              <span>Menyusun 7 bagian SOP dengan Gemini AI berdasarkan brief dan profil klien aktif...</span>
            </div>
          )}

          {aiError && (
            <div
              role="alert"
              className="no-print"
              style={{
                padding: '12px 20px',
                background: '#FFF4DC',
                borderBottom: '1px solid #FCD34D',
                color: '#92400E',
                fontSize: '13px',
                fontWeight: 600,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
                flexWrap: 'wrap',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={16} aria-hidden="true" />
                <span>{aiError}</span>
              </span>
              <button
                type="button"
                onClick={() => setAiError('')}
                style={{
                  background: '#FFFFFF',
                  color: '#92400E',
                  border: '1px solid #D97706',
                  borderRadius: '6px',
                  padding: '6px 12px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  minHeight: '44px',
                }}
              >
                Tutup Pesan
              </button>
            </div>
          )}

          {/* Fallback teks mentah hanya untuk arsip lama tanpa struktur JSON */}
          {outputSourceMode === 'ai' && !aiStructuredSop && aiGeneratedOutput ? (
            <div className="sop-output-body">
              <div
                style={{
                  background: '#F8FAFC',
                  border: '1px solid #CBD5E1',
                  borderRadius: '8px',
                  padding: '18px',
                  whiteSpace: 'pre-wrap',
                  fontSize: '14px',
                  lineHeight: 1.65,
                  color: 'var(--text-primary)',
                  fontFamily: 'var(--font-sans)',
                }}
              >
                {aiGeneratedOutput}
              </div>
            </div>
          ) : (
            <>
              {/* Filter Navigasi Cepat 7 Bagian SOP */}
              <div className="sop-section-filter-bar no-print" role="tablist" aria-label="Filter bagian output SOP">
                {[
                  { id: 0, label: 'Semua 7 Bagian' },
                  { id: 1, label: '1. Tiga Opsi Hook' },
                  { id: 2, label: '2. Tabel Skrip' },
                  { id: 3, label: '3. Evaluasi QC' },
                  { id: 4, label: '4. Target KPI' },
                  { id: 5, label: '5. Distribusi 3 Level' },
                  { id: 6, label: '6. Caption & Hashtag' },
                  { id: 7, label: '7. Lembar Approval' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={activeSopSectionFilter === tab.id}
                    className={`sop-filter-chip ${activeSopSectionFilter === tab.id ? 'active' : ''}`}
                    onClick={() => setActiveSopSectionFilter(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="sop-output-body">
                {/* BAGIAN 1: TIGA PILIHAN HOOK + ALASAN RETENSI */}
                {(activeSopSectionFilter === 0 || activeSopSectionFilter === 1) && (
                  <div className="sop-print-block" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <h4 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--navy-900)', margin: 0 }}>
                        Bagian 1: Tiga Pilihan Hook ({activeHookMeta.title}) & Analisis Retensi 3 Detik
                      </h4>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--primary-600)', background: 'var(--primary-50)', padding: '4px 10px', borderRadius: '6px' }}>
                        SEO Keyword: {displaySop.keywordText}
                      </span>
                    </div>

                    <div className="sop-hooks-three-grid">
                      {[
                        { label: 'Opsi A (Pilihan Utama)', text: displaySop.hookA, isPrimary: true },
                        { label: 'Opsi B (Alternatif Uji A/B)', text: displaySop.hookB, isPrimary: false },
                        { label: 'Opsi C (Sudut Pandang Cadangan)', text: displaySop.hookC, isPrimary: false },
                      ].map((opt, idx) => (
                        <div
                          key={idx}
                          style={{
                            border: opt.isPrimary ? '2px solid var(--primary-600)' : '1px solid #CBD5E1',
                            background: opt.isPrimary ? 'var(--primary-50)' : '#FFFFFF',
                            borderRadius: '8px',
                            padding: '14px',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            gap: '10px',
                          }}
                        >
                          <div>
                            <span
                              style={{
                                display: 'inline-block',
                                fontSize: '11px',
                                fontWeight: 800,
                                color: opt.isPrimary ? 'var(--primary-600)' : '#475569',
                                textTransform: 'uppercase',
                                marginBottom: '6px',
                              }}
                            >
                              {opt.label}
                            </span>
                            <p style={{ fontSize: '14px', fontWeight: 700, color: 'var(--navy-900)', margin: 0, lineHeight: 1.45 }}>
                              &ldquo;{opt.text}&rdquo;
                            </p>
                          </div>

                          {!opt.isPrimary && (
                            <button
                              type="button"
                              className="no-print"
                              onClick={() => setHookPrimary(opt.text)}
                              style={{
                                alignSelf: 'flex-start',
                                background: '#FFFFFF',
                                color: 'var(--primary-600)',
                                border: '1px solid var(--primary-600)',
                                borderRadius: '6px',
                                padding: '6px 12px',
                                fontSize: '12px',
                                fontWeight: 700,
                                cursor: 'pointer',
                                minHeight: '44px',
                              }}
                            >
                              Gunakan sebagai Hook Utama
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '12px 14px', fontSize: '13px', color: 'var(--text-primary)', lineHeight: 1.5 }}>
                      <strong>Alasan Psikologis Retensi 3 Detik Awal:</strong> {displaySop.retentionReason}
                    </div>
                  </div>
                )}

                {/* BAGIAN 2: TABEL PRODUKSI STANDAR 5 KOLOM */}
                {(activeSopSectionFilter === 0 || activeSopSectionFilter === 2) && (
                  <div className="sop-print-block" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <h4 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--navy-900)', margin: 0 }}>
                        Bagian 2: Skrip Lengkap Tabel Produksi 5 Kolom (Standar BAB 3.2)
                      </h4>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: '#166534', background: '#E6F7EE', padding: '4px 10px', borderRadius: '6px' }}>
                        Pacing: {displaySop.pacingLabel}
                      </span>
                    </div>

                    <div className="script-table-container" style={{ border: '1px solid #CBD5E1' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left', minWidth: '640px' }}>
                        <thead>
                          <tr style={{ background: '#F1F5F9', borderBottom: '1px solid #CBD5E1' }}>
                            <th style={{ padding: '12px 14px', fontWeight: 800, color: 'var(--navy-900)', width: '13%' }}>Bagian</th>
                            <th style={{ padding: '12px 14px', fontWeight: 800, color: 'var(--navy-900)', width: '11%' }}>Durasi</th>
                            <th style={{ padding: '12px 14px', fontWeight: 800, color: 'var(--navy-900)', width: '28%' }}>Visual & Teks Layar (TOS)</th>
                            <th style={{ padding: '12px 14px', fontWeight: 800, color: 'var(--navy-900)', width: '33%' }}>Audio / Dialog / VO</th>
                            <th style={{ padding: '12px 14px', fontWeight: 800, color: 'var(--navy-900)', width: '15%' }}>Emosi & Delivery</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr style={{ borderBottom: '1px solid var(--border)' }}>
                            <td style={{ padding: '12px 14px', fontWeight: 800, color: '#92400E' }}>1. HOOK</td>
                            <td style={{ padding: '12px 14px', color: 'var(--text-secondary)' }}>{displaySop.beats.hook.duration}</td>
                            <td style={{ padding: '12px 14px', color: 'var(--text-primary)', whiteSpace: 'pre-line', lineHeight: 1.45 }}>{displaySop.beats.hook.visual}</td>
                            <td style={{ padding: '12px 14px', color: 'var(--navy-900)', fontWeight: 700, whiteSpace: 'pre-line', lineHeight: 1.45 }}>&ldquo;{displaySop.beats.hook.audio}&rdquo;</td>
                            <td style={{ padding: '12px 14px', color: 'var(--text-secondary)', whiteSpace: 'pre-line' }}>{displaySop.beats.hook.emotion}</td>
                          </tr>
                          <tr style={{ borderBottom: '1px solid var(--border)' }}>
                            <td style={{ padding: '12px 14px', fontWeight: 800, color: '#1D4ED8' }}>2. BRIDGE</td>
                            <td style={{ padding: '12px 14px', color: 'var(--text-secondary)' }}>{displaySop.beats.bridge.duration}</td>
                            <td style={{ padding: '12px 14px', color: 'var(--text-primary)', whiteSpace: 'pre-line', lineHeight: 1.45 }}>{displaySop.beats.bridge.visual}</td>
                            <td style={{ padding: '12px 14px', color: 'var(--navy-900)', whiteSpace: 'pre-line', lineHeight: 1.45 }}>&ldquo;{displaySop.beats.bridge.audio}&rdquo;</td>
                            <td style={{ padding: '12px 14px', color: 'var(--text-secondary)', whiteSpace: 'pre-line' }}>{displaySop.beats.bridge.emotion}</td>
                          </tr>
                          <tr style={{ borderBottom: '1px solid var(--border)' }}>
                            <td style={{ padding: '12px 14px', fontWeight: 800, color: 'var(--primary-600)' }}>3. BODY</td>
                            <td style={{ padding: '12px 14px', color: 'var(--text-secondary)' }}>{displaySop.beats.body.duration}</td>
                            <td style={{ padding: '12px 14px', color: 'var(--text-primary)', whiteSpace: 'pre-line', lineHeight: 1.45 }}>{displaySop.beats.body.visual}</td>
                            <td style={{ padding: '12px 14px', color: 'var(--navy-900)', whiteSpace: 'pre-line', lineHeight: 1.45 }}>{displaySop.beats.body.audio}</td>
                            <td style={{ padding: '12px 14px', color: 'var(--text-secondary)', whiteSpace: 'pre-line' }}>{displaySop.beats.body.emotion}</td>
                          </tr>
                          <tr>
                            <td style={{ padding: '12px 14px', fontWeight: 800, color: '#166534' }}>4. CTA & LOOP</td>
                            <td style={{ padding: '12px 14px', color: 'var(--text-secondary)' }}>{displaySop.beats.cta.duration}</td>
                            <td style={{ padding: '12px 14px', color: 'var(--text-primary)', whiteSpace: 'pre-line', lineHeight: 1.45 }}>{displaySop.beats.cta.visual}</td>
                            <td style={{ padding: '12px 14px', color: 'var(--navy-900)', fontWeight: 700, whiteSpace: 'pre-line', lineHeight: 1.45 }}>&ldquo;{displaySop.beats.cta.audio}&rdquo;</td>
                            <td style={{ padding: '12px 14px', color: 'var(--text-secondary)', whiteSpace: 'pre-line' }}>{displaySop.beats.cta.emotion}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* BAGIAN 3: EVALUASI QC OTOMATIS */}
                {(activeSopSectionFilter === 0 || activeSopSectionFilter === 3) && (
                  <div className="sop-print-block" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                      <h4 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--navy-900)', margin: 0 }}>
                        Bagian 3: Evaluasi QC Naskah Mandiri (BAB 3.3)
                      </h4>
                      <span
                        style={{
                          fontSize: '12px',
                          fontWeight: 700,
                          padding: '4px 10px',
                          borderRadius: '6px',
                          background:
                            displaySop.qcPassTotal >= Math.ceil(displaySop.qcEvaluations.length * 0.8) ? '#E6F7EE' : '#FFF4DC',
                          color:
                            displaySop.qcPassTotal >= Math.ceil(displaySop.qcEvaluations.length * 0.8) ? '#166534' : '#92400E',
                        }}
                      >
                        {displaySop.qcPassTotal}/{displaySop.qcEvaluations.length} Kriteria Terpenuhi
                      </span>
                    </div>

                    <div className="sop-two-up-grid">
                      {displaySop.qcEvaluations.map((item, idx) => (
                        <div
                          key={`${item.code}-${idx}`}
                          style={{
                            border: '1px solid #E2E8F0',
                            borderRadius: '8px',
                            padding: '12px 14px',
                            background: '#FFFFFF',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '4px',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                            <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--navy-900)', lineHeight: 1.4 }}>
                              ({item.code}) {item.label}
                            </span>
                            <span
                              style={{
                                fontSize: '11px',
                                fontWeight: 800,
                                padding: '2px 8px',
                                borderRadius: '4px',
                                flexShrink: 0,
                                background: item.passed ? '#E6F7EE' : '#FFF4DC',
                                color: item.passed ? '#166534' : '#92400E',
                              }}
                            >
                              {item.passed ? 'YA' : 'PERLU CEK'}
                            </span>
                          </div>
                          <span style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                            {item.note}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* BAGIAN 4: TABEL TARGET KPI SEBELUM PRODUKSI */}
                {(activeSopSectionFilter === 0 || activeSopSectionFilter === 4) && (
                  <div className="sop-print-block" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div>
                      <h4 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--navy-900)', margin: 0 }}>
                        Bagian 4: Tabel Target Acuan KPI Sebelum Produksi (Standar SOP BAB 4.2)
                      </h4>
                      <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '3px 0 0' }}>
                        Nilai di bawah adalah ambang target standar modul SOP sebelum tayang, bukan klaim performa aktual.
                      </p>
                    </div>

                    <div className="script-table-container" style={{ border: '1px solid #CBD5E1' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left', minWidth: '580px' }}>
                        <thead>
                          <tr style={{ background: '#F1F5F9', borderBottom: '1px solid #CBD5E1' }}>
                            <th style={{ padding: '10px 14px', fontWeight: 800, color: 'var(--navy-900)', width: '28%' }}>Komponen (BAB 4.2)</th>
                            <th style={{ padding: '10px 14px', fontWeight: 800, color: 'var(--navy-900)', width: '38%' }}>Detail / Target Minimum SOP</th>
                            <th style={{ padding: '10px 14px', fontWeight: 800, color: 'var(--navy-900)', width: '34%' }}>Catatan / Dasar Penetapan</th>
                          </tr>
                        </thead>
                        <tbody>
                          {displaySop.kpiRows.map((row, idx) => (
                            <tr key={idx} style={{ borderBottom: idx < displaySop.kpiRows.length - 1 ? '1px solid var(--border)' : 'none' }}>
                              <td style={{ padding: '10px 14px', fontWeight: 700, color: 'var(--navy-900)' }}>{row.component}</td>
                              <td style={{ padding: '10px 14px', fontWeight: 600, color: '#166534' }}>{row.detail}</td>
                              <td style={{ padding: '10px 14px', color: 'var(--text-secondary)' }}>{row.note}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* BAGIAN 5: STRATEGI DISTRIBUSI 3 LEVEL */}
                {(activeSopSectionFilter === 0 || activeSopSectionFilter === 5) && (
                  <div className="sop-print-block" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <h4 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--navy-900)', margin: 0 }}>
                      Bagian 5: Rekomendasi Distribusi 3 Level, Cover & Pinned Comment (BAB 5)
                    </h4>

                    <div className="sop-hooks-three-grid">
                      <div style={{ border: '1px solid #CBD5E1', borderRadius: '8px', padding: '14px', background: '#FFFFFF' }}>
                        <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--primary-600)', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
                          Level 1: Akun Utama & Golden Hour
                        </span>
                        <p style={{ fontSize: '13px', color: 'var(--text-primary)', margin: 0, lineHeight: 1.45 }}>
                          {displaySop.distributionPlan.level1}
                        </p>
                      </div>
                      <div style={{ border: '1px solid #CBD5E1', borderRadius: '8px', padding: '14px', background: '#FFFFFF' }}>
                        <span style={{ fontSize: '11px', fontWeight: 800, color: '#92400E', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
                          Level 2: Clipper & Media Promote
                        </span>
                        <p style={{ fontSize: '13px', color: 'var(--text-primary)', margin: 0, lineHeight: 1.45 }}>
                          {displaySop.distributionPlan.level2}
                        </p>
                      </div>
                      <div style={{ border: '1px solid #CBD5E1', borderRadius: '8px', padding: '14px', background: '#FFFFFF' }}>
                        <span style={{ fontSize: '11px', fontWeight: 800, color: '#166534', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
                          Level 3: Komunitas & WhatsApp
                        </span>
                        <p style={{ fontSize: '13px', color: 'var(--text-primary)', margin: 0, lineHeight: 1.45 }}>
                          {displaySop.distributionPlan.level3}
                        </p>
                      </div>
                    </div>

                    <div className="sop-two-up-grid">
                      <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '12px 14px' }}>
                        <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
                          Teks Cover Thumbnail (9:16 Safe Zone)
                        </span>
                        <strong style={{ fontSize: '14px', color: 'var(--navy-900)' }}>
                          {displaySop.distributionPlan.coverThumbnailText}
                        </strong>
                      </div>
                      <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '12px 14px' }}>
                        <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
                          Draft Pinned Comment Pertama
                        </span>
                        <span style={{ fontSize: '13px', color: 'var(--text-primary)', lineHeight: 1.45 }}>
                          {displaySop.distributionPlan.pinnedCommentText}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* BAGIAN 6: DUA OPSI CAPTION SIAP POSTING */}
                {(activeSopSectionFilter === 0 || activeSopSectionFilter === 6) && (
                  <div className="sop-print-block" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <h4 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--navy-900)', margin: 0 }}>
                      Bagian 6: Caption Siap Posting TikTok & Reels (Beserta Keyword & Hashtag)
                    </h4>

                    <div className="sop-two-up-grid">
                      {[
                        { key: 'capA', title: 'Opsi A: Ringkas & Direct SEO', body: displaySop.captionA },
                        { key: 'capB', title: 'Opsi B: Storytelling & Pemicu Diskusi', body: displaySop.captionB },
                      ].map((cap) => (
                        <div
                          key={cap.key}
                          style={{
                            border: '1px solid #CBD5E1',
                            borderRadius: '8px',
                            padding: '14px',
                            background: '#FFFFFF',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            gap: '12px',
                          }}
                        >
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', gap: '8px' }}>
                              <strong style={{ fontSize: '13px', color: 'var(--navy-900)' }}>{cap.title}</strong>
                              <button
                                type="button"
                                className="no-print"
                                onClick={() => handleCopyCaptionOption(cap.key, cap.body)}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  background: copiedCaptionKey === cap.key ? '#166534' : 'var(--primary-50)',
                                  color: copiedCaptionKey === cap.key ? '#FFFFFF' : 'var(--primary-600)',
                                  border: '1px solid var(--primary-600)',
                                  borderRadius: '6px',
                                  padding: '6px 12px',
                                  fontSize: '12px',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  minHeight: '44px',
                                }}
                              >
                                {copiedCaptionKey === cap.key ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                                <span>{copiedCaptionKey === cap.key ? 'Tersalin' : 'Salin Caption'}</span>
                              </button>
                            </div>
                            <pre
                              style={{
                                margin: 0,
                                whiteSpace: 'pre-wrap',
                                fontFamily: 'var(--font-sans)',
                                fontSize: '13px',
                                color: 'var(--text-primary)',
                                lineHeight: 1.5,
                                background: '#F8FAFC',
                                padding: '10px 12px',
                                borderRadius: '6px',
                                border: '1px solid #E2E8F0',
                              }}
                            >
                              {cap.body}
                            </pre>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* BAGIAN 7: LEMBAR PERSETUJUAN CREATIVE DIRECTOR & BERKAS PRODUKSI */}
                {(activeSopSectionFilter === 0 || activeSopSectionFilter === 7) && (
                  <div className="sop-print-block" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div>
                      <h4 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--navy-900)', margin: 0 }}>
                        Bagian 7: Lembar Persetujuan Creative Director & Catatan Produksi
                      </h4>
                      <p className="no-print" style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '3px 0 0' }}>
                        Klik tombol Cetak / Simpan PDF di pojok kanan atas panel ini untuk menyimpan seluruh 7 bagian sebagai berkas PDF produksi bersih.
                      </p>
                    </div>

                    <div
                      style={{
                        border: '1px solid #CBD5E1',
                        borderRadius: '8px',
                        padding: '16px',
                        background: '#F8FAFC',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                      }}
                    >
                      <div className="sop-two-up-grid">
                        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '6px', padding: '12px' }}>
                          <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
                            Status Kesiapan QC
                          </span>
                          <strong style={{ fontSize: '13px', color: '#166534' }}>
                            {displaySop.approvalSheet.statusSummary}
                          </strong>
                        </div>
                        <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '6px', padding: '12px' }}>
                          <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: '4px' }}>
                            Ketentuan Revisi & SLA (BAB 1.2)
                          </span>
                          <span style={{ fontSize: '13px', color: 'var(--text-primary)' }}>
                            {displaySop.approvalSheet.revisionRule}
                          </span>
                        </div>
                      </div>

                      <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: '6px', padding: '12px' }}>
                        <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>
                          Catatan Eksekusi Tim Produksi
                        </span>
                        <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '13px', color: 'var(--text-primary)', lineHeight: 1.5 }}>
                          {displaySop.approvalSheet.productionNotes.map((note, idx) => (
                            <li key={idx}>{note}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <details className="no-print" style={{ border: '1px solid #CBD5E1', borderRadius: '8px', background: '#F8FAFC', padding: '12px 14px' }}>
                      <summary style={{ fontSize: '13px', fontWeight: 700, color: 'var(--navy-900)', cursor: 'pointer' }}>
                        Tampilkan Teks Mentah Dokumen 7 Bagian (Siap Salin / Arsip TXT)
                      </summary>
                      <pre
                        style={{
                          marginTop: '12px',
                          whiteSpace: 'pre-wrap',
                          fontFamily: 'var(--font-sans)',
                          fontSize: '12.5px',
                          color: 'var(--text-primary)',
                          lineHeight: 1.55,
                          background: '#FFFFFF',
                          padding: '14px',
                          borderRadius: '6px',
                          border: '1px solid #E2E8F0',
                          maxHeight: '360px',
                          overflowY: 'auto',
                        }}
                      >
                        {displaySop.fullDocumentText}
                      </pre>
                    </details>
                  </div>
                )}
              </div>
            </>
          )}
        </section>

        {/* Panel Daftar Skrip Tersimpan Klien Aktif (Sinkron dengan Kalender & Pipeline) */}
        <section
          id="saved-scripts-panel"
          className="no-print"
          aria-labelledby="saved-scripts-heading"
          style={{
            background: '#FFFFFF',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-md)',
            padding: '20px',
            boxShadow: 'var(--shadow-card)',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FolderCheck size={18} color="var(--primary-600)" aria-hidden="true" />
                <h3 id="saved-scripts-heading" style={{ fontSize: '17px', fontWeight: 800, margin: 0, color: 'var(--navy-900)' }}>
                  Daftar Skrip & Konten Video Tersimpan ({currentBrand?.name || 'Klien Aktif'})
                </h3>
              </div>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '4px 0 0' }}>
                Skrip yang kamu simpan langsung muncul di sini sekaligus terdaftar di Pipeline & Kalender tanpa perlu keluar dari halaman Skrip Builder.
              </p>
            </div>

            {onNavigateToCalendar && (
              <button
                type="button"
                className="sop-action-btn"
                onClick={onNavigateToCalendar}
                style={{
                  background: '#F8FAFC',
                  color: 'var(--navy-900)',
                  borderColor: '#CBD5E1',
                }}
              >
                <ExternalLink size={15} aria-hidden="true" />
                <span>Buka Kalender Klien</span>
              </button>
            )}
          </div>

          {(() => {
            const videoScripts = savedCards.filter(
              (c) => c.format.toLowerCase().includes('video') || (c.notes && c.notes.includes('Hook:'))
            );

            if (videoScripts.length === 0) {
              return (
                <div
                  style={{
                    border: '1px dashed #CBD5E1',
                    borderRadius: '8px',
                    padding: '24px 18px',
                    background: '#F8FAFC',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    gap: '10px',
                  }}
                >
                  <strong style={{ fontSize: '14px', color: 'var(--navy-900)' }}>
                    Belum ada skrip video tersimpan untuk {currentBrand?.name || 'klien ini'}.
                  </strong>
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.45 }}>
                    Pilih atau ketik judul konten pada Langkah 01 di atas, lalu klik tombol Simpan Skrip agar naskah tercatat di daftar ini dan di Kalender Produksi.
                  </p>
                  <button
                    type="button"
                    className="sop-action-btn"
                    onClick={() => {
                      const titleInput = document.getElementById('script-builder-title-input');
                      if (titleInput) {
                        titleInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        titleInput.focus();
                      }
                    }}
                    style={{
                      background: 'var(--primary-600)',
                      color: '#FFFFFF',
                    }}
                  >
                    Isi Judul & Simpan Skrip Pertama
                  </button>
                </div>
              );
            }

            return (
              <div className="sop-saved-list-grid">
                {videoScripts.map((card) => (
                    <div
                      key={card.id}
                      style={{
                        border: editingCardId === card.id ? '2px solid var(--primary-600)' : '1px solid #CBD5E1',
                        borderRadius: '8px',
                        padding: '14px',
                        background: editingCardId === card.id ? '#F8FAFF' : '#FFFFFF',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between',
                        gap: '10px',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <span
                              style={{
                                fontSize: '11px',
                                fontWeight: 700,
                                padding: '2px 8px',
                                borderRadius: '4px',
                                background: 'var(--primary-50)',
                                color: 'var(--primary-600)',
                              }}
                            >
                              {card.pillar}
                            </span>
                            {editingCardId === card.id && (
                              <span
                                style={{
                                  fontSize: '11px',
                                  fontWeight: 800,
                                  padding: '2px 8px',
                                  borderRadius: '4px',
                                  background: '#E6F7EE',
                                  color: '#166534',
                                }}
                              >
                                Sedang di Editor
                              </span>
                            )}
                          </div>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: '4px',
                              background: '#F1F5F9',
                              color: '#334155',
                              textTransform: 'uppercase',
                            }}
                          >
                            Status: {card.status}
                          </span>
                        </div>
                        <h4 style={{ fontSize: '14px', fontWeight: 800, color: 'var(--navy-900)', margin: '0 0 6px', lineHeight: 1.35 }}>
                          {card.title}
                        </h4>
                        {card.captionSnippet && (
                          <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: '0 0 6px', lineHeight: 1.45 }}>
                            &ldquo;{card.captionSnippet}&rdquo;
                          </p>
                        )}
                        {card.notes && (
                          <span style={{ fontSize: '11.5px', color: '#475569', display: 'block' }}>
                            {card.notes}
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', paddingTop: '8px', borderTop: '1px solid var(--border)' }}>
                        <button
                          type="button"
                          onClick={() => handleRecallSavedDraft(card)}
                          style={{
                            background: 'var(--primary-600)',
                            color: '#FFFFFF',
                            border: 'none',
                            borderRadius: '6px',
                            padding: '8px 14px',
                            fontSize: '12px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            minHeight: '44px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                          }}
                        >
                          <RotateCcw size={14} aria-hidden="true" />
                          <span>Panggil ke Editor</span>
                        </button>
                        {onOpenCardDetail && (
                          <button
                            type="button"
                            onClick={() => onOpenCardDetail(card)}
                            style={{
                              background: 'var(--navy-900)',
                              color: '#FFFFFF',
                              border: 'none',
                              borderRadius: '6px',
                              padding: '8px 12px',
                              fontSize: '12px',
                              fontWeight: 700,
                              cursor: 'pointer',
                              minHeight: '44px',
                            }}
                          >
                            Lihat Detail Kartu
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopySavedCardScript(card)}
                          style={{
                            background: copiedSavedCardId === card.id ? '#166534' : '#FFFFFF',
                            color: copiedSavedCardId === card.id ? '#FFFFFF' : 'var(--navy-900)',
                            border: '1px solid #CBD5E1',
                            borderRadius: '6px',
                            padding: '8px 14px',
                            fontSize: '12px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            minHeight: '44px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                          }}
                        >
                          {copiedSavedCardId === card.id ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                          <span>{copiedSavedCardId === card.id ? 'Naskah Tersalin' : 'Salin Naskah'}</span>
                        </button>
                      </div>
                    </div>
                ))}
              </div>
            );
          })()}
        </section>
        </>
      )}

      {/* =========================================================================
          TAB 2: HOOK DIRECTORY & SOP HANDBOOK
          ========================================================================= */}
      {activeTab === 'handbook' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Search & Filter Hooks */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h3 style={{ fontSize: '16px', fontWeight: 800, margin: 0, color: 'var(--navy-900)' }}>
                Direktori 9 Jenis Hook & Formula (BAB 2)
              </h3>
              <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '4px 0 0' }}>
                Gunakan formula ini untuk merancang 5+ variasi hook dengan mekanisme berbeda sebelum memilih 1 terbaik.
              </p>
            </div>

            <div style={{ position: 'relative', width: '280px' }}>
              <Search size={14} style={{ position: 'absolute', left: '10px', top: '10px', color: 'var(--text-muted)' }} />
              <input
                type="text"
                value={searchHookQuery}
                onChange={(e) => setSearchHookQuery(e.target.value)}
                placeholder="Cari jenis hook / formula..."
                style={{
                  width: '100%',
                  padding: '7px 10px 7px 32px',
                  borderRadius: '6px',
                  border: '1px solid var(--border)',
                  fontSize: '12px',
                  outline: 'none',
                }}
              />
            </div>
          </div>

          {/* 9 Hooks Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px' }}>
            {filteredHooks.map((h) => (
              <div
                key={h.id}
                style={{
                  background: '#FFFFFF',
                  borderRadius: 'var(--radius-md)',
                  padding: '18px',
                  border: selectedHookType === h.id ? '2px solid var(--primary-600)' : '1px solid var(--border)',
                  boxShadow: 'var(--shadow-sm)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '20px' }}>{h.emoji}</span>
                    <div>
                      <span style={{ fontSize: '10px', fontWeight: 700, color: 'var(--primary-600)' }}>HOOK {h.number}</span>
                      <h4 style={{ fontSize: '14px', fontWeight: 700, margin: 0, color: 'var(--navy-900)' }}>{h.title}</h4>
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: '10px',
                      fontWeight: 700,
                      padding: '2px 6px',
                      borderRadius: '4px',
                      background: h.riskLevel === 'Rendah' ? '#E6F7EE' : h.riskLevel === 'Medium' ? '#FFF4DC' : '#FDECEC',
                      color: h.riskLevel === 'Rendah' ? '#22A06B' : h.riskLevel === 'Medium' ? '#F5A524' : '#EF4444',
                    }}
                  >
                    {h.riskLevel}
                  </span>
                </div>

                <div style={{ background: '#F7F8FC', padding: '10px 12px', borderRadius: '6px', borderLeft: '3px solid var(--primary-600)' }}>
                  <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '2px' }}>
                    Formula SOP
                  </div>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--navy-900)' }}>
                    {h.formula}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                    Kapan Digunakan:
                  </div>
                  <p style={{ fontSize: '12px', color: 'var(--text-primary)', margin: 0, lineHeight: 1.4 }}>
                    {h.whenToUse}
                  </p>
                </div>

                <div style={{ background: '#FFFFFF', border: '1px dashed var(--border)', padding: '8px 10px', borderRadius: '6px' }}>
                  <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '2px' }}>
                    CONTOH SKRIP:
                  </div>
                  <div style={{ fontSize: '11px', fontStyle: 'italic', color: 'var(--navy-900)' }}>
                    &ldquo;{h.examples[0]}&rdquo;
                  </div>
                </div>

                <div style={{ borderTop: '1px solid var(--border)', paddingTop: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    {h.bestPlatform.split('(')[0]}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedHookType(h.id);
                      setActiveTab('builder');
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      background: 'none',
                      border: 'none',
                      color: 'var(--primary-600)',
                      fontSize: '11px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <span>Gunakan di Editor</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* SOP Chapters Overview */}
          <div style={{ marginTop: '12px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 800, margin: '0 0 14px', color: 'var(--navy-900)' }}>
              Ringkasan Standar Operasional Prosedur (BAB 1 – 11)
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '14px' }}>
              {SOP_CHAPTERS.map((chap) => (
                <div
                  key={chap.id}
                  style={{
                    background: '#FFFFFF',
                    borderRadius: '8px',
                    padding: '16px',
                    border: '1px solid var(--border)',
                  }}
                >
                  <span style={{ fontSize: '11px', fontWeight: 800, color: 'var(--primary-600)', background: 'var(--primary-50)', padding: '3px 8px', borderRadius: '4px' }}>
                    {chap.number}
                  </span>
                  <h4 style={{ fontSize: '14px', fontWeight: 700, margin: '8px 0 6px', color: 'var(--navy-900)' }}>
                    {chap.title}
                  </h4>
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '0 0 10px', lineHeight: 1.45 }}>
                    {chap.summary}
                  </p>
                  <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '13px', color: 'var(--text-primary)', display: 'flex', flexDirection: 'column', gap: '4px', lineHeight: 1.4 }}>
                    {chap.highlights.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: RUBRIC SCORING & ANTI-PATTERNS
          ========================================================================= */}
      {activeTab === 'rubric' && (
        <div className="script-two-col-grid">
          {/* Left: Rubric Simulator */}
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: 'var(--radius-md)',
              padding: '20px',
              border: '1px solid var(--border)',
              boxShadow: 'var(--shadow-sm)',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
            }}
          >
            <div>
              <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--primary-600)' }}>SOP BAB 2.8</span>
              <h3 style={{ fontSize: '16px', fontWeight: 800, margin: '2px 0 4px', color: 'var(--navy-900)' }}>
                Rubrik Skor Hook (Kandidat Evaluasi)
              </h3>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
                Tulis 5+ kandidat hook dari mekanisme berbeda, lalu nilai dengan rubrik 0–2.
              </p>
            </div>

            {/* Gatekeeper Alert */}
            <div
              style={{
                background: isRubricPass ? '#E6F7EE' : '#FFF4DC',
                borderRadius: '8px',
                padding: '12px 16px',
                border: isRubricPass ? '1px solid #22A06B' : '1px solid #F5A524',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: isRubricPass ? '#22A06B' : '#F5A524' }}>
                  {isRubricPass ? '✅ HOOK LOLOS GERBANG QC' : '⚠️ HOOK BELUM LOLOS QC'}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px', lineHeight: 1.4 }}>
                  {truthScore === 0 ? '⛔ Truth = 0 (Gugur otomatis: overpromise/clickbait palsu).' : pullScore === 0 ? '⛔ Pull = 0 (Gugur: audiens tidak butuh beat berikutnya).' : 'Skor minimal: 8/12 dengan Truth & Pull lolos.'}
                </div>
              </div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: isRubricPass ? '#22A06B' : '#F5A524' }}>
                {totalRubricScore}/12
              </div>
            </div>

            {/* Rubric Dimensions */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {HOOK_RUBRIC_DIMENSIONS.map((dim) => (
                <div
                  key={dim.key}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 10px',
                    borderRadius: '6px',
                    background: '#F7F8FC',
                    gap: '12px',
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--navy-900)' }}>
                      {dim.label}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                      {dim.desc}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '4px' }}>
                    {[0, 1, 2].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setRubricScores((prev) => ({ ...prev, [dim.key]: val }))}
                        style={{
                          width: '28px',
                          height: '28px',
                          borderRadius: '4px',
                          border: rubricScores[dim.key] === val ? '1px solid var(--primary-600)' : '1px solid var(--border)',
                          background: rubricScores[dim.key] === val ? 'var(--primary-600)' : '#FFFFFF',
                          color: rubricScores[dim.key] === val ? '#FFFFFF' : 'var(--text-primary)',
                          fontWeight: 700,
                          fontSize: '11px',
                          cursor: 'pointer',
                        }}
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Anti-Patterns List */}
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: 'var(--radius-md)',
              padding: '20px',
              border: '1px solid var(--border)',
              boxShadow: 'var(--shadow-sm)',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
            }}
          >
            <div>
              <span style={{ fontSize: '12px', fontWeight: 800, color: '#EF4444' }}>ANTI-PATTERNS (HAPUS SAAT TERLIHAT)</span>
              <h3 style={{ fontSize: '16px', fontWeight: 800, margin: '2px 0 4px', color: 'var(--navy-900)' }}>
                Daftar Kesalahan Fatal Penulisan Hook
              </h3>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
                Jika menemukan pola ini pada skrip, langsung perbaiki sebelum diajukan ke Creative Director.
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {ANTI_PATTERNS.map((ap, i) => (
                <div
                  key={i}
                  style={{
                    border: '1px solid #FDECEC',
                    background: '#FFFAFA',
                    borderRadius: '8px',
                    padding: '12px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '13px', fontWeight: 800, color: '#DC2626' }}>
                      ❌ {ap.pattern}
                    </span>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#DC2626', background: '#FEE2E2', padding: '2px 6px', borderRadius: '4px' }}>Hindari</span>
                  </div>
                  <div style={{ fontSize: '13px', fontStyle: 'italic', color: '#475569', lineHeight: 1.4 }}>
                    Contoh: {ap.example}
                  </div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: '#166534', marginTop: '2px', lineHeight: 1.4 }}>
                    ✅ Perbaikan: {ap.fix}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: TARGET KPI & DIAGNOSIS PERFORMA (BAB 4)
          ========================================================================= */}
      {activeTab === 'kpi' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Top KPI Hierarchy Card */}
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: 'var(--radius-md)',
              padding: '20px',
              border: '1px solid var(--border)',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <h3 style={{ fontSize: '16px', fontWeight: 800, margin: '0 0 4px', color: 'var(--navy-900)' }}>
              Hierarki Metrik KPI Konten (BAB 4.1)
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '0 0 16px' }}>
              Sebelum video diproduksi, tetapkan 1 metrik primer utama sesuai tujuan konten.
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
              <div style={{ border: '1px solid #3B6EF5', borderRadius: '8px', padding: '14px', background: '#F8FAFF' }}>
                <span style={{ fontSize: '12px', fontWeight: 800, color: '#3B6EF5', display: 'block', marginBottom: '6px' }}>
                  1. PRIMARY METRICS (Kualitas Inti)
                </span>
                <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '13px', color: 'var(--navy-900)', display: 'flex', flexDirection: 'column', gap: '4px', lineHeight: 1.4 }}>
                  <li><strong>3-Second Hold Rate:</strong> &gt; Median akun</li>
                  <li><strong>Watch Through Rate (WTR):</strong> &gt; 40% (video pendek) / &gt; 25% (panjang)</li>
                  <li><strong>Rewatch / Replay Rate:</strong> Loop ending</li>
                  <li><strong>Engagement Rate:</strong> &gt; 5% (TikTok) / &gt; 3% (Reels)</li>
                </ul>
              </div>

              <div style={{ border: '1px solid #34C77B', borderRadius: '8px', padding: '14px', background: '#F8FDF9' }}>
                <span style={{ fontSize: '12px', fontWeight: 800, color: '#22A06B', display: 'block', marginBottom: '6px' }}>
                  2. SECONDARY METRICS (Jangkauan & Nilai)
                </span>
                <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '13px', color: 'var(--navy-900)', display: 'flex', flexDirection: 'column', gap: '4px', lineHeight: 1.4 }}>
                  <li><strong>Reach & Impression:</strong> 3x rata-rata akun</li>
                  <li><strong>Share / Send Rate:</strong> &gt; 2% views (konten bernilai tinggi)</li>
                  <li><strong>Save Rate:</strong> &gt; 3% views (edukasi & rujukan praktis)</li>
                </ul>
              </div>

              <div style={{ border: '1px solid #8B5CF6', borderRadius: '8px', padding: '14px', background: '#FAF8FF' }}>
                <span style={{ fontSize: '12px', fontWeight: 800, color: '#8B5CF6', display: 'block', marginBottom: '6px' }}>
                  3. TERTIARY METRICS (Konversi Lanjutan)
                </span>
                <ul style={{ margin: 0, paddingLeft: '16px', fontSize: '13px', color: 'var(--navy-900)', display: 'flex', flexDirection: 'column', gap: '4px', lineHeight: 1.4 }}>
                  <li><strong>Profile Visit Rate:</strong> &gt; 1% total tayangan</li>
                  <li><strong>Link Click Rate (CTR):</strong> &gt; 1.5%</li>
                  <li><strong>Kualitas Komentar:</strong> &gt; 20 komentar organik berkualitas</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Tabel Diagnosis Performa Konten (BAB 4.5) */}
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: 'var(--radius-md)',
              padding: '20px',
              border: '1px solid var(--border)',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <h3 style={{ fontSize: '16px', fontWeight: 800, margin: '0 0 6px', color: 'var(--navy-900)' }}>
              Tabel Diagnosis Masalah & Tindakan Solutif (BAB 4.5)
            </h3>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '0 0 14px' }}>
              Jika konten tidak mencapai target KPI pasca-tayang 24 jam, cocokkan metrik drop dengan tindakan berikut:
            </p>

            <div className="script-table-container" style={{ border: '1px solid var(--border)', borderRadius: '6px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: '#F7F8FC', borderBottom: '1px solid var(--border)' }}>
                    <th style={{ padding: '12px 14px', fontWeight: 700, color: 'var(--navy-900)' }}>Gejala Metrik</th>
                    <th style={{ padding: '12px 14px', fontWeight: 700, color: 'var(--navy-900)' }}>Akar Masalah</th>
                    <th style={{ padding: '12px 14px', fontWeight: 700, color: 'var(--navy-900)' }}>Tindakan Solusi Penulis</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '12px 14px', fontWeight: 700, color: '#EF4444' }}>3-Sec Hold Rendah (&lt; 50%)</td>
                    <td style={{ padding: '12px 14px', color: 'var(--text-secondary)' }}>Hook lemah, frame 1 hambar, ada sapaan basi</td>
                    <td style={{ padding: '12px 14px', color: '#166534', fontWeight: 600 }}>Tulis ulang hook dengan Specificity/Identity Callout, ganti visual frame pertama.</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '12px 14px', fontWeight: 700, color: '#D97706' }}>Hold Bagus, WTR Anjlok di Tengah</td>
                    <td style={{ padding: '12px 14px', color: 'var(--text-secondary)' }}>Body bertele-tele, pacing lambat, overpromise</td>
                    <td style={{ padding: '12px 14px', color: '#166534', fontWeight: 600 }}>Terapkan cut test (potong kalimat mubazir), ganti visual tiap 2–4 dtk, tepati janji hook.</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '12px 14px', fontWeight: 700, color: '#2563EB' }}>WTR Tinggi, Share/Save Rendah</td>
                    <td style={{ padding: '12px 14px', color: 'var(--text-secondary)' }}>Menghibur tapi kurang nilai praktis untuk disimpan</td>
                    <td style={{ padding: '12px 14px', color: '#166534', fontWeight: 600 }}>Tambahkan practical step-by-step dan berikan alasan nyata pada CTA untuk simpan/share.</td>
                  </tr>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '12px 14px', fontWeight: 700, color: '#7C3AED' }}>Views Tinggi, Konversi / DM Rendah</td>
                    <td style={{ padding: '12px 14px', color: 'var(--text-secondary)' }}>CTA ambigu atau audiens terlalu luas</td>
                    <td style={{ padding: '12px 14px', color: '#166534', fontWeight: 600 }}>Gunakan SATU instruksi CTA tegas dengan trigger alasan yang relevan.</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Aturan Keputusan 7 Hari */}
            <div style={{ marginTop: '16px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
              <div style={{ background: '#E6F7EE', padding: '12px 14px', borderRadius: '8px', borderLeft: '3px solid #22A06B' }}>
                <strong style={{ color: '#166534', fontSize: '12px', display: 'block', marginBottom: '2px' }}>SCALE</strong>
                <span style={{ fontSize: '13px', color: 'var(--text-primary)', lineHeight: 1.4 }}>Penuhi &gt; 2 metrik primer: jadikan acuan formula, alokasikan ke ads / clipper.</span>
              </div>
              <div style={{ background: '#FFF4DC', padding: '12px 14px', borderRadius: '8px', borderLeft: '3px solid #F5A524' }}>
                <strong style={{ color: '#B45309', fontSize: '12px', display: 'block', marginBottom: '2px' }}>ITERATE</strong>
                <span style={{ fontSize: '13px', color: 'var(--text-primary)', lineHeight: 1.4 }}>Mendekati target tapi 1 metrik drop: ubah 1 variabel (hook atau visual frame 1).</span>
              </div>
              <div style={{ background: '#FDECEC', padding: '12px 14px', borderRadius: '8px', borderLeft: '3px solid #EF4444' }}>
                <strong style={{ color: '#B91C1C', fontSize: '12px', display: 'block', marginBottom: '2px' }}>ARSIP</strong>
                <span style={{ fontSize: '13px', color: 'var(--text-primary)', lineHeight: 1.4 }}>Jauh di bawah target: catat di Bank Hook sebagai formula gagal, jangan diulang.</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
