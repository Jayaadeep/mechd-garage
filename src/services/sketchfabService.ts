/**
 * Official Sketchfab Data API v3 + Download API client.
 * Legal / Attribution Compliance:
 *  - Only uses official Data + Download APIs (no scraping, no repo bundling).
 *  - Default filter: downloadable=true & licenses=cc0,by,by-sa (excludes NC licenses).
 *  - CC-BY-ND is marked viewOnly = true (no recolor/edit in Studio).
 *  - End-user authenticates directly via Sketchfab OAuth2 or personal Sketchfab API token.
 */

import { BRAND } from '../brand';
import { cacheSketchfabBinary, getStoredModelRecord } from './localModelStore';

const SKETCHFAB_TOKEN_KEY = BRAND.storageKeys.sketchfabToken;
const SKETCHFAB_AUTH_TYPE_KEY = BRAND.storageKeys.sketchfabAuthType;

export type SketchfabAuthKind = 'token' | 'bearer';

export interface SketchfabModelItem {
  uid: string;
  name: string;
  faceCount: number;
  vertexCount: number;
  thumbnailUrl: string;
  viewerUrl: string;
  embedUrl: string;
  authorName: string;
  authorUrl: string;
  licenseSlug: string;
  licenseLabel: string;
  licenseUrl: string;
  viewOnly: boolean;
  isDownloadable: boolean;
  publishedAt?: string;
}

export interface SketchfabAuthState {
  connected: boolean;
  kind: SketchfabAuthKind;
  maskedToken: string;
  oauthConfigured: boolean;
}

const ALLOWED_LICENSE_SLUGS = new Set(['cc0', 'by', 'by-sa', 'by-nd', 'nd']);

function normalizeLicense(rawLicense: unknown): {
  slug: string;
  label: string;
  url: string;
  excludedNc: boolean;
  viewOnly: boolean;
} {
  const lic = (rawLicense ?? {}) as { slug?: string; label?: string; fullName?: string; url?: string };
  const slug = (lic.slug ?? 'by').toLowerCase();
  const excludedNc = slug.includes('nc');
  const viewOnly = slug === 'nd' || slug === 'by-nd';
  const label =
    lic.label ??
    lic.fullName ??
    (slug === 'cc0'
      ? 'CC0 Public Domain'
      : slug === 'by'
        ? 'CC BY 4.0'
        : slug === 'by-sa'
          ? 'CC BY-SA 4.0'
          : slug.includes('nd')
            ? 'CC BY-ND 4.0'
            : `License: ${slug.toUpperCase()}`);
  const url = lic.url ?? 'https://creativecommons.org/licenses/';
  return { slug, label, url, excludedNc, viewOnly };
}

export function getSketchfabClientId(): string {
  return (import.meta.env.VITE_SKETCHFAB_CLIENT_ID as string | undefined)?.trim() ?? '';
}

export function getSketchfabAuthState(): SketchfabAuthState {
  const token = localStorage.getItem(SKETCHFAB_TOKEN_KEY) ?? '';
  const kind = (localStorage.getItem(SKETCHFAB_AUTH_TYPE_KEY) as SketchfabAuthKind | null) ?? 'token';
  const maskedToken = token.length > 8 ? `${token.slice(0, 4)}…${token.slice(-4)}` : token ? '••••' : '';
  return {
    connected: Boolean(token),
    kind,
    maskedToken,
    oauthConfigured: Boolean(getSketchfabClientId()),
  };
}

export function setSketchfabCredentials(token: string, kind: SketchfabAuthKind = 'token'): void {
  const trimmed = token.trim();
  if (!trimmed) {
    clearSketchfabCredentials();
    return;
  }
  localStorage.setItem(SKETCHFAB_TOKEN_KEY, trimmed);
  localStorage.setItem(SKETCHFAB_AUTH_TYPE_KEY, kind);
}

export function clearSketchfabCredentials(): void {
  localStorage.removeItem(SKETCHFAB_TOKEN_KEY);
  localStorage.removeItem(SKETCHFAB_AUTH_TYPE_KEY);
}

export function getSketchfabOAuthUrl(): string | null {
  const clientId = getSketchfabClientId();
  if (!clientId) return null;
  const redirect = `${window.location.origin}/catalog/models`;
  return `https://sketchfab.com/oauth2/authorize/?response_type=token&client_id=${encodeURIComponent(
    clientId
  )}&redirect_uri=${encodeURIComponent(redirect)}`;
}

/**
 * Checks URL hash for OAuth implicit token return (`#access_token=...`) and stores it locally.
 */
export function consumeSketchfabOAuthHash(): boolean {
  if (!window.location.hash.includes('access_token=')) return false;
  const params = new URLSearchParams(window.location.hash.slice(1));
  const accessToken = params.get('access_token');
  if (!accessToken) return false;
  setSketchfabCredentials(accessToken, 'bearer');
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
  return true;
}

export async function searchSketchfabModels(
  query: string,
  options?: { count?: number; includeNd?: boolean }
): Promise<SketchfabModelItem[]> {
  const q = query.trim();
  if (!q) return [];
  const licenses = options?.includeNd ? 'cc0,by,by-sa,by-nd' : 'cc0,by,by-sa';
  const count = options?.count ?? 12;
  const url = `https://api.sketchfab.com/v3/search?type=models&q=${encodeURIComponent(
    q
  )}&downloadable=true&licenses=${licenses}&sort_by=-likeCount&count=${count}`;

  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Sketchfab search failed (${res.status})`);
  }
  const json = (await res.json()) as {
    results?: Array<{
      uid: string;
      name: string;
      faceCount?: number;
      vertexCount?: number;
      isDownloadable?: boolean;
      viewerUrl?: string;
      publishedAt?: string;
      license?: { slug?: string; label?: string; fullName?: string; url?: string };
      user?: { displayName?: string; profileUrl?: string; username?: string };
      thumbnails?: { images?: Array<{ url: string; width: number; height: number }> };
    }>;
  };

  const out: SketchfabModelItem[] = [];
  for (const m of json.results ?? []) {
    if (!m.uid) continue;
    const lic = normalizeLicense(m.license);
    if (lic.excludedNc) continue;
    if (m.license?.slug && !ALLOWED_LICENSE_SLUGS.has(lic.slug) && lic.slug.includes('nc')) continue;

    const thumbs = [...(m.thumbnails?.images ?? [])].sort((a, b) => (b.width ?? 0) - (a.width ?? 0));
    const preferredThumb =
      thumbs.find((t) => t.width >= 400 && t.width <= 900) ?? thumbs[0];

    out.push({
      uid: m.uid,
      name: m.name ?? 'Untitled Model',
      faceCount: m.faceCount ?? 0,
      vertexCount: m.vertexCount ?? 0,
      thumbnailUrl: preferredThumb?.url ?? '',
      viewerUrl: m.viewerUrl ?? `https://sketchfab.com/3d-models/${m.uid}`,
      embedUrl: `https://sketchfab.com/models/${m.uid}/embed?autostart=1&ui_theme=dark`,
      authorName: m.user?.displayName || m.user?.username || 'Sketchfab Creator',
      authorUrl: m.user?.profileUrl ?? 'https://sketchfab.com',
      licenseSlug: lic.slug,
      licenseLabel: lic.label,
      licenseUrl: lic.url,
      viewOnly: lic.viewOnly,
      isDownloadable: m.isDownloadable !== false,
      publishedAt: m.publishedAt,
    });
  }
  return out;
}

/**
 * Fetches exact model metadata (especially exact license) before downloading.
 */
export async function fetchSketchfabModelDetail(uid: string): Promise<SketchfabModelItem | null> {
  const res = await fetch(`https://api.sketchfab.com/v3/models/${encodeURIComponent(uid)}`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) return null;
  const m = (await res.json()) as {
    uid: string;
    name?: string;
    faceCount?: number;
    vertexCount?: number;
    isDownloadable?: boolean;
    viewerUrl?: string;
    publishedAt?: string;
    license?: { slug?: string; label?: string; fullName?: string; url?: string };
    user?: { displayName?: string; profileUrl?: string; username?: string };
    thumbnails?: { images?: Array<{ url: string; width: number; height: number }> };
  };
  const lic = normalizeLicense(m.license);
  if (lic.excludedNc) {
    throw new Error(`Model uses Non-Commercial license (${lic.label}) which is excluded by default.`);
  }
  const thumbs = [...(m.thumbnails?.images ?? [])].sort((a, b) => (b.width ?? 0) - (a.width ?? 0));
  return {
    uid: m.uid,
    name: m.name ?? 'Sketchfab Model',
    faceCount: m.faceCount ?? 0,
    vertexCount: m.vertexCount ?? 0,
    thumbnailUrl: thumbs[0]?.url ?? '',
    viewerUrl: m.viewerUrl ?? `https://sketchfab.com/3d-models/${m.uid}`,
    embedUrl: `https://sketchfab.com/models/${m.uid}/embed?autostart=1&ui_theme=dark`,
    authorName: m.user?.displayName || m.user?.username || 'Sketchfab Creator',
    authorUrl: m.user?.profileUrl ?? 'https://sketchfab.com',
    licenseSlug: lic.slug,
    licenseLabel: lic.label,
    licenseUrl: lic.url,
    viewOnly: lic.viewOnly,
    isDownloadable: m.isDownloadable !== false,
    publishedAt: m.publishedAt,
  };
}

/**
 * Downloads the model's GLB archive via Sketchfab Download API v3 using the end-user's token
 * and caches it privately in IndexedDB (`idb://sf-<uid>`).
 */
export async function downloadSketchfabGlb(
  model: SketchfabModelItem,
  onProgress?: (label: string) => void
): Promise<{
  idbUrl: string;
  detail: SketchfabModelItem;
}> {
  const cacheId = `sf-${model.uid}`;
  const cached = await getStoredModelRecord(cacheId);
  if (cached) {
    onProgress?.('Loaded cached GLB from local browser storage');
    return { idbUrl: `idb://${cacheId}`, detail: model };
  }

  const token = localStorage.getItem(SKETCHFAB_TOKEN_KEY) ?? '';
  const kind = (localStorage.getItem(SKETCHFAB_AUTH_TYPE_KEY) as SketchfabAuthKind | null) ?? 'token';
  if (!token) {
    throw new Error('SKETCHFAB_AUTH_REQUIRED');
  }

  onProgress?.('Verifying model license…');
  const verified = (await fetchSketchfabModelDetail(model.uid)) ?? model;
  if (verified.licenseSlug.includes('nc')) {
    throw new Error('Non-commercial (NC) models cannot be downloaded under default license filter.');
  }

  onProgress?.('Requesting signed GLB download URL from Sketchfab…');
  const authHeader = kind === 'bearer' ? `Bearer ${token}` : `Token ${token}`;
  const dlRes = await fetch(
    `https://api.sketchfab.com/v3/models/${encodeURIComponent(model.uid)}/download`,
    {
      headers: {
        Authorization: authHeader,
        Accept: 'application/json',
      },
    }
  );
  if (dlRes.status === 401 || dlRes.status === 403) {
    throw new Error('SKETCHFAB_AUTH_INVALID');
  }
  if (!dlRes.ok) {
    throw new Error(`Sketchfab Download API error (${dlRes.status})`);
  }

  const dlJson = (await dlRes.json()) as {
    glb?: { url?: string; size?: number };
    gltf?: { url?: string; size?: number };
  };

  const archiveUrl = dlJson.glb?.url;
  if (!archiveUrl) {
    throw new Error('This model does not provide a single-file GLB package via Sketchfab Download API.');
  }

  const sizeMb = dlJson.glb?.size ? ` (${(dlJson.glb.size / (1024 * 1024)).toFixed(1)} MB)` : '';
  onProgress?.(`Downloading GLB binary${sizeMb}…`);
  const binRes = await fetch(archiveUrl);
  if (!binRes.ok) {
    throw new Error(`GLB asset download failed (${binRes.status})`);
  }
  const buffer = await binRes.arrayBuffer();

  onProgress?.('Caching locally in IndexedDB…');
  await cacheSketchfabBinary(model.uid, buffer, {
    title: verified.name,
    author: verified.authorName,
    authorUrl: verified.authorUrl,
    license: verified.licenseLabel,
    licenseUrl: verified.licenseUrl,
    pageUrl: verified.viewerUrl,
    viewOnly: verified.viewOnly,
    format: 'glb',
  });

  return { idbUrl: `idb://${cacheId}`, detail: verified };
}
