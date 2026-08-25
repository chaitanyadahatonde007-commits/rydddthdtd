import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 4173;
const DATA_DIR = path.join(__dirname, 'data');
const STORE = path.join(DATA_DIR, 'studio.json');
fs.mkdirSync(DATA_DIR, { recursive: true });

const initial = {
  workspace: { name: 'Creator Studio', niche: 'AI & practical productivity', audience: 'Ambitious builders', voice: 'Clear, curious, credible' },
  integrations: { openai: false, gemini: false, tavily: false, youtube: false, ollama: Boolean(process.env.OLLAMA_BASE_URL) },
  projects: [
    { id: 'demo-1', title: 'The 5 AI workflows that save a solo creator 10 hours a week', format: 'YouTube video', status: 'Needs review', score: 92, createdAt: 'Today', hook: 'Most creators do not need more tools. They need five systems that actually work together.' },
    { id: 'demo-2', title: 'Stop using AI like a search box', format: 'Short', status: 'Draft', score: 88, createdAt: 'Yesterday', hook: 'AI is not a search box. Treat it like a junior teammate.' }
  ],
  research: [
    { source: 'YouTube', title: 'AI productivity systems gaining momentum', note: 'Strong repeat interest around local models, agent workflows, and content repurposing.', signal: 'High' },
    { source: 'Google Trends', title: '“AI workflow” search interest', note: 'Evergreen with periodic spikes. Best angle: demonstrate an exact before-and-after result.', signal: 'Medium' },
    { source: 'Community', title: 'Creators ask for a non-hype AI stack', note: 'Audience repeatedly requests real examples, costs, and setup time.', signal: 'High' }
  ],
  jobs: []
};
function load() { try { return JSON.parse(fs.readFileSync(STORE, 'utf8')); } catch { return structuredClone(initial); } }
function save(db) { fs.writeFileSync(STORE, JSON.stringify(db, null, 2)); }
let db = load(); save(db);

app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const keyPresent = (name) => Boolean(process.env[name]);
function integrations() {
  return {
    openai: keyPresent('OPENAI_API_KEY'), gemini: keyPresent('GEMINI_API_KEY'), tavily: keyPresent('TAVILY_API_KEY'),
    youtube: keyPresent('YOUTUBE_API_KEY') || (keyPresent('YOUTUBE_CLIENT_ID') && keyPresent('YOUTUBE_CLIENT_SECRET')), ollama: Boolean(process.env.OLLAMA_BASE_URL)
  };
}
app.get('/api/state', (_req, res) => res.json({ ...db, integrations: integrations() }));

app.put('/api/workspace', (req, res) => {
  const allowed = ['name', 'niche', 'audience', 'voice', 'channelId'];
  for (const key of allowed) {
    if (typeof req.body[key] === 'string') db.workspace[key] = req.body[key].trim().slice(0, 280);
  }
  save(db); res.json(db.workspace);
});

app.get('/api/youtube/videos', async (_req, res) => {
  const channelId = db.workspace.channelId;
  if (!channelId) return res.status(400).json({ error: 'Add your YouTube channel ID in Settings first.' });
  if (!process.env.YOUTUBE_API_KEY) return res.status(400).json({ error: 'Add YOUTUBE_API_KEY to your local .env, then restart StudioNova.' });
  try {
    const params = new URLSearchParams({ part: 'snippet', channelId, maxResults: '12', order: 'date', type: 'video', key: process.env.YOUTUBE_API_KEY });
    const response = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`);
    const payload = await response.json();
    if (!response.ok) return res.status(response.status).json({ error: payload.error?.message || 'YouTube could not return videos.' });
    const videos = payload.items.map(item => ({
      id: item.id.videoId, title: item.snippet.title, publishedAt: item.snippet.publishedAt,
      thumbnail: item.snippet.thumbnails?.medium?.url || item.snippet.thumbnails?.default?.url,
      description: item.snippet.description, url: `https://www.youtube.com/watch?v=${item.id.videoId}`
    }));
    res.json({ videos });
  } catch { res.status(502).json({ error: 'Could not contact the YouTube API. Check your network and retry.' }); }
});

app.post('/api/projects', (req, res) => {
  const topic = String(req.body.topic || '').trim();
  if (!topic) return res.status(400).json({ error: 'A topic is required.' });
  const item = { id: crypto.randomUUID(), title: topic, format: req.body.format || 'YouTube video', status: 'Researching', score: 0, createdAt: 'Just now', hook: '' };
  db.projects.unshift(item); save(db); res.status(201).json(item);
});

app.post('/api/research', async (req, res) => {
  const query = String(req.body.query || '').trim();
  if (!query) return res.status(400).json({ error: 'A research query is required.' });
  const results = await research(query);
  db.research = results; save(db); res.json({ query, results, live: Boolean(process.env.TAVILY_API_KEY) });
});

async function research(query) {
  if (process.env.TAVILY_API_KEY) {
    try {
      const r = await fetch('https://api.tavily.com/search', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ api_key: process.env.TAVILY_API_KEY, query: `${query} YouTube creator research`, search_depth: 'advanced', max_results: 6, include_answer: true }) });
      const data = await r.json();
      if (r.ok && data.results?.length) return data.results.map((x, i) => ({ source: new URL(x.url).hostname.replace('www.', ''), title: x.title, note: x.content?.slice(0, 190) || 'Relevant source found by research agent.', signal: i < 2 ? 'High' : 'Medium', url: x.url }));
    } catch { /* Uses useful offline mode below. */ }
  }
  return [
    { source: 'Research brief', title: `${query}: audience opportunity map`, note: 'Connect a specific audience pain to an observable outcome. Validate claims with primary sources before recording.', signal: 'High' },
    { source: 'YouTube pattern', title: 'Winning structure: promise → proof → practical steps', note: 'Use a fast first 15 seconds, concrete examples, and remove any unverified claims.', signal: 'High' },
    { source: 'Editorial checklist', title: 'Differentiate with original analysis', note: 'Add your experience, testing, interviews, or data—do not repackage another creator’s work.', signal: 'Medium' }
  ];
}

app.post('/api/projects/:id/generate', async (req, res) => {
  const project = db.projects.find(x => x.id === req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  const packageData = await createPackage(project.title, project.format);
  Object.assign(project, { ...packageData, status: 'Needs review', score: 91 }); save(db); res.json(project);
});

async function createPackage(topic, format) {
  const prompt = `You are a careful YouTube editorial strategist. Create a high-quality original package for: ${topic}. Format: ${format}. Return ONLY JSON with title, hook, outline (array of 5 short sections), description, thumbnailText, factCheck (array). Avoid unsupported claims, plagiarism, clickbait, and dangerous advice.`;
  if (process.env.OPENAI_API_KEY) {
    try {
      const r = await fetch(process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1/chat/completions', { method: 'POST', headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: process.env.OPENAI_MODEL || 'gpt-4o-mini', messages: [{ role: 'user', content: prompt }], response_format: { type: 'json_object' }, temperature: .65 }) });
      const data = await r.json(); if (r.ok) return JSON.parse(data.choices[0].message.content);
    } catch { /* deterministic local editor fallback */ }
  }
  return {
    title: topic.length > 62 ? topic.slice(0, 59) + '...' : topic,
    hook: `The gap between good intentions and repeatable results is a system. Here is a clear way to build one around ${topic}.`,
    outline: ['Open with the real problem and a measurable promise', 'Show the current workflow and where it breaks', 'Teach the framework step by step', 'Demonstrate one original, practical example', 'Summarize, state limitations, and offer the next action'],
    description: `A practical, original guide to ${topic}. This episode focuses on useful steps, trade-offs, and what to validate before you adopt the workflow.`,
    thumbnailText: 'BUILD THE SYSTEM',
    factCheck: ['Verify every statistic and product capability against a primary source.', 'Use only licensed or original visual and audio assets.', 'Review for audience suitability and disclose realistic AI use where applicable.']
  };
}

app.post('/api/projects/:id/render', (req, res) => {
  const project = db.projects.find(x => x.id === req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  const job = { id: crypto.randomUUID(), projectId: project.id, type: 'Render package', status: 'Queued', createdAt: new Date().toISOString() };
  db.jobs.unshift(job); project.status = 'Production queue'; save(db);
  // Real renderer adapter point: FFmpeg/Remotion + local TTS/image providers. Never publish directly from a renderer.
  setTimeout(() => { const state = load(); const j = state.jobs.find(x => x.id === job.id); const p = state.projects.find(x => x.id === project.id); if (j) j.status = 'Ready for review'; if (p) p.status = 'Ready for approval'; db = state; save(db); }, 2200);
  res.status(202).json(job);
});

app.post('/api/projects/:id/publish', (req, res) => {
  const project = db.projects.find(x => x.id === req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  if (req.body.confirmation !== 'I APPROVE') return res.status(400).json({ error: 'Explicit approval is required before a channel upload.' });
  // Intentional safety gate. Wire official OAuth YouTube Data API upload here after human approval.
  project.status = integrations().youtube ? 'Approved — connect OAuth upload' : 'Approved — YouTube OAuth not configured'; save(db);
  res.json({ project, message: 'Approval recorded. Publishing is intentionally an explicit OAuth action, not unattended automation.' });
});

app.get('*', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.listen(PORT, '0.0.0.0', () => console.log(`StudioNova running at http://0.0.0.0:${PORT}`));
