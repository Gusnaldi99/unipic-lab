import { NextRequest, NextResponse } from 'next/server';

const GEMINI_INTERACTIONS_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const CANDIDATE_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.7-flash',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
] as const;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface InteractionContentPart {
  type?: string;
  text?: string;
}

interface InteractionStep {
  type?: string;
  content?: InteractionContentPart[];
}

interface InteractionResponse {
  output_text?: string;
  steps?: InteractionStep[];
  error?: {
    message?: string;
    code?: number;
  };
}

const BEAT_SCHEMA = {
  type: 'object',
  properties: {
    duration: { type: 'string' },
    visual: { type: 'string' },
    audio: { type: 'string' },
    emotion: { type: 'string' },
  },
  required: ['duration', 'visual', 'audio', 'emotion'],
};

const SOP_SEVEN_PARTS_SCHEMA = {
  type: 'object',
  properties: {
    topicTitle: { type: 'string', description: 'Judul konten video pendek yang spesifik.' },
    pillar: {
      type: 'string',
      description:
        'Pilar konten yang paling cocok dengan isi naskah (pilih dari daftar pilar brand; wajib pilar Promosi/Sales bila isi naskah membahas harga, diskon, membership, atau penawaran).',
    },
    objective: {
      type: 'string',
      enum: ['awareness', 'engagement', 'conversion'],
      description: 'Tujuan konten utama: awareness, engagement, atau conversion (wajib conversion bila promo/harga/sales).',
    },
    keyword: { type: 'string', description: 'Keyword utama SEO Triple Mention.' },
    targetDuration: { type: 'string', description: 'Target durasi video, misal 28 detik.' },
    pacingNote: { type: 'string', description: 'Estimasi jumlah kata dan pacing kata per detik.' },
    hooks: {
      type: 'object',
      properties: {
        optionA: { type: 'string', description: 'Pilihan Hook Utama (terbaik).' },
        optionB: { type: 'string', description: 'Alternatif Hook B untuk uji A/B.' },
        optionC: { type: 'string', description: 'Alternatif Hook C sudut pandang cadangan.' },
        retentionReason: { type: 'string', description: 'Alasan psikologis retensi 3 detik awal untuk Hook A.' },
      },
      required: ['optionA', 'optionB', 'optionC', 'retentionReason'],
    },
    scriptTable: {
      type: 'object',
      properties: {
        hook: BEAT_SCHEMA,
        bridge: BEAT_SCHEMA,
        body: BEAT_SCHEMA,
        cta: BEAT_SCHEMA,
      },
      required: ['hook', 'bridge', 'body', 'cta'],
    },
    qcEvaluations: {
      type: 'array',
      description: 'Daftar evaluasi QC SOP BAB 3.3 (12 sampai 20 item).',
      items: {
        type: 'object',
        properties: {
          code: { type: 'string' },
          label: { type: 'string' },
          passed: { type: 'boolean' },
          note: { type: 'string' },
        },
        required: ['code', 'label', 'passed', 'note'],
      },
    },
    kpiRows: {
      type: 'array',
      description: '11 baris tabel pengisian KPI Sebelum Produksi format BAB 4.2.',
      items: {
        type: 'object',
        properties: {
          component: { type: 'string' },
          detail: { type: 'string' },
          note: { type: 'string' },
        },
        required: ['component', 'detail', 'note'],
      },
    },
    distributionPlan: {
      type: 'object',
      properties: {
        level1: { type: 'string' },
        level2: { type: 'string' },
        level3: { type: 'string' },
        coverThumbnailText: { type: 'string' },
        pinnedCommentText: { type: 'string' },
      },
      required: ['level1', 'level2', 'level3', 'coverThumbnailText', 'pinnedCommentText'],
    },
    captions: {
      type: 'object',
      properties: {
        optionA: { type: 'string', description: 'Caption Opsi A ringkas + 3-5 hashtag relevan.' },
        optionB: { type: 'string', description: 'Caption Opsi B storytelling/interaktif + 3-5 hashtag relevan.' },
      },
      required: ['optionA', 'optionB'],
    },
    approvalSheet: {
      type: 'object',
      properties: {
        statusSummary: { type: 'string' },
        revisionRule: { type: 'string' },
        productionNotes: {
          type: 'array',
          items: { type: 'string' },
        },
      },
      required: ['statusSummary', 'revisionRule', 'productionNotes'],
    },
  },
  required: [
    'topicTitle',
    'pillar',
    'objective',
    'keyword',
    'targetDuration',
    'pacingNote',
    'hooks',
    'scriptTable',
    'qcEvaluations',
    'kpiRows',
    'distributionPlan',
    'captions',
    'approvalSheet',
  ],
};

function extractInteractionText(data: InteractionResponse): string {
  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    return data.output_text.trim();
  }

  if (!Array.isArray(data.steps)) return '';

  const chunks: string[] = [];
  for (const step of data.steps) {
    if (step?.type === 'model_output' && Array.isArray(step.content)) {
      for (const part of step.content) {
        if (part?.type === 'text' && typeof part.text === 'string') {
          chunks.push(part.text);
        }
      }
    }
  }
  return chunks.join('\n').trim();
}

function sanitizeText(val: string): string {
  return val
    .replace(/\s*\u2014\s*/g, ': ')
    .replace(/<br\s*\/?>/gi, '\n')
    .trim();
}

function sanitizeDeep(value: unknown): unknown {
  if (typeof value === 'string') return sanitizeText(value);
  if (Array.isArray(value)) return value.map(sanitizeDeep);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = sanitizeDeep(v);
    }
    return out;
  }
  return value;
}

function tryParseJson(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    const parsed = JSON.parse(unfenced);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return sanitizeDeep(parsed) as Record<string, unknown>;
    }
  } catch {
    const firstBrace = unfenced.indexOf('{');
    const lastBrace = unfenced.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        const parsed = JSON.parse(unfenced.slice(firstBrace, lastBrace + 1));
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return sanitizeDeep(parsed) as Record<string, unknown>;
        }
      } catch {
        return null;
      }
    }
  }
  return null;
}

export async function GET() {
  return NextResponse.json({
    configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
}

export async function POST(req: NextRequest) {
  let body: { prompt?: unknown; apiKey?: unknown; structured?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: 'Format permintaan tidak valid.' },
      { status: 400 }
    );
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  const clientKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
  const wantStructured = body.structured !== false;
  const resolvedKey = clientKey || process.env.GEMINI_API_KEY?.trim() || '';

  if (!resolvedKey) {
    return NextResponse.json(
      {
        error:
          'API key Gemini belum diisi. Tempel Free Key dari Google AI Studio pada kotak kunci API, atau isi GEMINI_API_KEY di .env.local.',
      },
      { status: 400 }
    );
  }

  if (!prompt || prompt.length > 160000) {
    return NextResponse.json(
      { error: 'Prompt kosong atau melebihi batas ukuran maksimum.' },
      { status: 400 }
    );
  }

  let lastError = 'Gagal memanggil layanan Gemini API.';
  let lastStatus = 502;
  let sawRateLimit = false;
  let sawHighDemand = false;

  const callModel = async (model: string, useSchema: boolean) => {
    const payload: Record<string, unknown> = {
      model,
      input: prompt,
      store: false,
    };
    if (useSchema) {
      payload.response_format = {
        type: 'text',
        mime_type: 'application/json',
        schema: SOP_SEVEN_PARTS_SCHEMA,
      };
    }

    const res = await fetch(GEMINI_INTERACTIONS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': resolvedKey,
        'Api-Revision': '2026-05-20',
      },
      body: JSON.stringify(payload),
    });

    const data = (await res.json().catch(() => ({}))) as InteractionResponse;
    return { res, data };
  };

  // Coba urutan model dari yang terbaru/ringan; otomatis pindah saat 503 (high demand), 429, atau 404.
  for (let attempt = 0; attempt < 2; attempt++) {
    const modelsThisPass = attempt === 0 ? CANDIDATE_MODELS : (['gemini-3.5-flash-lite', 'gemini-3.8-flash'] as const);

    if (attempt > 0) {
      await sleep(1200);
    }

    for (const model of modelsThisPass) {
      try {
        let { res, data } = await callModel(model, wantStructured);

        // Jika model menolak schema JSON (400), coba sekali lagi tanpa response_format lalu parse JSON-nya.
        if (!res.ok && res.status === 400 && wantStructured) {
          const msg = data?.error?.message || '';
          if (/schema|response_format|mime_type|json/i.test(msg)) {
            ({ res, data } = await callModel(model, false));
          }
        }

        if (!res.ok) {
          const msg = data?.error?.message || `HTTP ${res.status}`;
          lastError = msg;
          lastStatus = res.status;

          if (res.status === 401 || res.status === 403 || /api key/i.test(msg)) {
            return NextResponse.json(
              { error: 'API key Gemini ditolak atau tidak aktif. Periksa kembali key dari Google AI Studio.' },
              { status: res.status }
            );
          }

          const isRetryable =
            res.status === 404 ||
            res.status === 429 ||
            res.status >= 500 ||
            /high demand|overloaded|unavailable|resource_exhausted|quota|model|not found|unsupported/i.test(msg);

          if (res.status === 429 || /quota|resource_exhausted/i.test(msg)) {
            sawRateLimit = true;
          }
          if (res.status === 503 || /high demand|overloaded|unavailable/i.test(msg)) {
            sawHighDemand = true;
          }

          if (isRetryable) {
            continue;
          }

          return NextResponse.json({ error: `Gemini API gagal: ${msg}` }, { status: res.status });
        }

        const rawText = extractInteractionText(data);
        if (!rawText) {
          lastError = 'Respons Gemini kosong.';
          continue;
        }

        const structured = wantStructured ? tryParseJson(rawText) : null;
        const cleanedText = sanitizeText(rawText);

        return NextResponse.json({
          output: cleanedText,
          structured,
          model,
        });
      } catch (err) {
        lastError = err instanceof Error ? err.message : 'Koneksi ke server Gemini terputus.';
      }
    }
  }

  if (sawHighDemand) {
    return NextResponse.json(
      {
        error:
          'Seluruh server model Gemini Flash/Lite sedang padat sementara setelah percobaan fallback otomatis. Tunggu 10-20 detik lalu coba lagi, atau klik Generate Naskah Lokal SOP.',
      },
      { status: 503 }
    );
  }

  if (sawRateLimit) {
    return NextResponse.json(
      {
        error:
          'Batas kuota menit/harian Free Tier untuk seluruh model Gemini Flash/Lite sedang penuh. Tunggu 1 menit lalu coba lagi, atau klik Generate Naskah Lokal SOP.',
      },
      { status: 429 }
    );
  }

  return NextResponse.json({ error: `Gemini API gagal: ${lastError}` }, { status: lastStatus });
}
