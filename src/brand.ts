import { createElement } from 'react';

/**
 * Single source of truth for MechD product identity, marks, copy, domains, and keys.
 * Hero vehicle name ("FORGE ARC") remains untouched.
 */
export const BRAND = {
  name: 'MechD',
  slug: 'mechd',
  tagline: 'Design - Dynamics - Dyno',
  title: 'MechD — 3D Mechanical Engineering Studio',
  description:
    'Browser-based 3D mechanical engineering platform for students: Parametric Sketch CAD, Paint & Livery, Power Unit Dyno, Aerodynamic Wind Tunnel, Vehicle Catalog, and Problem Lab.',
  domain: 'mechd.app',
  url: 'https://mechd.app',
  supportEmail: 'support@mechd.app',
  projectExt: '.mechd.json',
  exportPrefix: 'mechd',
  colors: {
    void: '#1d1c1b',
    surfaceDeep: '#151514',
    surfaceCard: '#222120',
    copper: '#ffc7a8',
    ember: '#ff7d36',
    plasma: '#33b3f1',
    inkLight: '#f6f4f2',
    inkDark: '#2c2825',
    paper: '#dfd9d4',
  },
  storageKeys: {
    projectsDb: 'mechd_projects_db',
    catalogDb: 'mechd_catalog_db',
    localModelsDb: 'mechd_local_models_db',
    projectsFallback: 'mechd_projects_fallback_v1',
    authSession: 'mechd_auth_session_v1',
    authUsers: 'mechd_auth_users_v1',
    onboarding: 'mechd_onboarding_v1',
    profilePrefs: 'mechd_profile_prefs_v1',
    tourDismissed: 'mechd_tour_done_v1',
    catalogFavs: 'mechd_catalog_favs_v1',
    labProgress: 'mechd_lab_progress_v1',
    bookmarks: 'mechd_bookmarks_v1',
    sketchfabToken: 'mechd_sketchfab_token_v1',
    sketchfabAuthType: 'mechd_sketchfab_auth_type_v1',
    migrationFlag: 'mechd_migrated_v1',
  },
} as const;

export function MechDMark({
  variant = 'dark',
  size = 28,
}: {
  variant?: 'dark' | 'light';
  size?: number;
}) {
  const isLight = variant === 'light';
  const bg = isLight ? '#F2EEEA' : '#151514';
  const border = isLight ? '#2C2825' : '#FFC7A8';
  const ink = isLight ? '#2C2825' : '#F6F4F2';
  const accent = isLight ? '#D95D24' : '#FF7D36';

  return createElement(
    'svg',
    {
      width: size,
      height: size,
      viewBox: '0 0 36 36',
      fill: 'none',
      xmlns: 'http://www.w3.org/2000/svg',
      'aria-hidden': true,
    },
    createElement('rect', {
      x: 1.5,
      y: 1.5,
      width: 33,
      height: 33,
      rx: 8,
      fill: bg,
      stroke: border,
      strokeOpacity: isLight ? 0.32 : 0.45,
      strokeWidth: 1.2,
    }),
    createElement('path', {
      d: 'M9 25V11L15 17.5L21 11V19',
      stroke: ink,
      strokeWidth: 2.1,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
    }),
    createElement('path', {
      d: 'M19 25H23C26.2 25 28 22.8 28 19.5C28 16.2 26.2 14 23 14H20.5',
      stroke: accent,
      strokeWidth: 2.1,
      strokeLinecap: 'round',
    }),
    createElement('circle', {
      cx: 21,
      cy: 25,
      r: 1.6,
      fill: border,
    })
  );
}

export function MechDWordmark({
  variant = 'dark',
  showTagline = false,
  size = 'md',
}: {
  variant?: 'dark' | 'light';
  showTagline?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const iconSize = size === 'sm' ? 24 : size === 'lg' ? 34 : 28;
  const textCls =
    size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-xl' : 'text-base';
  const textColor = variant === 'light' ? 'text-[#2c2825]' : 'text-[#f6f4f2]';

  return createElement(
    'span',
    { className: 'inline-flex items-center gap-2.5' },
    createElement(MechDMark, { variant, size: iconSize }),
    createElement(
      'span',
      { className: 'inline-flex flex-col leading-none' },
      createElement(
        'span',
        { className: `font-display font-bold tracking-tight ${textCls} ${textColor}` },
        BRAND.name
      ),
      showTagline
        ? createElement(
            'span',
            { className: 'mt-0.5 font-mono text-[9px] tracking-wider opacity-70' },
            BRAND.tagline
          )
        : null
    )
  );
}
