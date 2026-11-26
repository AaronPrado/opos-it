import Dexie, { type Table } from 'dexie';
import type { Confidence } from '../domain/quizSession';
import type { FailedEntry } from '../domain/failedList';
import type { LeitnerCard } from '../domain/leitner';
import type { ReviewRecord } from '../content/overlay';
import type { Question } from '../schemas/content';

export type StudyMode = 'practice' | 'mock' | 'review' | 'errors';

export interface AnswerRecord {
  id?: number;
  sessionId: string;
  questionId: string;
  moduleId: string;
  topicId: string;
  mode: StudyMode;
  /** Original option index, or null when left blank. */
  chosen: number | null;
  correct: boolean;
  confidence: Confidence;
  ms: number;
  /** ISO timestamp. */
  at: string;
}

export interface SessionRecord {
  id: string;
  mode: StudyMode;
  profileId: string;
  startedAt: string;
  finishedAt?: string;
  questionIds: string[];
  config: Record<string, unknown>;
  summary?: {
    correct: number;
    wrong: number;
    blank: number;
    totalMs: number;
    /** Mock exams: grade on 10 and on the exam scale. */
    score10?: number;
    scaled?: number;
    maxPoints?: number;
  };
}

export interface ExerciseAttempt {
  id?: number;
  /** Generator id, or "sql" / "paper" for code practice. */
  kind: string;
  variant: string;
  seed: number;
  correct: boolean;
  /** ISO timestamp. */
  at: string;
}

export interface PaperAttempt {
  id?: number;
  exerciseId: string;
  lang: 'java' | 'cpp';
  code: string;
  /** Rubric criterion id -> score (0..2). */
  scores: Record<string, number>;
  total: number;
  max: number;
  /** Time spent writing, in ms. */
  ms: number;
  /** ISO timestamp. */
  at: string;
}

export interface StoredReview extends ReviewRecord {
  id?: number;
  /** True once the review has been sent to the shared backend. */
  synced?: boolean;
}

export interface LocalQuestion {
  id: string;
  moduleId: string;
  question: Question;
  importedAt: string;
  synced?: boolean;
}

export interface SettingRecord {
  key: string;
  value: unknown;
}

export class OposDb extends Dexie {
  answers!: Table<AnswerRecord, number>;
  sessions!: Table<SessionRecord, string>;
  settings!: Table<SettingRecord, string>;
  failed!: Table<FailedEntry, string>;
  leitner!: Table<LeitnerCard, string>;
  exercises!: Table<ExerciseAttempt, number>;
  paperAttempts!: Table<PaperAttempt, number>;
  reviews!: Table<StoredReview, number>;
  localQuestions!: Table<LocalQuestion, string>;

  constructor(name = 'opos-it') {
    super(name);
    this.version(1).stores({
      answers: '++id, sessionId, questionId, moduleId, mode, at',
      sessions: 'id, mode, startedAt',
      settings: 'key',
    });
    this.version(2).stores({
      failed: 'questionId, moduleId, lastFailedAt, failCount',
      leitner: 'questionId, moduleId, dueAt, box',
    });
    this.version(3).stores({
      exercises: '++id, kind, at',
    });
    this.version(4).stores({
      paperAttempts: '++id, exerciseId, at',
    });
    this.version(5).stores({
      reviews: '++id, questionId, at',
      localQuestions: 'id, moduleId',
    });
  }
}

export const db = new OposDb();
