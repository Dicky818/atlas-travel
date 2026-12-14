import { get as idbGet, set as idbSet } from 'idb-keyval';
import {
  AtlasIndexV2Schema,
  AtlasTripBundleV2Schema,
  createEmptyTripBundleV2,
  type AtlasIndexV2,
  type AtlasTripBundleV2,
} from './schema';
import {
  migrateIndexV1ToV2,
  migrateTripBundleV1ToV2,
  type LegacyIndexV1,
  type LegacyTripBundleV1,
} from './migrateV1ToV2';

export interface AuthSession {
  mode: 'github' | 'local';
  token: string;
  owner: string;
  repo: string;
  userLogin: string;
  userName: string;
  avatarUrl: string;
}

const AUTH_KEY = 'atlas_auth_v2';
const IDB_INDEX_KEY = 'atlas_v2_index';
const IDB_TRIP_PREFIX = 'atlas_v2_trip_';
const GITHUB_API = 'https://api.github.com';

const shaCache = new Map<string, string>();
const writeChains = new Map<string, Promise<void>>();

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function base64ToUtf8(b64: string): string {
  const binary = atob(b64.replace(/\s+/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function loadAuthSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    return parsed && parsed.mode ? parsed : null;
  } catch {
    return null;
  }
}

export function saveAuthSession(session: AuthSession | null): void {
  try {
    if (session) localStorage.setItem(AUTH_KEY, JSON.stringify(session));
    else localStorage.removeItem(AUTH_KEY);
  } catch {
    // ignore storage errors
  }
}

async function ghFetch(path: string, token: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${GITHUB_API}${path}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers || {}),
    },
  });
}

export async function verifyAndConnectGitHub(tokenInput: string, repoInput: string): Promise<AuthSession> {
  const token = tokenInput.trim();
  if (!token) throw new Error('請輸入 GitHub Personal Access Token');

  const userRes = await ghFetch('/user', token);
  if (!userRes.ok) {
    throw new Error(userRes.status === 401 ? 'GitHub Token 無效或已過期' : `無法驗證 GitHub 帳號 (${userRes.status})`);
  }
  const ghUser = (await userRes.json()) as { login: string; name?: string; avatar_url?: string };

  const cleaned = (repoInput.trim() || 'trip-webapp-data')
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  const parts = cleaned.split('/').filter(Boolean);
  const owner = parts.length >= 2 ? parts[0] : ghUser.login;
  const repo = parts.length >= 2 ? parts[1] : parts[0] || 'trip-webapp-data';

  const repoRes = await ghFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, token);
  if (repoRes.status === 404 && owner.toLowerCase() === ghUser.login.toLowerCase()) {
    const createRes = await ghFetch('/user/repos', token, {
      method: 'POST',
      body: JSON.stringify({
        name: repo,
        private: true,
        auto_init: true,
        description: 'Atlas Travel private data repository',
      }),
    });
    if (!createRes.ok) throw new Error(`無法自動建立私有儲存庫 ${owner}/${repo}`);
  } else if (!repoRes.ok) {
    throw new Error(`無法存取儲存庫 ${owner}/${repo} (${repoRes.status})`);
  }

  const session: AuthSession = {
    mode: 'github',
    token,
    owner,
    repo,
    userLogin: ghUser.login,
    userName: ghUser.name || ghUser.login,
    avatarUrl: ghUser.avatar_url || '',
  };
  saveAuthSession(session);
  shaCache.clear();
  return session;
}

async function getRemoteFile(
  session: AuthSession,
  filePath: string,
): Promise<{ content: string; sha: string } | null> {
  const res = await ghFetch(
    `/repos/${encodeURIComponent(session.owner)}/${encodeURIComponent(session.repo)}/contents/${filePath}`,
    session.token,
  );
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`讀取 ${filePath} 失敗 (${res.status})`);
  const data = (await res.json()) as { content?: string; sha: string };
  shaCache.set(filePath, data.sha);
  return { content: data.content ? base64ToUtf8(data.content) : '', sha: data.sha };
}

async function putRemoteFile(
  session: AuthSession,
  filePath: string,
  content: string,
  message: string,
): Promise<void> {
  const attempt = async (sha?: string) =>
    ghFetch(
      `/repos/${encodeURIComponent(session.owner)}/${encodeURIComponent(session.repo)}/contents/${filePath}`,
      session.token,
      {
        method: 'PUT',
        body: JSON.stringify({
          message,
          content: utf8ToBase64(content),
          ...(sha ? { sha } : {}),
        }),
      },
    );

  let sha = shaCache.get(filePath);
  if (!sha) {
    const existing = await getRemoteFile(session, filePath).catch(() => null);
    sha = existing?.sha;
  }

  let res = await attempt(sha);
  if (res.status === 409 || res.status === 422) {
    const latest = await getRemoteFile(session, filePath).catch(() => null);
    res = await attempt(latest?.sha);
  }
  if (!res.ok) throw new Error(`寫入 ${filePath} 失敗 (${res.status})`);
  const saved = (await res.json()) as { content?: { sha?: string } };
  if (saved?.content?.sha) shaCache.set(filePath, saved.content.sha);
}

function enqueueRemoteWrite(
  session: AuthSession,
  filePath: string,
  content: string,
  message: string,
): Promise<void> {
  if (session.mode !== 'github') return Promise.resolve();
  const prev = writeChains.get(filePath) || Promise.resolve();
  const next = prev.catch(() => {}).then(() => putRemoteFile(session, filePath, content, message));
  writeChains.set(filePath, next);
  return next;
}

export async function readLocalIndexV2(): Promise<AtlasIndexV2 | null> {
  try {
    const raw = await idbGet<unknown>(IDB_INDEX_KEY);
    if (!raw) return null;
    const parsed = AtlasIndexV2Schema.safeParse(raw);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function writeIndexV2(
  session: AuthSession,
  index: AtlasIndexV2,
  message = 'chore(atlas-v2): update index',
): Promise<void> {
  await idbSet(IDB_INDEX_KEY, index);
  await enqueueRemoteWrite(session, 'atlas-v2/index.json', JSON.stringify(index, null, 2), message);
}

export async function readLocalTripV2(tripId: string): Promise<AtlasTripBundleV2 | null> {
  try {
    const raw = await idbGet<unknown>(`${IDB_TRIP_PREFIX}${tripId}`);
    if (!raw) return null;
    const parsed = AtlasTripBundleV2Schema.safeParse(raw);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function writeTripV2(
  session: AuthSession,
  bundle: AtlasTripBundleV2,
  message?: string,
): Promise<void> {
  await idbSet(`${IDB_TRIP_PREFIX}${bundle.tripId}`, bundle);
  await enqueueRemoteWrite(
    session,
    `atlas-v2/trips/${bundle.tripId}.json`,
    JSON.stringify(bundle, null, 2),
    message || `chore(atlas-v2): update trip ${bundle.tripId.slice(0, 8)}`,
  );
}

/**
 * Loads Atlas v2 index from GitHub. If `atlas-v2/index.json` does not exist yet
 * while legacy `index.json` exists, performs an automatic lossless v1 -> v2 migration
 * AND creates an immutable `backups/v1-YYYYMMDD/` snapshot without touching v1 files.
 */
export async function syncOrMigrateIndex(
  session: AuthSession,
): Promise<{ index: AtlasIndexV2; migratedCount: number }> {
  if (session.mode === 'local') {
    const local = await readLocalIndexV2();
    if (local) return { index: local, migratedCount: 0 };
    const fresh: AtlasIndexV2 = { schemaVersion: 2, profileName: session.userName || '旅人', trips: [] };
    await idbSet(IDB_INDEX_KEY, fresh);
    return { index: fresh, migratedCount: 0 };
  }

  // 1. Try existing atlas-v2/index.json
  const v2File = await getRemoteFile(session, 'atlas-v2/index.json');
  if (v2File && v2File.content) {
    const parsed = AtlasIndexV2Schema.safeParse(JSON.parse(v2File.content));
    if (parsed.success) {
      await idbSet(IDB_INDEX_KEY, parsed.data);
      return { index: parsed.data, migratedCount: 0 };
    }
  }

  // 2. Check legacy v1 index.json -> snapshot + lossless migrate!
  const v1IndexFile = await getRemoteFile(session, 'index.json');
  if (v1IndexFile && v1IndexFile.content) {
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const backupDir = `backups/v1-${today}`;
    await putRemoteFile(
      session,
      `${backupDir}/index.json`,
      v1IndexFile.content,
      `chore(backup): immutable v1 index snapshot before Atlas v2 migration`,
    ).catch(() => {});

    const v1Index = JSON.parse(v1IndexFile.content) as LegacyIndexV1;
    const v2Index = migrateIndexV1ToV2(v1Index);

    let migratedCount = 0;
    for (const trip of v2Index.trips) {
      const v1TripFile = await getRemoteFile(session, `trips/${trip.id}.json`).catch(() => null);
      if (v1TripFile && v1TripFile.content) {
        await putRemoteFile(
          session,
          `${backupDir}/trips/${trip.id}.json`,
          v1TripFile.content,
          `chore(backup): immutable v1 snapshot for trip ${trip.id.slice(0, 8)}`,
        ).catch(() => {});

        const v1Bundle = JSON.parse(v1TripFile.content) as LegacyTripBundleV1;
        const v2Bundle = migrateTripBundleV1ToV2({ ...v1Bundle, tripId: trip.id });
        await idbSet(`${IDB_TRIP_PREFIX}${trip.id}`, v2Bundle);
        await putRemoteFile(
          session,
          `atlas-v2/trips/${trip.id}.json`,
          JSON.stringify(v2Bundle, null, 2),
          `feat(atlas-v2): migrate trip "${trip.name}" from v1`,
        );
        migratedCount++;
      }
    }

    await idbSet(IDB_INDEX_KEY, v2Index);
    await putRemoteFile(
      session,
      'atlas-v2/index.json',
      JSON.stringify(v2Index, null, 2),
      `feat(atlas-v2): initialize v2 index migrated from ${migratedCount} v1 trips`,
    );
    return { index: v2Index, migratedCount };
  }

  // 3. Brand new empty repo
  const fresh: AtlasIndexV2 = {
    schemaVersion: 2,
    profileName: session.userName || '旅人',
    trips: [],
  };
  await writeIndexV2(session, fresh, 'feat(atlas-v2): initialize empty index');
  return { index: fresh, migratedCount: 0 };
}

export async function syncTripBundle(session: AuthSession, tripId: string): Promise<AtlasTripBundleV2> {
  const local = await readLocalTripV2(tripId);
  if (session.mode === 'local') {
    return local || createEmptyTripBundleV2(tripId);
  }

  try {
    const remote = await getRemoteFile(session, `atlas-v2/trips/${tripId}.json`);
    if (remote && remote.content) {
      const parsed = AtlasTripBundleV2Schema.safeParse(JSON.parse(remote.content));
      if (parsed.success) {
        await idbSet(`${IDB_TRIP_PREFIX}${tripId}`, parsed.data);
        return parsed.data;
      }
    }
    // Fallback: migrate single v1 trip on demand if missed
    const v1Remote = await getRemoteFile(session, `trips/${tripId}.json`);
    if (v1Remote && v1Remote.content) {
      const v1Bundle = JSON.parse(v1Remote.content) as LegacyTripBundleV1;
      const v2Bundle = migrateTripBundleV1ToV2({ ...v1Bundle, tripId });
      await writeTripV2(session, v2Bundle, `feat(atlas-v2): migrate trip ${tripId.slice(0, 8)} on demand`);
      return v2Bundle;
    }
  } catch (e) {
    console.warn('Fallback to IndexedDB cache for trip', tripId, e);
  }

  return local || createEmptyTripBundleV2(tripId);
}
