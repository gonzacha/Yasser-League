import fs from 'node:fs';
import path from 'node:path';
import { parse as parseCSVSync } from 'csv-parse/sync';
import { stringify as stringifyCSVSync } from 'csv-stringify/sync';
import { MatchRow } from './types.js';

const MATCHES_HEADERS = [
  'match_id','date','round','blue_id','red_id','winner_id','is_wo','blue_kills','blue_deaths','blue_assists','red_kills','red_deaths','red_assists','duration_sec','is_real_win'
] as const;

export function parseMatchesCSV(filePath: string): MatchRow[] {
  const raw = fs.readFileSync(filePath, 'utf8');
  const firstLine = raw.split(/\r?\n/)[0]?.trim();
  const expected = MATCHES_HEADERS.join(',');
  if (firstLine !== expected) {
    throw new Error(`Cabeceras invalidas en ${filePath}. Esperado: ${expected}`);
  }
  const records: any[] = parseCSVSync(raw, { columns: true, skip_empty_lines: true, trim: true });
  const toInt = (s: string) => {
    const n = Number.parseInt(String(s ?? ''), 10);
    return Number.isFinite(n) ? n : 0;
  };
  const toBoolStrict = (s: string, field: string) => {
    const v = String(s ?? '');
    if (/^true$/i.test(v)) return true;
    if (/^false$/i.test(v)) return false;
    throw new Error(`${field} debe ser booleano 'true'/'false'`);
  };
  return records.map((r) => ({
    match_id: String(r.match_id ?? ''),
    date: String(r.date ?? ''),
    round: toInt(r.round),
    blue_id: String(r.blue_id ?? ''),
    red_id: String(r.red_id ?? ''),
    winner_id: String(r.winner_id ?? ''),
    is_wo: toBoolStrict(r.is_wo, 'is_wo'),
    blue_kills: toInt(r.blue_kills),
    blue_deaths: toInt(r.blue_deaths),
    blue_assists: toInt(r.blue_assists),
    red_kills: toInt(r.red_kills),
    red_deaths: toInt(r.red_deaths),
    red_assists: toInt(r.red_assists),
    duration_sec: toInt(r.duration_sec),
    is_real_win: toBoolStrict(r.is_real_win, 'is_real_win'),
  } satisfies MatchRow));
}

export async function readMatchesCsv(filePath: string): Promise<MatchRow[]> {
  const raw = await fs.promises.readFile(filePath, 'utf8');
  // Reutiliza la lógica de parseo/validación sin duplicar
  const tmpPath = path.resolve(filePath);
  // Valida cabecera en base a la primera línea
  const firstLine = raw.split(/\r?\n/)[0]?.trim();
  const expected = MATCHES_HEADERS.join(',');
  if (firstLine !== expected) {
    throw new Error(`Cabeceras invalidas en ${tmpPath}. Esperado: ${expected}`);
  }
  const records: any[] = parseCSVSync(raw, { columns: true, skip_empty_lines: true, trim: true });
  const toInt = (s: string) => {
    const n = Number.parseInt(String(s ?? ''), 10);
    return Number.isFinite(n) ? n : 0;
  };
  const toBoolStrict = (s: string, field: string) => {
    const v = String(s ?? '');
    if (/^true$/i.test(v)) return true;
    if (/^false$/i.test(v)) return false;
    throw new Error(`${field} debe ser booleano 'true'/'false'`);
  };
  return records.map((r) => ({
    match_id: String(r.match_id ?? ''),
    date: String(r.date ?? ''),
    round: toInt(r.round),
    blue_id: String(r.blue_id ?? ''),
    red_id: String(r.red_id ?? ''),
    winner_id: String(r.winner_id ?? ''),
    is_wo: toBoolStrict(r.is_wo, 'is_wo'),
    blue_kills: toInt(r.blue_kills),
    blue_deaths: toInt(r.blue_deaths),
    blue_assists: toInt(r.blue_assists),
    red_kills: toInt(r.red_kills),
    red_deaths: toInt(r.red_deaths),
    red_assists: toInt(r.red_assists),
    duration_sec: toInt(r.duration_sec),
    is_real_win: toBoolStrict(r.is_real_win, 'is_real_win'),
  } satisfies MatchRow));
}

export function writeCSV(outPath: string, headers: string[], rows: (string|number|boolean)[][]) {
  const content = stringifyCSVSync(rows, { header: true, columns: headers as unknown as string[] });
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, content);
}

export async function readTeamsCsv(filePath: string): Promise<Map<string, string>> {
  // Si no existe, devolver Map vacío
  try {
    await fs.promises.access(filePath, fs.constants.F_OK);
  } catch {
    return new Map();
  }
  const raw = await fs.promises.readFile(filePath, 'utf8');
  const firstLine = raw.split(/\r?\n/)[0]?.trim();
  // No exigimos cabecera estricta, pero si existe debe contener team_id y display_name
  if (firstLine && !/team_id\s*,\s*display_name/i.test(firstLine)) {
    throw new Error(`Cabeceras invalidas en ${filePath}. Se espera: team_id,display_name`);
  }
  const records: any[] = parseCSVSync(raw, { columns: true, skip_empty_lines: true, trim: true });
  const map = new Map<string, string>();
  for (const r of records) {
    const id = String(r.team_id ?? '').trim();
    const name = String(r.display_name ?? '').trim();
    if (id) map.set(id, name || id);
  }
  return map;
}

export function writeCsv(outPath: string, rows: Record<string, string | number | boolean>[], headerOrder: string[]) {
  const content = stringifyCSVSync(rows, { header: true, columns: headerOrder as unknown as string[] });
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, content);
}

export async function writeJson(outPath: string, data: unknown) {
  const json = JSON.stringify(data, null, 2);
  await fs.promises.mkdir(path.dirname(outPath), { recursive: true });
  await fs.promises.writeFile(outPath, json, 'utf8');
}
