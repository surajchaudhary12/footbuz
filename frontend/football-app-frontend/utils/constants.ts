/** API configuration for Next.js frontend */

const normalizeBaseUrl = (url: string) =>
  url
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/api$/i, '');

const configured = normalizeBaseUrl(
  process.env.NEXT_PUBLIC_API_BASE_URL || ''
);

const BASE_URL = process.env.NODE_ENV === 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/i.test(configured)
  ? '' : configured;

export const API_CONFIG = {
  BASE_URL,
  ARTICLES: `${BASE_URL}/api/articles`,
  NEWS: `${BASE_URL}/api/news`,
  SCORES: `${BASE_URL}/api/scores`,
  FANTASY: `${BASE_URL}/api/fantasy`,
  LEAGUES: `${BASE_URL}/api/leagues`,
  LEAGUE: (leagueId: string) => `${BASE_URL}/api/league/${leagueId}`,
  PLAYERS: `${BASE_URL}/api/players`,
};

export default API_CONFIG;
