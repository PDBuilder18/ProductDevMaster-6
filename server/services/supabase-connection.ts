import { drizzle } from 'drizzle-orm/neon-http';
import { neon } from '@neondatabase/serverless';
import { sessions, feedback, type Session, type InsertSession, type InsertFeedback, type Feedback } from '@shared/schema';
import { eq, and, desc } from 'drizzle-orm';
import { IStorage } from '../storage';

/**
 * Special connection handler for Supabase URLs that may contain problematic characters
 */
function createSupabaseConnection(connectionString: string) {
  // Handle various Supabase URL formats
  let cleanUrl = connectionString;
  
  // Fix common Supabase URL issues
  if (cleanUrl.includes('@#')) {
    // Replace @# with @ and encode the # in hostname
    cleanUrl = cleanUrl.replace('@#', '@');
    cleanUrl = cleanUrl.replace('#', '%23');
  }
  
  // Alternative approach: manually construct a clean URL
  try {
    // Try the cleaned URL first
    const sql = neon(cleanUrl);
    return drizzle(sql);
  } catch (error) {
    console.warn('Standard connection failed, trying manual URL construction:', error);
    
    // Extract components manually for problematic URLs
    const match = connectionString.match(/postgresql:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/(.+)/);
    if (match) {
      const [, user, password, host, port, database] = match;
      
      // Construct a clean URL
      const reconstructedUrl = `postgresql://${user}:${encodeURIComponent(password)}@${encodeURIComponent(host)}:${port}/${database}`;
      console.log('Trying reconstructed URL...');
      
      const sql = neon(reconstructedUrl);
      return drizzle(sql);
    }
    
    throw new Error('Unable to parse Supabase connection string');
  }
}

export class SupabaseStorage implements IStorage {
  private db: ReturnType<typeof drizzle>;
  private isConnected: boolean = false;

  constructor(connectionString: string) {
    try {
      this.db = createSupabaseConnection(connectionString);
      this.isConnected = true;
      console.log('Supabase connection established');
      
      // Create tables if they don't exist
      this.ensureTablesExist().catch(console.warn);
    } catch (error) {
      console.error('Failed to connect to Supabase:', error);
      this.isConnected = false;
      throw error;
    }
  }

  private async ensureTablesExist(): Promise<void> {
    try {
      // Create sessions table
      await this.db.execute(`
        CREATE TABLE IF NOT EXISTS sessions (
          id SERIAL PRIMARY KEY,
          session_id TEXT NOT NULL UNIQUE,
          current_stage TEXT NOT NULL DEFAULT 'problem-discovery',
          completed_stages TEXT[] NOT NULL DEFAULT '{}',
          conversation_history JSONB[] NOT NULL DEFAULT '{}',
          data JSONB NOT NULL DEFAULT '{}',
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        );
      `);

      // Create feedback table
      await this.db.execute(`
        CREATE TABLE IF NOT EXISTS feedback (
          id SERIAL PRIMARY KEY,
          session_id TEXT NOT NULL,
          rating INTEGER NOT NULL,
          helpfulness INTEGER NOT NULL,
          improvements TEXT,
          most_valuable TEXT,
          would_recommend TEXT,
          recommendation_reason TEXT,
          created_at TIMESTAMP NOT NULL DEFAULT NOW()
        );
      `);

      // Create indexes
      await this.db.execute(`
        CREATE INDEX IF NOT EXISTS idx_sessions_session_id ON sessions(session_id);
        CREATE INDEX IF NOT EXISTS idx_sessions_current_stage ON sessions(current_stage);
        CREATE INDEX IF NOT EXISTS idx_feedback_session_id ON feedback(session_id);
        CREATE INDEX IF NOT EXISTS idx_feedback_created_at ON feedback(created_at);
      `);

      console.log('Supabase tables and indexes created successfully');
    } catch (error) {
      console.error('Failed to create Supabase tables:', error);
      throw error;
    }
  }

  async getSession(sessionId: string): Promise<Session | undefined> {
    try {
      const result = await this.db
        .select()
        .from(sessions)
        .where(eq(sessions.sessionId, sessionId))
        .limit(1);

      return result[0] || undefined;
    } catch (error) {
      console.error('Supabase error getting session:', error);
      throw new Error('Failed to retrieve session');
    }
  }

  async createSession(sessionData: InsertSession): Promise<Session> {
    try {
      const result = await this.db
        .insert(sessions)
        .values({
          ...sessionData,
          currentStage: sessionData.currentStage || "problem-discovery",
          completedStages: sessionData.completedStages || [],
          conversationHistory: sessionData.conversationHistory || [],
          data: sessionData.data || {},
        })
        .returning();

      return result[0];
    } catch (error) {
      console.error('Supabase error creating session:', error);
      throw new Error('Failed to create session');
    }
  }

  async updateSession(sessionId: string, updates: Partial<Omit<Session, 'id' | 'sessionId' | 'createdAt'>>): Promise<Session> {
    try {
      const result = await this.db
        .update(sessions)
        .set({
          ...updates,
          updatedAt: new Date(),
        })
        .where(eq(sessions.sessionId, sessionId))
        .returning();

      if (result.length === 0) {
        throw new Error('Session not found');
      }

      return result[0];
    } catch (error) {
      console.error('Supabase error updating session:', error);
      throw new Error('Failed to update session');
    }
  }

  async createFeedback(feedbackData: InsertFeedback): Promise<Feedback> {
    try {
      const result = await this.db
        .insert(feedback)
        .values({
          ...feedbackData,
          improvements: feedbackData.improvements || null,
          mostValuable: feedbackData.mostValuable || null,
          wouldRecommend: feedbackData.wouldRecommend || null,
          recommendationReason: feedbackData.recommendationReason || null,
        })
        .returning();

      return result[0];
    } catch (error) {
      console.error('Supabase error creating feedback:', error);
      throw new Error('Failed to create feedback');
    }
  }

  async getAllFeedback(): Promise<Feedback[]> {
    try {
      const result = await this.db
        .select()
        .from(feedback)
        .orderBy(desc(feedback.createdAt));

      return result;
    } catch (error) {
      console.error('Supabase error getting feedback:', error);
      throw new Error('Failed to retrieve feedback');
    }
  }

  async healthCheck(): Promise<boolean> {
    if (!this.isConnected) return false;
    
    try {
      // Simple health check query
      await this.db.execute('SELECT 1');
      return true;
    } catch (error) {
      console.error('Supabase health check failed:', error);
      return false;
    }
  }
}