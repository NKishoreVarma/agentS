import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/auth';
import { generateId, recordErrorLog } from '@/lib/server/store';
import { getFirestoreAdmin } from '@/lib/firebase/admin';
import {
  normalizeIndianPhone,
  type CallLanguage,
  type DemoCallRecord,
} from '@/types/domain';

/**
 * Admin-only instant demo call dispatcher.
 * Compiles topic name + ordered speaking steps and places a real outbound call
 * using server-only voice credentials without ever exposing provider details.
 */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const topicName = String(body.topicName ?? '').trim();
    const businessName = String(body.businessName ?? '').trim() || 'Scale Agent';
    const prospectName = String(body.prospectName ?? '').trim() || 'Sir/Madam';
    const normalizedPhone = normalizeIndianPhone(String(body.phone ?? ''));
    const language = (String(body.language ?? 'te') as CallLanguage) || 'te';
    const steps: string[] = (Array.isArray(body.steps) ? (body.steps as unknown[]) : [])
      .map((s) => String(s ?? '').trim())
      .filter(Boolean);

    if (!topicName || steps.length === 0) {
      return NextResponse.json(
        { error: 'Enter a topic name and at least one speaking step.' },
        { status: 400 },
      );
    }
    if (!normalizedPhone) {
      return NextResponse.json(
        { error: 'Enter a valid 10-digit Indian mobile number.' },
        { status: 400 },
      );
    }

    const mode = process.env.VOICE_PROVIDER_MODE === 'live' ? 'live' : 'simulated';
    const callRecordId = generateId('dcall');
    const now = new Date().toISOString();

    const formattedSteps = steps.map((s, idx) => `${idx + 1}. ${s}`).join('\n');
    let attemptId: string | null = null;
    let status: DemoCallRecord['status'] = 'initiated';
    let errorMessage: string | null = null;
    let sentDynamicVars = false;

    if (mode === 'simulated') {
      attemptId = `sim_${callRecordId}`;
    } else {
      const apiKey = process.env.VOICE_PROVIDER_API_KEY;
      const baseUrl = process.env.VOICE_PROVIDER_BASE_URL?.replace(/\/$/, '');
      const orgId = process.env.VOICE_PROVIDER_ORG_ID;
      const workspaceId = process.env.VOICE_PROVIDER_WORKSPACE_ID;
      const appId = process.env.VOICE_PROVIDER_APP_ID;
      const appVersion = Number(process.env.VOICE_PROVIDER_APP_VERSION || 2);
      const connectionId = process.env.VOICE_PROVIDER_CONNECTION_ID;
      const fromNumber = process.env.VOICE_PROVIDER_FROM_NUMBER;

      if (!apiKey || !baseUrl || !orgId || !workspaceId || !appId || !connectionId || !fromNumber) {
        return NextResponse.json(
          { error: 'Voice calling environment variables are incomplete on the server.' },
          { status: 500 },
        );
      }

      const endpoint = `${baseUrl}/api/outbounds/v1/orgs/${encodeURIComponent(orgId)}/workspaces/${encodeURIComponent(workspaceId)}/outbounds`;

      const allowedVars = (process.env.VOICE_PROVIDER_AGENT_VARS || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const candidateVars: Record<string, string> = {
        topic_name: topicName,
        speaking_steps: formattedSteps,
        client_name: businessName,
        business_name: businessName,
        prospect_name: prospectName,
        name: prospectName,
        language,
        call_summary: `Call ${prospectName} from ${businessName} about ${topicName}. Steps:\n${formattedSteps}`,
      };

      const agentVariables: Record<string, string> = {};
      for (const k of allowedVars) {
        if (candidateVars[k] !== undefined) agentVariables[k] = candidateVars[k];
      }
      sentDynamicVars = Object.keys(agentVariables).length > 0;

      const payload: Record<string, unknown> = {
        app_config: {
          app_id: appId,
          app_version: appVersion,
          app_type: 'agent',
          connection_config: {
            connection_id: connectionId,
            agent_phone_number: fromNumber,
          },
          ...(sentDynamicVars ? { agent_variables: agentVariables } : {}),
        },
        user_config: {
          user_phone_number: `+91${normalizedPhone}`,
        },
      };

      const webhookBase = process.env.APP_BASE_URL?.replace(/\/$/, '');
      if (webhookBase && webhookBase.startsWith('https://')) {
        payload.webhook_config = { url: `${webhookBase}/api/webhooks/voice-result` };
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': apiKey,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const text = (await res.text()).slice(0, 500).replace(/\s+/g, ' ').trim();
        status = 'failed';
        errorMessage = `Demo dispatch failed (${res.status})${text ? ` — ${text}` : ''}`;
        recordErrorLog({
          source: 'provider',
          code: 'DEMO_CALL_FAILED',
          message: errorMessage,
        });
      } else {
        const data = await res.json();
        attemptId = String(data.attempt_id || data.id || callRecordId);
      }
    }

    const callRecord: DemoCallRecord = {
      id: callRecordId,
      topicId: typeof body.topicId === 'string' ? body.topicId : null,
      topicName,
      businessName,
      prospectName,
      phone: normalizedPhone,
      language,
      steps,
      status,
      attemptId,
      errorMessage,
      createdAt: now,
    };

    const fsDb = getFirestoreAdmin();
    if (fsDb) {
      await fsDb.collection('demo_calls').doc(callRecord.id).set(callRecord);
    }

    if (status === 'failed') {
      return NextResponse.json({ error: errorMessage, call: callRecord }, { status: 502 });
    }

    return NextResponse.json({
      call: callRecord,
      dynamicVarsSent: sentDynamicVars,
      mode,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'SERVER_ERROR' },
      { status: 500 },
    );
  }
}
