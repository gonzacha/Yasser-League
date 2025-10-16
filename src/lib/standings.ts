import { MatchRow, StandingRow, TeamId, TeamStats, MiniLeagueSnapshot } from './types.js';
import { h2hWins, miniLeagueStats } from './h2h.js';
import { appendMiniLeagueSnapshot } from './outputs.js';

function teamsFromMatches(matches: MatchRow[]): TeamId[] {
  const s = new Set<string>();
  for (const m of matches) { s.add(m.blue_id); s.add(m.red_id); }
  return Array.from(s).sort();
}

export function aggregateTeam(matches: MatchRow[], team: TeamId): TeamStats {
  let gp=0,wins=0,tk=0,td=0,ta=0,sumWin=0,cntWin=0;
  for (const m of matches) {
    const isBlue = m.blue_id===team; const isRed = m.red_id===team; if (!isBlue && !isRed) continue;
    gp++;
    if (m.winner_id===team) wins++;
    if (isBlue) { tk+=m.blue_kills; td+=m.blue_deaths; ta+=m.blue_assists; }
    else { tk+=m.red_kills; td+=m.red_deaths; ta+=m.red_assists; }
    if (m.winner_id===team && m.is_real_win) { sumWin+=m.duration_sec; cntWin++; }
  }
  const losses = gp - wins;
  const pts = wins;
  const kda_total = (tk + ta) / Math.max(1, td);
  const avg_win_time_sec = cntWin ? sumWin / cntWin : 0;
  return { gp, wins, losses, pts, total_kills: tk, total_deaths: td, total_assists: ta, kda_total, sum_win_time_sec: sumWin, count_wins_actual: cntWin, avg_win_time_sec };
}

export function buildMiniLeagueSnapshot(matches: MatchRow[], group: TeamId[]): MiniLeagueSnapshot {
  return { teams: [...group], stats: miniLeagueStats(matches, group) };
}

export function breakTies(matches: MatchRow[], group: StandingRow[]): StandingRow[] {
  if (group.length <= 1) return group;
  if (group.length === 2) {
    const [x,y] = group;
    const { aWins, bWins } = h2hWins(matches, x.team_id, y.team_id);
    if (aWins !== bWins) return aWins > bWins ? [x,y] : [y,x];
    if (x.kda_total !== y.kda_total) return x.kda_total > y.kda_total ? [x,y] : [y,x];
    if (x.avg_win_time_sec !== y.avg_win_time_sec) return x.avg_win_time_sec < y.avg_win_time_sec ? [x,y] : [y,x];
    x.tiebreak_needed = true; y.tiebreak_needed = true;
    return [x,y].sort((a,b)=>a.team_id.localeCompare(b.team_id));
  }
  const ids = group.map(g=>g.team_id);
  const mini = miniLeagueStats(matches, ids);
  // Log snapshot de Mini-Liga para trazabilidad
  try {
    appendMiniLeagueSnapshot(buildMiniLeagueSnapshot(matches, ids));
  } catch {
    // logging best-effort; no rompe ordenamiento
  }
  const sorted = [...group].sort((a,b)=>{
    const am=mini[a.team_id], bm=mini[b.team_id];
    if (am.pts_mini !== bm.pts_mini) return bm.pts_mini - am.pts_mini;
    if (am.kda_total_mini !== bm.kda_total_mini) return bm.kda_total_mini - am.kda_total_mini;
    if (am.avg_win_time_mini !== bm.avg_win_time_mini) return am.avg_win_time_mini - bm.avg_win_time_mini;
    return a.team_id.localeCompare(b.team_id);
  });
  // mark unresolved subsegments
  for (let i=0;i<sorted.length-1;i++) {
    const am=mini[sorted[i].team_id], bm=mini[sorted[i+1].team_id];
    if (am.pts_mini===bm.pts_mini && am.kda_total_mini===bm.kda_total_mini && am.avg_win_time_mini===bm.avg_win_time_mini) {
      sorted[i].tiebreak_needed = true; sorted[i+1].tiebreak_needed = true;
    }
  }
  return sorted;
}

export function computeStandings(matches: MatchRow[], explicitTeams?: TeamId[]): StandingRow[] {
  const teams = explicitTeams?.length ? [...explicitTeams] : teamsFromMatches(matches);
  const base: StandingRow[] = teams.map(team_id => ({ team_id, ...aggregateTeam(matches, team_id) }));
  const byPts = new Map<number, StandingRow[]>();
  for (const r of base) { const g = byPts.get(r.pts) || []; g.push(r); byPts.set(r.pts, g); }
  const ptsKeys = Array.from(byPts.keys()).sort((a,b)=>b-a);
  const out: StandingRow[] = [];
  for (const pts of ptsKeys) {
    const block = byPts.get(pts)!;
    const sorted = block.length>1 ? breakTies(matches, block) : block;
    out.push(...sorted);
  }
  return out;
}

export function buildTeamStats(matches: MatchRow[]): Map<TeamId, TeamStats> {
  const teams = teamsFromMatches(matches);
  const map = new Map<TeamId, TeamStats>();
  for (const t of teams) {
    map.set(t, aggregateTeam(matches, t));
  }
  return map;
}

export function resolveTies(baseStandings: StandingRow[], matches: MatchRow[]): StandingRow[] {
  const byPts = new Map<number, StandingRow[]>();
  for (const r of baseStandings) {
    const g = byPts.get(r.pts) || [];
    g.push(r);
    byPts.set(r.pts, g);
  }
  const ptsKeys = Array.from(byPts.keys()).sort((a, b) => b - a);
  const out: StandingRow[] = [];
  for (const pts of ptsKeys) {
    const block = byPts.get(pts)!;
    const sorted = block.length > 1 ? breakTies(matches, block) : block;
    out.push(...sorted);
  }
  return out;
}
