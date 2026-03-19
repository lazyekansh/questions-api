/**
 * Client for the standalone Questions API
 * Drop this into your Next.js app and point QUESTIONS_API_URL at your deployed API.
 */

const API_URL =
  process.env.QUESTIONS_API_URL ||
  process.env.NEXT_PUBLIC_QUESTIONS_API_URL ||
  "http://localhost:4000";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Question {
  id: string;
  subject: string;
  chapter: string;
  topic: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  year: number | null;
  examType: "NEET" | "JEE" | "BOTH";
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer?: "A" | "B" | "C" | "D"; // only present in quiz mode or single fetch
  explanation?: string;
}

export interface QuestionsResponse {
  questions: Question[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface QuestionFilters {
  subject?: string;
  chapter?: string;
  topic?: string;
  difficulty?: "EASY" | "MEDIUM" | "HARD";
  examType?: "NEET" | "JEE" | "BOTH";
  year?: number;
  search?: string;
  page?: number;
  limit?: number;
  sort?: "default" | "difficulty" | "year";
  quiz?: boolean;
}

// ─── API Functions ────────────────────────────────────────────────────────────

export async function getQuestions(
  filters: QuestionFilters = {}
): Promise<QuestionsResponse> {
  const params = new URLSearchParams();
  for (const [key, val] of Object.entries(filters)) {
    if (val !== undefined && val !== null && val !== "") {
      params.set(key, String(val));
    }
  }
  const res = await fetch(`${API_URL}/api/questions?${params}`, {
    next: { revalidate: 60 }, // cache for 60s in Next.js
  });
  if (!res.ok) throw new Error(`Questions API error: ${res.status}`);
  return res.json();
}

export async function getRandomQuestions(
  n: number,
  filters: Omit<QuestionFilters, "page" | "limit"> = {}
): Promise<Question[]> {
  const params = new URLSearchParams({ n: String(n) });
  for (const [key, val] of Object.entries(filters)) {
    if (val !== undefined) params.set(key, String(val));
  }
  const res = await fetch(`${API_URL}/api/questions/random?${params}`);
  if (!res.ok) throw new Error(`Questions API error: ${res.status}`);
  const data = await res.json();
  return data.questions;
}

export async function getQuestionById(id: string): Promise<Question> {
  const res = await fetch(`${API_URL}/api/questions/${id}`);
  if (!res.ok) throw new Error(`Question not found: ${id}`);
  return res.json();
}

export async function getSubjects(): Promise<
  { subject: string; count: number; chapters: string[] }[]
> {
  const res = await fetch(`${API_URL}/api/subjects`, { next: { revalidate: 300 } });
  if (!res.ok) throw new Error("Failed to fetch subjects");
  return res.json();
}

export async function getChapters(subject?: string): Promise<
  { subject: string; chapter: string; count: number; topics: string[] }[]
> {
  const url = subject
    ? `${API_URL}/api/chapters?subject=${encodeURIComponent(subject)}`
    : `${API_URL}/api/chapters`;
  const res = await fetch(url, { next: { revalidate: 300 } });
  if (!res.ok) throw new Error("Failed to fetch chapters");
  return res.json();
}

export async function getStats(): Promise<{
  total: number;
  bySubject: Record<string, number>;
  byDifficulty: Record<string, number>;
  byExamType: Record<string, number>;
  years: number[];
}> {
  const res = await fetch(`${API_URL}/api/stats`, { next: { revalidate: 300 } });
  if (!res.ok) throw new Error("Failed to fetch stats");
  return res.json();
}

export async function getDailyChallenge(
  examType: "NEET" | "JEE" = "NEET"
): Promise<Question> {
  const res = await fetch(`${API_URL}/api/daily?examType=${examType}`, {
    next: { revalidate: 3600 }, // revalidate once per hour
  });
  if (!res.ok) throw new Error("Failed to fetch daily challenge");
  return res.json();
}

export async function checkApiHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/health`, { signal: AbortSignal.timeout(3000) });
    return res.ok;
  } catch {
    return false;
  }
}
