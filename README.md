Yasser League S2 — BO1 SRR Standings Engine (TypeScript ESM)

Requisitos
- Node 18+

Instalación
- npm i

Reglas clave
- Formato: BO1, 10 equipos, Single Round Robin (9 partidos por equipo, 45 totales).
- Puntos: win=1, loss=0. WO cuenta como win=1, K/D/A=0/0/0, no aporta a avg_win_time.
- KDA Total: (ΣKills + ΣAssists) / MAX(1, ΣDeaths).
- Avg Win Time: promedio de duración de victorias reales (excluye WO y derrotas).
- Desempates: H2H (2 equipos) → Mini-Liga (pts_mini → kda_total_mini → avg_win_time_mini) → si persiste, marcar tiebreak_needed.

Estructura principal
- data/matches.csv (cabecera oficial vacía)
- samples/matches_sample.csv (demo completa 45 partidos)
- outputs/h2h_matrices/, outputs/leaderboards/
- src/server.ts (Express API)
- src/bin/yl.ts (CLI Commander)
- src/lib/* (módulos de lógica)

CLI rápido
- Validar: `npm run cli -- validate -m samples/matches_sample.csv --strict`
- Generar outputs: `npm run ops:export -- -m samples/matches_sample.csv`

API
- Dev: `npm run dev` (tsx src/server.ts)
- Endpoints: `/health`, `/api/standings`, `/api/leaderboards/{kda_team|fast_wins|kills_team}`

Docker
- `docker build -t yasser-league-s2 .`
- `docker run -p 3000:3000 yasser-league-s2`

Carga de partidos
- Editar `data/matches.csv` con cabeceras exactas:
  `match_id,date,round,blue_id,red_id,winner_id,is_wo,blue_kills,blue_deaths,blue_assists,red_kills,red_deaths,red_assists,duration_sec,is_real_win`
- WO (walkover):
  - `is_wo=true`, `is_real_win=false`, `duration_sec=0`, `winner_id` válido (uno de `blue_id`/`red_id`).
  - El engine computa K/D/A=0/0/0 para ambos equipos.

Comandos útiles
- Validación estricta (dataset completo 45/9):
  `npm run ops:validate -- -m data/matches.csv`
- Export de outputs (standings CSV/JSON, leaderboards, H2H):
  `npm run ops:export -- -m data/matches.csv`
- Si el dataset aún no está completo (menos de 45 partidos), podés validar sin strict usando:
  `npm run cli -- validate -m data/matches.csv`

Otros comandos
- Pipeline completo (validate + build + export):
  `npm run ops:all`
- API en modo desarrollo (Express):
  `npm run dev` (API en http://localhost:3000)
- Mini‑Liga manual e impresión en consola:
  `npm run cli -- h2h --group T1,T3,T5`
