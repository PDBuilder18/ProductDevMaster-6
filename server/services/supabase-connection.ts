import { drizzle } from 'drizzle-orm/neon-http';
import { neon } from '@neondatabase/serverless';
import { sessions, feedback, type Session, type InsertSession, type InsertFeedback, type Feedback } from '@shared/schema';
import { eq, and, desc } from 'drizzle-orm';
import { IStorage, MemStorage } from '../storage';

/**
 * Special connection handler for Supabase URLs that may contain problematic characters
 */
function createSupabaseConnection(connectionString: string) {
  // Handle various Supabase URL formats
  let cleanUrl = connectionString.trim();
  
  console.log('Processing Supabase connection string...');
  
  // Fix common Supabase URL issues
  if (cleanUrl.includes('@#')) {
    // Replace @# with @ and encode the # in hostname
    cleanUrl = cleanUrl.replace('@#', '@');
    cleanUrl = cleanUrl.replace('#', '%23');
  }
  
  // Try to parse and fix password encoding issues
  try {
    const url = new URL(cleanUrl);
    console.log('Connecting to Supabase database:', url.hostname);
    
    // Test if URL parsing succeeded
    const sql = neon(cleanUrl);
    return drizzle(sql);
  } catch (error) {
    console.warn('URL parsing failed, trying manual reconstruction:', error);
    
    // Extract components manually for problematic URLs
    const match = connectionString.match(/postgresql:\/\/([^:]+):([^@]+)@([^:\/]+):(\d+)\/(.+)/);
    if (match) {
      const [, user, password, host, port, database] = match;
      
      // Remove any # and @ characters from hostname that might be leftover from password parsing
      const cleanHost = host.replace(/^#*@*/, '');
      
      // Construct a clean URL with properly encoded password
      const reconstructedUrl = `postgresql://${user}:${encodeURIComponent(password)}@${cleanHost}:${port}/${database}`;
      console.log('Trying reconstructed URL with cleaned hostname:', cleanHost);
      
      const sql = neon(reconstructedUrl);
      return drizzle(sql);
    }
    
    throw new Error('Unable to parse Supabase connection string');
  }
}

export class SupabaseStorage implements IStorage {
  private db: ReturnType<typeof drizzle>;
  private isConnected: boolean = false;
  private fallbackStorage: IStorage;

  constructor(connectionString: string, fallbackStorage?: IStorage) {
    // Use provided fallback or create one
    if (fallbackStorage) {
      this.fallbackStorage = fallbackStorage;
    } else {
      // Dynamic import for ES modules
      import('../persistent-storage.js').then(module => {
        this.fallbackStorage = new module.PersistentMemStorage();
      });
      // Temporary fallback until import completes
      this.fallbackStorage = new MemStorage();
    }
    
    try {
      this.db = createSupabaseConnection(connectionString);
      this.isConnected = true;
      console.log('Supabase connection established');
      
      // Test connection and create tables
      this.testConnection().then(success => {
        if (success) {
          this.ensureTablesExist().catch(err => {
            console.warn('Failed to create tables, using fallback storage:', err);
            this.isConnected = false;
          });
        } else {
          console.warn('Connection test failed, using fallback storage');
          this.isConnected = false;
        }
      });
    } catch (error) {
      console.error('Failed to connect to Supabase:', error);
      this.isConnected = false;
    }
  }

  private async testConnection(): Promise<boolean> {
    try {
      await this.db.execute('SELECT 1');
      return true;
    } catch (error) {
      console.error('Supabase connection test failed:', error);
      return false;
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
    if (!this.isConnected) {
      return this.fallbackStorage.getSession(sessionId);
    }
    
    try {
      const result = await this.db
        .select()
        .from(sessions)
        .where(eq(sessions.sessionId, sessionId))
        .limit(1);

      return result[0] || undefined;
    } catch (error) {
      console.error('Supabase error getting session, using fallback:', error);
      return this.fallbackStorage.getSession(sessionId);
    }
  }

  async createSession(sessionData: InsertSession): Promise<Session> {
    if (!this.isConnected) {
      return this.fallbackStorage.createSession(sessionData);
    }
    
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
      console.error('Supabase error creating session, using fallback:', error);
      return this.fallbackStorage.createSession(sessionData);
    }
  }

  async updateSession(sessionId: string, updates: Partial<Omit<Session, 'id' | 'sessionId' | 'createdAt'>>): Promise<Session> {
    if (!this.isConnected) {
      return this.fallbackStorage.updateSession(sessionId, updates);
    }
    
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
      console.error('Supabase error updating session, using fallback:', error);
      return this.fallbackStorage.updateSession(sessionId, updates);
    }
  }

  async createFeedback(feedbackData: InsertFeedback): Promise<Feedback> {
    if (!this.isConnected) {
      return this.fallbackStorage.createFeedback(feedbackData);
    }
    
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
      console.error('Supabase error creating feedback, using fallback:', error);
      return this.fallbackStorage.createFeedback(feedbackData);
    }
  }

  async getAllFeedback(): Promise<Feedback[]> {
    if (!this.isConnected) {
      return this.fallbackStorage.getAllFeedback();
    }
    
    try {
      const result = await this.db
        .select()
        .from(feedback)
        .orderBy(desc(feedback.createdAt));

      return result;
    } catch (error) {
      console.error('Supabase error getting feedback, using fallback:', error);
      return this.fallbackStorage.getAllFeedback();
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