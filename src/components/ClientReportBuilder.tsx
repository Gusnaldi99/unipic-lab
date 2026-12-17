'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Database,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  KeyRound,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  UploadCloud,
  X,
} from 'lucide-react';
import { BrandProfile, ContentCardItem } from '@/types/dashboard';
import {
  ActionPlanRow,
  BestLeastContentItem,
  ClientMonthlyReport,
  CompetitorItem,
  KpiStatus,
  PillarContributionItem,
  PlatformMetricRow,
  RecommendationItem,
  ReportKpiItem,
  ReportObjectiveItem,
  ReportWorkflowStatus,
  buildAutoMomDraftFromPrevious,
  calcEngagementRate,
  createEmptyClientReport,
  createSeaFamiliaSampleReport,
  formatMomBadge,
  formatNumberId,
  parseSproutPaste,
} from '@/data/clientReportData';
import {
  deleteClientReportFromSupabase,
  fetchClientReportsFromSupabase,
  upsertClientReportToSupabase,
} from '@/lib/supabaseService';

interface ReportUploadFile {
  id: string;
  name: string;
  kind: 'image' | 'pdf' | 'text';
  mimeType: string;
  sizeLabel: string;
  data: string;
}

const WORKFLOW_STATUS_LABELS: Record<ReportWorkflowStatus, string> = {
  draft: 'Draft',
  review: 'Review CD',
  final: 'Siap Kirim',
  sent: 'Terkirim',
};

function formatKpiStatusLabel(status: KpiStatus): string {
  if (status === 'Perlu Perbaikan') return 'Dalam Optimasi';
  return status;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Kompres screenshot besar di browser agar 6-8 gambar tetap tajam untuk OCR dan aman di bawah limit upload server.
function compressImageToBase64(file: File): Promise<{ data: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca gambar.'));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => {
        const raw = String(reader.result || '');
        const base64 = raw.includes(',') ? raw.split(',')[1] : raw;
        resolve({ data: base64, mimeType: file.type || 'image/jpeg' });
      };
      img.onload = () => {
        const maxSide = 1600;
        let width = img.width;
        let height = img.height;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const raw = String(reader.result || '');
          const base64 = raw.includes(',') ? raw.split(',')[1] : raw;
          resolve({ data: base64, mimeType: file.type || 'image/jpeg' });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        resolve({ data: dataUrl.split(',')[1] || '', mimeType: 'image/jpeg' });
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file PDF.'));
    reader.onload = () => {
      const raw = String(reader.result || '');
      resolve(raw.includes(',') ? raw.split(',')[1] : raw);
    };
    reader.readAsDataURL(file);
  });
}

function toSafeNumber(val: unknown, fallback: number): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const cleaned = Number(val.replace(/[^\d.-]/g, ''));
    if (Number.isFinite(cleaned)) return cleaned;
  }
  return fallback;
}

interface ClientReportBuilderProps {
  currentBrand: BrandProfile;
  brands: BrandProfile[];
  brandCards: ContentCardItem[];
  onSelectBrand: (brandId: string) => void;
}

const REPORTS_STORAGE_KEY = 'unipic_client_reports_v1';
const FREE_KEY_STORAGE = 'unipic_gemini_free_key_v1';

type EditorTabId = 'overview' | 'wellbad' | 'detailed' | 'competitor' | 'next';

function extractHandle(brand: BrandProfile): string {
  if (!brand.socialUrl) return `@${brand.code.toLowerCase()}`;
  const cleaned = brand.socialUrl
    .trim()
    .replace(/^https?:\/\/(www\.)?[^/]+\//i, '')
    .replace(/[?#].*$/, '')
    .replace(/\/+$/, '')
    .replace(/^@+/, '');
  return cleaned ? `@${cleaned}` : `@${brand.code.toLowerCase()}`;
}

function readSavedReports(): ClientMonthlyReport[] {
  try {
    const raw = localStorage.getItem(REPORTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeSavedReports(list: ClientMonthlyReport[]): void {
  try {
    localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Abaikan jika kapasitas penyimpanan lokal penuh.
  }
}

function parseLinesInput(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•]\s*/, '').trim())
    .filter(Boolean);
}

function renderMomPill(prev: number, curr: number) {
  const badge = formatMomBadge(prev, curr);
  const cls =
    badge.tone === 'up'
      ? 'report-mom-badge is-up'
      : badge.tone === 'down'
        ? 'report-mom-badge is-down'
        : 'report-mom-badge is-flat';
  return (
    <span className={cls}>
      {badge.tone === 'up' && <TrendingUp size={12} aria-hidden="true" />}
      {badge.tone === 'down' && <TrendingDown size={12} aria-hidden="true" />}
      <span>{badge.label}</span>
    </span>
  );
}

export const ClientReportBuilder: React.FC<ClientReportBuilderProps> = ({
  currentBrand,
  brands,
  brandCards,
  onSelectBrand,
}) => {
  const [savedReports, setSavedReports] = useState<ClientMonthlyReport[]>([]);
  const [report, setReport] = useState<ClientMonthlyReport>(() =>
    createEmptyClientReport(
      currentBrand.id,
      currentBrand.name,
      extractHandle(currentBrand)
    )
  );
  const [activeEditorTab, setActiveEditorTab] = useState<EditorTabId>('overview');
  const [viewMode, setViewMode] = useState<'split' | 'preview'>('split');
  const [statusNotice, setStatusNotice] = useState<string>('');
  const [copiedMd, setCopiedMd] = useState<boolean>(false);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string>('');
  const [aiGeneratedInfo, setAiGeneratedInfo] = useState<string>('');
  const [aiContextNotes, setAiContextNotes] = useState<string>('');
  const [uploadedFiles, setUploadedFiles] = useState<ReportUploadFile[]>([]);
  const [isDraggingFiles, setIsDraggingFiles] = useState<boolean>(false);
  const [serverHasGeminiKey, setServerHasGeminiKey] = useState<boolean>(false);
  const [localGeminiKey, setLocalGeminiKey] = useState<string>('');
  const [draftKeyInput, setDraftKeyInput] = useState<string>('');
  const [showKeyDrawer, setShowKeyDrawer] = useState<boolean>(false);
  const [storageSyncMode, setStorageSyncMode] = useState<'local' | 'supabase'>('local');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Cek kunci Gemini lokal dan status key server
  useEffect(() => {
    try {
      const k = localStorage.getItem(FREE_KEY_STORAGE) || '';
      if (k) {
        setLocalGeminiKey(k);
        setDraftKeyInput(k);
      }
    } catch {}
    fetch('/api/generate-script')
      .then((r) => r.json())
      .then((d) => {
        if (d?.configured) setServerHasGeminiKey(true);
      })
      .catch(() => {});
  }, []);

  // Muat arsip laporan dari localStorage lalu sinkronkan dengan Supabase bila tersedia
  useEffect(() => {
    let active = true;
    const localAll = readSavedReports();
    setSavedReports(localAll);
    const localForBrand = localAll.find((r) => r.brandId === currentBrand.id);
    setReport(
      localForBrand ||
        createEmptyClientReport(currentBrand.id, currentBrand.name, extractHandle(currentBrand))
    );
    setAiError('');
    setAiGeneratedInfo('');
    setUploadedFiles([]);

    fetchClientReportsFromSupabase().then((remoteReports) => {
      if (!active || !remoteReports) return;
      setStorageSyncMode('supabase');
      // Gabungkan arsip remote dengan lokal (prioritas updatedAt terbaru)
      const byId = new Map<string, ClientMonthlyReport>();
      [...localAll, ...remoteReports].forEach((item) => {
        const existing = byId.get(item.id);
        if (!existing || (item.updatedAt || '') > (existing.updatedAt || '')) {
          byId.set(item.id, item);
        }
      });
      const merged = Array.from(byId.values()).sort((a, b) =>
        (b.updatedAt || '').localeCompare(a.updatedAt || '')
      );
      setSavedReports(merged);
      writeSavedReports(merged);
      const latestRemote = merged.find((r) => r.brandId === currentBrand.id);
      if (latestRemote) {
        setReport(latestRemote);
      }
    });

    return () => {
      active = false;
    };
  }, [currentBrand.id, currentBrand.name, currentBrand.socialUrl, currentBrand.code]);

  const hasAnyGeminiKey = serverHasGeminiKey || Boolean(localGeminiKey.trim());

  const agencyClientStatusList = useMemo(() => {
    return brands.map((brand) => {
      const latest = savedReports.find((r) => r.brandId === brand.id);
      return {
        brand,
        latest,
        status: latest ? latest.workflowStatus || 'draft' : ('missing' as const),
      };
    });
  }, [brands, savedReports]);

  const completedClientCount = useMemo(
    () => agencyClientStatusList.filter((item) => item.status === 'final' || item.status === 'sent').length,
    [agencyClientStatusList]
  );

  const brandSavedReports = useMemo(
    () => savedReports.filter((r) => r.brandId === currentBrand.id),
    [savedReports, currentBrand.id]
  );

  // Perhitungan otomatis ER (%) dan Organic vs Paid (%)
  const computedStats = useMemo(() => {
    const cm = report.coreMatrix;
    const erPrev = calcEngagementRate(cm.engagementPrev, cm.reachPrev, cm.impressionsPrev);
    const erCurr = calcEngagementRate(cm.engagementCurr, cm.reachCurr, cm.impressionsCurr);
    const erDiffPoints = erCurr - erPrev;
    const totalTraffic = cm.organicViews + cm.paidViews;
    const organicShare = totalTraffic > 0 ? (cm.organicViews / totalTraffic) * 100 : 100;
    const paidShare = totalTraffic > 0 ? (cm.paidViews / totalTraffic) * 100 : 0;

    return {
      erPrev,
      erCurr,
      erDiffPoints,
      organicShare,
      paidShare,
    };
  }, [report.coreMatrix]);

  const showToast = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(''), 4200);
  };

  const updateCoreMatrix = <K extends keyof ClientMonthlyReport['coreMatrix']>(
    field: K,
    value: ClientMonthlyReport['coreMatrix'][K]
  ) => {
    setReport((prev) => ({
      ...prev,
      coreMatrix: {
        ...prev.coreMatrix,
        [field]: value,
      },
    }));
  };

  const handleSaveReport = async () => {
    const stamped: ClientMonthlyReport = {
      ...report,
      brandId: currentBrand.id,
      workflowStatus: report.workflowStatus || 'draft',
      updatedAt: new Date().toISOString(),
    };
    const existingIdx = savedReports.findIndex((r) => r.id === stamped.id);
    const nextList =
      existingIdx >= 0
        ? savedReports.map((r, i) => (i === existingIdx ? stamped : r))
        : [stamped, ...savedReports];
    setSavedReports(nextList);
    setReport(stamped);
    writeSavedReports(nextList);
    const syncedRemote = await upsertClientReportToSupabase(stamped);
    if (syncedRemote) setStorageSyncMode('supabase');
    showToast(
      `Laporan "${stamped.periodLabel}" (${WORKFLOW_STATUS_LABELS[stamped.workflowStatus || 'draft']}) tersimpan${syncedRemote ? ' ke Supabase & browser' : ' di browser lokal'}.`
    );
  };

  const handleStartNextMonthAutoMom = () => {
    const latestForBrand = brandSavedReports[0] || report;
    const hasNumbers =
      latestForBrand.coreMatrix.followersCurr > 0 ||
      latestForBrand.coreMatrix.impressionsCurr > 0 ||
      latestForBrand.coreMatrix.reachCurr > 0;

    if (!hasNumbers) {
      const fresh = createEmptyClientReport(
        currentBrand.id,
        currentBrand.name,
        extractHandle(currentBrand)
      );
      setReport(fresh);
      setUploadedFiles([]);
      setAiGeneratedInfo('');
      showToast('Draf laporan periode baru siap diisi.');
      return;
    }

    const nextDraft = buildAutoMomDraftFromPrevious(
      latestForBrand,
      `Periode Baru (Pasca ${latestForBrand.periodLabel})`
    );
    setReport(nextDraft);
    setUploadedFiles([]);
    setAiGeneratedInfo('');
    showToast(
      `Auto-MoM aktif: angka "${latestForBrand.periodLabel}" otomatis dipindah ke kolom Bulan Lalu. Tinggal upload screenshot/CSV bulan ini.`
    );
  };

  const handleLoadSample = () => {
    const sample = createSeaFamiliaSampleReport(currentBrand.id);
    setReport(sample);
    showToast('Contoh laporan teroptimasi (Sea Familia Nov 2026) dimuat. Kamu bisa langsung cek Preview atau Cetak PDF.');
  };

  const handleDeleteSavedReport = async (id: string) => {
    const nextList = savedReports.filter((r) => r.id !== id);
    setSavedReports(nextList);
    writeSavedReports(nextList);
    await deleteClientReportFromSupabase(id);
    showToast('Arsip laporan dihapus.');
  };

  const handleSaveLocalGeminiKey = () => {
    const cleaned = draftKeyInput.trim();
    setLocalGeminiKey(cleaned);
    try {
      if (cleaned) {
        localStorage.setItem(FREE_KEY_STORAGE, cleaned);
        showToast('Free Key Gemini tersimpan (otomatis berbagi dengan Skrip Builder).');
      } else {
        localStorage.removeItem(FREE_KEY_STORAGE);
        showToast('Key lokal dihapus.');
      }
    } catch {}
    setShowKeyDrawer(false);
    setAiError('');
  };

  const handleAddFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const incoming = Array.from(fileList).slice(0, Math.max(0, 10 - uploadedFiles.length));
    const processed: ReportUploadFile[] = [];

    for (const file of incoming) {
      try {
        const lowerName = file.name.toLowerCase();
        if (file.type.startsWith('image/') || /\.(png|jpe?g|webp)$/i.test(lowerName)) {
          const { data, mimeType } = await compressImageToBase64(file);
          processed.push({
            id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            name: file.name,
            kind: 'image',
            mimeType,
            sizeLabel: formatFileSize(file.size),
            data,
          });
        } else if (file.type === 'application/pdf' || lowerName.endsWith('.pdf')) {
          if (file.size > 3.5 * 1024 * 1024) {
            setAiError(`File PDF "${file.name}" melebihi 3,5 MB. Kompres PDF atau kirim screenshot halamannya.`);
            continue;
          }
          const data = await readFileAsBase64(file);
          processed.push({
            id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            name: file.name,
            kind: 'pdf',
            mimeType: 'application/pdf',
            sizeLabel: formatFileSize(file.size),
            data,
          });
        } else if (/\.(csv|tsv|txt)$/i.test(lowerName) || file.type.startsWith('text/')) {
          const textData = await file.text();
          processed.push({
            id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            name: file.name,
            kind: 'text',
            mimeType: 'text/plain',
            sizeLabel: formatFileSize(file.size),
            data: textData,
          });
        } else {
          setAiError(`Format file "${file.name}" belum didukung. Gunakan screenshot PNG/JPG/WebP, PDF, atau CSV/TXT gratis dari Meta Business Suite / TikTok Studio.`);
        }
      } catch {
        setAiError(`Gagal membaca file "${file.name}".`);
      }
    }

    if (processed.length > 0) {
      setUploadedFiles((prev) => [...prev, ...processed].slice(0, 10));
      setAiError('');
      showToast(`${processed.length} file siap dianalisis AI.`);
    }
  };

  const handleRemoveUploadedFile = (id: string) => {
    setUploadedFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const handleSyncFromUnipicCards = () => {
    const publishedCards = brandCards.filter((c) => c.status === 'published');
    const sourceCards = publishedCards.length > 0 ? publishedCards : brandCards;

    if (sourceCards.length === 0) {
      showToast('Belum ada kartu konten di Kalender/Pipeline untuk klien ini.');
      return;
    }

    const mappedRows = sourceCards.map((card, idx) => ({
      id: `unipic-${card.id}-${idx}`,
      date: card.dueDate || '-',
      platform: card.platform || 'Instagram & TikTok',
      title: card.title,
      format: card.format || 'Video',
      impressions: '-',
      reach: '-',
      engagement: '-',
      er: '-',
    }));

    // Hitung distribusi pilar dari kartu yang ada
    const pillarCounts: Record<string, number> = {};
    sourceCards.forEach((c) => {
      const key = c.pillar || 'Umum';
      pillarCounts[key] = (pillarCounts[key] || 0) + 1;
    });
    const total = sourceCards.length;
    const derivedPillars: PillarContributionItem[] = Object.entries(pillarCounts).map(
      ([pillarName, count], idx) => ({
        id: `pil-sync-${idx}`,
        pillar: pillarName,
        sharePercent: `${Math.round((count / total) * 100)}% (${count} konten)`,
        strategicRole: `Kontribusi ${count} dari ${total} konten tercatat pada kalender produksi ${currentBrand.name}.`,
      })
    );

    setReport((prev) => ({
      ...prev,
      coreMatrix: {
        ...prev.coreMatrix,
        contentPostCurr: sourceCards.length,
      },
      detailedContents: mappedRows,
      pillarBreakdown: derivedPillars.length > 0 ? derivedPillars : prev.pillarBreakdown,
    }));

    showToast(
      `Berhasil menarik ${sourceCards.length} konten (${publishedCards.length} Published) dan distribusi pilar dari Unipic Lab.`
    );
  };

  const handleParseSproutSocial = () => {
    const parsed = parseSproutPaste(report.sproutRawPaste);
    if (parsed.length === 0) {
      showToast('Teks tempelan belum terbaca sebagai baris tabel. Copaste baris dari Meta Business Suite / TikTok Studio / Excel (dipisah Tab atau koma).');
      return;
    }
    setReport((prev) => ({
      ...prev,
      detailedContents: parsed,
      coreMatrix: {
        ...prev.coreMatrix,
        contentPostCurr: prev.coreMatrix.contentPostCurr > 0 ? prev.coreMatrix.contentPostCurr : parsed.length,
      },
    }));
    showToast(`Berhasil mengimpor ${parsed.length} baris konten ke Detailed Report.`);
  };

  const handleAutoGenerateFullReport = async () => {
    if (!hasAnyGeminiKey) {
      setShowKeyDrawer(true);
      setAiError('Tempel Free Key Gemini gratis dari Google AI Studio terlebih dahulu untuk mengaktifkan Auto-Generate Laporan AI.');
      return;
    }

    setAiLoading(true);
    setAiError('');
    try {
      const cm = report.coreMatrix;
      const unipicPublished = brandCards.filter((c) => c.status === 'published');
      const unipicCardContext = (unipicPublished.length > 0 ? unipicPublished : brandCards)
        .slice(0, 20)
        .map((c) => `- ${c.dueDate || '-'} | ${c.platform} | ${c.title} | Format: ${c.format} | Pilar: ${c.pillar} | Status: ${c.status}`)
        .join('\n');

      const prompt = `Kamu adalah Senior Social Media Strategist & Data Analyst dari agensi kreatif Unipic Lab.
Tugasmu membaca SELURUH lampiran gratis yang diunggah user (screenshot Instagram Insights, TikTok Studio Analytics, screenshot profil kompetitor, PDF, atau ekspor CSV) beserta konteks di bawah, lalu menyusun LAPORAN PERFORMA BULANAN KLIEN LENGKAP 11 BAGIAN dalam Bahasa Indonesia profesional yang tetap 100% jujur pada data sekaligus menjaga kredibilitas, kendali strategis, dan reputasi positif Unipic Lab di mata klien.

ATURAN KETAT INTEGRITAS DATA (WAJIB DIPATUHI):
1. Ekstrak angka AKTUAL dari screenshot/CSV/PDF yang dilampirkan secara presisi. DILARANG mengubah angka, menyembunyikan angka turun, atau mengarang data palsu.
2. Jika data bulan lalu (Prev) sudah tersedia pada "DATA AUTO-MOM BULAN LALU" di bawah dan tidak ada di screenshot, PERTAHANKAN angka bulan lalu tersebut.
3. Jika sebuah metrik/kompetitor sama sekali tidak tersedia di lampiran maupun catatan, isi nilai numerik dengan 0 dan tuliskan "[Perlu cek manual]" pada catatan teksnya, jangan berhalusinasi.
4. DILARANG menggunakan karakter em dash. Gunakan titik dua, koma, titik, atau tanda kurung.
5. Gunakan kerangka analitis tajam: Observation, Evidence, Interpretation, Action (O-E-I-A), serta pisahkan evaluasi ke Scale Up (Good) / Area Optimasi (Need to Improve) / Penyesuaian Format (Pivot atau Stop).

ATURAN EXECUTIVE FRAMING & REPUTASI AGENSI (UNIPIC LAB):
1. Lead with Wins & Quality Signal: Pada executiveIntro, executiveHighlights, dan whatWentWell, SELALU angkat pencapaian positif atau indikator kualitas terlebih dahulu (misal: penambahan Net Followers, Engagement Rate yang sehat, jangkauan Non-Follower/audiens baru, efisiensi 100% organik Rp 0 biaya iklan, kualitas interaksi/DM/klik bio, konsistensi produksi konten, atau konten pemenang).
2. Reframing Penurunan Secara Objektif (Zero Self-Blame): Jika ada metrik turun (MoM negatif) atau target belum tercapai, tampilkan angkanya secara jujur namun jelaskan dari sudut pandang siklus data & konteks pasar yang logis (normalisasi pasca-lonjakan/viral, kalibrasi algoritma platform, faktor musiman/seasonality, fase A/B testing format baru untuk memetakan preferensi audiens, atau pergeseran dari volume tayangan pasif menuju audiens yang lebih relevan).
3. Diksi Konsultatif-Strategis: DILARANG memakai kata yang merendahkan performa tim atau menimbulkan kesan agensi gagal seperti "gagal", "buruk", "jelek", "anjlok", "tidak efektif", "kurang maksimal", atau "kesalahan tim". Ganti dengan diksi analitis profesional seperti "fase kalibrasi", "penyesuaian baseline", "temuan eksperimen", "peluang optimasi", "area akselerasi", atau "penyesuaian arah konten".
4. Ownership & Kendali Penuh: Setiap poin pada needToImprove, needToChangeOrStop, dan konten tier BOTTOM (Learning Case) WAJIB langsung diikuti diagnosis tajam dan langkah eksekusi konkret bulan depan agar klien melihat Unipic Lab memahami akar data dan memegang kendali penuh atas pertumbuhan akun.
5. Label Konten Learning Case: Untuk item tier BOTTOM di bestAndLeastContent, gunakan label bernada konstruktif seperti "LEARNING 1 (Area Optimasi)" dan mulai analisis dengan "Next iteration:" bukan nada menyalahkan.
6. Framing Kompetitor: Posisikan keunggulan kompetitor sebagai referensi adaptif, lalu soroti celah/kelemahan kompetitor yang siap dimanfaatkan Unipic Lab sebagai keunggulan diferensiasi klien bulan depan.
7. Nada Profesional Tanpa Klise AI: Tulis lugas, spesifik berbasis angka lampiran, tanpa buzzword kosong seperti "revolusioner", "game-changer", atau "luar biasa".

IDENTITAS KLIEN & PERIODE:
- Nama Brand: ${report.brandName}
- Handle: ${report.brandHandle}
- Kategori Industri: ${currentBrand.category || '-'}
- Periode Laporan (Bulan Ini): ${report.periodLabel}
- Periode Pembanding (Bulan Lalu): ${report.prevPeriodLabel}
- Platform Tercakup: ${report.platformsLabel}

CATATAN KONTEKS / KOMPETITOR / ANOMALI DARI USER:
${aiContextNotes.trim() || '(Tidak ada catatan tambahan, rujuk penuh ke lampiran & data di bawah.)'}

DATA AUTO-MOM / FORM SAAT INI (Gunakan angka Prev jika tidak tergantikan oleh lampiran):
- Followers: Prev=${cm.followersPrev}, Curr=${cm.followersCurr}
- Followers Growth (Net): Prev=${cm.followersGrowthPrev}, Curr=${cm.followersGrowthCurr}
- Total Impressions: Prev=${cm.impressionsPrev}, Curr=${cm.impressionsCurr}
- Total Reach: Prev=${cm.reachPrev}, Curr=${cm.reachCurr}
- Total Engagement: Prev=${cm.engagementPrev}, Curr=${cm.engagementCurr}
- Total Content Post: Prev=${cm.contentPostPrev}, Curr=${cm.contentPostCurr}
- Organic Views=${cm.organicViews}, Paid Views=${cm.paidViews}, Ad Spend="${cm.adSpendLabel}"

DAFTAR KONTEN TERCATAT DI UNIPIC LAB (${brandCards.length} kartu, ${unipicPublished.length} published):
${unipicCardContext || '(Belum ada kartu di kalender)'}

${report.sproutRawPaste.trim() ? `DATA TABEL TEMPELAN USER:\n${report.sproutRawPaste.slice(0, 12000)}` : ''}

Hasilkan JSON lengkap sesuai schema untuk mengisi seluruh 11 bagian laporan:
1. objectives (2-3 objective strategis),
2. kpis (3 KPI evaluasi target vs realisasi),
3. executiveIntro, coreMatrix (angka murni), executiveHighlights (3-4 poin), oeiaObservation/Evidence/Interpretation/Action,
4. whatWentWell (3-4 poin),
5. needToImprove (2-3 poin) & needToChangeOrStop (2 poin),
6. instagramMetrics (5-6 baris MoM), instagramInsight, tiktokMetrics (5-6 baris MoM), tiktokInsight, detailedContents (maks 12 baris konten terbaik/terbaru dari lampiran), bestAndLeastContent (minimal 2-3 TOP dan 2 BOTTOM berlabel LEARNING dengan Why It Worked / Next Iteration), audienceDemographics (5 baris: Gender, Usia, Lokasi, Jam Aktif, Follower vs Non-Follower), audienceResponsesSummary,
7-9. competitorOverviewIntro, competitors (minimal 2 kompetitor; gunakan yang ada di lampiran/catatan atau benchmark industri yang jujur bertanda [Perlu verifikasi]), competitorWentGood (2-3 poin), competitorWentBad (2-3 poin),
10. recommendations (3 baris What/Why/How/SuccessKpi), nextMonthActionPlan (4 baris: Minggu 1 sampai Minggu 4), closingSummary (Good, Need to Improve, Need to Change/Stop),
11. pillarBreakdown (3-4 pilar), appendixMethodology, appendixExtraNotes.`;

      const res = await fetch('/api/generate-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          attachments: uploadedFiles.map((f) => ({
            name: f.name,
            kind: f.kind,
            mimeType: f.mimeType,
            data: f.data,
          })),
          apiKey: localGeminiKey.trim() || undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.reportData) {
        setAiError(data?.error || 'Gagal menyusun laporan penuh via Gemini AI.');
        return;
      }

      const ai = data.reportData as Record<string, any>;
      const stamp = Date.now();
      const aiMatrix = ai.coreMatrix || {};

      setReport((prev) => ({
        ...prev,
        objectives:
          Array.isArray(ai.objectives) && ai.objectives.length > 0
            ? ai.objectives.map((o: any, idx: number) => ({
                id: `ai-obj-${stamp}-${idx}`,
                title: String(o?.title || `Objective ${idx + 1}`),
                platformFocus: String(o?.platformFocus || prev.platformsLabel),
                description: String(o?.description || ''),
              }))
            : prev.objectives,
        kpis:
          Array.isArray(ai.kpis) && ai.kpis.length > 0
            ? ai.kpis.map((k: any, idx: number) => ({
                id: `ai-kpi-${stamp}-${idx}`,
                objective: String(k?.objective || ''),
                kpi: String(k?.kpi || ''),
                target: String(k?.target || ''),
                actual: String(k?.actual || ''),
                status:
                  k?.status === 'Melampaui' || k?.status === 'Tercapai' || k?.status === 'Perlu Perbaikan'
                    ? k.status
                    : 'Tercapai',
              }))
            : prev.kpis,
        executiveIntro:
          typeof ai.executiveIntro === 'string' && ai.executiveIntro.trim()
            ? ai.executiveIntro.trim()
            : prev.executiveIntro,
        coreMatrix: {
          followersPrev:
            toSafeNumber(aiMatrix.followersPrev, 0) > 0
              ? toSafeNumber(aiMatrix.followersPrev, prev.coreMatrix.followersPrev)
              : prev.coreMatrix.followersPrev,
          followersCurr: toSafeNumber(aiMatrix.followersCurr, prev.coreMatrix.followersCurr),
          followersGrowthPrev:
            toSafeNumber(aiMatrix.followersGrowthPrev, 0) !== 0
              ? toSafeNumber(aiMatrix.followersGrowthPrev, prev.coreMatrix.followersGrowthPrev)
              : prev.coreMatrix.followersGrowthPrev,
          followersGrowthCurr: toSafeNumber(aiMatrix.followersGrowthCurr, prev.coreMatrix.followersGrowthCurr),
          impressionsPrev:
            toSafeNumber(aiMatrix.impressionsPrev, 0) > 0
              ? toSafeNumber(aiMatrix.impressionsPrev, prev.coreMatrix.impressionsPrev)
              : prev.coreMatrix.impressionsPrev,
          impressionsCurr: toSafeNumber(aiMatrix.impressionsCurr, prev.coreMatrix.impressionsCurr),
          reachPrev:
            toSafeNumber(aiMatrix.reachPrev, 0) > 0
              ? toSafeNumber(aiMatrix.reachPrev, prev.coreMatrix.reachPrev)
              : prev.coreMatrix.reachPrev,
          reachCurr: toSafeNumber(aiMatrix.reachCurr, prev.coreMatrix.reachCurr),
          engagementPrev:
            toSafeNumber(aiMatrix.engagementPrev, 0) > 0
              ? toSafeNumber(aiMatrix.engagementPrev, prev.coreMatrix.engagementPrev)
              : prev.coreMatrix.engagementPrev,
          engagementCurr: toSafeNumber(aiMatrix.engagementCurr, prev.coreMatrix.engagementCurr),
          contentPostPrev:
            toSafeNumber(aiMatrix.contentPostPrev, 0) > 0
              ? toSafeNumber(aiMatrix.contentPostPrev, prev.coreMatrix.contentPostPrev)
              : prev.coreMatrix.contentPostPrev,
          contentPostCurr: toSafeNumber(aiMatrix.contentPostCurr, prev.coreMatrix.contentPostCurr),
          organicViews: toSafeNumber(aiMatrix.organicViews, prev.coreMatrix.organicViews),
          organicInteractions: toSafeNumber(aiMatrix.organicInteractions, prev.coreMatrix.organicInteractions),
          paidViews: toSafeNumber(aiMatrix.paidViews, prev.coreMatrix.paidViews),
          paidInteractions: toSafeNumber(aiMatrix.paidInteractions, prev.coreMatrix.paidInteractions),
          adSpendLabel:
            typeof aiMatrix.adSpendLabel === 'string' && aiMatrix.adSpendLabel.trim()
              ? aiMatrix.adSpendLabel.trim()
              : prev.coreMatrix.adSpendLabel,
        },
        executiveHighlights:
          Array.isArray(ai.executiveHighlights) && ai.executiveHighlights.length > 0
            ? ai.executiveHighlights.map(String)
            : prev.executiveHighlights,
        oeiaObservation:
          typeof ai.oeiaObservation === 'string' && ai.oeiaObservation.trim()
            ? ai.oeiaObservation.trim()
            : prev.oeiaObservation,
        oeiaEvidence:
          typeof ai.oeiaEvidence === 'string' && ai.oeiaEvidence.trim()
            ? ai.oeiaEvidence.trim()
            : prev.oeiaEvidence,
        oeiaInterpretation:
          typeof ai.oeiaInterpretation === 'string' && ai.oeiaInterpretation.trim()
            ? ai.oeiaInterpretation.trim()
            : prev.oeiaInterpretation,
        oeiaAction:
          typeof ai.oeiaAction === 'string' && ai.oeiaAction.trim()
            ? ai.oeiaAction.trim()
            : prev.oeiaAction,
        whatWentWell:
          Array.isArray(ai.whatWentWell) && ai.whatWentWell.length > 0
            ? ai.whatWentWell.map(String)
            : prev.whatWentWell,
        needToImprove:
          Array.isArray(ai.needToImprove) && ai.needToImprove.length > 0
            ? ai.needToImprove.map(String)
            : prev.needToImprove,
        needToChangeOrStop:
          Array.isArray(ai.needToChangeOrStop) && ai.needToChangeOrStop.length > 0
            ? ai.needToChangeOrStop.map(String)
            : prev.needToChangeOrStop,
        instagramMetrics:
          Array.isArray(ai.instagramMetrics) && ai.instagramMetrics.length > 0
            ? ai.instagramMetrics.map((m: any, idx: number) => ({
                id: `ai-ig-${stamp}-${idx}`,
                metric: String(m?.metric || '-'),
                prevValue: String(m?.prevValue || '-'),
                currValue: String(m?.currValue || '-'),
                momNote: String(m?.momNote || '-'),
              }))
            : prev.instagramMetrics,
        instagramInsight:
          typeof ai.instagramInsight === 'string' && ai.instagramInsight.trim()
            ? ai.instagramInsight.trim()
            : prev.instagramInsight,
        tiktokMetrics:
          Array.isArray(ai.tiktokMetrics) && ai.tiktokMetrics.length > 0
            ? ai.tiktokMetrics.map((m: any, idx: number) => ({
                id: `ai-tt-${stamp}-${idx}`,
                metric: String(m?.metric || '-'),
                prevValue: String(m?.prevValue || '-'),
                currValue: String(m?.currValue || '-'),
                momNote: String(m?.momNote || '-'),
              }))
            : prev.tiktokMetrics,
        tiktokInsight:
          typeof ai.tiktokInsight === 'string' && ai.tiktokInsight.trim()
            ? ai.tiktokInsight.trim()
            : prev.tiktokInsight,
        detailedContents:
          Array.isArray(ai.detailedContents) && ai.detailedContents.length > 0
            ? ai.detailedContents.map((c: any, idx: number) => ({
                id: `ai-det-${stamp}-${idx}`,
                date: String(c?.date || '-'),
                platform: String(c?.platform || 'Instagram'),
                title: String(c?.title || '-'),
                format: String(c?.format || 'Reels / Video'),
                impressions: String(c?.impressions || '-'),
                reach: String(c?.reach || '-'),
                engagement: String(c?.engagement || '-'),
                er: String(c?.er || '-'),
              }))
            : prev.detailedContents,
        bestAndLeastContent:
          Array.isArray(ai.bestAndLeastContent) && ai.bestAndLeastContent.length > 0
            ? ai.bestAndLeastContent.map((b: any, idx: number) => ({
                id: `ai-bl-${stamp}-${idx}`,
                tier: b?.tier === 'BOTTOM' ? 'BOTTOM' : 'TOP',
                label: String(b?.label || (b?.tier === 'BOTTOM' ? 'LEARNING (Area Optimasi)' : 'TOP (Best Performing)')),
                title: String(b?.title || '-'),
                platformMetrics: String(b?.platformMetrics || '-'),
                analysis: String(b?.analysis || ''),
              }))
            : prev.bestAndLeastContent,
        audienceDemographics:
          Array.isArray(ai.audienceDemographics) && ai.audienceDemographics.length > 0
            ? ai.audienceDemographics.map((a: any, idx: number) => ({
                id: `ai-aud-${stamp}-${idx}`,
                dimension: String(a?.dimension || '-'),
                instagram: String(a?.instagram || '-'),
                tiktok: String(a?.tiktok || '-'),
              }))
            : prev.audienceDemographics,
        audienceResponsesSummary:
          typeof ai.audienceResponsesSummary === 'string' && ai.audienceResponsesSummary.trim()
            ? ai.audienceResponsesSummary.trim()
            : prev.audienceResponsesSummary,
        competitorOverviewIntro:
          typeof ai.competitorOverviewIntro === 'string' && ai.competitorOverviewIntro.trim()
            ? ai.competitorOverviewIntro.trim()
            : prev.competitorOverviewIntro,
        competitors:
          Array.isArray(ai.competitors) && ai.competitors.length > 0
            ? ai.competitors.map((c: any, idx: number) => ({
                id: `ai-comp-${stamp}-${idx}`,
                name: String(c?.name || 'Kompetitor'),
                handle: String(c?.handle || '@kompetitor'),
                followers: String(c?.followers || '-'),
                postsPerMonth: String(c?.postsPerMonth || '-'),
                avgErOrViews: String(c?.avgErOrViews || '-'),
                dominantFormat: String(c?.dominantFormat || '-'),
                notes: String(c?.notes || ''),
              }))
            : prev.competitors,
        competitorWentGood:
          Array.isArray(ai.competitorWentGood) && ai.competitorWentGood.length > 0
            ? ai.competitorWentGood.map(String)
            : prev.competitorWentGood,
        competitorWentBad:
          Array.isArray(ai.competitorWentBad) && ai.competitorWentBad.length > 0
            ? ai.competitorWentBad.map(String)
            : prev.competitorWentBad,
        recommendations:
          Array.isArray(ai.recommendations) && ai.recommendations.length > 0
            ? ai.recommendations.map((r: any, idx: number) => ({
                id: `ai-rec-${stamp}-${idx}`,
                what: String(r?.what || ''),
                why: String(r?.why || ''),
                how: String(r?.how || ''),
                successKpi: String(r?.successKpi || ''),
              }))
            : prev.recommendations,
        nextMonthActionPlan:
          Array.isArray(ai.nextMonthActionPlan) && ai.nextMonthActionPlan.length > 0
            ? ai.nextMonthActionPlan.map((a: any, idx: number) => ({
                id: `ai-ap-${stamp}-${idx}`,
                week: String(a?.week || `Minggu ${idx + 1}`),
                activity: String(a?.activity || ''),
                platformSchedule: String(a?.platformSchedule || ''),
                expectedOutput: String(a?.expectedOutput || ''),
              }))
            : prev.nextMonthActionPlan,
        closingSummary:
          typeof ai.closingSummary === 'string' && ai.closingSummary.trim()
            ? ai.closingSummary.trim()
            : prev.closingSummary,
        pillarBreakdown:
          Array.isArray(ai.pillarBreakdown) && ai.pillarBreakdown.length > 0
            ? ai.pillarBreakdown.map((p: any, idx: number) => ({
                id: `ai-pil-${stamp}-${idx}`,
                pillar: String(p?.pillar || ''),
                sharePercent: String(p?.sharePercent || '-'),
                strategicRole: String(p?.strategicRole || ''),
              }))
            : prev.pillarBreakdown,
        appendixMethodology:
          typeof ai.appendixMethodology === 'string' && ai.appendixMethodology.trim()
            ? ai.appendixMethodology.trim()
            : prev.appendixMethodology,
        appendixExtraNotes:
          typeof ai.appendixExtraNotes === 'string' && ai.appendixExtraNotes.trim()
            ? ai.appendixExtraNotes.trim()
            : prev.appendixExtraNotes,
      }));

      const timeStr = new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setAiGeneratedInfo(
        `Laporan penuh 11 bagian sudah digenerate oleh Gemini (${data.model || 'gemini'}) pukul ${timeStr} dari ${uploadedFiles.length} lampiran & data Unipic Lab.`
      );
      showToast('Auto-Generate 11 Bagian selesai. Periksa preview di bawah lalu klik Simpan Arsip / Cetak PDF.');
    } catch {
      setAiError('Koneksi terputus saat menghubungi Gemini API. Coba klik sekali lagi.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleCopyMarkdown = () => {
    const cm = report.coreMatrix;
    const md = `# ${report.brandHandle} : Laporan Performa Media Sosial (${report.periodLabel})
Platform: ${report.platformsLabel} | Pembanding: ${report.prevPeriodLabel}

## 1. Objective
${report.objectives.map((o, i) => `${i + 1}. **${o.title}** (${o.platformFocus}): ${o.description}`).join('\n')}

## 2. KPI
${report.kpis.map((k) => `- **${k.kpi}** | Target: ${k.target} | Realisasi: ${k.actual} [${formatKpiStatusLabel(k.status)}]`).join('\n')}

## 3. Executive Summary This Month
${report.executiveIntro}

### Core Matrix (MoM)
- Followers: ${formatNumberId(cm.followersPrev)} -> ${formatNumberId(cm.followersCurr)} (${formatMomBadge(cm.followersPrev, cm.followersCurr).label})
- Followers Growth: ${formatNumberId(cm.followersGrowthPrev)} -> ${formatNumberId(cm.followersGrowthCurr)} (${formatMomBadge(cm.followersGrowthPrev, cm.followersGrowthCurr).label})
- Total Impressions: ${formatNumberId(cm.impressionsPrev)} -> ${formatNumberId(cm.impressionsCurr)} (${formatMomBadge(cm.impressionsPrev, cm.impressionsCurr).label})
- Total Reach: ${formatNumberId(cm.reachPrev)} -> ${formatNumberId(cm.reachCurr)} (${formatMomBadge(cm.reachPrev, cm.reachCurr).label})
- Total Engagement: ${formatNumberId(cm.engagementPrev)} -> ${formatNumberId(cm.engagementCurr)} (${formatMomBadge(cm.engagementPrev, cm.engagementCurr).label})
- Total Content Post: ${formatNumberId(cm.contentPostPrev)} -> ${formatNumberId(cm.contentPostCurr)} (${formatMomBadge(cm.contentPostPrev, cm.contentPostCurr).label})
- ER (%): ${computedStats.erPrev.toFixed(2)}% -> ${computedStats.erCurr.toFixed(2)}%

## 4. What Went Well
${report.whatWentWell.map((x) => `- ${x}`).join('\n')}

## 5. Key Learnings & Optimization
### Area Optimasi (Need to Improve)
${report.needToImprove.map((x) => `- ${x}`).join('\n')}
### Penyesuaian Format (Pivot / Stop)
${report.needToChangeOrStop.map((x) => `- ${x}`).join('\n')}

## 7-9. Competitor Analysis
### What Went Good for Them
${report.competitorWentGood.map((x) => `- ${x}`).join('\n')}
### What Went Bad for Them
${report.competitorWentBad.map((x) => `- ${x}`).join('\n')}

## 10. What's Next & Action Plan
${report.recommendations.map((r, i) => `${i + 1}. **${r.what}** | Why: ${r.why} | How: ${r.how} | KPI: ${r.successKpi}`).join('\n')}

**Summary:** ${report.closingSummary}
`;
    navigator.clipboard.writeText(md);
    setCopiedMd(true);
    setTimeout(() => setCopiedMd(false), 2200);
  };

  const handlePrintPdf = () => {
    window.print();
  };

  // Bagi daftar konten Detailed Report menjadi 2 blok slide (maks 6 baris per slide) sesuai format agensi
  const detailedSlides = useMemo(() => {
    const list = report.detailedContents;
    if (list.length <= 6) {
      return [{ label: 'Slide 6B-1: Daftar Konten Bulanan (Meta Business Suite / TikTok Studio)', rows: list }];
    }
    const mid = Math.ceil(list.length / 2);
    return [
      { label: `Slide 6B-1: Daftar Konten Bagian 1 (1-${mid} dari ${list.length})`, rows: list.slice(0, mid) },
      { label: `Slide 6B-2: Daftar Konten Bagian 2 (${mid + 1}-${list.length} dari ${list.length})`, rows: list.slice(mid) },
    ];
  }, [report.detailedContents]);

  const editorTabs: { id: EditorTabId; label: string }[] = [
    { id: 'overview', label: '1-3. Objective, KPI & Matrix' },
    { id: 'wellbad', label: '4-5. Highlights & Optimasi' },
    { id: 'detailed', label: '6. Detailed, Ekspor Gratis & Audience' },
    { id: 'competitor', label: '7-9. Competitor' },
    { id: 'next', label: '10-11. Next Plan & Appendix' },
  ];

  // Helpers CRUD baris tabel dinamis
  const updateListItem = <T extends { id: string }>(
    key:
      | 'objectives'
      | 'kpis'
      | 'instagramMetrics'
      | 'tiktokMetrics'
      | 'bestAndLeastContent'
      | 'competitors'
      | 'recommendations'
      | 'nextMonthActionPlan'
      | 'pillarBreakdown'
      | 'audienceDemographics',
    id: string,
    patch: Partial<T>
  ) => {
    setReport((prev) => ({
      ...prev,
      [key]: (prev[key] as unknown as T[]).map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    }));
  };

  const removeListItem = (
    key:
      | 'objectives'
      | 'kpis'
      | 'instagramMetrics'
      | 'tiktokMetrics'
      | 'detailedContents'
      | 'bestAndLeastContent'
      | 'competitors'
      | 'recommendations'
      | 'nextMonthActionPlan'
      | 'pillarBreakdown',
    id: string
  ) => {
    setReport((prev) => ({
      ...prev,
      [key]: (prev[key] as { id: string }[]).filter((item) => item.id !== id),
    }));
  };

  const cm = report.coreMatrix;

  return (
    <div className="client-report-root">
      {/* ================================================================
          PAPAN STATUS LAPORAN LINTAS KLIEN (MULTI-ACCOUNT AGENCY TRACKER)
          ================================================================ */}
      <section className="report-agency-tracker no-print" aria-label="Status Laporan Lintas Klien">
        <div className="report-tracker-head">
          <div>
            <h3>Tracker Laporan Lintas Akun ({completedClientCount}/{brands.length} Siap / Terkirim)</h3>
            <p>
              Klik klien untuk berpindah laporan. Penyimpanan: <strong>{storageSyncMode === 'supabase' ? 'Supabase + Lokal' : 'Browser Lokal (Jalankan SQL client_reports untuk sync tim)'}</strong>.
            </p>
          </div>
          <button
            type="button"
            className="report-mini-btn"
            onClick={() => setShowKeyDrawer((prev) => !prev)}
          >
            <KeyRound size={14} aria-hidden="true" />
            <span>{hasAnyGeminiKey ? 'Free Key Gemini Aktif' : 'Pasang Free Key Gemini (Rp 0)'}</span>
          </button>
        </div>

        <div className="report-tracker-grid">
          {agencyClientStatusList.map(({ brand, latest, status }) => {
            const isSelected = brand.id === currentBrand.id;
            const statusText = status === 'missing' ? 'Belum Dibuat' : WORKFLOW_STATUS_LABELS[status];
            return (
              <button
                key={brand.id}
                type="button"
                className={`report-tracker-card ${isSelected ? 'is-selected' : ''}`}
                onClick={() => onSelectBrand(brand.id)}
              >
                <div className="report-tracker-card-top">
                  <span className="report-tracker-code">{brand.code}</span>
                  <span className={`report-wf-badge is-${status}`}>{statusText}</span>
                </div>
                <div className="report-tracker-name">{brand.name}</div>
                <div className="report-tracker-period">
                  {latest ? latest.periodLabel : 'Belum ada arsip'}
                </div>
              </button>
            );
          })}
        </div>

        {showKeyDrawer && (
          <div className="report-key-drawer">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <strong style={{ fontSize: '13px', color: 'var(--navy-900)' }}>
                Free Key Gemini (Gratis dari Google AI Studio, dipakai bersama Skrip Builder)
              </strong>
              <button
                type="button"
                className="report-mini-btn"
                onClick={() => setShowKeyDrawer(false)}
              >
                Tutup
              </button>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <input
                type="password"
                aria-label="Free Key Gemini API"
                value={draftKeyInput}
                onChange={(e) => setDraftKeyInput(e.target.value)}
                placeholder="Tempel kode AIzaSy... dari aistudio.google.com"
                style={{
                  flex: '1 1 260px',
                  minHeight: '44px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  fontSize: '13px',
                }}
              />
              <button
                type="button"
                className="report-btn report-btn-accent"
                onClick={handleSaveLocalGeminiKey}
              >
                Simpan Key
              </button>
            </div>
          </div>
        )}
      </section>

      {/* ================================================================
          PANEL AUTO-IMPORT AI 100% GRATIS (SCREENSHOT / PDF / CSV)
          ================================================================ */}
      <section className="report-ai-drop-card no-print" aria-label="Otomasi Laporan AI Rp 0">
        <div className="report-ai-drop-head">
          <div>
            <h3>Otomasi AI Laporan 11 Bagian (100% Gratis Tanpa Sprout Social)</h3>
            <p>
              Upload screenshot <strong>Instagram Insights</strong>, <strong>TikTok Studio</strong>, <strong>profil kompetitor</strong>, atau file <strong>CSV/PDF ekspor gratis</strong> (Meta Business Suite & TikTok Studio). Gemini membaca semua file lalu mengisi 11 bagian otomatis.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="report-btn"
              onClick={handleStartNextMonthAutoMom}
              title="Pindahkan angka Bulan Ini dari laporan terakhir ke kolom Bulan Lalu secara otomatis"
            >
              <RotateCcw size={15} aria-hidden="true" />
              <span>Bulan Baru (Auto-MoM)</span>
            </button>
            <button
              type="button"
              className="report-btn report-btn-accent"
              onClick={handleAutoGenerateFullReport}
              disabled={aiLoading}
            >
              <Sparkles size={15} aria-hidden="true" />
              <span>
                {aiLoading
                  ? 'AI Membaca File & Menyusun 11 Bagian...'
                  : aiGeneratedInfo
                    ? 'Generate Ulang AI (Sudah Jadi)'
                    : 'Auto-Generate Full 11 Bagian (AI)'}
              </span>
            </button>
          </div>
        </div>

        <div className="report-ai-drop-grid">
          <div
            className={`report-dropzone ${isDraggingFiles ? 'is-dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFiles(true);
            }}
            onDragLeave={() => setIsDraggingFiles(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingFiles(false);
              handleAddFiles(e.dataTransfer.files);
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,application/pdf,.csv,.tsv,.txt"
              className="sr-only"
              onChange={(e) => {
                handleAddFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <UploadCloud size={22} color="#1D4ED8" aria-hidden="true" />
            <div className="report-dropzone-text">
              <strong>Tarik & lepas file di sini</strong> atau{' '}
              <button
                type="button"
                className="report-link-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                pilih screenshot / CSV / PDF
              </button>
            </div>
            <span className="report-dropzone-sub">
              Maks. 10 file (PNG, JPG, WebP, PDF, CSV gratis Meta Business Suite & TikTok Studio). Gambar dikompres otomatis.
            </span>

            {uploadedFiles.length > 0 && (
              <div className="report-file-chips">
                {uploadedFiles.map((f) => (
                  <span key={f.id} className="report-file-chip">
                    {f.kind === 'image' ? (
                      <ImageIcon size={13} aria-hidden="true" />
                    ) : (
                      <FileSpreadsheet size={13} aria-hidden="true" />
                    )}
                    <span className="report-file-name">{f.name}</span>
                    <span className="report-file-size">{f.sizeLabel}</span>
                    <button
                      type="button"
                      className="report-file-rm"
                      aria-label={`Hapus ${f.name}`}
                      onClick={() => handleRemoveUploadedFile(f.id)}
                    >
                      <X size={12} aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <label className="report-field">
            <span>Catatan Konteks, Nama Kompetitor & Anomali Bulan Ini (Opsional)</span>
            <textarea
              rows={4}
              value={aiContextNotes}
              onChange={(e) => setAiContextNotes(e.target.value)}
              placeholder="Contoh: Bulan lalu ada lonjakan viral 2,3M. Bulan ini fokus edukasi kolaborasi @adamlukman. Kompetitor utama: @akunA dan @akunB. Pertanyaan terbanyak di DM soal harga paket."
            />
          </label>
        </div>

        {aiGeneratedInfo && (
          <div className="report-notice is-success" role="status" aria-live="polite">
            <CheckCircle2 size={15} aria-hidden="true" />
            <span>{aiGeneratedInfo}</span>
          </div>
        )}
      </section>

      {/* ================================================================
          COMMAND HEADER & ACTION TOOLBAR (NO-PRINT)
          ================================================================ */}
      <section className="report-toolbar-card no-print" aria-label="Kontrol Laporan Klien">
        <div className="report-toolbar-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div className="brand-avatar-box" aria-hidden="true">
              <BarChart3 size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--navy-900)', margin: 0 }}>
                {report.brandName} ({report.periodLabel})
              </h2>
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '2px 0 0' }}>
                Matriks MoM otomatis, impor gratis Meta Business Suite & TikTok Studio, analisis kompetitor, dan cetak PDF A4.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <label htmlFor="report-wf-status" className="sr-only">
              Status Laporan
            </label>
            <select
              id="report-wf-status"
              className="brand-dropdown-select"
              value={report.workflowStatus || 'draft'}
              onChange={(e) =>
                setReport((prev) => ({
                  ...prev,
                  workflowStatus: e.target.value as ReportWorkflowStatus,
                }))
              }
              style={{ minHeight: '44px' }}
            >
              <option value="draft">Status: Draft</option>
              <option value="review">Status: Review CD</option>
              <option value="final">Status: Siap Kirim</option>
              <option value="sent">Status: Terkirim</option>
            </select>

            <div className="report-view-toggle" role="tablist" aria-label="Mode tampilan laporan">
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'split'}
                className={`report-toggle-btn ${viewMode === 'split' ? 'active' : ''}`}
                onClick={() => setViewMode('split')}
              >
                Editor + Preview
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'preview'}
                className={`report-toggle-btn ${viewMode === 'preview' ? 'active' : ''}`}
                onClick={() => setViewMode('preview')}
              >
                Preview Penuh
              </button>
            </div>
          </div>
        </div>

        <div className="report-toolbar-actions">
          <button type="button" className="report-btn" onClick={handleSyncFromUnipicCards}>
            <Database size={15} aria-hidden="true" />
            <span>Tarik Data Konten Unipic ({brandCards.length})</span>
          </button>

          <button type="button" className="report-btn" onClick={handleLoadSample}>
            <FileSpreadsheet size={15} aria-hidden="true" />
            <span>Muat Contoh Sea Familia</span>
          </button>

          <button type="button" className="report-btn" onClick={handleSaveReport}>
            <Save size={15} aria-hidden="true" />
            <span>Simpan Arsip</span>
          </button>

          <button type="button" className="report-btn" onClick={handleCopyMarkdown}>
            {copiedMd ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
            <span>{copiedMd ? 'Tersalin' : 'Salin Markdown'}</span>
          </button>

          <button type="button" className="report-btn report-btn-primary" onClick={handlePrintPdf}>
            <Printer size={15} aria-hidden="true" />
            <span>Cetak / Simpan PDF</span>
          </button>
        </div>

        {statusNotice && (
          <div className="report-notice is-success" role="status" aria-live="polite">
            <CheckCircle2 size={15} aria-hidden="true" />
            <span>{statusNotice}</span>
          </div>
        )}

        {aiError && (
          <div className="report-notice is-error" role="alert">
            <span>{aiError}</span>
          </div>
        )}

        {/* Arsip Laporan Tersimpan untuk Klien Aktif */}
        {brandSavedReports.length > 0 && (
          <div className="report-archive-strip">
            <span className="report-archive-label">
              <FolderOpen size={14} aria-hidden="true" />
              Arsip {currentBrand.code}:
            </span>
            <div className="report-archive-list">
              {brandSavedReports.map((item) => (
                <div
                  key={item.id}
                  className={`report-archive-chip ${item.id === report.id ? 'active' : ''}`}
                >
                  <button
                    type="button"
                    className="report-archive-open"
                    onClick={() => {
                      setReport(item);
                      showToast(`Memuat arsip laporan "${item.periodLabel}".`);
                    }}
                  >
                    {item.periodLabel}
                  </button>
                  <button
                    type="button"
                    className="report-archive-del"
                    aria-label={`Hapus arsip ${item.periodLabel}`}
                    onClick={() => handleDeleteSavedReport(item.id)}
                  >
                    <Trash2 size={12} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* ================================================================
          INTERACTIVE DATA EDITOR (NO-PRINT, HIDDEN IN FULL PREVIEW MODE)
          ================================================================ */}
      {viewMode === 'split' && (
        <section className="report-editor-card no-print" aria-label="Editor Data Laporan Klien">
          {/* Identitas Periode Laporan */}
          <div className="report-meta-grid">
            <label className="report-field">
              <span>Nama Brand di Cover</span>
              <input
                type="text"
                value={report.brandName}
                onChange={(e) => setReport((prev) => ({ ...prev, brandName: e.target.value }))}
              />
            </label>
            <label className="report-field">
              <span>Handle / Akun Utama</span>
              <input
                type="text"
                value={report.brandHandle}
                onChange={(e) => setReport((prev) => ({ ...prev, brandHandle: e.target.value }))}
                placeholder="@sea.familia"
              />
            </label>
            <label className="report-field">
              <span>Periode Laporan (Bulan Ini)</span>
              <input
                type="text"
                value={report.periodLabel}
                onChange={(e) => setReport((prev) => ({ ...prev, periodLabel: e.target.value }))}
                placeholder="November 2026"
              />
            </label>
            <label className="report-field">
              <span>Periode Pembanding (Bulan Lalu)</span>
              <input
                type="text"
                value={report.prevPeriodLabel}
                onChange={(e) => setReport((prev) => ({ ...prev, prevPeriodLabel: e.target.value }))}
                placeholder="Oktober 2026"
              />
            </label>
            <label className="report-field">
              <span>Platform Tercakup</span>
              <input
                type="text"
                value={report.platformsLabel}
                onChange={(e) => setReport((prev) => ({ ...prev, platformsLabel: e.target.value }))}
                placeholder="Instagram & TikTok"
              />
            </label>
          </div>

          {/* Editor Section Tabs */}
          <div className="report-editor-tabs" role="tablist" aria-label="Bagian editor laporan">
            {editorTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeEditorTab === tab.id}
                className={`report-editor-tab ${activeEditorTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveEditorTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* TAB 1: OBJECTIVE, KPI & CORE MATRIX MoM */}
          {activeEditorTab === 'overview' && (
            <div className="report-editor-body">
              <div className="report-editor-block">
                <div className="report-block-head">
                  <h4>1. Objective Bulanan</h4>
                  <button
                    type="button"
                    className="report-mini-btn"
                    onClick={() =>
                      setReport((prev) => ({
                        ...prev,
                        objectives: [
                          ...prev.objectives,
                          {
                            id: `obj-${Date.now()}`,
                            title: 'Objective Baru',
                            platformFocus: 'Instagram & TikTok',
                            description: 'Deskripsi sasaran strategis bulan ini.',
                          },
                        ],
                      }))
                    }
                  >
                    <Plus size={14} aria-hidden="true" /> Tambah Objective
                  </button>
                </div>
                <div className="report-stack-list">
                  {report.objectives.map((obj) => (
                    <div key={obj.id} className="report-row-card">
                      <div className="report-grid-2">
                        <label className="report-field">
                          <span>Judul Objective</span>
                          <input
                            type="text"
                            value={obj.title}
                            onChange={(e) =>
                              updateListItem<ReportObjectiveItem>('objectives', obj.id, {
                                title: e.target.value,
                              })
                            }
                          />
                        </label>
                        <label className="report-field">
                          <span>Fokus Platform</span>
                          <input
                            type="text"
                            value={obj.platformFocus}
                            onChange={(e) =>
                              updateListItem<ReportObjectiveItem>('objectives', obj.id, {
                                platformFocus: e.target.value,
                              })
                            }
                          />
                        </label>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
                        <label className="report-field" style={{ flex: 1 }}>
                          <span>Penjelasan Sasaran</span>
                          <input
                            type="text"
                            value={obj.description}
                            onChange={(e) =>
                              updateListItem<ReportObjectiveItem>('objectives', obj.id, {
                                description: e.target.value,
                              })
                            }
                          />
                        </label>
                        <button
                          type="button"
                          className="report-icon-danger"
                          aria-label="Hapus objective"
                          onClick={() => removeListItem('objectives', obj.id)}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="report-editor-block">
                <div className="report-block-head">
                  <h4>2. KPI & Evaluasi Target</h4>
                  <button
                    type="button"
                    className="report-mini-btn"
                    onClick={() =>
                      setReport((prev) => ({
                        ...prev,
                        kpis: [
                          ...prev.kpis,
                          {
                            id: `kpi-${Date.now()}`,
                            objective: 'Objective',
                            kpi: 'Indikator KPI',
                            target: 'Target periode',
                            actual: 'Realisasi aktual',
                            status: 'Tercapai',
                          },
                        ],
                      }))
                    }
                  >
                    <Plus size={14} aria-hidden="true" /> Tambah KPI
                  </button>
                </div>
                <div className="report-stack-list">
                  {report.kpis.map((item) => (
                    <div key={item.id} className="report-row-card">
                      <div className="report-grid-3">
                        <label className="report-field">
                          <span>Objective Terkait</span>
                          <input
                            type="text"
                            value={item.objective}
                            onChange={(e) =>
                              updateListItem<ReportKpiItem>('kpis', item.id, {
                                objective: e.target.value,
                              })
                            }
                          />
                        </label>
                        <label className="report-field">
                          <span>Key Performance Indicator (KPI)</span>
                          <input
                            type="text"
                            value={item.kpi}
                            onChange={(e) =>
                              updateListItem<ReportKpiItem>('kpis', item.id, { kpi: e.target.value })
                            }
                          />
                        </label>
                        <label className="report-field">
                          <span>Status</span>
                          <select
                            value={item.status}
                            onChange={(e) =>
                              updateListItem<ReportKpiItem>('kpis', item.id, {
                                status: e.target.value as KpiStatus,
                              })
                            }
                          >
                            <option value="Melampaui">Melampaui</option>
                            <option value="Tercapai">Tercapai</option>
                            <option value="Perlu Perbaikan">Dalam Optimasi</option>
                          </select>
                        </label>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                        <label className="report-field" style={{ flex: '1 1 200px' }}>
                          <span>Target Periode</span>
                          <input
                            type="text"
                            value={item.target}
                            onChange={(e) =>
                              updateListItem<ReportKpiItem>('kpis', item.id, {
                                target: e.target.value,
                              })
                            }
                          />
                        </label>
                        <label className="report-field" style={{ flex: '1 1 240px' }}>
                          <span>Realisasi & Evaluasi</span>
                          <input
                            type="text"
                            value={item.actual}
                            onChange={(e) =>
                              updateListItem<ReportKpiItem>('kpis', item.id, {
                                actual: e.target.value,
                              })
                            }
                          />
                        </label>
                        <button
                          type="button"
                          className="report-icon-danger"
                          aria-label="Hapus KPI"
                          onClick={() => removeListItem('kpis', item.id)}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="report-editor-block">
                <h4>3. Core Matrix Perbandingan MoM (Bulan Lalu vs Bulan Ini)</h4>
                <p className="report-field-hint">
                  Masukkan angka murni (tanpa titik/koma). Perubahan MoM (%) dan Engagement Rate (ER %) dihitung otomatis.
                </p>
                <div className="report-matrix-input-grid">
                  <div className="report-matrix-pair">
                    <span className="report-pair-title">Jumlah Followers (Total)</span>
                    <div className="report-grid-2">
                      <label className="report-field">
                        <span>Bulan Lalu</span>
                        <input
                          type="number"
                          value={cm.followersPrev}
                          onChange={(e) => updateCoreMatrix('followersPrev', Number(e.target.value) || 0)}
                        />
                      </label>
                      <label className="report-field">
                        <span>Bulan Ini</span>
                        <input
                          type="number"
                          value={cm.followersCurr}
                          onChange={(e) => updateCoreMatrix('followersCurr', Number(e.target.value) || 0)}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="report-matrix-pair">
                    <span className="report-pair-title">Followers Growth (Net Baru)</span>
                    <div className="report-grid-2">
                      <label className="report-field">
                        <span>Bulan Lalu</span>
                        <input
                          type="number"
                          value={cm.followersGrowthPrev}
                          onChange={(e) => updateCoreMatrix('followersGrowthPrev', Number(e.target.value) || 0)}
                        />
                      </label>
                      <label className="report-field">
                        <span>Bulan Ini</span>
                        <input
                          type="number"
                          value={cm.followersGrowthCurr}
                          onChange={(e) => updateCoreMatrix('followersGrowthCurr', Number(e.target.value) || 0)}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="report-matrix-pair">
                    <span className="report-pair-title">Total Impressions / Views</span>
                    <div className="report-grid-2">
                      <label className="report-field">
                        <span>Bulan Lalu</span>
                        <input
                          type="number"
                          value={cm.impressionsPrev}
                          onChange={(e) => updateCoreMatrix('impressionsPrev', Number(e.target.value) || 0)}
                        />
                      </label>
                      <label className="report-field">
                        <span>Bulan Ini</span>
                        <input
                          type="number"
                          value={cm.impressionsCurr}
                          onChange={(e) => updateCoreMatrix('impressionsCurr', Number(e.target.value) || 0)}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="report-matrix-pair">
                    <span className="report-pair-title">Total Reach (Akun Unik)</span>
                    <div className="report-grid-2">
                      <label className="report-field">
                        <span>Bulan Lalu</span>
                        <input
                          type="number"
                          value={cm.reachPrev}
                          onChange={(e) => updateCoreMatrix('reachPrev', Number(e.target.value) || 0)}
                        />
                      </label>
                      <label className="report-field">
                        <span>Bulan Ini</span>
                        <input
                          type="number"
                          value={cm.reachCurr}
                          onChange={(e) => updateCoreMatrix('reachCurr', Number(e.target.value) || 0)}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="report-matrix-pair">
                    <span className="report-pair-title">Total Engagement</span>
                    <div className="report-grid-2">
                      <label className="report-field">
                        <span>Bulan Lalu</span>
                        <input
                          type="number"
                          value={cm.engagementPrev}
                          onChange={(e) => updateCoreMatrix('engagementPrev', Number(e.target.value) || 0)}
                        />
                      </label>
                      <label className="report-field">
                        <span>Bulan Ini</span>
                        <input
                          type="number"
                          value={cm.engagementCurr}
                          onChange={(e) => updateCoreMatrix('engagementCurr', Number(e.target.value) || 0)}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="report-matrix-pair">
                    <span className="report-pair-title">Total Content Post</span>
                    <div className="report-grid-2">
                      <label className="report-field">
                        <span>Bulan Lalu</span>
                        <input
                          type="number"
                          value={cm.contentPostPrev}
                          onChange={(e) => updateCoreMatrix('contentPostPrev', Number(e.target.value) || 0)}
                        />
                      </label>
                      <label className="report-field">
                        <span>Bulan Ini</span>
                        <input
                          type="number"
                          value={cm.contentPostCurr}
                          onChange={(e) => updateCoreMatrix('contentPostCurr', Number(e.target.value) || 0)}
                        />
                      </label>
                    </div>
                  </div>
                </div>

                {/* Organic vs Paid Split */}
                <div className="report-grid-3" style={{ marginTop: '12px' }}>
                  <label className="report-field">
                    <span>Organic Views / Reach</span>
                    <input
                      type="number"
                      value={cm.organicViews}
                      onChange={(e) => updateCoreMatrix('organicViews', Number(e.target.value) || 0)}
                    />
                  </label>
                  <label className="report-field">
                    <span>Paid / Promoted Views</span>
                    <input
                      type="number"
                      value={cm.paidViews}
                      onChange={(e) => updateCoreMatrix('paidViews', Number(e.target.value) || 0)}
                    />
                  </label>
                  <label className="report-field">
                    <span>Total Ad Spend</span>
                    <input
                      type="text"
                      value={cm.adSpendLabel}
                      onChange={(e) => updateCoreMatrix('adSpendLabel', e.target.value)}
                      placeholder="Rp 0 (100% Organik)"
                    />
                  </label>
                </div>

                <label className="report-field" style={{ marginTop: '12px' }}>
                  <span>Narasi Executive Summary</span>
                  <textarea
                    rows={3}
                    value={report.executiveIntro}
                    onChange={(e) => setReport((prev) => ({ ...prev, executiveIntro: e.target.value }))}
                  />
                </label>

                <label className="report-field" style={{ marginTop: '10px' }}>
                  <span>Key Highlights Bulan Ini (1 baris = 1 poin)</span>
                  <textarea
                    rows={4}
                    value={report.executiveHighlights.join('\n')}
                    onChange={(e) =>
                      setReport((prev) => ({
                        ...prev,
                        executiveHighlights: parseLinesInput(e.target.value),
                      }))
                    }
                  />
                </label>

                <div className="report-grid-2" style={{ marginTop: '10px' }}>
                  <label className="report-field">
                    <span>Insight: Observation</span>
                    <textarea
                      rows={2}
                      value={report.oeiaObservation}
                      onChange={(e) => setReport((prev) => ({ ...prev, oeiaObservation: e.target.value }))}
                    />
                  </label>
                  <label className="report-field">
                    <span>Insight: Evidence (Bukti Data)</span>
                    <textarea
                      rows={2}
                      value={report.oeiaEvidence}
                      onChange={(e) => setReport((prev) => ({ ...prev, oeiaEvidence: e.target.value }))}
                    />
                  </label>
                  <label className="report-field">
                    <span>Insight: Interpretation (Penyebab)</span>
                    <textarea
                      rows={2}
                      value={report.oeiaInterpretation}
                      onChange={(e) => setReport((prev) => ({ ...prev, oeiaInterpretation: e.target.value }))}
                    />
                  </label>
                  <label className="report-field">
                    <span>Insight: Action (Langkah Utama)</span>
                    <textarea
                      rows={2}
                      value={report.oeiaAction}
                      onChange={(e) => setReport((prev) => ({ ...prev, oeiaAction: e.target.value }))}
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: WHAT WENT WELL & WHAT WENT BAD */}
          {activeEditorTab === 'wellbad' && (
            <div className="report-editor-body">
              <div className="report-editor-block">
                <h4>4. What Went Well (Hal yang Berjalan Baik)</h4>
                <label className="report-field">
                  <span>1 baris = 1 poin pencapaian positif</span>
                  <textarea
                    rows={5}
                    value={report.whatWentWell.join('\n')}
                    onChange={(e) =>
                      setReport((prev) => ({
                        ...prev,
                        whatWentWell: parseLinesInput(e.target.value),
                      }))
                    }
                  />
                </label>
              </div>

              <div className="report-editor-block">
                <h4>5. Key Learnings & Optimization (Area Optimasi & Penyesuaian)</h4>
                <div className="report-grid-2">
                  <label className="report-field">
                    <span>Area Optimasi / Need to Improve (1 baris = 1 poin)</span>
                    <textarea
                      rows={5}
                      value={report.needToImprove.join('\n')}
                      onChange={(e) =>
                        setReport((prev) => ({
                          ...prev,
                          needToImprove: parseLinesInput(e.target.value),
                        }))
                      }
                    />
                  </label>
                  <label className="report-field">
                    <span>Penyesuaian Format / Pivot-Stop (1 baris = 1 poin)</span>
                    <textarea
                      rows={5}
                      value={report.needToChangeOrStop.join('\n')}
                      onChange={(e) =>
                        setReport((prev) => ({
                          ...prev,
                          needToChangeOrStop: parseLinesInput(e.target.value),
                        }))
                      }
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: DETAILED REPORT (IG/TIKTOK + EKSPOR GRATIS + BEST/LEAST + AUDIENCE) */}
          {activeEditorTab === 'detailed' && (
            <div className="report-editor-body">
              <div className="report-editor-block">
                <div className="report-block-head">
                  <h4>6A. Copaste Tabel Konten dari Meta Business Suite / TikTok Studio / Excel (2 Slide)</h4>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button type="button" className="report-mini-btn" onClick={handleParseSproutSocial}>
                      <ClipboardPaste size={14} aria-hidden="true" /> Parse ke Tabel Laporan
                    </button>
                    <button type="button" className="report-mini-btn" onClick={handleSyncFromUnipicCards}>
                      <Database size={14} aria-hidden="true" /> Tarik dari Kalender Unipic
                    </button>
                  </div>
                </div>
                <label className="report-field">
                  <span>
                    Tempel langsung baris dari ekspor CSV gratis Meta Business Suite / TikTok Studio / Spreadsheet (urutan kolom: Tanggal, Platform, Judul Konten, Format, Impressions, Reach, Engagement, ER). Sistem otomatis memecah jadi 2 slide saat lebih dari 6 konten.
                  </span>
                  <textarea
                    rows={4}
                    value={report.sproutRawPaste}
                    onChange={(e) => setReport((prev) => ({ ...prev, sproutRawPaste: e.target.value }))}
                    placeholder={'23 Nov 2026\tInstagram Reels\tTakut ketemu paus saat diving?\tReels\t124.000\t98.400\t7.100\t7,22%'}
                  />
                </label>
                <p className="report-field-hint">
                  Saat ini ada <strong>{report.detailedContents.length}</strong> baris konten di Detailed Report.
                </p>
              </div>

              <div className="report-editor-block">
                <div className="report-block-head">
                  <h4>6B. Top Performers & Learning Cases</h4>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      className="report-mini-btn"
                      onClick={() =>
                        setReport((prev) => ({
                          ...prev,
                          bestAndLeastContent: [
                            ...prev.bestAndLeastContent,
                            {
                              id: `bl-${Date.now()}`,
                              tier: 'TOP',
                              label: 'TOP (Best Performing)',
                              title: 'Judul konten terbaik',
                              platformMetrics: 'IG/TT: Views, Interaksi',
                              analysis: 'Why it worked: ...',
                            },
                          ],
                        }))
                      }
                    >
                      <Plus size={14} aria-hidden="true" /> Tambah TOP
                    </button>
                    <button
                      type="button"
                      className="report-mini-btn"
                      onClick={() =>
                        setReport((prev) => ({
                          ...prev,
                          bestAndLeastContent: [
                            ...prev.bestAndLeastContent,
                            {
                              id: `bl-${Date.now()}`,
                              tier: 'BOTTOM',
                              label: 'LEARNING (Area Optimasi)',
                              title: 'Judul konten studi optimasi',
                              platformMetrics: 'IG/TT: Views, Interaksi',
                              analysis: 'Next iteration: ...',
                            },
                          ],
                        }))
                      }
                    >
                      <Plus size={14} aria-hidden="true" /> Tambah Learning Case
                    </button>
                  </div>
                </div>
                <div className="report-stack-list">
                  {report.bestAndLeastContent.map((item) => (
                    <div key={item.id} className="report-row-card">
                      <div className="report-grid-3">
                        <label className="report-field">
                          <span>Tipe</span>
                          <select
                            value={item.tier}
                            onChange={(e) =>
                              updateListItem<BestLeastContentItem>('bestAndLeastContent', item.id, {
                                tier: e.target.value as 'TOP' | 'BOTTOM',
                              })
                            }
                          >
                            <option value="TOP">TOP (Best Performing)</option>
                            <option value="BOTTOM">LEARNING (Area Optimasi)</option>
                          </select>
                        </label>
                        <label className="report-field">
                          <span>Label Kategori</span>
                          <input
                            type="text"
                            value={item.label}
                            onChange={(e) =>
                              updateListItem<BestLeastContentItem>('bestAndLeastContent', item.id, {
                                label: e.target.value,
                              })
                            }
                          />
                        </label>
                        <label className="report-field">
                          <span>Platform & Metrik</span>
                          <input
                            type="text"
                            value={item.platformMetrics}
                            onChange={(e) =>
                              updateListItem<BestLeastContentItem>('bestAndLeastContent', item.id, {
                                platformMetrics: e.target.value,
                              })
                            }
                          />
                        </label>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                        <label className="report-field" style={{ flex: '1 1 220px' }}>
                          <span>Judul / Topik Konten</span>
                          <input
                            type="text"
                            value={item.title}
                            onChange={(e) =>
                              updateListItem<BestLeastContentItem>('bestAndLeastContent', item.id, {
                                title: e.target.value,
                              })
                            }
                          />
                        </label>
                        <label className="report-field" style={{ flex: '2 1 300px' }}>
                          <span>Analisis (Why It Worked / What to Change)</span>
                          <input
                            type="text"
                            value={item.analysis}
                            onChange={(e) =>
                              updateListItem<BestLeastContentItem>('bestAndLeastContent', item.id, {
                                analysis: e.target.value,
                              })
                            }
                          />
                        </label>
                        <button
                          type="button"
                          className="report-icon-danger"
                          aria-label="Hapus item konten"
                          onClick={() => removeListItem('bestAndLeastContent', item.id)}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="report-editor-block">
                <h4>6C. Metrik Rinci Instagram & TikTok</h4>
                <div className="report-grid-2">
                  <div>
                    <span className="report-pair-title">Instagram Metrics</span>
                    <div className="report-stack-list" style={{ marginTop: '8px' }}>
                      {report.instagramMetrics.map((m) => (
                        <div key={m.id} className="report-mini-row">
                          <input
                            type="text"
                            aria-label="Nama metrik IG"
                            value={m.metric}
                            onChange={(e) =>
                              updateListItem<PlatformMetricRow>('instagramMetrics', m.id, {
                                metric: e.target.value,
                              })
                            }
                          />
                          <input
                            type="text"
                            aria-label="Bulan lalu IG"
                            value={m.prevValue}
                            placeholder="Lalu"
                            onChange={(e) =>
                              updateListItem<PlatformMetricRow>('instagramMetrics', m.id, {
                                prevValue: e.target.value,
                              })
                            }
                          />
                          <input
                            type="text"
                            aria-label="Bulan ini IG"
                            value={m.currValue}
                            placeholder="Ini"
                            onChange={(e) =>
                              updateListItem<PlatformMetricRow>('instagramMetrics', m.id, {
                                currValue: e.target.value,
                              })
                            }
                          />
                          <input
                            type="text"
                            aria-label="Perubahan MoM IG"
                            value={m.momNote}
                            placeholder="MoM"
                            onChange={(e) =>
                              updateListItem<PlatformMetricRow>('instagramMetrics', m.id, {
                                momNote: e.target.value,
                              })
                            }
                          />
                        </div>
                      ))}
                    </div>
                    <label className="report-field" style={{ marginTop: '8px' }}>
                      <span>Insight Instagram</span>
                      <textarea
                        rows={2}
                        value={report.instagramInsight}
                        onChange={(e) => setReport((prev) => ({ ...prev, instagramInsight: e.target.value }))}
                      />
                    </label>
                  </div>

                  <div>
                    <span className="report-pair-title">TikTok Metrics</span>
                    <div className="report-stack-list" style={{ marginTop: '8px' }}>
                      {report.tiktokMetrics.map((m) => (
                        <div key={m.id} className="report-mini-row">
                          <input
                            type="text"
                            aria-label="Nama metrik TikTok"
                            value={m.metric}
                            onChange={(e) =>
                              updateListItem<PlatformMetricRow>('tiktokMetrics', m.id, {
                                metric: e.target.value,
                              })
                            }
                          />
                          <input
                            type="text"
                            aria-label="Bulan lalu TikTok"
                            value={m.prevValue}
                            placeholder="Lalu"
                            onChange={(e) =>
                              updateListItem<PlatformMetricRow>('tiktokMetrics', m.id, {
                                prevValue: e.target.value,
                              })
                            }
                          />
                          <input
                            type="text"
                            aria-label="Bulan ini TikTok"
                            value={m.currValue}
                            placeholder="Ini"
                            onChange={(e) =>
                              updateListItem<PlatformMetricRow>('tiktokMetrics', m.id, {
                                currValue: e.target.value,
                              })
                            }
                          />
                          <input
                            type="text"
                            aria-label="Perubahan MoM TikTok"
                            value={m.momNote}
                            placeholder="MoM"
                            onChange={(e) =>
                              updateListItem<PlatformMetricRow>('tiktokMetrics', m.id, {
                                momNote: e.target.value,
                              })
                            }
                          />
                        </div>
                      ))}
                    </div>
                    <label className="report-field" style={{ marginTop: '8px' }}>
                      <span>Insight TikTok</span>
                      <textarea
                        rows={2}
                        value={report.tiktokInsight}
                        onChange={(e) => setReport((prev) => ({ ...prev, tiktokInsight: e.target.value }))}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="report-editor-block">
                <h4>6D. Audience Responses & Sentimen Komunitas</h4>
                <label className="report-field">
                  <span>Ringkasan Respons, Pertanyaan DM/Komentar & Sentimen Audiens</span>
                  <textarea
                    rows={3}
                    value={report.audienceResponsesSummary}
                    onChange={(e) =>
                      setReport((prev) => ({ ...prev, audienceResponsesSummary: e.target.value }))
                    }
                  />
                </label>
              </div>
            </div>
          )}

          {/* TAB 4: COMPETITOR ANALYSIS (SECTIONS 7, 8, 9) */}
          {activeEditorTab === 'competitor' && (
            <div className="report-editor-body">
              <div className="report-editor-block">
                <div className="report-block-head">
                  <h4>7. Competitor Overview</h4>
                  <button
                    type="button"
                    className="report-mini-btn"
                    onClick={() =>
                      setReport((prev) => ({
                        ...prev,
                        competitors: [
                          ...prev.competitors,
                          {
                            id: `comp-${Date.now()}`,
                            name: 'Kompetitor Baru',
                            handle: '@kompetitor',
                            followers: '-',
                            postsPerMonth: '-',
                            avgErOrViews: '-',
                            dominantFormat: 'Reels / Short Video',
                            notes: 'Catatan strategi kompetitor.',
                          },
                        ],
                      }))
                    }
                  >
                    <Plus size={14} aria-hidden="true" /> Tambah Kompetitor
                  </button>
                </div>

                <label className="report-field" style={{ marginBottom: '10px' }}>
                  <span>Pengantar Analisis Kompetitor</span>
                  <textarea
                    rows={2}
                    value={report.competitorOverviewIntro}
                    onChange={(e) =>
                      setReport((prev) => ({ ...prev, competitorOverviewIntro: e.target.value }))
                    }
                  />
                </label>

                <div className="report-stack-list">
                  {report.competitors.map((comp) => (
                    <div key={comp.id} className="report-row-card">
                      <div className="report-grid-3">
                        <label className="report-field">
                          <span>Nama Kompetitor</span>
                          <input
                            type="text"
                            value={comp.name}
                            onChange={(e) =>
                              updateListItem<CompetitorItem>('competitors', comp.id, {
                                name: e.target.value,
                              })
                            }
                          />
                        </label>
                        <label className="report-field">
                          <span>Handle</span>
                          <input
                            type="text"
                            value={comp.handle}
                            onChange={(e) =>
                              updateListItem<CompetitorItem>('competitors', comp.id, {
                                handle: e.target.value,
                              })
                            }
                          />
                        </label>
                        <label className="report-field">
                          <span>Followers</span>
                          <input
                            type="text"
                            value={comp.followers}
                            onChange={(e) =>
                              updateListItem<CompetitorItem>('competitors', comp.id, {
                                followers: e.target.value,
                              })
                            }
                          />
                        </label>
                      </div>
                      <div className="report-grid-3">
                        <label className="report-field">
                          <span>Post / Bulan</span>
                          <input
                            type="text"
                            value={comp.postsPerMonth}
                            onChange={(e) =>
                              updateListItem<CompetitorItem>('competitors', comp.id, {
                                postsPerMonth: e.target.value,
                              })
                            }
                          />
                        </label>
                        <label className="report-field">
                          <span>Estimasi ER / Avg Views</span>
                          <input
                            type="text"
                            value={comp.avgErOrViews}
                            onChange={(e) =>
                              updateListItem<CompetitorItem>('competitors', comp.id, {
                                avgErOrViews: e.target.value,
                              })
                            }
                          />
                        </label>
                        <label className="report-field">
                          <span>Format Dominan</span>
                          <input
                            type="text"
                            value={comp.dominantFormat}
                            onChange={(e) =>
                              updateListItem<CompetitorItem>('competitors', comp.id, {
                                dominantFormat: e.target.value,
                              })
                            }
                          />
                        </label>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
                        <label className="report-field" style={{ flex: 1 }}>
                          <span>Catatan Positioning & Pola Konten</span>
                          <input
                            type="text"
                            value={comp.notes}
                            onChange={(e) =>
                              updateListItem<CompetitorItem>('competitors', comp.id, {
                                notes: e.target.value,
                              })
                            }
                          />
                        </label>
                        <button
                          type="button"
                          className="report-icon-danger"
                          aria-label="Hapus kompetitor"
                          onClick={() => removeListItem('competitors', comp.id)}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="report-editor-block">
                <div className="report-grid-2">
                  <label className="report-field">
                    <span>8. What Went Good for Them (Keunggulan Kompetitor, 1 baris = 1 poin)</span>
                    <textarea
                      rows={5}
                      value={report.competitorWentGood.join('\n')}
                      onChange={(e) =>
                        setReport((prev) => ({
                          ...prev,
                          competitorWentGood: parseLinesInput(e.target.value),
                        }))
                      }
                    />
                  </label>
                  <label className="report-field">
                    <span>9. What Went Bad for Them (Kelemahan / Celah Kompetitor, 1 baris = 1 poin)</span>
                    <textarea
                      rows={5}
                      value={report.competitorWentBad.join('\n')}
                      onChange={(e) =>
                        setReport((prev) => ({
                          ...prev,
                          competitorWentBad: parseLinesInput(e.target.value),
                        }))
                      }
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: NEXT MONTH RECOMMENDATIONS, ACTION PLAN & APPENDIX */}
          {activeEditorTab === 'next' && (
            <div className="report-editor-body">
              <div className="report-editor-block">
                <div className="report-block-head">
                  <h4>10A. Rekomendasi Strategis (What / Why / How / Success KPI)</h4>
                  <button
                    type="button"
                    className="report-mini-btn"
                    onClick={() =>
                      setReport((prev) => ({
                        ...prev,
                        recommendations: [
                          ...prev.recommendations,
                          {
                            id: `rec-${Date.now()}`,
                            what: 'Rekomendasi baru',
                            why: 'Alasan berbasis data bulan ini',
                            how: 'Langkah eksekusi konkret',
                            successKpi: 'Target KPI keberhasilan',
                          },
                        ],
                      }))
                    }
                  >
                    <Plus size={14} aria-hidden="true" /> Tambah Rekomendasi
                  </button>
                </div>
                <div className="report-stack-list">
                  {report.recommendations.map((rec) => (
                    <div key={rec.id} className="report-row-card">
                      <div className="report-grid-2">
                        <label className="report-field">
                          <span>What (Rekomendasi)</span>
                          <input
                            type="text"
                            value={rec.what}
                            onChange={(e) =>
                              updateListItem<RecommendationItem>('recommendations', rec.id, {
                                what: e.target.value,
                              })
                            }
                          />
                        </label>
                        <label className="report-field">
                          <span>Why (Basis Data)</span>
                          <input
                            type="text"
                            value={rec.why}
                            onChange={(e) =>
                              updateListItem<RecommendationItem>('recommendations', rec.id, {
                                why: e.target.value,
                              })
                            }
                          />
                        </label>
                      </div>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                        <label className="report-field" style={{ flex: '1 1 240px' }}>
                          <span>How (Langkah Eksekusi)</span>
                          <input
                            type="text"
                            value={rec.how}
                            onChange={(e) =>
                              updateListItem<RecommendationItem>('recommendations', rec.id, {
                                how: e.target.value,
                              })
                            }
                          />
                        </label>
                        <label className="report-field" style={{ flex: '1 1 220px' }}>
                          <span>Success Looks Like (Target KPI)</span>
                          <input
                            type="text"
                            value={rec.successKpi}
                            onChange={(e) =>
                              updateListItem<RecommendationItem>('recommendations', rec.id, {
                                successKpi: e.target.value,
                              })
                            }
                          />
                        </label>
                        <button
                          type="button"
                          className="report-icon-danger"
                          aria-label="Hapus rekomendasi"
                          onClick={() => removeListItem('recommendations', rec.id)}
                        >
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="report-editor-block">
                <h4>10B. Next Month Action Plan (Minggu 1 - Minggu 4)</h4>
                <div className="report-stack-list">
                  {report.nextMonthActionPlan.map((row) => (
                    <div key={row.id} className="report-row-card">
                      <div className="report-grid-3">
                        <label className="report-field">
                          <span>Timeline</span>
                          <input
                            type="text"
                            value={row.week}
                            onChange={(e) =>
                              updateListItem<ActionPlanRow>('nextMonthActionPlan', row.id, {
                                week: e.target.value,
                              })
                            }
                          />
                        </label>
                        <label className="report-field">
                          <span>Platform & Jadwal Rilis</span>
                          <input
                            type="text"
                            value={row.platformSchedule}
                            onChange={(e) =>
                              updateListItem<ActionPlanRow>('nextMonthActionPlan', row.id, {
                                platformSchedule: e.target.value,
                              })
                            }
                          />
                        </label>
                        <label className="report-field">
                          <span>Output yang Diharapkan</span>
                          <input
                            type="text"
                            value={row.expectedOutput}
                            onChange={(e) =>
                              updateListItem<ActionPlanRow>('nextMonthActionPlan', row.id, {
                                expectedOutput: e.target.value,
                              })
                            }
                          />
                        </label>
                      </div>
                      <label className="report-field">
                        <span>Fokus Aktivitas</span>
                        <input
                          type="text"
                          value={row.activity}
                          onChange={(e) =>
                            updateListItem<ActionPlanRow>('nextMonthActionPlan', row.id, {
                              activity: e.target.value,
                            })
                          }
                        />
                      </label>
                    </div>
                  ))}
                </div>

                <label className="report-field" style={{ marginTop: '12px' }}>
                  <span>Executive Closing Summary (Good / Improve / Change-Stop)</span>
                  <textarea
                    rows={3}
                    value={report.closingSummary}
                    onChange={(e) => setReport((prev) => ({ ...prev, closingSummary: e.target.value }))}
                  />
                </label>
              </div>

              <div className="report-editor-block">
                <h4>11. Appendix (Metodologi & Catatan Anomali)</h4>
                <div className="report-grid-2">
                  <label className="report-field">
                    <span>Definisi Rumus & Sumber Data</span>
                    <textarea
                      rows={3}
                      value={report.appendixMethodology}
                      onChange={(e) =>
                        setReport((prev) => ({ ...prev, appendixMethodology: e.target.value }))
                      }
                    />
                  </label>
                  <label className="report-field">
                    <span>Catatan Tambahan / Anomali Periode</span>
                    <textarea
                      rows={3}
                      value={report.appendixExtraNotes}
                      onChange={(e) =>
                        setReport((prev) => ({ ...prev, appendixExtraNotes: e.target.value }))
                      }
                    />
                  </label>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* ================================================================
          EXECUTIVE REPORT DOCUMENT PREVIEW (PRINTABLE TO A4 PDF)
          ================================================================ */}
      <article className="client-report-doc" aria-label="Dokumen Laporan Performa Klien">
        {/* Executive Cover Header */}
        <header className="report-doc-cover">
          <div className="report-doc-kicker">Monthly Social Media Performance Report · Prepared by Unipic Lab</div>
          <h1 className="report-doc-title">
            {report.brandHandle} : Laporan Performa Media Sosial {report.periodLabel}
          </h1>
          <div className="report-doc-meta-line">
            <span><strong>Brand:</strong> {report.brandName}</span>
            <span><strong>Platform:</strong> {report.platformsLabel}</span>
            <span><strong>Pembanding:</strong> {report.prevPeriodLabel}</span>
          </div>
        </header>

        {/* SECTION 1: OBJECTIVE */}
        <section className="report-doc-section">
          <h2 className="report-doc-h2">1. Objective</h2>
          <div className="report-objective-grid">
            {report.objectives.map((obj, idx) => (
              <div key={obj.id} className="report-objective-card">
                <div className="report-objective-top">
                  <span className="report-objective-num">0{idx + 1}</span>
                  <span className="report-platform-pill">{obj.platformFocus}</span>
                </div>
                <h3>{obj.title}</h3>
                <p>{obj.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 2: KPI */}
        <section className="report-doc-section">
          <h2 className="report-doc-h2">2. KPI & Evaluasi Pencapaian Target</h2>
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th style={{ width: '24%' }}>Strategic Objective</th>
                  <th style={{ width: '28%' }}>Key Performance Indicator (KPI)</th>
                  <th style={{ width: '18%' }}>Target Periode</th>
                  <th style={{ width: '20%' }}>Realisasi & Evaluasi</th>
                  <th style={{ width: '10%' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {report.kpis.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.objective}</strong></td>
                    <td>{item.kpi}</td>
                    <td>{item.target}</td>
                    <td>{item.actual}</td>
                    <td>
                      <span
                        className={`report-status-pill ${
                          item.status === 'Melampaui'
                            ? 'is-exceed'
                            : item.status === 'Tercapai'
                              ? 'is-met'
                              : 'is-warn'
                        }`}
                      >
                        {formatKpiStatusLabel(item.status)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* SECTION 3: EXECUTIVE SUMMARY & CORE MoM MATRIX */}
        <section className="report-doc-section">
          <h2 className="report-doc-h2">3. Executive Summary This Month</h2>
          <p className="report-doc-paragraph">{report.executiveIntro}</p>

          {/* 4 Quick Headline Cards */}
          <div className="report-kpi-strip">
            <div className="report-kpi-box">
              <span className="report-kpi-label">Total Followers</span>
              <strong className="report-kpi-num">{formatNumberId(cm.followersCurr)}</strong>
              <div className="report-kpi-sub">
                {renderMomPill(cm.followersPrev, cm.followersCurr)}
                <span>+{formatNumberId(cm.followersGrowthCurr)} net</span>
              </div>
            </div>
            <div className="report-kpi-box">
              <span className="report-kpi-label">Total Impressions</span>
              <strong className="report-kpi-num">{formatNumberId(cm.impressionsCurr)}</strong>
              <div className="report-kpi-sub">
                {renderMomPill(cm.impressionsPrev, cm.impressionsCurr)}
                <span>vs {formatNumberId(cm.impressionsPrev)}</span>
              </div>
            </div>
            <div className="report-kpi-box">
              <span className="report-kpi-label">Total Engagement</span>
              <strong className="report-kpi-num">{formatNumberId(cm.engagementCurr)}</strong>
              <div className="report-kpi-sub">
                {renderMomPill(cm.engagementPrev, cm.engagementCurr)}
                <span>{cm.contentPostCurr} konten</span>
              </div>
            </div>
            <div className="report-kpi-box">
              <span className="report-kpi-label">Engagement Rate (ER)</span>
              <strong className="report-kpi-num">{computedStats.erCurr.toFixed(2).replace('.', ',')}%</strong>
              <div className="report-kpi-sub">
                <span
                  className={`report-mom-badge ${
                    computedStats.erDiffPoints > 0
                      ? 'is-up'
                      : computedStats.erDiffPoints < 0
                        ? 'is-down'
                        : 'is-flat'
                  }`}
                >
                  {computedStats.erDiffPoints >= 0 ? '+' : ''}
                  {computedStats.erDiffPoints.toFixed(2).replace('.', ',')} pp
                </span>
                <span>lalu {computedStats.erPrev.toFixed(2).replace('.', ',')}%</span>
              </div>
            </div>
          </div>

          {/* Core Matrix MoM Table (7 Metrik Wajib User) */}
          <h3 className="report-doc-h3">Core Performance Matrix (Perbandingan Bulan Sebelumnya / MoM)</h3>
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th style={{ width: '30%' }}>Metrik Utama</th>
                  <th style={{ width: '20%' }}>{report.prevPeriodLabel}</th>
                  <th style={{ width: '20%' }}>{report.periodLabel}</th>
                  <th style={{ width: '16%' }}>Perubahan MoM</th>
                  <th style={{ width: '14%' }}>Catatan</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Jumlah Followers</strong></td>
                  <td>{formatNumberId(cm.followersPrev)}</td>
                  <td><strong>{formatNumberId(cm.followersCurr)}</strong></td>
                  <td>{renderMomPill(cm.followersPrev, cm.followersCurr)}</td>
                  <td>Basis komunitas</td>
                </tr>
                <tr>
                  <td><strong>Followers Growth (Net)</strong></td>
                  <td>+{formatNumberId(cm.followersGrowthPrev)}</td>
                  <td><strong>+{formatNumberId(cm.followersGrowthCurr)}</strong></td>
                  <td>{renderMomPill(cm.followersGrowthPrev, cm.followersGrowthCurr)}</td>
                  <td>Penambahan bersih</td>
                </tr>
                <tr>
                  <td><strong>Total Impressions / Views</strong></td>
                  <td>{formatNumberId(cm.impressionsPrev)}</td>
                  <td><strong>{formatNumberId(cm.impressionsCurr)}</strong></td>
                  <td>{renderMomPill(cm.impressionsPrev, cm.impressionsCurr)}</td>
                  <td>Volume tayangan</td>
                </tr>
                <tr>
                  <td><strong>Total Reach (Akun Unik)</strong></td>
                  <td>{formatNumberId(cm.reachPrev)}</td>
                  <td><strong>{formatNumberId(cm.reachCurr)}</strong></td>
                  <td>{renderMomPill(cm.reachPrev, cm.reachCurr)}</td>
                  <td>Jangkauan unik</td>
                </tr>
                <tr>
                  <td><strong>Total Engagement</strong></td>
                  <td>{formatNumberId(cm.engagementPrev)}</td>
                  <td><strong>{formatNumberId(cm.engagementCurr)}</strong></td>
                  <td>{renderMomPill(cm.engagementPrev, cm.engagementCurr)}</td>
                  <td>Likes, komen, share, save</td>
                </tr>
                <tr>
                  <td><strong>Total Content Post</strong></td>
                  <td>{formatNumberId(cm.contentPostPrev)} post</td>
                  <td><strong>{formatNumberId(cm.contentPostCurr)} post</strong></td>
                  <td>{renderMomPill(cm.contentPostPrev, cm.contentPostCurr)}</td>
                  <td>Output tayang</td>
                </tr>
                <tr>
                  <td><strong>Engagement Rate (ER %)</strong></td>
                  <td>{computedStats.erPrev.toFixed(2).replace('.', ',')}%</td>
                  <td><strong>{computedStats.erCurr.toFixed(2).replace('.', ',')}%</strong></td>
                  <td>
                    <span
                      className={`report-mom-badge ${
                        computedStats.erDiffPoints > 0
                          ? 'is-up'
                          : computedStats.erDiffPoints < 0
                            ? 'is-down'
                            : 'is-flat'
                      }`}
                    >
                      {computedStats.erDiffPoints >= 0 ? '+' : ''}
                      {computedStats.erDiffPoints.toFixed(2).replace('.', ',')} pp
                    </span>
                  </td>
                  <td>Engagement / Reach</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Organic vs Paid Ringkas */}
          <div className="report-organic-bar">
            <span>
              <strong>Organic vs Paid:</strong> Organic {formatNumberId(cm.organicViews)} views ({computedStats.organicShare.toFixed(1)}%) · Paid {formatNumberId(cm.paidViews)} views ({computedStats.paidShare.toFixed(1)}%) · Ad Spend: <strong>{cm.adSpendLabel}</strong>
            </span>
          </div>

          {/* Executive Highlights */}
          <ul className="report-bullet-list">
            {report.executiveHighlights.map((pt, i) => (
              <li key={i}>{pt}</li>
            ))}
          </ul>

          {/* O-E-I-A Analytical Insight Box (dari struktur PDF partner) */}
          <div className="report-oeia-box">
            <div className="report-oeia-title">Analytical Insight Framework (Observation, Evidence, Interpretation, Action)</div>
            <div className="report-oeia-grid">
              <div><strong>OBSERVATION:</strong> {report.oeiaObservation}</div>
              <div><strong>EVIDENCE:</strong> {report.oeiaEvidence}</div>
              <div><strong>INTERPRETATION:</strong> {report.oeiaInterpretation}</div>
              <div><strong>ACTION:</strong> {report.oeiaAction}</div>
            </div>
          </div>
        </section>

        {/* SECTION 4 & 5: WHAT WENT WELL & KEY LEARNINGS / OPTIMIZATION */}
        <section className="report-doc-section">
          <div className="report-two-col-cards">
            <div className="report-eval-card is-good">
              <h2 className="report-doc-h2" style={{ marginTop: 0, borderBottom: 'none', paddingBottom: 0 }}>
                4. What Went Well
              </h2>
              <p className="report-eval-sub">Formula konten dan sinyal pertumbuhan positif yang siap diskalakan bulan depan.</p>
              <ul className="report-bullet-list">
                {report.whatWentWell.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="report-eval-card is-bad">
              <h2 className="report-doc-h2" style={{ marginTop: 0, borderBottom: 'none', paddingBottom: 0 }}>
                5. Key Learnings & Optimization
              </h2>
              <p className="report-eval-sub">Temuan eksperimen bulan ini sebagai dasar kalibrasi dan akselerasi periode berikutnya.</p>

              <div className="report-sub-bucket">
                <span className="report-bucket-tag is-improve">Area Optimasi (Need to Improve)</span>
                <ul className="report-bullet-list">
                  {report.needToImprove.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="report-sub-bucket">
                <span className="report-bucket-tag is-stop">Penyesuaian Format (Pivot / Stop)</span>
                <ul className="report-bullet-list">
                  {report.needToChangeOrStop.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 6: DETAILED REPORT */}
        <section className="report-doc-section">
          <h2 className="report-doc-h2">6. Detailed Report (Platform, Daftar Konten, Top/Learning & Audiens)</h2>

          {/* 6A. Platform Breakdown IG & TikTok */}
          <div className="report-two-col-cards" style={{ marginBottom: '16px' }}>
            <div className="report-sub-card">
              <h3 className="report-doc-h3" style={{ marginTop: 0 }}>6A-1. Instagram Performance</h3>
              <div className="report-table-wrap">
                <table className="report-table is-compact">
                  <thead>
                    <tr>
                      <th>Metrik</th>
                      <th>Lalu</th>
                      <th>Saat Ini</th>
                      <th>MoM</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.instagramMetrics.map((m) => (
                      <tr key={m.id}>
                        <td><strong>{m.metric}</strong></td>
                        <td>{m.prevValue}</td>
                        <td>{m.currValue}</td>
                        <td>{m.momNote}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="report-note-line">{report.instagramInsight}</p>
            </div>

            <div className="report-sub-card">
              <h3 className="report-doc-h3" style={{ marginTop: 0 }}>6A-2. TikTok Performance</h3>
              <div className="report-table-wrap">
                <table className="report-table is-compact">
                  <thead>
                    <tr>
                      <th>Metrik</th>
                      <th>Lalu</th>
                      <th>Saat Ini</th>
                      <th>MoM</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.tiktokMetrics.map((m) => (
                      <tr key={m.id}>
                        <td><strong>{m.metric}</strong></td>
                        <td>{m.prevValue}</td>
                        <td>{m.currValue}</td>
                        <td>{m.momNote}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="report-note-line">{report.tiktokInsight}</p>
            </div>
          </div>

          {/* 6B. Detailed Content Report (2-Slide Table) */}
          {detailedSlides.map((slide, sIdx) => (
            <div key={sIdx} className="report-sub-card" style={{ marginBottom: '14px' }}>
              <h3 className="report-doc-h3" style={{ marginTop: 0 }}>{slide.label}</h3>
              {slide.rows.length === 0 ? (
                <p className="report-note-line">
                  Belum ada baris konten. Upload screenshot/CSV di panel AI atas, klik <strong>Tarik Data Konten Unipic</strong>, atau tempel tabel gratis Meta Business Suite / TikTok Studio pada tab 6.
                </p>
              ) : (
                <div className="report-table-wrap">
                  <table className="report-table is-compact">
                    <thead>
                      <tr>
                        <th style={{ width: '12%' }}>Tanggal</th>
                        <th style={{ width: '14%' }}>Platform</th>
                        <th style={{ width: '30%' }}>Judul / Isi Konten</th>
                        <th style={{ width: '12%' }}>Format</th>
                        <th style={{ width: '9%' }}>Impr.</th>
                        <th style={{ width: '9%' }}>Reach</th>
                        <th style={{ width: '8%' }}>Eng.</th>
                        <th style={{ width: '6%' }}>ER</th>
                      </tr>
                    </thead>
                    <tbody>
                      {slide.rows.map((row) => (
                        <tr key={row.id}>
                          <td>{row.date}</td>
                          <td>{row.platform}</td>
                          <td><strong>{row.title}</strong></td>
                          <td>{row.format}</td>
                          <td>{row.impressions}</td>
                          <td>{row.reach}</td>
                          <td>{row.engagement}</td>
                          <td>{row.er}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}

          {/* 6C. Top Performers & Learning Cases */}
          <h3 className="report-doc-h3">6C. Top Performers & Learning Cases</h3>
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th style={{ width: '18%' }}>Kategori</th>
                  <th style={{ width: '26%' }}>Judul / Topik Konten</th>
                  <th style={{ width: '20%' }}>Platform & Metrik</th>
                  <th style={{ width: '36%' }}>Insight & Arah Optimasi (Why It Worked / Next Iteration)</th>
                </tr>
              </thead>
              <tbody>
                {report.bestAndLeastContent.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <span className={`report-tier-pill ${item.tier === 'TOP' ? 'is-top' : 'is-bottom'}`}>
                        {item.label}
                      </span>
                    </td>
                    <td><strong>{item.title}</strong></td>
                    <td>{item.platformMetrics}</td>
                    <td>{item.analysis}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 6D. Audience Demographics & Responses */}
          <h3 className="report-doc-h3">6D. Audience Demographics & Audience Responses</h3>
          <div className="report-table-wrap">
            <table className="report-table is-compact">
              <thead>
                <tr>
                  <th style={{ width: '24%' }}>Dimensi Audiens</th>
                  <th style={{ width: '38%' }}>Instagram</th>
                  <th style={{ width: '38%' }}>TikTok</th>
                </tr>
              </thead>
              <tbody>
                {report.audienceDemographics.map((row) => (
                  <tr key={row.id}>
                    <td><strong>{row.dimension}</strong></td>
                    <td>{row.instagram}</td>
                    <td>{row.tiktok}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="report-callout-box">
            <strong>Ringkasan Audience Responses & Sentimen:</strong> {report.audienceResponsesSummary}
          </div>
        </section>

        {/* SECTION 7, 8, 9: COMPETITOR ANALYSIS */}
        <section className="report-doc-section">
          <h2 className="report-doc-h2">7. Competitor Analysis (Overview)</h2>
          <p className="report-doc-paragraph">{report.competitorOverviewIntro}</p>
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th style={{ width: '20%' }}>Kompetitor</th>
                  <th style={{ width: '16%' }}>Followers</th>
                  <th style={{ width: '12%' }}>Post / Bln</th>
                  <th style={{ width: '16%' }}>ER / Avg Views</th>
                  <th style={{ width: '14%' }}>Format Utama</th>
                  <th style={{ width: '22%' }}>Catatan Positioning</th>
                </tr>
              </thead>
              <tbody>
                {report.competitors.map((comp) => (
                  <tr key={comp.id}>
                    <td>
                      <strong>{comp.name}</strong>
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{comp.handle}</div>
                    </td>
                    <td>{comp.followers}</td>
                    <td>{comp.postsPerMonth}</td>
                    <td>{comp.avgErOrViews}</td>
                    <td>{comp.dominantFormat}</td>
                    <td>{comp.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="report-two-col-cards" style={{ marginTop: '14px' }}>
            <div className="report-eval-card is-good">
              <h3 className="report-doc-h3" style={{ marginTop: 0 }}>8. What Went Good for Them</h3>
              <ul className="report-bullet-list">
                {report.competitorWentGood.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
            <div className="report-eval-card is-bad">
              <h3 className="report-doc-h3" style={{ marginTop: 0 }}>9. What Went Bad for Them</h3>
              <ul className="report-bullet-list">
                {report.competitorWentBad.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* SECTION 10: WHAT'S NEXT? RECOMMENDATIONS & NEXT MONTH ACTION PLAN */}
        <section className="report-doc-section">
          <h2 className="report-doc-h2">10. What&apos;s Next? Rekomendasi & Action Plan Bulan Berikutnya</h2>

          <h3 className="report-doc-h3">Rekomendasi Strategis (What, Why, How, Success Looks Like)</h3>
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th style={{ width: '22%' }}>What (Rekomendasi)</th>
                  <th style={{ width: '24%' }}>Why (Basis Data)</th>
                  <th style={{ width: '32%' }}>How (Langkah Eksekusi)</th>
                  <th style={{ width: '22%' }}>Success Looks Like (KPI)</th>
                </tr>
              </thead>
              <tbody>
                {report.recommendations.map((rec, idx) => (
                  <tr key={rec.id}>
                    <td><strong>{idx + 1}. {rec.what}</strong></td>
                    <td>{rec.why}</td>
                    <td>{rec.how}</td>
                    <td>{rec.successKpi}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3 className="report-doc-h3">Next Month Action Plan (Minggu 1 sampai Minggu 4)</h3>
          <div className="report-table-wrap">
            <table className="report-table">
              <thead>
                <tr>
                  <th style={{ width: '13%' }}>Timeline</th>
                  <th style={{ width: '35%' }}>Fokus Aktivitas</th>
                  <th style={{ width: '24%' }}>Platform & Jadwal Rilis</th>
                  <th style={{ width: '28%' }}>Output yang Diharapkan</th>
                </tr>
              </thead>
              <tbody>
                {report.nextMonthActionPlan.map((row) => (
                  <tr key={row.id}>
                    <td className="report-nowrap"><strong>{row.week}</strong></td>
                    <td>{row.activity}</td>
                    <td>{row.platformSchedule}</td>
                    <td>{row.expectedOutput}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Summary Penutup (Scale Up / Optimize / Pivot) */}
          <div className="report-summary-banner">
            <div className="report-summary-title">
              <FileText size={16} aria-hidden="true" />
              <span>Strategic Decision Summary (Scale Up, Optimize, Pivot)</span>
            </div>
            <p>{report.closingSummary}</p>
          </div>
        </section>

        {/* SECTION 11: APPENDIX */}
        <section className="report-doc-section">
          <h2 className="report-doc-h2">11. Appendix (Distribusi Pilar, Metodologi & Catatan Data)</h2>

          <h3 className="report-doc-h3">Kontribusi Pilar Konten & Peran Strategis</h3>
          <div className="report-table-wrap">
            <table className="report-table is-compact">
              <thead>
                <tr>
                  <th style={{ width: '32%' }}>Pilar Konten / Format</th>
                  <th style={{ width: '20%' }}>Porsi Kontribusi</th>
                  <th style={{ width: '48%' }}>Karakteristik Kinerja & Peran Strategis</th>
                </tr>
              </thead>
              <tbody>
                {report.pillarBreakdown.map((p) => (
                  <tr key={p.id}>
                    <td><strong>{p.pillar}</strong></td>
                    <td>{p.sharePercent}</td>
                    <td>{p.strategicRole}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="report-two-col-cards" style={{ marginTop: '12px' }}>
            <div className="report-callout-box" style={{ marginTop: 0 }}>
              <strong>Metodologi & Rumus Perhitungan:</strong> {report.appendixMethodology}
            </div>
            <div className="report-callout-box" style={{ marginTop: 0 }}>
              <strong>Catatan Tambahan & Anomali Data:</strong> {report.appendixExtraNotes}
            </div>
          </div>
        </section>

        <footer className="report-doc-footer">
          <span>{report.brandName} ({report.brandHandle}) : Monthly Social Media Performance Report</span>
          <span>Periode {report.periodLabel} · Disusun & Dianalisis oleh Tim Unipic Lab</span>
        </footer>
      </article>
    </div>
  );
};
