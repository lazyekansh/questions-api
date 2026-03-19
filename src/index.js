import express from "express";
import cors from "cors";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// ─── Load all question banks into memory ─────────────────────────────────────
const DATA_DIR = path.join(__dirname, "../data");

function loadQuestions() {
  const files = ["biology", "mathematics", "physics", "chemistry"];
  let all = [];
  for (const f of files) {
    const filePath = path.join(DATA_DIR, `${f}.json`);
    if (fs.existsSync(filePath)) {
      const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));
      all = all.concat(data);
      console.log(`  Loaded ${data.length} ${f} questions`);
    }
  }
  console.log(`✅ Total questions loaded: ${all.length}`);
  return all;
}

let questions = loadQuestions();

// ─── Helper: parse filters from query params ─────────────────────────────────
function applyFilters(qs, query) {
  let result = [...qs];

  if (query.subject) {
    result = result.filter(q => q.subject.toLowerCase() === query.subject.toLowerCase());
  }
  if (query.chapter) {
    result = result.filter(q => q.chapter.toLowerCase().includes(query.chapter.toLowerCase()));
  }
  if (query.topic) {
    result = result.filter(q => q.topic.toLowerCase().includes(query.topic.toLowerCase()));
  }
  if (query.difficulty) {
    result = result.filter(q => q.difficulty.toUpperCase() === query.difficulty.toUpperCase());
  }
  if (query.examType) {
    result = result.filter(q => q.examType === query.examType || q.examType === "BOTH");
  }
  if (query.year) {
    result = result.filter(q => q.year === parseInt(query.year));
  }
  if (query.search) {
    const s = query.search.toLowerCase();
    result = result.filter(q =>
      q.questionText.toLowerCase().includes(s) ||
      q.chapter.toLowerCase().includes(s) ||
      q.topic.toLowerCase().includes(s)
    );
  }

  return result;
}

// ─── Routes ──────────────────────────────────────────────────────────────────

// GET /health
app.get("/health", (req, res) => {
  res.json({ status: "ok", total: questions.length, timestamp: new Date().toISOString() });
});

// GET /api/questions — paginated, filterable list
app.get("/api/questions", (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));

    let filtered = applyFilters(questions, req.query);

    // Sort
    const sort = req.query.sort || "default";
    if (sort === "difficulty") {
      const order = { EASY: 1, MEDIUM: 2, HARD: 3 };
      filtered.sort((a, b) => (order[a.difficulty] || 2) - (order[b.difficulty] || 2));
    } else if (sort === "year") {
      filtered.sort((a, b) => (b.year || 0) - (a.year || 0));
    }

    const total = filtered.length;
    const totalPages = Math.ceil(total / limit);
    const data = filtered.slice((page - 1) * limit, page * limit);

    // Strip correct answer from list view (only send for quiz mode)
    const quiz = req.query.quiz === "true";
    const output = quiz ? data : data.map(({ correctAnswer, explanation, ...rest }) => rest);

    res.json({
      questions: output,
      meta: { total, page, limit, totalPages, hasNext: page < totalPages, hasPrev: page > 1 }
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch questions", details: err.message });
  }
});

// GET /api/questions/random — get N random questions (for quiz generation)
app.get("/api/questions/random", (req, res) => {
  try {
    const n = Math.min(200, Math.max(1, parseInt(req.query.n) || 10));
    let pool = applyFilters(questions, req.query);

    if (pool.length === 0) {
      return res.status(404).json({ error: "No questions found for given filters" });
    }

    // Fisher-Yates shuffle
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    res.json({ questions: shuffled.slice(0, Math.min(n, shuffled.length)) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/questions/:id — single question with answer
app.get("/api/questions/:id", (req, res) => {
  const q = questions.find(q => q.id === req.params.id);
  if (!q) return res.status(404).json({ error: "Question not found" });
  res.json(q);
});

// GET /api/subjects — list all subjects with counts
app.get("/api/subjects", (req, res) => {
  const map = {};
  for (const q of questions) {
    if (!map[q.subject]) map[q.subject] = { subject: q.subject, count: 0, chapters: new Set() };
    map[q.subject].count++;
    map[q.subject].chapters.add(q.chapter);
  }
  const result = Object.values(map).map(s => ({
    ...s,
    chapters: [...s.chapters].sort()
  }));
  res.json(result);
});

// GET /api/chapters — list chapters (optionally filtered by subject)
app.get("/api/chapters", (req, res) => {
  let pool = req.query.subject
    ? questions.filter(q => q.subject.toLowerCase() === req.query.subject.toLowerCase())
    : questions;

  const map = {};
  for (const q of pool) {
    const key = `${q.subject}::${q.chapter}`;
    if (!map[key]) map[key] = { subject: q.subject, chapter: q.chapter, count: 0, topics: new Set() };
    map[key].count++;
    map[key].topics.add(q.topic);
  }

  res.json(Object.values(map).map(c => ({ ...c, topics: [...c.topics].sort() })));
});

// GET /api/stats — overall stats
app.get("/api/stats", (req, res) => {
  const bySubject = {};
  const byDifficulty = { EASY: 0, MEDIUM: 0, HARD: 0 };
  const byExamType = { NEET: 0, JEE: 0, BOTH: 0 };
  const years = new Set();

  for (const q of questions) {
    bySubject[q.subject] = (bySubject[q.subject] || 0) + 1;
    byDifficulty[q.difficulty] = (byDifficulty[q.difficulty] || 0) + 1;
    byExamType[q.examType] = (byExamType[q.examType] || 0) + 1;
    if (q.year) years.add(q.year);
  }

  res.json({
    total: questions.length,
    bySubject,
    byDifficulty,
    byExamType,
    yearRange: { min: Math.min(...years), max: Math.max(...years) },
    years: [...years].sort((a, b) => b - a)
  });
});

// GET /api/daily?examType=NEET — get the daily challenge question
app.get("/api/daily", (req, res) => {
  const examType = req.query.examType || "NEET";
  const pool = questions.filter(q => q.examType === examType || q.examType === "BOTH");
  if (pool.length === 0) return res.status(404).json({ error: "No questions found" });

  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
  const q = pool[dayOfYear % pool.length];
  res.json(q);
});

// POST /api/questions — add new question (admin; no auth in this standalone API — add API key in production)
app.post("/api/questions", (req, res) => {
  const apiKey = req.headers["x-api-key"];
  if (apiKey !== process.env.ADMIN_API_KEY && process.env.ADMIN_API_KEY) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const required = ["subject","chapter","topic","questionText","optionA","optionB","optionC","optionD","correctAnswer","explanation","examType"];
  for (const field of required) {
    if (!req.body[field]) return res.status(400).json({ error: `Missing field: ${field}` });
  }

  const newQ = {
    id: `custom_${Date.now()}`,
    difficulty: "MEDIUM",
    year: null,
    ...req.body
  };

  questions.push(newQ);

  // Persist to custom file
  const customPath = path.join(DATA_DIR, "custom.json");
  let custom = [];
  if (fs.existsSync(customPath)) custom = JSON.parse(fs.readFileSync(customPath, "utf-8"));
  custom.push(newQ);
  fs.writeFileSync(customPath, JSON.stringify(custom, null, 2));

  res.status(201).json(newQ);
});

// POST /api/questions/bulk — bulk import
app.post("/api/questions/bulk", (req, res) => {
  const apiKey = req.headers["x-api-key"];
  if (apiKey !== process.env.ADMIN_API_KEY && process.env.ADMIN_API_KEY) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const { questions: newQs } = req.body;
  if (!Array.isArray(newQs)) return res.status(400).json({ error: "questions must be an array" });

  const added = newQs.map((q, i) => ({
    id: `bulk_${Date.now()}_${i}`,
    difficulty: "MEDIUM",
    year: null,
    ...q
  }));

  questions = questions.concat(added);

  const customPath = path.join(DATA_DIR, "custom.json");
  let custom = [];
  if (fs.existsSync(customPath)) custom = JSON.parse(fs.readFileSync(customPath, "utf-8"));
  fs.writeFileSync(customPath, JSON.stringify([...custom, ...added], null, 2));

  res.json({ added: added.length, total: questions.length });
});

// POST /api/reload — reload questions from disk (after adding files)
app.post("/api/reload", (req, res) => {
  questions = loadQuestions();
  res.json({ total: questions.length });
});

// ─── 404 ─────────────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

app.listen(PORT, () => {
  console.log(`\n🚀 Questions API running at http://localhost:${PORT}`);
  console.log(`   GET /api/questions          - list questions`);
  console.log(`   GET /api/questions/random   - random questions for quiz`);
  console.log(`   GET /api/questions/:id      - single question`);
  console.log(`   GET /api/subjects           - all subjects`);
  console.log(`   GET /api/chapters           - all chapters`);
  console.log(`   GET /api/stats              - overview stats`);
  console.log(`   GET /api/daily              - daily challenge\n`);
});

export default app;
