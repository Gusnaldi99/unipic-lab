import { NextRequest, NextResponse } from 'next/server';

const GEMINI_INTERACTIONS_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const CANDIDATE_MODELS = ['gemini-3.5-flash', 'gemini-3.5-flash-lite'] as const;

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

export async function GET() {
  return NextResponse.json({
    configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
}

export async function POST(req: NextRequest) {
  let body: { prompt?: unknown; apiKey?: unknown };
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

  for (const model of CANDIDATE_MODELS) {
    try {
      const res = await fetch(GEMINI_INTERACTIONS_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': resolvedKey,
          'Api-Revision': '2026-05-20',
        },
        body: JSON.stringify({
          model,
          input: prompt,
          store: false,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as InteractionResponse;

      if (!res.ok) {
        const msg = data?.error?.message || `HTTP ${res.status}`;
        lastError = msg;
        // Fallback ke model berikutnya hanya jika model tidak ditemukan atau belum tersedia pada tier key tersebut.
        if (res.status === 404 || /model|not found|unsupported/i.test(msg)) {
          continue;
        }
        if (res.status === 401 || res.status === 403 || /api key/i.test(msg)) {
          return NextResponse.json(
            { error: 'API key Gemini ditolak atau tidak aktif. Periksa kembali key dari Google AI Studio.' },
            { status: res.status }
          );
        }
        if (res.status === 429) {
          return NextResponse.json(
            { error: 'Batas kuota menit/harian Free Tier Gemini sedang penuh. Tunggu sebentar atau gunakan Output Lokal SOP yang sudah tampil.' },
            { status: 429 }
          );
        }
        return NextResponse.json({ error: `Gemini API gagal: ${msg}` }, { status: res.status });
      }

      const rawText = extractInteractionText(data);
      if (!rawText) {
        lastError = 'Respons Gemini kosong.';
        continue;
      }

      // Bersihkan em dash agar selaras dengan standar SOP v2.0 dan aturan copywriting.
      const cleanedText = rawText.replace(/\s*\u2014\s*/g, ': ');

      return NextResponse.json({
        output: cleanedText,
        model,
      });
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Koneksi ke server Gemini terputus.';
    }
  }

  return NextResponse.json({ error: lastError }, { status: 502 });
}
