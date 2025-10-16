import express from 'express';
import fs from 'node:fs';
import path from 'node:path';

const app = express();

// Simple CORS for all routes
app.use((_, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  next();
});

app.get('/health', (_req, res) => res.json({ ok: true }));

app.get('/api/standings', (_req, res) => {
  const jsonPath = path.join('outputs', 'standings.json');
  if (!fs.existsSync(jsonPath)) {
    res.status(404).json({ message: 'build required' });
    return;
  }
  try {
    const raw = fs.readFileSync(jsonPath, 'utf8');
    const data = JSON.parse(raw);
    res.json(data);
  } catch {
    res.status(500).json({ message: 'invalid standings json' });
  }
});

app.get('/api/leaderboards/:name', (req, res) => {
  const allowed = new Set(['kda_team', 'fast_wins', 'kills_team']);
  const { name } = req.params as { name: string };
  if (!allowed.has(name)) {
    res.status(404).json({ message: 'not found' });
    return;
  }
  const filePath = path.join('outputs', 'leaderboards', `${name}.json`);
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ message: 'build required' });
    return;
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const data = JSON.parse(raw);
    res.json(data);
  } catch {
    res.status(500).json({ message: 'invalid leaderboard json' });
  }
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
