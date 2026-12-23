// Gotovi avatari: gornji deo tela likova sa crteža, za one koji neće svoju sliku.
export const AVATARS = [
  'football-1', 'football-2', 'football-3', 'football-4',
  'nba-1', 'nba-2', 'nba-3', 'nba-4',
  'nfl-1', 'nfl-2', 'nfl-3', 'nfl-4',
  'f1-1', 'f1-2', 'f1-3', 'f1-4',
  'other-1', 'other-2', 'other-3', 'other-4',
];
export const avatarPath = (name: string) => `/vizuali/avatari/${name}.webp`;
export const isPresetAvatar = (url: string) => AVATARS.some((a) => url === avatarPath(a));
