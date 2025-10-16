import { MatchRow } from './types.js';
import { buildTeamStats } from './standings.js';

export function validateMatchesBasic(matches: MatchRow[]) {
  const ids = new Set<string>();
  const isYYYYMMDD = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
  for (const m of matches) {
    if (!m.match_id) throw new Error('match_id vacío');
    if (ids.has(m.match_id)) throw new Error(`match_id duplicado: ${m.match_id}`);
    ids.add(m.match_id);
    if (!isYYYYMMDD(m.date)) throw new Error(`date inválido (YYYY-MM-DD): ${m.match_id}`);
    if (!Number.isInteger(m.round) || m.round < 1 || m.round > 9) {
      throw new Error(`round fuera de rango [1..9]: ${m.match_id}`);
    }
    if (!m.blue_id || !m.red_id) throw new Error(`ids de equipo inválidos: ${m.match_id}`);
    // Validaciones de formato de equipos y winner
    const isTeamId = (s: string) => /^T([1-9]|10)$/.test(s);
    if (!isTeamId(m.blue_id) || !isTeamId(m.red_id)) throw new Error(`team_id formato inválido (T1..T10): ${m.match_id}`);
    if (m.winner_id) {
      if (!isTeamId(m.winner_id)) throw new Error(`winner_id formato inválido (T1..T10): ${m.match_id}`);
      if (!(m.winner_id === m.blue_id || m.winner_id === m.red_id)) {
        throw new Error(`winner_id debe ser blue_id o red_id: ${m.match_id}`);
      }
    }
    if (m.is_wo) {
      if (m.blue_kills!==0 || m.blue_deaths!==0 || m.blue_assists!==0 || m.red_kills!==0 || m.red_deaths!==0 || m.red_assists!==0) {
        throw new Error(`WO debe tener K/D/A en 0: ${m.match_id}`);
      }
      if (m.is_real_win) throw new Error(`WO no es victoria real: ${m.match_id}`);
      if (m.duration_sec !== 0) throw new Error(`WO requiere duration_sec=0: ${m.match_id}`);
    }
    // Checks de enteros no negativos
    const ints = [m.blue_kills,m.blue_deaths,m.blue_assists,m.red_kills,m.red_deaths,m.red_assists];
    if (!ints.every(v => Number.isInteger(v) && v >= 0)) {
      throw new Error(`stats deben ser enteros >= 0: ${m.match_id}`);
    }
    if (!(Number.isInteger(m.duration_sec) && m.duration_sec >= 0)) {
      throw new Error(`duration_sec debe ser entero >= 0: ${m.match_id}`);
    }
  }
}

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

export function validateMatchesStrict(matches: MatchRow[]) {
  validateMatchesBasic(matches);
  const byRound = new Map<number, Set<string>>();
  for (const m of matches) {
    if (!Number.isInteger(m.round) || m.round < 1 || m.round > 9) {
      throw new Error(`round fuera de rango [1..9]: ${m.match_id}`);
    }
    // date format strict again (defense in depth)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(m.date)) throw new Error(`date inválido (YYYY-MM-DD): ${m.match_id}`);
    // winner must always be provided and belong to one of the teams
    assert(!!m.winner_id, `winner_id requerido: ${m.match_id}`);
    assert(m.winner_id === m.blue_id || m.winner_id === m.red_id, `winner_id no coincide con equipos: ${m.match_id}`);
    // WO invariants
    if (m.is_wo) {
      assert(m.is_real_win === false, `WO no debe marcar is_real_win=true: ${m.match_id}`);
      // Para WO: duración exacta 0
      assert(m.duration_sec === 0, `WO requiere duration_sec=0: ${m.match_id}`);
      assert(m.winner_id === m.blue_id || m.winner_id === m.red_id, `WO requiere winner_id del presente: ${m.match_id}`);
    } else {
      // Real match invariants
      assert(m.duration_sec > 0, `Partido real requiere duration_sec>0: ${m.match_id}`);
      assert(m.winner_id === m.blue_id || m.winner_id === m.red_id, `Partido real requiere winner_id válido: ${m.match_id}`);
      assert(m.is_real_win === true, `Partido real debe marcar is_real_win=true: ${m.match_id}`);
    }
    // Non-negative stats
    const nums = [m.blue_kills,m.blue_deaths,m.blue_assists,m.red_kills,m.red_deaths,m.red_assists];
    nums.forEach(v => assert(Number.isFinite(v) && v >= 0, `Estadística negativa o inválida: ${m.match_id}`));
    // Round duplication: a team cannot appear twice in same round
    const set = byRound.get(m.round) || new Set<string>();
    assert(!set.has(m.blue_id), `Equipo ${m.blue_id} duplicado en ronda ${m.round}`);
    assert(!set.has(m.red_id), `Equipo ${m.red_id} duplicado en ronda ${m.round}`);
    set.add(m.blue_id); set.add(m.red_id);
    byRound.set(m.round, set);
  }
}

export function validateDatasetComplete(matches: MatchRow[]) {
  // 45 partidos totales
  if (matches.length !== 45) {
    throw new Error(`dataset incompleto: se esperan 45 partidos, hay ${matches.length}`);
  }
  const counts = new Map<string, number>();
  for (const m of matches) {
    counts.set(m.blue_id, (counts.get(m.blue_id) || 0) + 1);
    counts.set(m.red_id, (counts.get(m.red_id) || 0) + 1);
  }
  if (counts.size !== 10) throw new Error(`dataset debe incluir exactamente 10 equipos, hay ${counts.size}`);
  for (const [team, c] of counts.entries()) {
    if (c !== 9) throw new Error(`equipo ${team} tiene ${c} partidos, se esperan 9`);
  }
}

// Opcional: cruzar contra teams.csv ya cargado
export function validateTeamsExist(matches: MatchRow[], teams: Map<string, string>) {
  const missing = new Set<string>();
  for (const m of matches) {
    if (m.blue_id && !teams.has(m.blue_id)) missing.add(m.blue_id);
    if (m.red_id && !teams.has(m.red_id)) missing.add(m.red_id);
    if (m.winner_id && !teams.has(m.winner_id)) missing.add(m.winner_id);
  }
  return Array.from(missing);
}

export function validateAll(
  matches: MatchRow[],
  opts: { strict: boolean }
): { ok: boolean; errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];

  const seenIds = new Set<string>();
  const byRound = new Map<number, Set<string>>();
  const counts = new Map<string, number>();
  const isYYYYMMDD = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
  const isTeamId = (s: string) => /^T([1-9]|10)$/.test(s);

  for (const m of matches) {
    if (!m.match_id) errors.push('match_id vacío');
    if (m.match_id) {
      if (seenIds.has(m.match_id)) errors.push(`match_id duplicado: ${m.match_id}`);
      seenIds.add(m.match_id);
    }
    if (!isYYYYMMDD(m.date)) errors.push(`date inválido (YYYY-MM-DD): ${m.match_id}`);
    if (!Number.isInteger(m.round) || m.round < 1 || m.round > 9) {
      errors.push(`round fuera de rango [1..9]: ${m.match_id}`);
    }
    if (!m.blue_id || !m.red_id) errors.push(`ids de equipo inválidos: ${m.match_id}`);
    if (m.blue_id && !isTeamId(m.blue_id)) errors.push(`blue_id formato inválido (T1..T10): ${m.match_id}`);
    if (m.red_id && !isTeamId(m.red_id)) errors.push(`red_id formato inválido (T1..T10): ${m.match_id}`);

    if (opts.strict) {
      if (!m.winner_id) errors.push(`winner_id requerido: ${m.match_id}`);
      if (m.winner_id && !(m.winner_id === m.blue_id || m.winner_id === m.red_id)) {
        errors.push(`winner_id no coincide con equipos: ${m.match_id}`);
      }
    } else if (m.winner_id) {
      if (!isTeamId(m.winner_id)) errors.push(`winner_id formato inválido (T1..T10): ${m.match_id}`);
      if (!(m.winner_id === m.blue_id || m.winner_id === m.red_id)) {
        errors.push(`winner_id debe ser blue_id o red_id: ${m.match_id}`);
      }
    }

    const ints = [m.blue_kills, m.blue_deaths, m.blue_assists, m.red_kills, m.red_deaths, m.red_assists];
    if (!ints.every((v) => Number.isInteger(v) && v >= 0)) {
      errors.push(`stats deben ser enteros >= 0: ${m.match_id}`);
    }
    if (!(Number.isInteger(m.duration_sec) && m.duration_sec >= 0)) {
      errors.push(`duration_sec debe ser entero >= 0: ${m.match_id}`);
    }

    if (m.is_wo) {
      if (m.blue_kills !== 0 || m.blue_deaths !== 0 || m.blue_assists !== 0 || m.red_kills !== 0 || m.red_deaths !== 0 || m.red_assists !== 0) {
        errors.push(`WO debe tener K/D/A en 0: ${m.match_id}`);
      }
      if (m.is_real_win) errors.push(`WO no es victoria real: ${m.match_id}`);
    } else {
      if (!(m.duration_sec > 0)) errors.push(`Partido real requiere duration_sec>0: ${m.match_id}`);
      if (opts.strict && !m.is_real_win) errors.push(`Partido real debe marcar is_real_win=true: ${m.match_id}`);
    }

    const set = byRound.get(m.round) || new Set<string>();
    if (set.has(m.blue_id)) errors.push(`Equipo ${m.blue_id} duplicado en ronda ${m.round}`);
    if (set.has(m.red_id)) errors.push(`Equipo ${m.red_id} duplicado en ronda ${m.round}`);
    set.add(m.blue_id);
    set.add(m.red_id);
    byRound.set(m.round, set);

    counts.set(m.blue_id, (counts.get(m.blue_id) || 0) + 1);
    counts.set(m.red_id, (counts.get(m.red_id) || 0) + 1);
  }

  const completenessIssue = (msg: string) => {
    if (opts.strict) errors.push(msg); else warnings.push(msg);
  };
  if (matches.length !== 45) completenessIssue(`dataset: se esperan 45 partidos, hay ${matches.length}`);
  if (counts.size !== 10) completenessIssue(`dataset: se esperan 10 equipos, hay ${counts.size}`);
  for (const [team, c] of counts.entries()) {
    if (c !== 9) completenessIssue(`equipo ${team} aparece ${c} partidos, se esperan 9`);
  }

  // Consistencias de TeamStats derivadas
  const teamStats = buildTeamStats(matches);
  let totalWins = 0;
  for (const [team, s] of teamStats.entries()) {
    if (s.gp !== s.wins + s.losses) {
      const msg = `inconsistencia stats ${team}: gp=${s.gp} debe ser wins+losses=${s.wins + s.losses}`;
      if (opts.strict) errors.push(msg); else warnings.push(msg);
    }
    totalWins += s.wins;
  }
  const winsMsg = `suma de wins (${totalWins}) debe igualar cantidad de partidos (${matches.length})`;
  if (opts.strict && totalWins !== matches.length) errors.push(winsMsg);
  if (!opts.strict && totalWins !== matches.length) warnings.push(winsMsg);

  return { ok: errors.length === 0, errors, warnings };
}
