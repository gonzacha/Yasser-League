import fs from 'node:fs';
import path from 'node:path';
import { writeCsv, writeJson } from './csv.js';
import { MatchRow, StandingRow, TeamId, TeamStats, MiniLeagueSnapshot } from './types.js';
import { h2hWins } from './h2h.js';

export function writeStandingsCSV(outPath: string, rows: StandingRow[]) {
  const headers = STANDINGS_COLUMNS;
  const objects = rows.map(r => ({
    team_id: r.team_id,
    gp: r.gp,
    wins: r.wins,
    losses: r.losses,
    pts: r.pts,
    total_kills: r.total_kills,
    total_deaths: r.total_deaths,
    total_assists: r.total_assists,
    kda_total: Number.isFinite(r.kda_total) ? Number(r.kda_total.toFixed(2)) : 0,
    sum_win_time_sec: r.sum_win_time_sec,
    count_wins_actual: r.count_wins_actual,
    avg_win_time_sec: Number.isFinite(r.avg_win_time_sec) ? Number(r.avg_win_time_sec.toFixed(0)) : 0,
    h2h_matrix_ref: r.h2h_matrix_ref ?? ''
  }));
  writeCsv(outPath, objects as any, headers);
}

export function defaultStandingsOutputPath() {
  return path.join('outputs', 'leaderboards', 'standings.csv');
}

export function writeH2HMatrixCSV(matches: MatchRow[], teams: TeamId[], outPath: string) {
  const cols = ['team_id', ...teams.map(t => `vs_${t}`)];
  const rows: (string|number|boolean)[][] = [];
  for (const rowTeam of teams) {
    const row: (string|number|boolean)[] = [rowTeam];
    for (const colTeam of teams) {
      if (rowTeam === colTeam) { row.push(''); continue; }
      const { aWins, bWins } = h2hWins(matches, rowTeam, colTeam);
      const played = (aWins + bWins) > 0;
      if (!played) row.push('');
      else row.push(aWins >= 1 ? 'W' : 'L');
    }
    rows.push(row);
  }
  writeCSV(outPath, cols, rows);
}

export function defaultH2HOutputPath() {
  return path.join('outputs', 'h2h_matrices', 'h2h_matrix.csv');
}

export function ensureOutputDirs() {
  const base = path.join('outputs');
  const dirs = [base, path.join(base, 'leaderboards'), path.join(base, 'h2h_matrices')];
  for (const d of dirs) {
    if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
  }
}

export const STANDINGS_COLUMNS = [
  'team_id','gp','wins','losses','pts','total_kills','total_deaths','total_assists','kda_total','sum_win_time_sec','count_wins_actual','avg_win_time_sec','h2h_matrix_ref'
] as const;

export function defaultH2HRef() {
  return `H2H-${Date.now()}`;
}

export function toStandingsArray(
  statsMap: Map<TeamId, TeamStats>,
  teamsMap?: Map<string, string>,
  h2hMatrixRef?: string
): StandingRow[] {
  const out: StandingRow[] = [];
  for (const [team_id, s] of statsMap.entries()) {
    out.push({ team_id, ...s, h2h_matrix_ref: h2hMatrixRef });
  }
  // Order by pts desc as a sane default; tie-breaking can be applied elsewhere if needed
  out.sort((a,b)=> b.pts - a.pts || a.team_id.localeCompare(b.team_id));
  return out;
}

export function appendMiniLeagueSnapshot(snapshot: MiniLeagueSnapshot, outFile?: string) {
  ensureOutputDirs();
  const outPath = outFile || path.join('outputs', 'h2h_matrices', 'mini_leagues.json');
  let arr: any[] = [];
  if (fs.existsSync(outPath)) {
    try {
      const raw = fs.readFileSync(outPath, 'utf8');
      arr = JSON.parse(raw);
      if (!Array.isArray(arr)) arr = [];
    } catch {
      arr = [];
    }
  }
  const entry = { created_at: new Date().toISOString(), ...snapshot };
  arr.push(entry);
  fs.writeFileSync(outPath, JSON.stringify(arr, null, 2), 'utf8');
}

export async function exportStandingsJsonCsv(
  standings: StandingRow[],
  pathJson: string,
  pathCsv: string
) {
  ensureOutputDirs();
  await writeJson(pathJson, standings);
  // También escribir copia primaria para la API
  await writeJson(path.join('outputs', 'standings.json'), standings);
  writeStandingsCSV(pathCsv, standings);
}

export async function exportLeaderboards(standings: StandingRow[]) {
  ensureOutputDirs();
  const base = path.join('outputs', 'leaderboards');

  const byKda = [...standings].sort((a, b) =>
    b.kda_total - a.kda_total || b.pts - a.pts || a.team_id.localeCompare(b.team_id)
  );
  await writeJson(path.join(base, 'kda_team.json'), byKda);

  const byFastWins = [...standings].sort((a, b) =>
    a.avg_win_time_sec - b.avg_win_time_sec || b.count_wins_actual - a.count_wins_actual || a.team_id.localeCompare(b.team_id)
  );
  await writeJson(path.join(base, 'fast_wins.json'), byFastWins);

  const byKills = [...standings].sort((a, b) =>
    b.total_kills - a.total_kills || b.pts - a.pts || a.team_id.localeCompare(b.team_id)
  );
  await writeJson(path.join(base, 'kills_team.json'), byKills);
}
