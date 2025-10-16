export type TeamId = string;

// Partido de fase regular (BO1)
export interface MatchRow {
  match_id: string;
  date: string; // yyyy-mm-dd
  round: number;
  blue_id: TeamId;
  red_id: TeamId;
  winner_id: TeamId | '';
  is_wo: boolean;
  blue_kills: number;
  blue_deaths: number;
  blue_assists: number;
  red_kills: number;
  red_deaths: number;
  red_assists: number;
  duration_sec: number; // seconds
  is_real_win: boolean; // true if non-WO win by winner
}

// Acumulados por equipo (globales)
export interface TeamStats {
  gp: number;
  wins: number;
  losses: number;
  pts: number;
  total_kills: number;
  total_deaths: number;
  total_assists: number;
  kda_total: number;
  sum_win_time_sec: number;
  count_wins_actual: number;
  avg_win_time_sec: number;
}

// Fila de tabla de posiciones
export interface StandingRow extends TeamStats {
  team_id: TeamId;
  tiebreak_needed?: boolean;
  h2h_matrix_ref?: string;
}

// Stats de Mini-Liga (sólo partidos entre un subgrupo empatado)
export interface MiniStats {
  team_id: TeamId;
  pts_mini: number;
  kda_total_mini: number;
  avg_win_time_mini: number;
}

// Snapshot de Mini-Liga para un conjunto de equipos empatados
export interface MiniLeagueSnapshot {
  teams: TeamId[];
  stats: Record<string, MiniStats>;
}
