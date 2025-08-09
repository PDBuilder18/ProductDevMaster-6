import { sessions, feedback, type Session, type InsertSession, type InsertFeedback, type Feedback } from "@shared/schema";
import { nanoid } from "nanoid";

export interface IStorage {
  // Session management
  getSession(sessionId: string): Promise<Session | undefined>;
  createSession(session: InsertSession): Promise<Session>;
  updateSession(sessionId: string, updates: Partial<Omit<Session, 'id' | 'sessionId' | 'createdAt'>>): Promise<Session>;
  getAllSessions(): Promise<Session[]>;
  
  // Feedback
  createFeedback(feedback: InsertFeedback): Promise<Feedback>;
  getAllFeedback(): Promise<Feedback[]>;
  
  // Health check
  healthCheck?(): Promise<boolean>;
}

export class MemStorage implements IStorage {
  private sessions: Map<string, Session>;
  private feedbacks: Map<number, Feedback>;
  private currentSessionId: number;
  private currentFeedbackId: number;

  constructor() {
    this.sessions = new Map();
    this.feedbacks = new Map();
    this.currentSessionId = 1;
    this.currentFeedbackId = 1;
  }

  async getSession(sessionId: string): Promise<Session | undefined> {
    return this.sessions.get(sessionId);
  }

  async createSession(sessionData: InsertSession): Promise<Session> {
    const session: Session = {
      id: this.currentSessionId++,
      sessionId: sessionData.sessionId,
      currentStage: sessionData.currentStage || "problem-discovery",
      completedStages: sessionData.completedStages || [],
      conversationHistory: sessionData.conversationHistory || [],
      data: sessionData.data || {},
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.sessions.set(sessionData.sessionId, session);
    return session;
  }

  async updateSession(sessionId: string, updates: Partial<Omit<Session, 'id' | 'sessionId' | 'createdAt'>>): Promise<Session> {
    const existing = this.sessions.get(sessionId);
    if (!existing) {
      throw new Error('Session not found');
    }

    const updated: Session = {
      ...existing,
      ...updates,
      updatedAt: new Date(),
    };
    this.sessions.set(sessionId, updated);
    return updated;
  }

  async createFeedback(feedbackData: InsertFeedback): Promise<Feedback> {
    const feedback: Feedback = {
      id: this.currentFeedbackId++,
      ...feedbackData,
      improvements: feedbackData.improvements || null,
      mostValuable: feedbackData.mostValuable || null,
      wouldRecommend: feedbackData.wouldRecommend || null,
      recommendationReason: feedbackData.recommendationReason || null,
      createdAt: new Date(),
    };
    this.feedbacks.set(feedback.id, feedback);
    return feedback;
  }

  async getAllSessions(): Promise<Session[]> {
    return Array.from(this.sessions.values()).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async getAllFeedback(): Promise<Feedback[]> {
    return Array.from(this.feedbacks.values()).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async healthCheck(): Promise<boolean> {
    return true; // In-memory storage is always "healthy"
  }
}

// Database configuration with robust Supabase support
import { PersistentMemStorage } from './persistent-storage.js';
import { ReliableSupabaseStorage } from './services/supabase-connection-backup.js';
import { RealSupabaseStorage } from './services/real-supabase.js';
import { DirectSupabaseStorage } from './services/supabase-direct.js';
import { DatabaseStorage } from './services/database.js';

let storage: IStorage;

// Priority: SUPABASE_DATABASE_URL > DATABASE_URL 
const supabaseUrl = process.env.SUPABASE_DATABASE_URL;
const databaseUrl = process.env.DATABASE_URL;

// Check if DATABASE_URL has problematic characters, prefer SUPABASE_DATABASE_URL
let connectionString = supabaseUrl;
if (!connectionString && databaseUrl && !databaseUrl.includes('@#')) {
  connectionString = databaseUrl;
}

if (connectionString) {
  try {
    // Check if this is a Supabase URL (has supabase.com in hostname or explicitly set as SUPABASE_DATABASE_URL)
    if (supabaseUrl || connectionString.includes('supabase.com')) {
      console.log('🌐 Using Direct Supabase REST API connection...');
      storage = new DirectSupabaseStorage();
      console.log(`✅ Direct Supabase API storage${supabaseUrl ? ' (SUPABASE_DATABASE_URL)' : ' (DATABASE_URL)'}`);
    } else {
      // Standard PostgreSQL/Neon connection
      console.log('Using standard PostgreSQL connection...');
      storage = new DatabaseStorage(connectionString);
      console.log('Using standard database storage');
    }
  } catch (error) {
    console.error('Database connection failed, falling back to memory storage:', error);
    storage = new PersistentMemStorage();
    console.log('Using persistent memory storage (database connection failed)');
  }
} else {
  // No database configured
  storage = new PersistentMemStorage();
  console.log('Using persistent memory storage (no database configured)');
}

export { storage };
