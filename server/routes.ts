import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { optionalAuth, validateSessionAccess, AuthRequest } from "./middleware/auth";
import { aiRateLimitMiddleware } from "./middleware/security";
import { 
  insertSessionSchema, 
  insertFeedbackSchema, 
  workflowDataSchema,
  problemStatementSchema,
  marketResearchSchema,
  rootCauseSchema,
  existingSolutionsSchema,
  icpSchema,
  useCaseSchema,
  productRequirementsSchema,
  prioritizationSchema,
  type KnowledgeGraphStage,
  type ConversationMessage
} from "@shared/schema";
import { openaiService } from "./services/openai";
import { searchService } from "./services/search";
import { documentService } from "./services/document";
import { aiConversationService } from "./services/ai-conversation";

export async function registerRoutes(app: Express): Promise<Server> {
  // Session management
  app.post("/api/sessions", async (req, res) => {
    try {
      console.log("Creating session with data:", req.body);
      const sessionData = insertSessionSchema.parse(req.body);
      const session = await storage.createSession(sessionData);
      res.json(session);
    } catch (error: any) {
      console.log("Session creation error:", error);
      res.status(400).json({ error: error.message });
    }
  });

  app.get("/api/sessions/:sessionId", async (req, res) => {
    try {
      const session = await storage.getSession(req.params.sessionId);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }
      res.json(session);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.patch("/api/sessions/:sessionId", async (req, res) => {
    try {
      const updates = req.body;
      const session = await storage.updateSession(req.params.sessionId, updates);
      res.json(session);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // New AI Conversation API (with rate limiting)
  app.post("/api/sessions/:sessionId/conversation", optionalAuth, validateSessionAccess, aiRateLimitMiddleware, async (req: AuthRequest, res) => {
    try {
      const { message } = req.body;
      const session = await storage.getSession(req.params.sessionId);
      
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }

      // Generate AI response
      const aiResponse = await aiConversationService.generateResponse(
        message,
        session.currentStage as KnowledgeGraphStage,
        session.conversationHistory as ConversationMessage[] || [],
        session.data
      );

      // Add user message and AI response to conversation history
      const userMessage = {
        id: Date.now().toString(),
        role: "user" as const,
        content: message,
        stage: session.currentStage,
        timestamp: Date.now()
      };

      const assistantMessage = {
        id: (Date.now() + 1).toString(),
        role: "assistant" as const,
        content: aiResponse.response,
        stage: session.currentStage,
        timestamp: Date.now() + 1
      };

      const updatedConversationHistory = [
        ...(session.conversationHistory || []),
        userMessage,
        assistantMessage
      ];

      // Update session with new conversation history and stage if needed
      const updateData: any = {
        conversationHistory: updatedConversationHistory
      };

      if (aiResponse.stageComplete && aiResponse.suggestedNextStage) {
        updateData.currentStage = aiResponse.suggestedNextStage;
        updateData.completedStages = [...(session.completedStages || []), session.currentStage];
      }

      await storage.updateSession(req.params.sessionId, updateData);

      res.json({
        response: aiResponse.response,
        currentStage: aiResponse.suggestedNextStage || session.currentStage,
        action: aiResponse.action,
        stageComplete: aiResponse.stageComplete
      });
    } catch (error: any) {
      console.error("Conversation error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Get stage information
  app.get("/api/stages/:stage", async (req, res) => {
    try {
      const stage = req.params.stage as any;
      const stageInfo = aiConversationService.getStageOverview(stage);
      res.json(stageInfo);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // Get all stages
  app.get("/api/stages", async (req, res) => {
    try {
      const allStages = aiConversationService.getAllStages();
      res.json(allStages);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Step 1: Problem Analysis with conversation support
  app.post("/api/sessions/:sessionId/problem-analysis", async (req, res) => {
    try {
      const { problem } = req.body;
      const analysis = await openaiService.analyzeProblem(problem.original);
      
      const session = await storage.getSession(req.params.sessionId);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }
      
      await storage.updateSession(req.params.sessionId, {
        data: { 
          ...(session?.data as any),
          problemStatement: { ...problem, ...analysis } 
        },
        completedStages: [...(session?.completedStages || []), 'problem-analysis'],
        currentStage: 'market-research',
      });
      
      res.json(analysis);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Step 1: Problem Conversation
  app.post("/api/sessions/:sessionId/problem-conversation", async (req, res) => {
    try {
      const { question, answer, originalProblem, conversationHistory } = req.body;
      const conversationResult = await openaiService.handleProblemConversation(
        question, 
        answer, 
        originalProblem, 
        conversationHistory
      );
      
      const session = await storage.getSession(req.params.sessionId);
      await storage.updateSession(req.params.sessionId, {
        data: { 
          ...(session?.data as any),
          problemConversation: {
            history: conversationHistory,
            lastAnswer: answer,
            lastQuestion: question
          }
        }
      });
      
      res.json(conversationResult);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Step 2: Market Research
  app.post("/api/sessions/:sessionId/market-research", async (req, res) => {
    try {
      console.log("Market research request body:", req.body);
      const { marketResearch } = req.body;
      let findings = {};
      
      if (marketResearch?.permission) {
        const session = await storage.getSession(req.params.sessionId);
        if (!session) {
          return res.status(404).json({ error: "Session not found" });
        }
        
        const problemStatement = (session.data as any)?.problemStatement?.refined || (session.data as any)?.problemStatement?.original;
        
        if (problemStatement) {
          findings = await searchService.conductMarketResearch(problemStatement);
        } else {
          // Provide guidance when no problem statement exists
          findings = {
            marketSize: "Complete step 1 (Problem Analysis) first to enable market research based on your problem statement.",
            competitors: ["Problem statement required for competitor analysis"],
            trends: ["Problem statement required for trend analysis"],
            confidence: 0,
          };
        }
      }
      
      const session = await storage.getSession(req.params.sessionId);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }
      
      await storage.updateSession(req.params.sessionId, {
        data: { 
          ...(session.data as any),
          marketResearch: { ...marketResearch, findings } 
        },
        completedStages: [...(session.completedStages || []), 'market-research'],
        currentStage: 'icp-definition',
      });
      
      res.json(findings);
    } catch (error: any) {
      console.log("Market research error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // Step 3: Root Cause Analysis
  app.post("/api/sessions/:sessionId/root-cause", async (req, res) => {
    try {
      const session = await storage.getSession(req.params.sessionId);
      const problemStatement = (session?.data as any)?.problemStatement?.refined || (session?.data as any)?.problemStatement?.original;
      
      const rootCauseAnalysis = await openaiService.conductRootCauseAnalysis(problemStatement);
      
      await storage.updateSession(req.params.sessionId, {
        data: { 
          ...(session?.data as any),
          rootCause: rootCauseAnalysis 
        },
        completedStages: [...(session?.completedStages || []), 'root-cause-analysis'],
        currentStage: 'existing-solutions',
      });
      
      res.json(rootCauseAnalysis);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Step 4: Existing Solutions
  app.post("/api/sessions/:sessionId/existing-solutions", async (req, res) => {
    try {
      const session = await storage.getSession(req.params.sessionId);
      const problemStatement = (session?.data as any)?.problemStatement?.refined || (session?.data as any)?.problemStatement?.original;
      
      const solutions = await searchService.findExistingSolutions(problemStatement);
      const gapAnalysis = await openaiService.analyzeGaps(solutions, problemStatement);
      
      const existingSolutions = { solutions, gaps: gapAnalysis };
      
      await storage.updateSession(req.params.sessionId, {
        data: { 
          ...(session?.data as any),
          existingSolutions 
        },
        completedStages: [...(session?.completedStages || []), 'existing-solutions'],
        currentStage: 'customer-profile',
      });
      
      res.json(existingSolutions);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Step 5: ICP Generation
  app.post("/api/sessions/:sessionId/icp", async (req, res) => {
    try {
      const session = await storage.getSession(req.params.sessionId);
      const problemStatement = (session?.data as any)?.problemStatement?.refined || (session?.data as any)?.problemStatement?.original;
      
      const icpProfiles = await openaiService.generateICP(problemStatement);
      
      await storage.updateSession(req.params.sessionId, {
        data: { 
          ...(session?.data as any),
          icp: icpProfiles[0] // Use first suggested profile
        },
        completedStages: [...(session?.completedStages || []), 'customer-profile'],
        currentStage: 'use-case-definition',
      });
      
      res.json(icpProfiles);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Step 6: Use Case Generation
  app.post("/api/sessions/:sessionId/use-case", async (req, res) => {
    try {
      const session = await storage.getSession(req.params.sessionId);
      const icp = (session?.data as any)?.icp;
      const problemStatement = (session?.data as any)?.problemStatement?.refined || (session?.data as any)?.problemStatement?.original;
      
      const useCase = await openaiService.generateUseCase(problemStatement, icp);
      
      await storage.updateSession(req.params.sessionId, {
        data: { 
          ...(session?.data as any),
          useCase 
        },
        completedStages: [...(session?.completedStages || []), 'use-case-definition'],
        currentStage: 'product-requirements',
      });
      
      res.json(useCase);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Step 7: Product Requirements
  app.post("/api/sessions/:sessionId/requirements", async (req, res) => {
    try {
      const session = await storage.getSession(req.params.sessionId);
      const useCase = (session?.data as any)?.useCase;
      const rootCause = (session?.data as any)?.rootCause;
      
      const requirements = await openaiService.generateProductRequirements(useCase, rootCause);
      
      await storage.updateSession(req.params.sessionId, {
        data: { 
          ...(session?.data as any),
          productRequirements: requirements 
        },
        completedStages: [...(session?.completedStages || []), 'product-requirements'],
        currentStage: 'prioritization',
      });
      
      res.json(requirements);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Step 8: Prioritization
  app.post("/api/sessions/:sessionId/prioritization", async (req, res) => {
    try {
      const { method, features } = prioritizationSchema.parse(req.body);
      const session = await storage.getSession(req.params.sessionId);
      
      const prioritizedFeatures = await openaiService.prioritizeFeatures(features, method);
      
      const prioritization = { method, features: prioritizedFeatures };
      
      await storage.updateSession(req.params.sessionId, {
        data: { 
          ...(session?.data as any),
          prioritization 
        },
        completedStages: [...(session?.completedStages || []), 'prioritization'],
        currentStage: 'export',
      });
      
      res.json(prioritization);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Step 9: Document Export
  app.post("/api/sessions/:sessionId/export", async (req, res) => {
    try {
      const { format } = req.body;
      const session = await storage.getSession(req.params.sessionId);
      
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }
      
      const document = await documentService.generateMVPDocument(session.data as any, format);
      
      await storage.updateSession(req.params.sessionId, {
        completedStages: [...(session.completedStages || []), 'export'],
        currentStage: 'feedback',
      });
      
      res.json({ downloadUrl: document.url, filename: document.filename });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Step 10: Feedback
  app.post("/api/sessions/:sessionId/feedback", async (req, res) => {
    try {
      const feedbackData = insertFeedbackSchema.parse({
        ...req.body,
        sessionId: req.params.sessionId,
      });
      
      const feedback = await storage.createFeedback(feedbackData);
      
      const session = await storage.getSession(req.params.sessionId);
      if (session) {
        await storage.updateSession(req.params.sessionId, {
          completedStages: [...(session.completedStages || []), 'feedback'],
        });
      }
      
      res.json(feedback);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // Get all feedback for admin view
  app.get("/api/feedback", async (req, res) => {
    try {
      const allFeedback = await storage.getAllFeedback();
      res.json(allFeedback);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get all sessions for admin view
  app.get("/api/sessions", async (req, res) => {
    try {
      const allSessions = await storage.getAllSessions();
      res.json(allSessions);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Integration status endpoint
  app.get("/api/integrations/status", async (req, res) => {
    try {
      const { getIntegrationStatus } = await import("./config/integrations");
      const status = getIntegrationStatus();
      res.json(status);
    } catch (error: any) {
      console.error('Failed to get integration status:', error);
      res.status(500).json({ error: 'Failed to get integration status' });
    }
  });

  // Configuration validation endpoint
  app.get("/api/config/validate", async (req, res) => {
    try {
      const { validateRequiredIntegrations } = await import("./config/integrations");
      const validation = validateRequiredIntegrations();
      res.json(validation);
    } catch (error: any) {
      console.error('Failed to validate configuration:', error);
      res.status(500).json({ error: 'Failed to validate configuration' });
    }
  });

  // Health check endpoint with detailed service status
  app.get("/api/health", async (req, res) => {
    try {
      const { validateRequiredIntegrations, getIntegrationConfig } = await import("./config/integrations");
      const config = getIntegrationConfig();
      const validation = validateRequiredIntegrations();
      
      // Test database connectivity if available
      let dbHealth = true;
      try {
        if (typeof storage.healthCheck === 'function') {
          dbHealth = await storage.healthCheck();
        }
      } catch (error) {
        dbHealth = false;
      }

      const health = {
        status: validation.valid ? 'healthy' : 'degraded',
        timestamp: new Date().toISOString(),
        services: {
          api: true,
          database: dbHealth,
          openai: config.openai.enabled,
          github: config.github.enabled,
          shopify: config.shopify.enabled,
          search: config.search.enabled,
        },
        database: {
          connected: dbHealth,
          provider: config.database.provider || 'memory',
          type: config.database.type,
        },
        missing: validation.missing,
        version: process.env.npm_package_version || '1.0.0',
      };

      const statusCode = validation.valid && dbHealth ? 200 : 503;
      res.status(statusCode).json(health);
    } catch (error: any) {
      console.error('Health check failed:', error);
      res.status(500).json({
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: 'Health check failed',
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
