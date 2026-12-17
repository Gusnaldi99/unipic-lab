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

interface UploadedAttachment {
  name: string;
  kind: 'image' | 'pdf' | 'text';
  mimeType: string;
  data: string;
}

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

const CLIENT_REPORT_SCHEMA = {
  type: 'object',
  properties: {
    objectives: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          platformFocus: { type: 'string' },
          description: { type: 'string' },
        },
        required: ['title', 'platformFocus', 'description'],
      },
    },
    kpis: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          objective: { type: 'string' },
          kpi: { type: 'string' },
          target: { type: 'string' },
          actual: { type: 'string' },
          status: { type: 'string', enum: ['Melampaui', 'Tercapai', 'Perlu Perbaikan'] },
        },
        required: ['objective', 'kpi', 'target', 'actual', 'status'],
      },
    },
    executiveIntro: { type: 'string' },
    coreMatrix: {
      type: 'object',
      properties: {
        followersPrev: { type: 'number' },
        followersCurr: { type: 'number' },
        followersGrowthPrev: { type: 'number' },
        followersGrowthCurr: { type: 'number' },
        impressionsPrev: { type: 'number' },
        impressionsCurr: { type: 'number' },
        reachPrev: { type: 'number' },
        reachCurr: { type: 'number' },
        engagementPrev: { type: 'number' },
        engagementCurr: { type: 'number' },
        contentPostPrev: { type: 'number' },
        contentPostCurr: { type: 'number' },
        organicViews: { type: 'number' },
        organicInteractions: { type: 'number' },
        paidViews: { type: 'number' },
        paidInteractions: { type: 'number' },
        adSpendLabel: { type: 'string' },
      },
      required: [
        'followersPrev',
        'followersCurr',
        'followersGrowthPrev',
        'followersGrowthCurr',
        'impressionsPrev',
        'impressionsCurr',
        'reachPrev',
        'reachCurr',
        'engagementPrev',
        'engagementCurr',
        'contentPostPrev',
        'contentPostCurr',
        'organicViews',
        'organicInteractions',
        'paidViews',
        'paidInteractions',
        'adSpendLabel',
      ],
    },
    executiveHighlights: { type: 'array', items: { type: 'string' } },
    oeiaObservation: { type: 'string' },
    oeiaEvidence: { type: 'string' },
    oeiaInterpretation: { type: 'string' },
    oeiaAction: { type: 'string' },
    whatWentWell: { type: 'array', items: { type: 'string' } },
    needToImprove: { type: 'array', items: { type: 'string' } },
    needToChangeOrStop: { type: 'array', items: { type: 'string' } },
    instagramMetrics: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          metric: { type: 'string' },
          prevValue: { type: 'string' },
          currValue: { type: 'string' },
          momNote: { type: 'string' },
        },
        required: ['metric', 'prevValue', 'currValue', 'momNote'],
      },
    },
    instagramInsight: { type: 'string' },
    tiktokMetrics: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          metric: { type: 'string' },
          prevValue: { type: 'string' },
          currValue: { type: 'string' },
          momNote: { type: 'string' },
        },
        required: ['metric', 'prevValue', 'currValue', 'momNote'],
      },
    },
    tiktokInsight: { type: 'string' },
    detailedContents: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          date: { type: 'string' },
          platform: { type: 'string' },
          title: { type: 'string' },
          format: { type: 'string' },
          impressions: { type: 'string' },
          reach: { type: 'string' },
          engagement: { type: 'string' },
          er: { type: 'string' },
        },
        required: ['date', 'platform', 'title', 'format', 'impressions', 'reach', 'engagement', 'er'],
      },
    },
    bestAndLeastContent: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          tier: { type: 'string', enum: ['TOP', 'BOTTOM'] },
          label: { type: 'string' },
          title: { type: 'string' },
          platformMetrics: { type: 'string' },
          analysis: { type: 'string' },
        },
        required: ['tier', 'label', 'title', 'platformMetrics', 'analysis'],
      },
    },
    audienceDemographics: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          dimension: { type: 'string' },
          instagram: { type: 'string' },
          tiktok: { type: 'string' },
        },
        required: ['dimension', 'instagram', 'tiktok'],
      },
    },
    audienceResponsesSummary: { type: 'string' },
    competitorOverviewIntro: { type: 'string' },
    competitors: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          handle: { type: 'string' },
          followers: { type: 'string' },
          postsPerMonth: { type: 'string' },
          avgErOrViews: { type: 'string' },
          dominantFormat: { type: 'string' },
          notes: { type: 'string' },
        },
        required: ['name', 'handle', 'followers', 'postsPerMonth', 'avgErOrViews', 'dominantFormat', 'notes'],
      },
    },
    competitorWentGood: { type: 'array', items: { type: 'string' } },
    competitorWentBad: { type: 'array', items: { type: 'string' } },
    recommendations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          what: { type: 'string' },
          why: { type: 'string' },
          how: { type: 'string' },
          successKpi: { type: 'string' },
        },
        required: ['what', 'why', 'how', 'successKpi'],
      },
    },
    nextMonthActionPlan: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          week: { type: 'string' },
          activity: { type: 'string' },
          platformSchedule: { type: 'string' },
          expectedOutput: { type: 'string' },
        },
        required: ['week', 'activity', 'platformSchedule', 'expectedOutput'],
      },
    },
    closingSummary: { type: 'string' },
    pillarBreakdown: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          pillar: { type: 'string' },
          sharePercent: { type: 'string' },
          strategicRole: { type: 'string' },
        },
        required: ['pillar', 'sharePercent', 'strategicRole'],
      },
    },
    appendixMethodology: { type: 'string' },
    appendixExtraNotes: { type: 'string' },
  },
  required: [
    'objectives',
    'kpis',
    'executiveIntro',
    'coreMatrix',
    'executiveHighlights',
    'oeiaObservation',
    'oeiaEvidence',
    'oeiaInterpretation',
    'oeiaAction',
    'whatWentWell',
    'needToImprove',
    'needToChangeOrStop',
    'instagramMetrics',
    'instagramInsight',
    'tiktokMetrics',
    'tiktokInsight',
    'detailedContents',
    'bestAndLeastContent',
    'audienceDemographics',
    'audienceResponsesSummary',
    'competitorOverviewIntro',
    'competitors',
    'competitorWentGood',
    'competitorWentBad',
    'recommendations',
    'nextMonthActionPlan',
    'closingSummary',
    'pillarBreakdown',
    'appendixMethodology',
    'appendixExtraNotes',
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
  const unfenced = raw
    .trim()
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

export async function POST(req: NextRequest) {
  let body: { prompt?: unknown; attachments?: unknown; apiKey?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Format permintaan tidak valid.' }, { status: 400 });
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  const clientKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
  const resolvedKey = clientKey || process.env.GEMINI_API_KEY?.trim() || '';

  if (!resolvedKey) {
    return NextResponse.json(
      {
        error:
          'API key Gemini belum diisi. Tempel Free Key gratis dari Google AI Studio di panel Kunci API, atau set GEMINI_API_KEY di .env.local.',
      },
      { status: 400 }
    );
  }

  if (!prompt) {
    return NextResponse.json({ error: 'Prompt laporan tidak boleh kosong.' }, { status: 400 });
  }

  const rawAttachments = Array.isArray(body.attachments) ? (body.attachments as UploadedAttachment[]) : [];
  const safeAttachments = rawAttachments.slice(0, 10);

  // Rakit input multimodal Interactions API (text + image + document PDF)
  const textBlocks: string[] = [prompt];
  const mediaParts: Array<Record<string, string>> = [];

  for (const att of safeAttachments) {
    if (!att || typeof att.data !== 'string' || !att.data.trim()) continue;
    if (att.kind === 'text') {
      textBlocks.push(`\n--- LAMPIRAN DATA TEKS / CSV (${att.name}) ---\n${att.data.slice(0, 32000)}`);
    } else if (att.kind === 'image') {
      mediaParts.push({
        type: 'image',
        mime_type: att.mimeType || 'image/jpeg',
        data: att.data,
      });
    } else if (att.kind === 'pdf') {
      mediaParts.push({
        type: 'document',
        mime_type: 'application/pdf',
        data: att.data,
      });
    }
  }

  const combinedText = textBlocks.join('\n');
  const interactionInput: string | Array<Record<string, string>> =
    mediaParts.length > 0
      ? [{ type: 'text', text: combinedText }, ...mediaParts]
      : combinedText;

  let lastError = 'Gagal memanggil Gemini API.';
  let lastStatus = 502;
  let sawHighDemand = false;
  let sawRateLimit = false;

  const callModel = async (model: string, useSchema: boolean) => {
    const payload: Record<string, unknown> = {
      model,
      input: interactionInput,
      store: false,
    };
    if (useSchema) {
      payload.response_format = {
        type: 'text',
        mime_type: 'application/json',
        schema: CLIENT_REPORT_SCHEMA,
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

  for (let attempt = 0; attempt < 2; attempt++) {
    const modelsThisPass =
      attempt === 0 ? CANDIDATE_MODELS : (['gemini-3.5-flash-lite', 'gemini-3.8-flash'] as const);
    if (attempt > 0) await sleep(1200);

    for (const model of modelsThisPass) {
      try {
        let { res, data } = await callModel(model, true);

        if (!res.ok && res.status === 400) {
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
            /high demand|overloaded|temporarily|rate limit|quota|unavailable/i.test(msg);

          if (res.status === 429 || /rate limit|quota/i.test(msg)) sawRateLimit = true;
          if (res.status === 503 || /high demand|overloaded/i.test(msg)) sawHighDemand = true;
          if (isRetryable) continue;

          return NextResponse.json({ error: `Gemini API gagal: ${msg}` }, { status: res.status });
        }

        const rawText = extractInteractionText(data);
        const parsed = tryParseJson(rawText);
        if (parsed) {
          return NextResponse.json({
            reportData: parsed,
            model,
          });
        }
        lastError = 'Model mengembalikan format yang bukan JSON laporan lengkap.';
      } catch (err) {
        lastError = err instanceof Error ? err.message : 'Kesalahan jaringan saat menghubungi Gemini API.';
      }
    }
  }

  const friendlyError = sawHighDemand
    ? 'Server Gemini sedang padat (high demand) di seluruh model cadangan. Tunggu 10-20 detik lalu coba klik lagi.'
    : sawRateLimit
      ? 'Batas permintaan gratis per menit (RPM) Gemini Free Key sedang penuh. Tunggu 30-60 detik lalu coba lagi.'
      : `Gagal membuat laporan otomatis via Gemini API: ${lastError}`;

  return NextResponse.json({ error: friendlyError }, { status: lastStatus });
}
