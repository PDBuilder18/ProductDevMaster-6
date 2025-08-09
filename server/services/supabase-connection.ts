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
  
  // Handle Transaction Pooler URLs that have special format
  if (cleanUrl.includes('?pgbouncer=true')) {
    console.log('Detected pgbouncer URL format');
    // For transaction pooler URLs, ensure proper format
    cleanUrl = cleanUrl.replace('pgbouncer=true', 'pgbouncer=true&sslmode=require');
  }
  
  // Fix common Supabase URL issues with hostname encoding
  if (cleanUrl.includes('@#')) {
    // This is likely a malformed hostname issue
    cleanUrl = cleanUrl.replace('@#', '@');
  }
  
  // Try standard connection first
  try {
    const url = new URL(cleanUrl);
    console.log('Parsed hostname from connection string:', url.hostname);
    
    // Check if hostname looks wrong (api. instead of db.)
    if (url.hostname.includes('api.') && url.hostname.includes('supabase.co')) {
      console.log('Detected incorrect hostname format, fixing...');
      const correctedHostname = url.hostname.replace('api.', 'db.');
      const correctedUrl = cleanUrl.replace(url.hostname, correctedHostname);
      console.log('Corrected hostname to:', correctedHostname);
      
      const sql = neon(correctedUrl);
      return drizzle(sql);
    }
    
    // For Supabase, ensure we're using the correct hostname format
    if (url.hostname.includes('supabase.co')) {
      const sql = neon(cleanUrl);
      return drizzle(sql);
    }
    
    const sql = neon(cleanUrl);
    return drizzle(sql);
  } catch (error) {
    console.warn('Initial connection failed, trying URL reconstruction:', error);
    
    // Extract components manually for problematic URLs
    const match = connectionString.match(/postgresql:\/\/([^:]+):([^@#]+)@#?([^:\/]+):(\d+)\/(.+)/);
    if (match) {
      const [, user, password, host, port, database] = match;
      
      // Clean the hostname of any special characters
      let cleanHost = host.replace(/^[#@]*/, '');
      
      // Fix hostname resolution - Supabase database uses db.* not api.*
      if (cleanHost.includes('supabase.co')) {
        console.log('Processing Supabase hostname:', cleanHost);
        
        if (cleanHost.startsWith('db.')) {
          // Already correct format
          console.log('Hostname already in correct db. format');
        } else if (cleanHost.includes('.supabase.co')) {
          // Replace any api./aws-0-*/etc prefixes with db.
          const originalHost = cleanHost;
          cleanHost = cleanHost.replace(/^[^.]+\./, 'db.');
          console.log(`Fixed hostname from ${originalHost} to ${cleanHost}`);
        } else {
          // Just the project ref, add the full hostname
          cleanHost = `db.${cleanHost}.supabase.co`;
          console.log('Added full hostname:', cleanHost);
        }
      }
      
      // Extract query parameters from database part
      const dbParts = database.split('?');
      const dbName = dbParts[0];
      const queryString = dbParts[1] ? `?${dbParts[1]}` : '?sslmode=require';
      
      // Construct a clean URL with properly encoded password
      const reconstructedUrl = `postgresql://${user}:${encodeURIComponent(password)}@${cleanHost}:${port}/${dbName}${queryString}`;
      console.log('Reconstructed URL with correct hostname:', cleanHost);
      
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
      
      // Test connection asynchronously without blocking
      this.testConnection().then(success => {
        if (success) {
          console.log('Supabase connection test passed, creating tables...');
          this.ensureTablesExist().then(() => {
            console.log('Supabase tables created successfully - data will be stored in database');
            this.isConnected = true;
          }).catch(err => {
            console.warn('Failed to create tables:', err);
            console.log('Will continue using fallback storage');
            this.isConnected = false;
          });
        } else {
          console.warn('Connection test failed - will use fallback storage for now');
          this.isConnected = false;
          // Retry connection periodically
          this.retryConnection();
        }
      });
    } catch (error) {
      console.error('Failed to connect to Supabase:', error);
      this.isConnected = false;
    }
  }

  private retryConnection() {
    // Retry connection every 30 seconds
    setTimeout(() => {
      if (!this.isConnected) {
        console.log('Retrying Supabase connection...');
        this.testConnection().then(success => {
          if (success) {
            this.isConnected = true;
            console.log('Supabase connection restored!');
            this.ensureTablesExist().catch(console.warn);
          } else {
            this.retryConnection(); // Keep retrying
          }
        });
      }
    }, 30000);
  }

  private async testConnection(): Promise<boolean> {
    try {
      const result = await this.db.execute('SELECT 1 as test');
      console.log('Supabase connection test successful, result:', result?.length || 'no length');
      return true;
    } catch (error) {
      console.error('Supabase connection test failed:', error);
      // Log specific error details for debugging
      if (error instanceof Error && 'cause' in error) {
        console.error('Connection error cause:', error.cause);
      }
      return false;
    }
  }

  private async ensureTablesExist(): Promise<void> {
    try {
      console.log('Creating Supabase tables...');
      
      // Create sessions table with Supabase-compatible timestamp format
      await this.db.execute(`
        CREATE TABLE IF NOT EXISTS sessions (
          id SERIAL PRIMARY KEY,
          session_id TEXT NOT NULL UNIQUE,
          current_stage TEXT NOT NULL DEFAULT 'problem-discovery',
          completed_stages TEXT[] NOT NULL DEFAULT '{}',
          conversation_history JSONB[] NOT NULL DEFAULT '{}',
          data JSONB NOT NULL DEFAULT '{}',
          created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
        );
      `);

      // Create feedback table with Supabase-compatible timestamp format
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
          created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
        );
      `);

      // Create indexes for performance
      await this.db.execute(`
        CREATE INDEX IF NOT EXISTS idx_sessions_session_id ON sessions(session_id);
        CREATE INDEX IF NOT EXISTS idx_sessions_current_stage ON sessions(current_stage);
        CREATE INDEX IF NOT EXISTS idx_feedback_session_id ON feedback(session_id);
        CREATE INDEX IF NOT EXISTS idx_feedback_created_at ON feedback(created_at);
      `);

      // Enable RLS and create policies for Supabase
      await this.db.execute(`
        ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
        ALTER TABLE feedback ENABLE ROW LEVEL SECURITY;
      `);
      
      await this.db.execute(`
        CREATE POLICY IF NOT EXISTS "Allow all operations on sessions" ON sessions FOR ALL USING (true);
        CREATE POLICY IF NOT EXISTS "Allow all operations on feedback" ON feedback FOR ALL USING (true);
      `);

      console.log('Supabase tables, indexes, and policies created successfully');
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
    console.log('Creating feedback with data:', feedbackData);
    
    // Always save to fallback storage first to ensure data persistence
    const fallbackResult = await this.fallbackStorage.createFeedback(feedbackData);
    console.log('Feedback saved to fallback storage with ID:', fallbackResult.id);
    
    // Also try to save to Supabase if connected
    if (this.isConnected) {
      try {
        console.log('Attempting to save feedback to Supabase database...');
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

        console.log('SUCCESS: Feedback saved to Supabase database with ID:', result[0].id);
        return result[0]; // Return Supabase result if successful
      } catch (error) {
        console.error('Supabase error creating feedback, but fallback succeeded:', error);
        this.isConnected = false; // Mark connection as failed for future requests
      }
    } else {
      console.log('Supabase not connected - feedback only saved to fallback storage');
    }
    
    // Return fallback result if Supabase failed or not connected
    return fallbackResult;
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