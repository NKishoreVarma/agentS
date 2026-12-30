import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/auth';
import { ensureFirestoreHydrated } from '@/lib/server/store';
import { fetchCallRecordingAudio } from '@/lib/server/voice-provider';

interface CachedAudio {
  data: Buffer;
  contentType: string;
  cachedAt: number;
}

const AUDIO_CACHE_TTL_MS = 10 * 60 * 1000;
const AUDIO_CACHE_MAX = 8;
const AUDIO_CACHE_MAX_BYTES = 12 * 1024 * 1024;
const audioCache = new Map<string, CachedAudio>();

function putAudioCache(key: string, value: CachedAudio) {
  if (value.data.length > AUDIO_CACHE_MAX_BYTES) return;
  if (audioCache.size >= AUDIO_CACHE_MAX) {
    const oldestKey = audioCache.keys().next().value;
    if (oldestKey) audioCache.delete(oldestKey);
  }
  audioCache.set(key, value);
}

/**
 * Authenticated, tenant-scoped server proxy for call recordings.
 * Never exposes upstream API keys, provider domains, or interaction IDs to the browser.
 * Supports HTTP Range requests (206 Partial Content) for instant audio scrubbing.
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ callId: string }> },
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
  }

  const { callId } = await context.params;
  if (!callId || !/^[a-zA-Z0-9_-]+$/.test(callId)) {
    return NextResponse.json({ error: 'INVALID_CALL_ID' }, { status: 400 });
  }

  const db = await ensureFirestoreHydrated();

  let ownerClientId: string | null = null;
  let interactionId: string | null = null;
  let providerAppId: string | null = null;

  const callRecord = db.calls.find((c) => c.id === callId);
  if (callRecord) {
    ownerClientId = callRecord.clientId;
    interactionId = callRecord.interactionId ?? null;
    providerAppId = callRecord.providerAppId ?? null;
  }

  if (!ownerClientId || !interactionId || !providerAppId) {
    for (const camp of db.campaigns) {
      const cnt = camp.contacts.find((x) => x.callId === callId);
      if (cnt) {
        ownerClientId = ownerClientId || camp.clientId;
        interactionId = interactionId || cnt.interactionId || null;
        if (!providerAppId) {
          const topic = db.topics.find((t) => t.id === camp.topicId);
          providerAppId = cnt.providerAppId || topic?.providerAppId || null;
        }
        break;
      }
    }
  }

  if (!ownerClientId) {
    return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  }
  if (user.role !== 'admin' && ownerClientId !== user.clientId) {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }
  if (!interactionId) {
    return NextResponse.json({ error: 'RECORDING_NOT_FOUND' }, { status: 404 });
  }

  let cached = audioCache.get(callId);
  if (!cached || Date.now() - cached.cachedAt > AUDIO_CACHE_TTL_MS) {
    const fetched = await fetchCallRecordingAudio(interactionId, providerAppId || undefined);
    if (!fetched) {
      return NextResponse.json({ error: 'RECORDING_UNAVAILABLE' }, { status: 404 });
    }
    cached = {
      data: Buffer.from(fetched.data),
      contentType: fetched.contentType.split(';')[0].trim() || 'audio/wav',
      cachedAt: Date.now(),
    };
    putAudioCache(callId, cached);
  }

  const total = cached.data.length;
  const rangeHeader = req.headers.get('range');

  const baseHeaders: Record<string, string> = {
    'Content-Type': cached.contentType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
  };

  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
      if (Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start <= end && start < total) {
        const chunk = cached.data.subarray(start, end + 1);
        return new NextResponse(new Uint8Array(chunk), {
          status: 206,
          headers: {
            ...baseHeaders,
            'Content-Range': `bytes ${start}-${end}/${total}`,
            'Content-Length': String(chunk.length),
          },
        });
      }
      return new NextResponse(null, {
        status: 416,
        headers: { 'Content-Range': `bytes */${total}` },
      });
    }
  }

  return new NextResponse(new Uint8Array(cached.data), {
    status: 200,
    headers: {
      ...baseHeaders,
      'Content-Length': String(total),
    },
  });
}
