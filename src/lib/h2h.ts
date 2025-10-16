import { MatchRow, TeamId, MiniStats } from './types.js';

export function h2hWins(matches: MatchRow[], a: TeamId, b: TeamId) {
  let aWins = 0, bWins = 0;
  for (const m of matches) {
    const pair = (m.blue_id === a && m.red_id === b) || (m.blue_id === b && m.red_id === a);
    if (!pair) continue;
    if (m.winner_id === a) aWins++;
    if (m.winner_id === b) bWins++;
  }
  return { aWins, bWins };
}

export function miniLeagueStats(matches: MatchRow[], group: TeamId[]): Record<string, MiniStats> {
  const set = new Set(group);
  const sub = matches.filter(m => set.has(m.blue_id) && set.has(m.red_id));
  const out: Record<string, MiniStats> = {};
  for (const t of group) out[t] = { team_id: t, pts_mini: 0, kda_total_mini: 0, avg_win_time_mini: 0 };

  const k: Record<string, number> = {}, d: Record<string, number> = {}, a: Record<string, number> = {}, sum: Record<string, number> = {}, cnt: Record<string, number> = {};
  for (const t of group) { k[t]=0; d[t]=0; a[t]=0; sum[t]=0; cnt[t]=0; }

  for (const m of sub) {
    if (m.winner_id) out[m.winner_id].pts_mini += 1;
    k[m.blue_id]+=m.blue_kills; d[m.blue_id]+=m.blue_deaths; a[m.blue_id]+=m.blue_assists;
    k[m.red_id]+=m.red_kills;  d[m.red_id]+=m.red_deaths;  a[m.red_id]+=m.red_assists;
    if (m.is_real_win) { sum[m.winner_id]+=m.duration_sec; cnt[m.winner_id]+=1; }
  }
  for (const t of group) {
    out[t].kda_total_mini = (k[t] + a[t]) / Math.max(1, d[t]);
    out[t].avg_win_time_mini = cnt[t] ? (sum[t]/cnt[t]) : 0;
  }
  return out;
}

export function h2hCellSymbol(matches: MatchRow[], rowTeam: TeamId, colTeam: TeamId): '' | 'W' | 'L' {
  if (rowTeam === colTeam) return '';
  let rowWins = 0, colWins = 0;
  for (const m of matches) {
    const pair = (m.blue_id === rowTeam && m.red_id === colTeam) || (m.blue_id === colTeam && m.red_id === rowTeam);
    if (!pair) continue;
    if (m.winner_id === rowTeam) rowWins++;
    if (m.winner_id === colTeam) colWins++;
  }
  if (rowWins + colWins === 0) return '';
  return rowWins >= 1 ? 'W' : 'L';
}

export function buildH2HMatrix(matches: MatchRow[], teams: TeamId[]): (string | number | boolean)[][] {
  const rows: (string | number | boolean)[][] = [];
  for (const r of teams) {
    const row: (string | number | boolean)[] = [r];
    for (const c of teams) {
      row.push(h2hCellSymbol(matches, r, c));
    }
    rows.push(row);
  }
  return rows;
}
