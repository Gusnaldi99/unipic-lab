export type KpiStatus = 'Melampaui' | 'Tercapai' | 'Perlu Perbaikan';
export type ReportWorkflowStatus = 'draft' | 'review' | 'final' | 'sent';

export interface ReportObjectiveItem {
  id: string;
  title: string;
  platformFocus: string;
  description: string;
}

export interface ReportKpiItem {
  id: string;
  objective: string;
  kpi: string;
  target: string;
  actual: string;
  status: KpiStatus;
}

export interface CoreMatrixInput {
  followersPrev: number;
  followersCurr: number;
  followersGrowthPrev: number;
  followersGrowthCurr: number;
  impressionsPrev: number;
  impressionsCurr: number;
  reachPrev: number;
  reachCurr: number;
  engagementPrev: number;
  engagementCurr: number;
  contentPostPrev: number;
  contentPostCurr: number;
  organicViews: number;
  organicInteractions: number;
  paidViews: number;
  paidInteractions: number;
  adSpendLabel: string;
}

export interface PlatformMetricRow {
  id: string;
  metric: string;
  prevValue: string;
  currValue: string;
  momNote: string;
}

export interface DetailedContentRow {
  id: string;
  date: string;
  platform: string;
  title: string;
  format: string;
  impressions: string;
  reach: string;
  engagement: string;
  er: string;
}

export interface BestLeastContentItem {
  id: string;
  tier: 'TOP' | 'BOTTOM';
  label: string;
  title: string;
  platformMetrics: string;
  analysis: string;
}

export interface CompetitorItem {
  id: string;
  name: string;
  handle: string;
  followers: string;
  postsPerMonth: string;
  avgErOrViews: string;
  dominantFormat: string;
  notes: string;
}

export interface RecommendationItem {
  id: string;
  what: string;
  why: string;
  how: string;
  successKpi: string;
}

export interface ActionPlanRow {
  id: string;
  week: string;
  activity: string;
  platformSchedule: string;
  expectedOutput: string;
}

export interface PillarContributionItem {
  id: string;
  pillar: string;
  sharePercent: string;
  strategicRole: string;
}

export interface AudienceDemographicRow {
  id: string;
  dimension: string;
  instagram: string;
  tiktok: string;
}

export interface ClientMonthlyReport {
  id: string;
  brandId: string;
  brandName: string;
  brandHandle: string;
  periodLabel: string;
  prevPeriodLabel: string;
  platformsLabel: string;
  workflowStatus?: ReportWorkflowStatus;
  updatedAt: string;

  // 1. Objective
  objectives: ReportObjectiveItem[];

  // 2. KPI
  kpis: ReportKpiItem[];

  // 3. Executive Summary & Core MoM Matrix
  executiveIntro: string;
  coreMatrix: CoreMatrixInput;
  executiveHighlights: string[];
  oeiaObservation: string;
  oeiaEvidence: string;
  oeiaInterpretation: string;
  oeiaAction: string;

  // 4. What Went Well
  whatWentWell: string[];

  // 5. What Went Bad (Need to Improve + Need to Change/Stop)
  needToImprove: string[];
  needToChangeOrStop: string[];

  // 6. Detailed Report (Platform IG/TikTok + Sprout Social 2-Slide Content + Best/Least + Audience Responses)
  instagramMetrics: PlatformMetricRow[];
  instagramInsight: string;
  tiktokMetrics: PlatformMetricRow[];
  tiktokInsight: string;
  detailedContents: DetailedContentRow[];
  sproutRawPaste: string;
  bestAndLeastContent: BestLeastContentItem[];
  audienceDemographics: AudienceDemographicRow[];
  audienceResponsesSummary: string;

  // 7, 8, 9. Competitor Analysis
  competitorOverviewIntro: string;
  competitors: CompetitorItem[];
  competitorWentGood: string[];
  competitorWentBad: string[];

  // 10. What's Next? Recommendations & Action Plan
  recommendations: RecommendationItem[];
  nextMonthActionPlan: ActionPlanRow[];
  closingSummary: string;

  // 11. Appendix
  pillarBreakdown: PillarContributionItem[];
  appendixMethodology: string;
  appendixExtraNotes: string;
}

export function calcMomPercent(prev: number, curr: number): number | null {
  if (!Number.isFinite(prev) || !Number.isFinite(curr)) return null;
  if (prev === 0) return curr === 0 ? 0 : null;
  return ((curr - prev) / Math.abs(prev)) * 100;
}

export function calcEngagementRate(engagement: number, reach: number, impressions: number): number {
  const base = reach > 0 ? reach : impressions;
  if (!Number.isFinite(engagement) || !Number.isFinite(base) || base <= 0) return 0;
  return (engagement / base) * 100;
}

export function formatNumberId(val: number): string {
  if (!Number.isFinite(val)) return '0';
  return new Intl.NumberFormat('id-ID').format(Math.round(val));
}

export function formatMomBadge(prev: number, curr: number): { label: string; tone: 'up' | 'down' | 'flat' } {
  const pct = calcMomPercent(prev, curr);
  if (pct === null) {
    if (curr > 0 && prev === 0) return { label: 'Baru', tone: 'up' };
    return { label: '0,0%', tone: 'flat' };
  }
  const rounded = Math.round(pct * 100) / 100;
  const sign = rounded > 0 ? '+' : '';
  return {
    label: `${sign}${rounded.toFixed(2).replace('.', ',')}%`,
    tone: rounded > 0 ? 'up' : rounded < 0 ? 'down' : 'flat',
  };
}

/**
 * Parse teks copaste langsung dari Sprout Social / Excel / Google Sheets (TSV atau CSV)
 * menjadi baris tabel Detailed Report siap tayang.
 */
export function parseSproutPaste(raw: string): DetailedContentRow[] {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const delimiter = lines[0].includes('\t') ? '\t' : ',';
  const rows: DetailedContentRow[] = [];

  lines.forEach((line, idx) => {
    const cols = line
      .split(delimiter)
      .map((c) => c.trim().replace(/^"|"$/g, ''));

    // Lewati baris header jika terdeteksi
    if (
      idx === 0 &&
      /date|tanggal|platform|post|title|judul|impressions|reach|engagement/i.test(cols.join(' '))
    ) {
      return;
    }

    if (cols.length < 2) return;

    rows.push({
      id: `sprout-${Date.now()}-${idx}`,
      date: cols[0] || '-',
      platform: cols[1] || 'Instagram',
      title: cols[2] || cols[1] || 'Konten Tanpa Judul',
      format: cols[3] || 'Reels / Video',
      impressions: cols[4] || '-',
      reach: cols[5] || '-',
      engagement: cols[6] || '-',
      er: cols[7] || '-',
    });
  });

  return rows;
}

export function createEmptyClientReport(
  brandId: string,
  brandName: string,
  brandHandle: string,
  periodLabel = 'Desember 2026',
  prevPeriodLabel = 'November 2026'
): ClientMonthlyReport {
  return {
    id: `report-${brandId}-${Date.now()}`,
    brandId,
    brandName,
    brandHandle,
    periodLabel,
    prevPeriodLabel,
    platformsLabel: 'Instagram & TikTok',
    workflowStatus: 'draft',
    updatedAt: new Date().toISOString(),
    objectives: [
      {
        id: 'obj-1',
        title: 'Pertumbuhan Jangkauan Organik',
        platformFocus: 'Instagram & TikTok',
        description: 'Meningkatkan awareness dan jangkauan non-follower melalui konten short-form video konsisten.',
      },
      {
        id: 'obj-2',
        title: 'Peningkatan Engagement & Kualitas Audiens',
        platformFocus: 'Instagram Reels',
        description: 'Mendorong interaksi bermakna (Saves, Shares, Comments) dan klik tautan bio.',
      },
    ],
    kpis: [
      {
        id: 'kpi-1',
        objective: 'Pertumbuhan Jangkauan',
        kpi: 'Total Impressions & Reach Gabungan',
        target: 'Tumbuh >= 10% MoM',
        actual: 'Isi realisasi bulan ini',
        status: 'Tercapai',
      },
      {
        id: 'kpi-2',
        objective: 'Retensi & Konversi',
        kpi: 'Net Followers Growth & ER (%)',
        target: 'ER > 3% & Net Followers positif',
        actual: 'Isi realisasi bulan ini',
        status: 'Tercapai',
      },
    ],
    executiveIntro: `Laporan ini menyajikan evaluasi performa media sosial ${brandName} (${brandHandle}) pada periode ${periodLabel} dibandingkan ${prevPeriodLabel}, mencakup perbandingan metrik MoM, konten terbaik/terlemah, analisis kompetitor, dan rencana aksi bulan berikutnya.`,
    coreMatrix: {
      followersPrev: 0,
      followersCurr: 0,
      followersGrowthPrev: 0,
      followersGrowthCurr: 0,
      impressionsPrev: 0,
      impressionsCurr: 0,
      reachPrev: 0,
      reachCurr: 0,
      engagementPrev: 0,
      engagementCurr: 0,
      contentPostPrev: 0,
      contentPostCurr: 0,
      organicViews: 0,
      organicInteractions: 0,
      paidViews: 0,
      paidInteractions: 0,
      adSpendLabel: 'Rp 0 (100% Organik)',
    },
    executiveHighlights: [
      'Isi poin pencapaian utama pertama bulan ini berdasarkan data aktual.',
      'Isi poin tren platform terkuat dan faktor pendorongnya.',
      'Isi poin efisiensi organik/paid dan dampaknya terhadap pertumbuhan pengikut.',
    ],
    oeiaObservation: 'Tuliskan pola utama yang terlihat dari pergerakan data bulan ini.',
    oeiaEvidence: 'Cantumkan angka pembanding aktual (MoM) yang mendukung observasi.',
    oeiaInterpretation: 'Jelaskan mengapa pola tersebut terjadi dari sisi perilaku audiens atau format konten.',
    oeiaAction: 'Tetapkan langkah konkret yang akan dijalankan pada periode berikutnya.',
    whatWentWell: [
      'Format konten unggulan yang berhasil mencetak jangkauan non-follower tinggi.',
      'Pertumbuhan pengikut bersih dan interaksi positif di topik edukasi/solutif.',
    ],
    needToImprove: [
      'Konsistensi hook visual pada 3 detik pertama agar retensi penonton lebih stabil.',
      'Optimasi kata kunci pencarian (SEO sosmed) pada teks sampul dan caption.',
    ],
    needToChangeOrStop: [
      'Hentikan teks sampul yang terlalu abstrak atau tidak langsung menyebut manfaat audiens.',
      'Ubah format talking head statis tanpa B-roll menjadi visual dinamis tiap 3 detik.',
    ],
    instagramMetrics: [
      { id: 'ig-1', metric: 'Total Followers', prevValue: '-', currValue: '-', momNote: '-' },
      { id: 'ig-2', metric: 'Total Views / Impressions', prevValue: '-', currValue: '-', momNote: '-' },
      { id: 'ig-3', metric: 'Accounts Reached', prevValue: '-', currValue: '-', momNote: '-' },
      { id: 'ig-4', metric: 'Non-Follower Views (%)', prevValue: '-', currValue: '-', momNote: '-' },
      { id: 'ig-5', metric: 'Profile Visits / Bio Link Taps', prevValue: '-', currValue: '-', momNote: '-' },
    ],
    instagramInsight: 'Tuliskan ringkasan analisis performa Instagram (format dominan, lonjakan harian, dan konversi profil).',
    tiktokMetrics: [
      { id: 'tt-1', metric: 'Total Followers', prevValue: '-', currValue: '-', momNote: '-' },
      { id: 'tt-2', metric: 'Post Views', prevValue: '-', currValue: '-', momNote: '-' },
      { id: 'tt-3', metric: 'Total Viewers / New Viewers', prevValue: '-', currValue: '-', momNote: '-' },
      { id: 'tt-4', metric: 'Engagement (Likes / Comments / Shares)', prevValue: '-', currValue: '-', momNote: '-' },
      { id: 'tt-5', metric: 'Traffic Source (FYP vs Search)', prevValue: '-', currValue: '-', momNote: '-' },
    ],
    tiktokInsight: 'Tuliskan ringkasan analisis performa TikTok (retensi FYP, pertumbuhan pencarian, dan performa video utama).',
    detailedContents: [],
    sproutRawPaste: '',
    bestAndLeastContent: [
      {
        id: 'bl-1',
        tier: 'TOP',
        label: 'TOP 1 (Best Performing)',
        title: 'Judul konten performa tertinggi bulan ini',
        platformMetrics: 'IG/TikTok: Views, Engagement, Saves/Shares',
        analysis: 'Why it worked: Jelaskan hook, topik, dan elemen visual yang membuat konten ini menang.',
      },
      {
        id: 'bl-2',
        tier: 'BOTTOM',
        label: 'LEARNING 1 (Area Optimasi)',
        title: 'Judul konten studi optimasi bulan ini',
        platformMetrics: 'IG/TikTok: Views, Engagement',
        analysis: 'Next iteration: Jelaskan temuan retensi/hook dan penyesuaian format spesifik untuk periode berikutnya.',
      },
    ],
    audienceDemographics: [
      { id: 'aud-1', dimension: 'Komposisi Gender', instagram: '-', tiktok: '-' },
      { id: 'aud-2', dimension: 'Kelompok Usia Utama', instagram: '-', tiktok: '-' },
      { id: 'aud-3', dimension: 'Lokasi & Bahasa', instagram: '-', tiktok: '-' },
      { id: 'aud-4', dimension: 'Waktu Aktif Puncak', instagram: '-', tiktok: '-' },
      { id: 'aud-5', dimension: 'Follower vs Non-Follower', instagram: '-', tiktok: '-' },
    ],
    audienceResponsesSummary:
      'Ringkas pola komentar, pertanyaan berulang di DM/komentar, dan sentimen utama audiens selama bulan ini.',
    competitorOverviewIntro:
      'Pemetaan performa kompetitor utama di industri sejenis untuk melihat celah format, frekuensi tayang, dan pendekatan pesan.',
    competitors: [
      {
        id: 'comp-1',
        name: 'Kompetitor A',
        handle: '@kompetitorA',
        followers: '-',
        postsPerMonth: '-',
        avgErOrViews: '-',
        dominantFormat: 'Reels / Short Video',
        notes: 'Fokus utama dan gaya konten kompetitor.',
      },
      {
        id: 'comp-2',
        name: 'Kompetitor B',
        handle: '@kompetitorB',
        followers: '-',
        postsPerMonth: '-',
        avgErOrViews: '-',
        dominantFormat: 'Carousel & Reels',
        notes: 'Fokus utama dan gaya konten kompetitor.',
      },
    ],
    competitorWentGood: [
      'Pola konten atau angle yang berhasil menaikkan engagement di akun kompetitor.',
    ],
    competitorWentBad: [
      'Kelemahan kompetitor yang bisa kita jadikan keunggulan diferensiasi bulan depan.',
    ],
    recommendations: [
      {
        id: 'rec-1',
        what: 'Skalakan format konten pemenang bulan ini',
        why: 'Berbasis data konten Top 1 yang mencetak ER dan jangkauan non-follower tertinggi.',
        how: 'Jadwalkan minimal 1 video seri utama setiap minggu dengan hook spesifik.',
        successKpi: 'Menjaga pertumbuhan impressions >= 15% MoM.',
      },
    ],
    nextMonthActionPlan: [
      {
        id: 'ap-1',
        week: 'Minggu 1',
        activity: 'Rilis konten seri unggulan berdasarkan topik pemenang bulan lalu.',
        platformSchedule: 'IG Reels & TikTok (Jam aktif puncak)',
        expectedOutput: 'Menjaga momentum reach non-follower positif.',
      },
      {
        id: 'ap-2',
        week: 'Minggu 2',
        activity: 'Eksperimen hook dan B-roll dinamis untuk konten edukasi/produk.',
        platformSchedule: 'Cross-posting IG Reels & TikTok',
        expectedOutput: 'Menaikkan retensi 3 detik dan ER.',
      },
      {
        id: 'ap-3',
        week: 'Minggu 3',
        activity: 'Konten berbasis pencarian (SEO) menjawab pertanyaan audiens dari komentar/DM.',
        platformSchedule: 'TikTok Search & IG Carousel',
        expectedOutput: 'Meningkatkan porsi trafik Search & Saves.',
      },
      {
        id: 'ap-4',
        week: 'Minggu 4',
        activity: 'Konten trust-building (BTS/testimoni) + soft-selling CTA ke bio/WhatsApp.',
        platformSchedule: 'IG Reels & Stories Q&A',
        expectedOutput: 'Meningkatkan Bio Link Taps dan inbound inquiry.',
      },
    ],
    closingSummary:
      'Fokus bulan depan adalah menggandakan format yang sudah terbukti menang, memperbaiki retensi visual 3 detik awal, dan memanfaatkan celah konten kompetitor untuk mendorong pertumbuhan organik yang lebih stabil.',
    pillarBreakdown: [
      {
        id: 'pil-1',
        pillar: 'Edukasi & Problem Solving',
        sharePercent: '50%',
        strategicRole: 'Menarik audiens baru (non-follower) dan membangun kredibilitas.',
      },
      {
        id: 'pil-2',
        pillar: 'Social Proof & Trust Building',
        sharePercent: '30%',
        strategicRole: 'Memperkuat kepercayaan audiens sebelum melakukan kontak/pembelian.',
      },
      {
        id: 'pil-3',
        pillar: 'Promosi & Penawaran',
        sharePercent: '20%',
        strategicRole: 'Mengonversi trafik hangat menjadi klik bio atau DM inquiry.',
      },
    ],
    appendixMethodology:
      'Rumus Engagement Rate (ER) = (Total Engagement / Total Reach) x 100%. Perubahan MoM = ((Periode Ini - Periode Lalu) / Periode Lalu) x 100%. Data bersumber dari ekspor gratis Instagram Insights / Meta Business Suite dan TikTok Studio Analytics.',
    appendixExtraNotes:
      'Cantumkan catatan anomali (misal lonjakan berita viral, perubahan jadwal posting, atau kendala produksi) agar evaluasi antar bulan tetap objektif.',
  };
}

/**
 * Contoh laporan teroptimasi berbasis studi kasus Sea Familia (@sea.familia) November 2026
 * yang menggabungkan PDF referensi partner + seluruh 11 struktur wajib agensi.
 */
export function createSeaFamiliaSampleReport(brandId: string): ClientMonthlyReport {
  return {
    id: `report-sample-seafamilia-${Date.now()}`,
    brandId,
    brandName: 'Sea Familia Phinisi',
    brandHandle: '@sea.familia',
    periodLabel: 'November 2026 (5 Nov - 4 Des)',
    prevPeriodLabel: 'Oktober 2026 (Viral Peak)',
    platformsLabel: 'Instagram & TikTok',
    workflowStatus: 'final',
    updatedAt: new Date().toISOString(),
    objectives: [
      {
        id: 'sf-obj-1',
        title: 'Konsolidasi Jangkauan Pasca-Viral',
        platformFocus: 'Instagram & TikTok',
        description:
          'Menjaga momentum pertumbuhan audiens organik setelah surutnya lonjakan pemberitaan viral KM Feronia (Pray to Jessica) pada Oktober.',
      },
      {
        id: 'sf-obj-2',
        title: 'Akselerasi Otoritas Edukasi Selam',
        platformFocus: 'Instagram Reels',
        description:
          'Membangun kredibilitas wisata bahari & edukasi diving yang ramah pemula melalui seri Talking Head kolaboratif bersama narasumber pakar.',
      },
      {
        id: 'sf-obj-3',
        title: 'Retensi Komunitas & Konversi Trafik Profil',
        platformFocus: 'Instagram Bio & TikTok Search',
        description:
          'Meningkatkan kualitas pengunjung profil agar terdorong mengeklik tautan bio dan mencari info trip Labuan Bajo secara organik.',
      },
    ],
    kpis: [
      {
        id: 'sf-kpi-1',
        objective: '1. Konsolidasi Jangkauan Pasca-Viral',
        kpi: 'Mempertahankan total views gabungan di atas 350.000 pasca-surutnya isu viral',
        target: '>= 350.000 views',
        actual: '505.317 views (+44,4% di atas target baseline)',
        status: 'Melampaui',
      },
      {
        id: 'sf-kpi-2',
        objective: '2. Akselerasi Otoritas Edukasi (Instagram)',
        kpi: 'Pertumbuhan Instagram Views & porsi Non-Follower Discovery',
        target: '> 150.000 views & > 80% Non-Follower',
        actual: '171.217 views dengan 90,96% Non-Follower',
        status: 'Melampaui',
      },
      {
        id: 'sf-kpi-3',
        objective: '3. Retensi Komunitas & Konversi Trafik',
        kpi: 'Penambahan Net Followers gabungan & peningkatan Bio Link Taps IG',
        target: '+200 Net Followers & > 60 Bio Link Taps',
        actual: '+267 Net Followers (IG +139, TT +128) & 76 Bio Link Taps',
        status: 'Tercapai',
      },
    ],
    executiveIntro:
      'Laporan ini mengevaluasi performa kanal media sosial @sea.familia pada periode November hingga awal Desember pasca-lonjakan trafik ekstrem bulan Oktober akibat isu nasional KM Feronia (Pray to Jessica). Tanpa pemicu berita viral, TikTok mengalami normalisasi alami dari 2,3 juta ke 334,1K views, sementara Instagram justru melaju tajam (+15,06% MoM) didorong seri edukasi Talking Head bersama @adamlukman dan menggandakan klik tautan bio menjadi 76 klik secara 100% organik.',
    coreMatrix: {
      followersPrev: 18206,
      followersCurr: 18450,
      followersGrowthPrev: 410,
      followersGrowthCurr: 267,
      impressionsPrev: 2448802,
      impressionsCurr: 505317,
      reachPrev: 1972829,
      reachCurr: 425262,
      engagementPrev: 109450,
      engagementCurr: 21335,
      contentPostPrev: 16,
      contentPostCurr: 18,
      organicViews: 505317,
      organicInteractions: 21335,
      paidViews: 0,
      paidInteractions: 0,
      adSpendLabel: 'Rp 0 / $0.00 (100% Organik)',
    },
    executiveHighlights: [
      'Normalisasi TikTok Bersifat Struktural: Penurunan -85,47% (dari 2,3M ke 334,1K views) adalah fase koreksi wajar pasca-anomali berita viral Oktober, sementara trafik TikTok Search justru melonjak hampir 2x lipat dari 11,5% ke 22,3%.',
      'Instagram Tumbuh Stabil & Tajam: Instagram mencatat 171.217 views (+15,06% MoM) dengan lonjakan harian hingga 35K views berkat seri edukasi kolaborasi @adamlukman ("Takut ketemu paus saat diving?" meraih 124K views).',
      'Ekspansi Penonton Baru Sehat: Jangkauan non-pengikut Instagram mencapai 90,96% (155.739 views) dengan penambahan +267 net followers gabungan (+139 IG dan +128 TikTok).',
      '100% Organik & Konversi Bio Naik: Seluruh 505,3K views dicapai tanpa biaya iklan ($0.00) dengan rasio klik tautan bio mencapai 8,44% (76 Bio Link Taps dari 901 Profile Visits).',
    ],
    oeiaObservation:
      'Terjadi pergeseran mesin pertumbuhan dari lonjakan berita viral insidental di TikTok menuju pertumbuhan edukasi organik yang jauh lebih stabil dan terprediksi di Instagram.',
    oeiaEvidence:
      'TikTok terkoreksi -85,47% dari 2,3M ke 334,1K views, sedangkan Instagram naik +15,06% ke 171.217 views (Accounts Reached +59,22% ke 115.962 akun) dan Bio Link Taps naik menjadi 76 klik.',
    oeiaInterpretation:
      'Konten edukasi fear-busting bersama pakar (@adamlukman) menarik segmen usia produktif (25-44 tahun sebesar 79,5% di IG) yang punya intensi eksplorasi trip jauh lebih tinggi dibanding audiens berita viral umum.',
    oeiaAction:
      'Tetapkan baseline organik 505K views sebagai acuan kuartal berikutnya, skalakan seri edukasi mingguan di IG, dan adaptasi visual 2 detik awal khusus untuk TikTok FYP & Search.',
    whatWentWell: [
      'Seri edukasi kolaborasi Talking Head bersama @adamlukman pada 21-24 November menyumbang 144,2K views (84,2% total tayangan bulanan IG) dan mendorong lonjakan Accounts Reached +59,22%.',
      'Kualitas trafik profil meningkat tajam: walau Profile Visits turun ke 901, Bio Link Taps justru melonjak menjadi 76 klik (konversi 8,44%).',
      'Konten destinasi evergreen di TikTok ("Kak, udah yuk main airnya...") tetap kuat menyumbang 239K views dan porsi trafik TikTok Search naik +10,8 poin persen menjadi 22,3%.',
      'Pertumbuhan 100% organik tanpa biaya iklan berhasil melampaui target baseline konsolidasi pasca-viral (+44,4% di atas target 350K views).',
    ],
    needToImprove: [
      'Adaptasi format Talking Head untuk TikTok: video edukasi yang meraih 124K views di IG baru mencapai 3.339 views di TikTok karena kurang dinamika visual bawah air di 2-3 detik pembuka.',
      'Keterlibatan follower lama di Instagram menurun (-47,43% Follower Views), perlu tambahan konten Stories Q&A dan Behind The Scenes kru kapal untuk menjaga kedekatan komunitas.',
      'Optimasi kata kunci pencarian pada teks sampul TikTok agar selaras dengan tren kenaikan trafik Search (22,3%).',
    ],
    needToChangeOrStop: [
      'Hentikan penggunaan teks sampul berbahasa Inggris yang terlalu abstrak ("Is this real life...", "Scary? Maybe from the surf...") karena 90,4% audiens berasal dari Indonesia dan konten tersebut hanya meraih 1,2K-2K views.',
      'Ubah format Talking Head statis di TikTok: wajib sisipkan potongan visual aksi bawah laut setiap 3 detik agar tidak kalah di algoritma FYP.',
    ],
    instagramMetrics: [
      { id: 'sf-ig-1', metric: 'Total Followers', prevValue: '12.633', currValue: '12.764', momNote: '+1,04% (+139 Net | +309 Follows, -170 Unfollows)' },
      { id: 'sf-ig-2', metric: 'Total Views (30 Hari)', prevValue: '148.802', currValue: '171.217', momNote: '+15,06% (+11,9% vs 4 Nov)' },
      { id: 'sf-ig-3', metric: 'Accounts Reached', prevValue: '72.829', currValue: '115.962', momNote: '+59,22% (+55,8% vs 4 Nov)' },
      { id: 'sf-ig-4', metric: 'Non-Follower Views', prevValue: '124.260', currValue: '155.739', momNote: '+25,33% (90,96% dari total views)' },
      { id: 'sf-ig-5', metric: 'Follower Views', prevValue: '23.915', currValue: '12.571', momNote: '-47,43% (Perlu aktivasi komunitas)' },
      { id: 'sf-ig-6', metric: 'Profile Visits / Bio Link Taps', prevValue: '2.500 / 58', currValue: '901 / 76', momNote: 'Bio Link Taps naik +31,03% (Konversi 8,44%)' },
    ],
    instagramInsight:
      'Reels mendominasi 97,5% tayangan Instagram (167.000 views dan 10.000 interaksi). Tiga video Talking Head kolaborasi @adamlukman pada 21-24 November menjadi motor utama yang membuktikan efektivitas konten myth-busting penyelaman.',
    tiktokMetrics: [
      { id: 'sf-tt-1', metric: 'Total Followers', prevValue: '5.573', currValue: '5.686', momNote: '+2,03% (+128 Net Followers)' },
      { id: 'sf-tt-2', metric: 'Post Views (28 Hari)', prevValue: '2.300.000', currValue: '334.100', momNote: '-85,47% (Normalisasi pasca-viral 2,3M)' },
      { id: 'sf-tt-3', metric: 'Total Viewers / New Viewers', prevValue: '1.900.000 / 1.900.000', currValue: '309.300 / 290.900', momNote: '94,05% New Viewers' },
      { id: 'sf-tt-4', metric: 'Engagement (Likes / Comments / Shares)', prevValue: '97.000 / 392 / 2.400', currValue: '10.900 / 79 / 285', momNote: 'Koreksi proporsional pasca-berita viral' },
      { id: 'sf-tt-5', metric: 'Profile Views', prevValue: '9.800', currValue: '1.400', momNote: '-85,71%' },
      { id: 'sf-tt-6', metric: 'Traffic Source (FYP vs Search)', prevValue: '88,2% FYP / 11,5% Search', currValue: '76,7% FYP / 22,3% Search', momNote: 'Trafik Search naik +10,8 poin persen' },
    ],
    tiktokInsight:
      'Meski volume views terkoreksi pasca-berakhirnya berita KM Feronia, algoritma TikTok kembali ke segmentasi minat wisata bahari yang sehat. Kenaikan porsi Search dari 11,5% ke 22,3% menjadi sinyal kuat untuk memperbanyak konten berbasis kata kunci pencarian.',
    detailedContents: [
      {
        id: 'sf-det-1',
        date: '23 Nov 2026',
        platform: 'Instagram Reels',
        title: 'Takut ketemu paus saat diving? (Kolaborasi @adamlukman)',
        format: 'Reels Talking Head',
        impressions: '124.000',
        reach: '98.400',
        engagement: '7.100',
        er: '7,22%',
      },
      {
        id: 'sf-det-2',
        date: '15 Okt / Tail Nov',
        platform: 'TikTok Video',
        title: 'Kak, udah yuk main airnya... Walaupun memang laut di Bajo...',
        format: 'Short Video Lifestyle',
        impressions: '239.000',
        reach: '215.000',
        engagement: '8.420',
        er: '3,92%',
      },
      {
        id: 'sf-det-3',
        date: '24 Nov 2026',
        platform: 'Instagram Reels',
        title: 'Diving itu soal menikmati...',
        format: 'Reels Talking Head',
        impressions: '14.000',
        reach: '11.200',
        engagement: '679',
        er: '6,06%',
      },
      {
        id: 'sf-det-4',
        date: '21 Nov 2026',
        platform: 'Instagram Reels',
        title: 'Dive course mahal?',
        format: 'Reels Myth-Busting',
        impressions: '6.200',
        reach: '5.100',
        engagement: '246',
        er: '4,82%',
      },
      {
        id: 'sf-det-5',
        date: '18 Nov 2026',
        platform: 'TikTok Video',
        title: 'Siapa nih yang ngira kalau komodo ga punya gigi?',
        format: 'Short Video Edukasi',
        impressions: '3.243',
        reach: '2.980',
        engagement: '142',
        er: '4,77%',
      },
      {
        id: 'sf-det-6',
        date: '12 Nov 2026',
        platform: 'Instagram Reels',
        title: 'Is this real life, or am I living... / Scary? Maybe from the surf...',
        format: 'Reels Scenic EN',
        impressions: '1.600',
        reach: '1.380',
        engagement: '39',
        er: '2,83%',
      },
    ],
    sproutRawPaste: '',
    bestAndLeastContent: [
      {
        id: 'sf-bl-1',
        tier: 'TOP',
        label: 'TOP 1 (IG Breakout & Edukasi)',
        title: '"Takut ketemu paus saat diving?" (Kolaborasi @adamlukman, 23 Nov)',
        platformMetrics: 'IG: 124.000 Views, 7,1K Interaksi, 392 Saves/Shares | TT: 3.339 Views',
        analysis:
          'Why it worked: Menyentuh ketakutan umum penyelam pemula dengan pembuka dramatis dan penjelasan tenang dari narasumber kredibel, menghasilkan lonjakan non-follower di IG.',
      },
      {
        id: 'sf-bl-2',
        tier: 'TOP',
        label: 'TOP 2 (TikTok Evergreen Tail)',
        title: '"Kak, udah yuk main airnya... Walaupun memang laut di Bajo..."',
        platformMetrics: 'TT: 239.000 Views dalam jendela 28 hari terakhir',
        analysis:
          'Why it worked: Visual laut Labuan Bajo yang kuat dengan narasi ringan membuat algoritma terus mendistribusikan video sebagai konten aspirasional jangka panjang.',
      },
      {
        id: 'sf-bl-3',
        tier: 'TOP',
        label: 'TOP 3 (Educational Value)',
        title: '"Diving itu soal menikmati..." (24 Nov) & "Dive course mahal?" (21 Nov)',
        platformMetrics: 'IG: 14.000 Views (679 Interaksi) & 6.200 Views (246 Interaksi)',
        analysis:
          'Why it worked: Format Talking Head yang langsung menjawab keraguan biaya dan esensi menyelam secara lugas menahan retensi penonton.',
      },
      {
        id: 'sf-bl-4',
        tier: 'BOTTOM',
        label: 'LEARNING 1 (Kalibrasi Hook IG)',
        title: '"Is this real life, or am I living..." / "Scary? Maybe from the surf..."',
        platformMetrics: 'IG: 1.200 - 2.000 Views, 29 - 51 Interaksi',
        analysis:
          'Next iteration: Eksperimen teks sampul berbahasa Inggris ini memvalidasi bahwa 90,4% audiens lebih responsif pada hook Bahasa Indonesia yang spesifik; bulan depan seluruh teks sampul difokuskan ke Bahasa Indonesia berbasis manfaat.',
      },
      {
        id: 'sf-bl-5',
        tier: 'BOTTOM',
        label: 'LEARNING 2 (Adaptasi Format TikTok)',
        title: '"Siapa nih yang ngira kalau komodo ga punya gigi?" & Talking Head TT',
        platformMetrics: 'TT: 3.243 - 3.339 Views (28 hari)',
        analysis:
          'Next iteration: Format Talking Head statis di TikTok memberi sinyal untuk memisahkan gaya editing antar platform; bulan depan tim Unipic menyisipkan B-roll bawah air tiap 3 detik dan kata kunci pencarian di sampul.',
      },
    ],
    audienceDemographics: [
      {
        id: 'sf-aud-1',
        dimension: 'Komposisi Gender',
        instagram: '62,0% Wanita | 38,0% Pria',
        tiktok: 'Viewers: 76,0% Wanita, 23,0% Pria | Followers: 59,0% Pria, 41,0% Wanita',
      },
      {
        id: 'sf-aud-2',
        dimension: 'Kelompok Usia Utama',
        instagram: '25-34 thn (50,3%), 35-44 thn (29,2%), 45-54 thn (9,8%), 18-24 thn (7,0%)',
        tiktok: '25-34 thn (40,0%), 18-24 thn (39,9%), 35-44 thn (11,8%), 45-54 thn (4,2%)',
      },
      {
        id: 'sf-aud-3',
        dimension: 'Lokasi & Bahasa',
        instagram: 'Indonesia (90,4%), Taiwan (1,6%), Malaysia (1,4%) | ID (87,2%), EN (9,0%)',
        tiktok: 'Indonesia (91,7%), Malaysia (3,7%), AS (1,0%), Spanyol (1,0%)',
      },
      {
        id: 'sf-aud-4',
        dimension: 'Waktu Aktif Puncak',
        instagram: 'Senin, Selasa, dan Kamis pukul 18.00 - 21.00 WIB',
        tiktok: 'Rabu pukul 20.00 - 21.00 WIB (3,8K penonton aktif)',
      },
      {
        id: 'sf-aud-5',
        dimension: 'Follower vs Non-Follower',
        instagram: '90,96% Non-Follower (155.739) vs 7,34% Follower (12.571)',
        tiktok: '94,05% New Viewers (290.900 dari 309.300 viewers)',
      },
    ],
    audienceResponsesSummary:
      'Segmen usia produktif berdaya beli tinggi (25-44 tahun mencakup 79,5% audiens IG) memberi respons sangat positif di kolom komentar terkait keamanan menyelam, syarat pemula, dan estimasi biaya dive course. Mayoritas pertanyaan mengarah pada kapan jadwal trip berikutnya dan apakah pemula tanpa lisensi bisa ikut berlayar.',
    competitorOverviewIntro:
      'Benchmarking terhadap 2 operator liveaboard & wisata bahari Labuan Bajo sejenis untuk mengukur celah konten edukasi vs konten visual estetik murni.',
    competitors: [
      {
        id: 'sf-comp-1',
        name: 'Operator Phinisi Luxury A',
        handle: '@phinisiluxury.bajo',
        followers: '28.400 (IG) | 4.200 (TT)',
        postsPerMonth: '14 post / bln',
        avgErOrViews: 'ER 2,1% | Avg 8,5K views',
        dominantFormat: 'Cinematic Drone & Cabin Tour',
        notes: 'Kuat di visual kapal mewah, tetapi minim edukasi dan jarang menampilkan sosok manusia/narasumber.',
      },
      {
        id: 'sf-comp-2',
        name: 'Dive & Open Trip Komodo B',
        handle: '@komododivetrip.id',
        followers: '19.800 (IG) | 11.500 (TT)',
        postsPerMonth: '20 post / bln',
        avgErOrViews: 'ER 3,4% | Avg 15K views',
        dominantFormat: 'POV Vlog & Itinerary Budget',
        notes: 'Aktif membuat konten panduan itinerary dan transparansi harga di TikTok, namun tone visual kurang premium.',
      },
    ],
    competitorWentGood: [
      'Konten POV itinerary harian (Day 1 sampai Day 3 di kapal) dan rincian fasilitas kabin milik kompetitor konsisten menghasilkan rasio Save tinggi.',
      'Penggunaan teks pencarian eksplisit di sampul TikTok ("Biaya Labuan Bajo 3D2N") membuat video kompetitor muncul di halaman pertama hasil pencarian.',
    ],
    competitorWentBad: [
      'Kompetitor segmen luxury terlalu fokus pada video sinematik estetik tanpa narasi/hook jelas sehingga rasio komentar rendah dan terasa jauh dari audiens pemula.',
      'Kompetitor segmen open-trip sering langsung hard-selling harga tanpa membangun kepercayaan keselamatan laut atau kredibilitas kru/divemaster.',
    ],
    recommendations: [
      {
        id: 'sf-rec-1',
        what: 'Skalakan Seri Edukasi Myth-Busting bersama @adamlukman',
        why: 'Tiga video Talking Head pada 21-24 Nov menghasilkan 144,2K views (84,2% total tayangan IG) dan menaikkan konversi Bio Link Taps ke 8,44%.',
        how: 'Produksi 1 video seri myth-busting tiap minggu (keamanan arus Komodo, syarat pemula ikut liveaboard, transparansi biaya trip).',
        successKpi: 'Mempertahankan >= 175.000 views bulanan di IG dan Bio Link Taps > 100 klik.',
      },
      {
        id: 'sf-rec-2',
        what: 'Adaptasi Format Talking Head Khusus untuk TikTok Search & FYP',
        why: 'Video Talking Head statis di TikTok baru meraih 3.339 views, padahal porsi trafik TikTok Search melonjak ke 22,3%.',
        how: 'Tambahkan cuplikan aksi bawah air di 2 detik pembuka, potong visual tiap 3 detik, dan sematkan keyword SEO Bahasa Indonesia di sampul ("Tips Diving Labuan Bajo Pemula").',
        successKpi: 'Rata-rata views edukasi TikTok naik ke 7.500-10.000 views dengan porsi Search > 20%.',
      },
      {
        id: 'sf-rec-3',
        what: 'Reaktivasi Follower Lama via BTS Kru & POV Itinerary 3D2N',
        why: 'Follower Views di IG turun -47,43%, sementara kompetitor unggul di format POV itinerary.',
        how: 'Rilis 1 konten POV kehidupan di atas kapal + Stories Q&A interaktif setiap minggu sebelum soft-selling jadwal keberangkatan.',
        successKpi: 'Follower Views IG kembali naik >= +20% MoM dan mendorong DM inquiry kabin.',
      },
    ],
    nextMonthActionPlan: [
      {
        id: 'sf-ap-1',
        week: 'Minggu 1',
        activity: 'Rilis lanjutan seri edukasi Talking Head bersama @adamlukman (topik keselamatan & kesiapan pemula).',
        platformSchedule: 'IG Reels (Senin/Selasa 19.00 WIB) & TikTok (Rabu 20.00 WIB)',
        expectedOutput: 'Menjaga Accounts Reached IG > 115K dan net followers positif.',
      },
      {
        id: 'sf-ap-2',
        week: 'Minggu 2',
        activity: 'Publikasi konten visual Destination & Underwater Experience + POV Day 1-3 dengan teks sampul Bahasa Indonesia.',
        platformSchedule: 'Cross-posting IG Reels & TikTok (Kamis 19.30 WIB)',
        expectedOutput: 'Menarik audiens baru usia 18-34 tahun di TikTok dan mendorong Saves/Shares organik.',
      },
      {
        id: 'sf-ap-3',
        week: 'Minggu 3',
        activity: 'Optimasi konten berbasis TikTok Search (FAQ biaya trip, musim terbaik ke Bajo, dan tips anti-mabuk laut).',
        platformSchedule: 'TikTok (Rabu 20.00 WIB) & IG Carousel (Kamis 18.30 WIB)',
        expectedOutput: 'Mempertahankan porsi TikTok Search > 22% dan menaikkan Saves di IG.',
      },
      {
        id: 'sf-ap-4',
        week: 'Minggu 4',
        activity: 'Konten Behind the Scenes kru kapal & soft-selling jadwal keberangkatan dengan CTA ke tautan bio.',
        platformSchedule: 'IG Reels & Stories Q&A (Senin 19.00 WIB)',
        expectedOutput: 'Mengonversi pengunjung profil menjadi Bio Link Taps (> 100 klik) & inquiry pemesanan kabin.',
      },
    ],
    closingSummary:
      'Ringkasan Eksekutif: Pertahankan mesin edukasi kolaboratif Bahasa Indonesia yang terbukti mengonversi klik bio (Good), tingkatkan dinamika B-roll 2 detik awal serta aktivasi follower lama (Need to Improve), dan hentikan teks sampul Bahasa Inggris abstrak maupun Talking Head statis di TikTok (Change/Stop).',
    pillarBreakdown: [
      {
        id: 'sf-pil-1',
        pillar: '1. Destination & Boat Lifestyle (Evergreen Viral Tail)',
        sharePercent: '~49,5% (250K+ Views)',
        strategicRole: 'Menopang volume tayangan TikTok (239K views) dan memperkaya visual aspirasional di Instagram.',
      },
      {
        id: 'sf-pil-2',
        pillar: '2. Diving Education & Myth-Busting Talking Head',
        sharePercent: '~47,5% (240K+ Views)',
        strategicRole: 'Motor utama pertumbuhan Instagram (144,2K views dari 3 video) dan aset pencarian jangka panjang di TikTok Search (22,3%).',
      },
      {
        id: 'sf-pil-3',
        pillar: '3. Behind the Scenes & Crew Stories',
        sharePercent: '~3,0% (15K Views)',
        strategicRole: 'Penguat kepercayaan (trust-building) bagi audiens hangat yang mengunjungi profil sebelum memesan trip.',
      },
    ],
    appendixMethodology:
      'Engagement Rate (ER) dihitung dengan rumus (Total Engagement / Total Reach) x 100% agar konsisten lintas platform. Perubahan MoM membandingkan periode evaluasi 30 hari berjalan terhadap periode 30 hari sebelumnya. Sumber data: Instagram Insights / Meta Business Suite dan TikTok Studio Analytics.',
    appendixExtraNotes:
      'Catatan Anomali Periode Sebelumnya: Oktober 2026 mencatat 2,3M views di TikTok karena lonjakan berita nasional insiden KM Feronia (Pray to Jessica). Evaluasi performa organik reguler mulai kuartal berikutnya menggunakan baseline November 2026 (505,3K views gabungan).',
  };
}

/**
 * Buat draf laporan bulan baru dengan Auto-MoM: angka "Bulan Ini" dari laporan sebelumnya
 * otomatis dipindahkan ke kolom "Bulan Lalu" sehingga tim agensi tidak input ulang data lama.
 */
export function buildAutoMomDraftFromPrevious(
  prevReport: ClientMonthlyReport,
  nextPeriodLabel: string
): ClientMonthlyReport {
  const pm = prevReport.coreMatrix;
  return {
    ...createEmptyClientReport(
      prevReport.brandId,
      prevReport.brandName,
      prevReport.brandHandle,
      nextPeriodLabel,
      prevReport.periodLabel
    ),
    platformsLabel: prevReport.platformsLabel,
    objectives: prevReport.objectives.map((o, idx) => ({ ...o, id: `obj-${Date.now()}-${idx}` })),
    competitors: prevReport.competitors.map((c, idx) => ({ ...c, id: `comp-${Date.now()}-${idx}` })),
    coreMatrix: {
      followersPrev: pm.followersCurr,
      followersCurr: 0,
      followersGrowthPrev: pm.followersGrowthCurr,
      followersGrowthCurr: 0,
      impressionsPrev: pm.impressionsCurr,
      impressionsCurr: 0,
      reachPrev: pm.reachCurr,
      reachCurr: 0,
      engagementPrev: pm.engagementCurr,
      engagementCurr: 0,
      contentPostPrev: pm.contentPostCurr,
      contentPostCurr: 0,
      organicViews: 0,
      organicInteractions: 0,
      paidViews: 0,
      paidInteractions: 0,
      adSpendLabel: 'Rp 0 (100% Organik)',
    },
    instagramMetrics: prevReport.instagramMetrics.map((m, idx) => ({
      id: `ig-${Date.now()}-${idx}`,
      metric: m.metric,
      prevValue: m.currValue,
      currValue: '-',
      momNote: '-',
    })),
    tiktokMetrics: prevReport.tiktokMetrics.map((m, idx) => ({
      id: `tt-${Date.now()}-${idx}`,
      metric: m.metric,
      prevValue: m.currValue,
      currValue: '-',
      momNote: '-',
    })),
  };
}
