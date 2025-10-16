#!/usr/bin/env node
import { Command } from 'commander';
import { parseMatchesCSV } from '../lib/csv.js';
import { validateMatchesBasic, validateMatchesStrict, validateDatasetComplete, validateAll } from '../lib/validate.js';
import { computeStandings } from '../lib/standings.js';
import { writeStandingsCSV, defaultStandingsOutputPath, writeH2HMatrixCSV, defaultH2HOutputPath, ensureOutputDirs, defaultH2HRef, exportStandingsJsonCsv, exportLeaderboards } from '../lib/outputs.js';
import { logger } from '../lib/logger.js';

const program = new Command();
program
  .name('yl')
  .description('Yasser League S2 CLI')
  .version('0.1.0');

program
  .command('standings')
  .description('Compute standings from matches.csv')
  .requiredOption('-m, --matches <file>', 'Path to matches.csv')
  .option('-o, --out <file>', 'Output CSV', defaultStandingsOutputPath())
  .action((opts) => {
    const matches = parseMatchesCSV(opts.matches);
    validateMatchesBasic(matches);
    const standings = computeStandings(matches);
    writeStandingsCSV(opts.out, standings);
    console.log(`Standings written to ${opts.out}`);
  });

program
  .command('build')
  .description('Ingest data and build outputs (standings)')
  .option('-m, --matches <file>', 'Path to matches.csv', 'data/matches.csv')
  .option('-o, --out <file>', 'Output CSV', defaultStandingsOutputPath())
  .option('--strict', 'Enable strict validations', true)
  .action((opts) => {
    const matches = parseMatchesCSV(opts.matches);
    const { ok, errors, warnings } = validateAll(matches, { strict: !!opts.strict });
    warnings.forEach((w: string) => logger.warn(w));
    if (!ok) {
      errors.forEach((e: string) => logger.error(e));
      logger.error('Build cancelado por errores de validaci�n');
      process.exitCode = 1;
      return;
    }
    ensureOutputDirs();
    const h2hRef = defaultH2HRef();
    const standings = computeStandings(matches).map(r => ({ ...r, h2h_matrix_ref: h2hRef }));
    exportStandingsJsonCsv(standings, 'outputs/leaderboards/standings.json', opts.out);
    const teams = standings.map(s => s.team_id);
    writeH2HMatrixCSV(matches, teams, 'outputs/h2h_matrices/h2h_matrix.csv');
    exportLeaderboards(standings);
    logger.info(`Build OK → standings CSV: ${opts.out}`);
  });

program
  .command('validate')
  .description('Validate matches.csv invariants')
  .option('-m, --matches <file>', 'Path to matches.csv', 'data/matches.csv')
  .option('--strict', 'Enable strict validations', false)
  .action((opts) => {
    const matches = parseMatchesCSV(opts.matches);
    const { ok, errors, warnings } = validateAll(matches, { strict: !!opts.strict });
    warnings.forEach((w: string) => logger.warn(w));
    errors.forEach((e: string) => logger.error(e));
    logger.info(`Resumen → warnings: ${warnings.length}, errors: ${errors.length}`);
    if (!ok) {
      process.exitCode = 1;
    } else {
      logger.info('Validation OK');
    }
  });

program
  .command('export')
  .description('Export outputs (standings and H2H matrix)')
  .option('-m, --matches <file>', 'Path to matches.csv', 'data/matches.csv')
  .option('--standings <file>', 'Standings output CSV', defaultStandingsOutputPath())
  .option('--h2h <file>', 'H2H matrix output CSV', defaultH2HOutputPath())
  .option('--strict', 'Enable strict validations', false)
  .action((opts) => {
    const matches = parseMatchesCSV(opts.matches);
    if (opts.strict) validateMatchesStrict(matches); else validateMatchesBasic(matches);
    ensureOutputDirs();
    const h2hRef = defaultH2HRef();
    const standings = computeStandings(matches).map(r => ({ ...r, h2h_matrix_ref: h2hRef }));
    writeStandingsCSV(opts.standings, standings);
    const teams = standings.map(s => s.team_id);
    writeH2HMatrixCSV(matches, teams, opts.h2h);
    console.log(`Exported standings -> ${opts.standings}`);
    console.log(`Exported H2H matrix -> ${opts.h2h}`);
  });

program
  .command('h2h')
  .description('Mini-Liga manual para un grupo de equipos')
  .requiredOption('-g, --group <ids>', 'Comma-separated team IDs (e.g., T1,T3,T5)')
  .option('-m, --matches <file>', 'Path to matches.csv', 'data/matches.csv')
  .action((opts) => {
    const matches = parseMatchesCSV(opts.matches);
    const group: string[] = String(opts.group)
      .split(',')
      .map((s: string) => s.trim())
      .filter(Boolean);
    if (group.length < 2) {
      logger.error('El grupo debe tener al menos 2 equipos');
      process.exitCode = 1;
      return;
    }
    try {
      const snapshot = (await import('../lib/standings.js')).buildMiniLeagueSnapshot(matches, group);
      // Imprimir tabla Mini-Liga
      const rows = group.map((t: string) => ({ team_id: t, ...snapshot.stats[t] }));
      // Orden según reglas: pts_mini desc, kda_total_mini desc, avg_win_time_mini asc, team_id asc
      const ordered = [...rows].sort((a, b) =>
        b.pts_mini - a.pts_mini ||
        b.kda_total_mini - a.kda_total_mini ||
        a.avg_win_time_mini - b.avg_win_time_mini ||
        String(a.team_id).localeCompare(String(b.team_id))
      );
      const pad = (s: string, n: number) => (s + ' '.repeat(n)).slice(0, n);
      const fmt2 = (n: number) => (Number.isFinite(n) ? n.toFixed(2) : '0.00');
      const fmt0 = (n: number) => (Number.isFinite(n) ? String(Math.round(n)) : '0');
      console.log('Mini-Liga (grupo):', group.join(', '));
      console.log(pad('team_id', 8), pad('pts_mini', 9), pad('kda_total_mini', 15), pad('avg_win_time_mini', 18));
      rows.forEach((r) => {
        console.log(
          pad(String(r.team_id), 8),
          pad(String(r.pts_mini), 9),
          pad(fmt2(r.kda_total_mini), 15),
          pad(fmt0(r.avg_win_time_mini), 18)
        );
      });
      console.log('Orden resultante:', ordered.map((r) => r.team_id).join(' > '));
      (await import('../lib/outputs.js')).appendMiniLeagueSnapshot(snapshot);
      logger.info(`Mini-Liga guardada para grupo: ${group.join(', ')}`);
    } catch (e: any) {
      logger.error(`Error generando Mini-Liga: ${e?.message || e}`);
      process.exitCode = 1;
    }
  });

program
  .command('demo')
  .description('Ejecuta validación y build usando samples/matches_sample.csv')
  .action(() => {
    const matchesPath = 'samples/matches_sample.csv';
    const matches = parseMatchesCSV(matchesPath);
    const { ok, errors, warnings } = validateAll(matches, { strict: true });
    warnings.forEach((w: string) => logger.warn(w));
    if (!ok) {
      errors.forEach((e: string) => logger.error(e));
      logger.error('Demo cancelada por errores de validación');
      process.exitCode = 1;
      return;
    }
    ensureOutputDirs();
    const h2hRef = defaultH2HRef();
    const statsMap = (require('../lib/standings.js') as any).buildTeamStats(matches) as ReturnType<typeof buildTeamStats>;
    const base = (require('../lib/outputs.js') as any).toStandingsArray(statsMap, undefined, h2hRef) as ReturnType<typeof toStandingsArray>;
    const standings = (require('../lib/standings.js') as any).resolveTies(base, matches) as ReturnType<typeof resolveTies>;
    exportStandingsJsonCsv(standings, 'outputs/leaderboards/standings.json', 'outputs/leaderboards/standings.csv');
    const teams = standings.map((s) => s.team_id);
    writeH2HMatrixCSV(matches, teams, 'outputs/h2h_matrices/h2h_matrix.csv');
    exportLeaderboards(standings);
    logger.info('Demo OK → outputs generados en outputs/');
  });

program.parse();

