# PrepEdge Questions API

A **zero-database** standalone REST API for NEET/JEE questions.  
All questions live in JSON files — no Postgres, no MongoDB, nothing.

---

## 🚀 Start in 2 commands

```bash
npm install
npm start
# → http://localhost:4000
```

---

## 📦 Question Bank

| File | Subject | Questions |
|------|---------|-----------|
| `data/biology.json` | Biology (NEET) | 150+ |
| `data/mathematics.json` | Mathematics (JEE) | 100+ |
| `data/physics.json` | Physics (Both) | 50+ |
| `data/chemistry.json` | Chemistry (Both) | 35+ |

**Total: 350+ questions out of the box — add more anytime by editing JSON files.**

---

## 📡 API Endpoints

### `GET /api/questions`
List questions with optional filters.

**Query params:**
| Param | Example | Description |
|-------|---------|-------------|
| `subject` | `Biology` | Filter by subject |
| `chapter` | `Genetics` | Filter by chapter (partial match) |
| `topic` | `DNA` | Filter by topic (partial match) |
| `difficulty` | `HARD` | EASY / MEDIUM / HARD |
| `examType` | `NEET` | NEET / JEE / BOTH |
| `year` | `2023` | PYQ year |
| `search` | `photosynthesis` | Full-text search |
| `page` | `1` | Page number |
| `limit` | `20` | Results per page (max 100) |
| `sort` | `difficulty` | Sort by: `default`, `difficulty`, `year` |
| `quiz` | `true` | Include correct answers (for quiz mode) |

**Example:**
```
GET /api/questions?subject=Biology&difficulty=HARD&examType=NEET&page=1&limit=10
```

---

### `GET /api/questions/random`
Get N random questions (perfect for generating tests).

```
GET /api/questions/random?n=30&subject=Mathematics&difficulty=MEDIUM
```

---

### `GET /api/questions/:id`
Get a single question by ID (includes correct answer + explanation).

```
GET /api/questions/bio_001
```

---

### `GET /api/subjects`
List all subjects with chapter counts.

---

### `GET /api/chapters?subject=Biology`
List all chapters (optionally filtered by subject).

---

### `GET /api/stats`
Overview: total questions, by subject, by difficulty, by exam type.

---

### `GET /api/daily?examType=NEET`
Get today's daily challenge question (deterministic by day-of-year).

---

### `POST /api/questions`
Add a single question (requires `x-api-key` header if `ADMIN_API_KEY` env is set).

```json
{
  "subject": "Physics",
  "chapter": "Mechanics",
  "topic": "Newton's Laws",
  "difficulty": "MEDIUM",
  "year": 2024,
  "examType": "BOTH",
  "questionText": "...",
  "optionA": "...", "optionB": "...", "optionC": "...", "optionD": "...",
  "correctAnswer": "B",
  "explanation": "..."
}
```

---

### `POST /api/questions/bulk`
Add many questions at once (requires `x-api-key`).

```json
{ "questions": [ {...}, {...}, ... ] }
```

Custom questions are saved to `data/custom.json` and persist across restarts.

---

### `POST /api/reload`
Reload all JSON files from disk (no restart needed after adding files).

---

## 🔌 Using with the Main App

In your Next.js app, replace the Prisma question calls with API calls:

```typescript
// lib/questions-api.ts
const API_URL = process.env.QUESTIONS_API_URL || "http://localhost:4000";

export async function getQuestions(filters = {}) {
  const params = new URLSearchParams(filters as any);
  const res = await fetch(`${API_URL}/api/questions?${params}`);
  return res.json();
}

export async function getRandomQuestions(n: number, filters = {}) {
  const params = new URLSearchParams({ n: String(n), ...filters as any });
  const res = await fetch(`${API_URL}/api/questions/random?${params}`);
  return res.json();
}
```

Add to your main app `.env`:
```
QUESTIONS_API_URL=http://localhost:4000
```

---

## ➕ Adding More Questions

**Option 1: Edit JSON directly**  
Open `data/biology.json` (or any file) and add entries following the same structure. Then call `POST /api/reload` or restart.

**Option 2: Via API**  
`POST /api/questions/bulk` with your JSON array.

**Option 3: Add new subject file**  
Create `data/physics2.json`, restart the server — it auto-loads all JSON files in the `data/` folder.

---

## 📋 Question JSON Schema

```json
{
  "id": "bio_001",              // unique string ID
  "subject": "Biology",         // Biology | Physics | Chemistry | Mathematics
  "chapter": "Cell Biology",    // chapter name
  "topic": "Cell Organelles",   // specific topic
  "difficulty": "MEDIUM",       // EASY | MEDIUM | HARD
  "year": 2023,                 // PYQ year (null if not from past paper)
  "examType": "NEET",           // NEET | JEE | BOTH
  "questionText": "...",        // full question text
  "optionA": "...",             // option A text
  "optionB": "...",             // option B text
  "optionC": "...",             // option C text
  "optionD": "...",             // option D text
  "correctAnswer": "B",         // A | B | C | D
  "explanation": "..."          // detailed explanation
}
```

---

## 🚢 Deploy to Railway / Render (free)

1. Push this folder to GitHub
2. Connect to [Railway](https://railway.app) or [Render](https://render.com)
3. Set `PORT` env variable (or use their default)
4. Deploy — done!

No database needed. The JSON files are part of the repo.
