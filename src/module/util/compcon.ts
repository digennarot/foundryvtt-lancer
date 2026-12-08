import type { PackedPilotData } from "./unpacking/packed-types";

const CC_API_KEY = "fcFvjjrnQy2hypelJQi4X9dRI55r5KuI4bC07Maf";
const CC_API_URI = "https://api.compcon.app";
const CC_BUCKET_URI = "https://ds69h3g1zxwgy.cloudfront.net";

/** fetch + JSON, failing loudly on an HTTP error instead of parsing an error page */
async function fetchJson(url: string, init?: RequestInit): Promise<any> {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`Comp/Con request failed (${res.status}): ${url}`);
  return res.json();
}

export async function fetchV2PilotViaShareCode(sharecode: string): Promise<PackedPilotData> {
  const shareObj = await fetchJson(`${CC_API_URI}/share?code=${encodeURIComponent(sharecode)}`, {
    headers: { "x-api-key": CC_API_KEY },
  });
  if (!shareObj?.presigned) throw new Error(`Comp/Con share code ${sharecode} not found`);
  return fetchJson(shareObj.presigned);
}

/**
 * Fetches multiple pilot share codes from CCv3 at once.
 * @param sharecodes
 */
export async function fetchV3PilotViaShareCodes(sharecodes: string[]): Promise<PackedPilotData[]> {
  const sourceObjs: { uri: string }[] = await fetchJson(
    `${CC_API_URI}/v3/code?codes=${encodeURIComponent(JSON.stringify(sharecodes))}&scope=items`,
    { headers: { "x-api-key": CC_API_KEY } }
  );
  return Promise.all(sourceObjs.map(o => fetchJson(`${CC_BUCKET_URI}/${o.uri}`)));
}

/**
 * Wrapper for `fetchV3PilotViaShareCodes`
 * @param sharecode
 */
export async function fetchV3PilotViaShareCode(sharecode: string): Promise<PackedPilotData> {
  const [pilot] = await fetchV3PilotViaShareCodes([sharecode]);
  if (!pilot) throw new Error(`Comp/Con share code ${sharecode} not found`);
  return pilot;
}
