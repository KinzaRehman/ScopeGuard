// Granite explanations via IBM watsonx.ai, with a deterministic fallback.
// If WATSONX_API_KEY, WATSONX_URL and WATSONX_PROJECT_ID are all set, a real
// watsonx.ai Granite text-generation call is attempted (IAM token exchange,
// then /ml/v1/text/generation, model ibm/granite-3-8b-instruct). On ANY error
// or missing env, fall back gracefully to a plain-English explanation built
// from the flag's clause, line and math. Never throws, never crashes without
// a key, never logs a key.

import { env } from '../config/env.js';

const IAM_URL = 'https://iam.cloud.ibm.com/identity/token';
const MODEL_ID = 'ibm/granite-3-8b-instruct';

export function isGraniteConfigured() {
  return Boolean(env.watsonxApiKey && env.watsonxUrl && env.watsonxProjectId);
}

export function fallbackExplanation(flag) {
  const f = flag || {};
  const amount = f.amountAtRisk != null ? `$${Number(f.amountAtRisk).toLocaleString('en-US')}` : '';
  const billed = f.billedAmount != null ? `$${Number(f.billedAmount).toLocaleString('en-US')}` : '';
  const expected = f.expectedAmount != null ? `$${Number(f.expectedAmount).toLocaleString('en-US')}` : '';
  const line = f.invoiceId
    ? `On invoice ${f.invoiceId}${f.invoiceLine ? `, line ${f.invoiceLine}` : ''}, ${f.title || 'this line'} was billed at ${billed}, but the contract says ${expected} is owed.`
    : `${f.title || 'This line'} was billed at ${billed}, but the contract says ${expected} is owed.`;
  const clause = f.clauseQuote
    ? `Clause ${f.clause} says: "${f.clauseQuote}"`
    : `See Clause ${f.clause || 'in the contract'}.`;
  const math = f.math ? `The math is: ${f.math}.` : '';
  const risk = amount
    ? `That leaves ${amount} at risk.`
    : '';
  const action = f.suggestedAction
    ? `Suggested next step: ${f.suggestedAction}.`
    : '';
  return `${line} ${clause} ${math} ${risk} ${action}`.replace(/\s+/g, ' ').trim();
}

async function getIamToken(apiKey) {
  const res = await fetch(IAM_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ibm:params:oauth:grant-type:apikey',
      apikey: apiKey,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`IAM token request failed with status ${res.status}`);
  const data = await res.json();
  if (!data.access_token) throw new Error('IAM token response had no access token');
  return data.access_token;
}

async function callGranite(flag) {
  const token = await getIamToken(env.watsonxApiKey);
  const baseUrl = String(env.watsonxUrl).replace(/\/$/, '');
  const prompt = [
    'Explain this contract flag in plain English, in 3 short sentences, for a non-lawyer project manager. Do not add new facts or figures.',
    `Flag: ${flag.title || ''}`,
    `Clause ${flag.clause || ''}: ${flag.clauseQuote || ''}`,
    `Invoice: ${flag.invoiceId || ''} line ${flag.invoiceLine ?? ''}. Billed: $${flag.billedAmount ?? ''}. Expected: $${flag.expectedAmount ?? ''}. Amount at risk: $${flag.amountAtRisk ?? ''}.`,
    `Math: ${flag.math || ''}`,
    `Suggested action: ${flag.suggestedAction || ''}`,
  ].join('\n');
  const res = await fetch(`${baseUrl}/ml/v1/text/generation?version=2023-05-29`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      model_id: MODEL_ID,
      input: prompt,
      parameters: { max_new_tokens: 300, temperature: 0.2 },
      project_id: env.watsonxProjectId,
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`watsonx generation failed with status ${res.status}`);
  const data = await res.json();
  const text = data?.results?.[0]?.generated_text?.trim();
  if (!text) throw new Error('watsonx generation returned no text');
  return text;
}

export async function explainFlag(flag) {
  const fallback = fallbackExplanation(flag);
  if (!isGraniteConfigured()) {
    return { explanation: fallback, source: 'fallback', configured: false };
  }
  try {
    const explanation = await callGranite(flag);
    return { explanation, source: 'granite', configured: true };
  } catch (err) {
    console.log('Granite explanation failed, using fallback:', err.message);
    return { explanation: fallback, source: 'fallback', configured: true };
  }
}

export default { isGraniteConfigured, explainFlag, fallbackExplanation };
