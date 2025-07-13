import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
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
  prioritizationSchema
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
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  app.patch("/api/sessions/:sessionId", async (req, res) => {
    try {
      const updates = req.body;
      const session = await storage.updateSession(req.params.sessionId, updates);
      res.json(session);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  // New AI Conversation API
  app.post("/api/sessions/:sessionId/conversation", async (req, res) => {
    try {
      const { message } = req.body;
      const session = await storage.getSession(req.params.sessionId);
      
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }

      // Generate AI response
      const aiResponse = await aiConversationService.generateResponse(
        message,
        session.currentStage,
        session.conversationHistory || [],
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

  // Step 1: Problem Statement
  app.post("/api/sessions/:sessionId/problem-analysis", async (req, res) => {
    try {
      const { problem } = req.body;
      const analysis = await openaiService.analyzeProblemStatement(problem.original);
      
      const session = await storage.getSession(req.params.sessionId);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }
      
      await storage.updateSession(req.params.sessionId, {
        data: { ...session.data, problemStatement: { ...problem, ...analysis } },
        completedSteps: [1],
        currentStep: 2,
      });
      
      res.json(analysis);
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
        
        const problemStatement = session.data?.problemStatement?.refined || session.data?.problemStatement?.original;
        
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
          ...session.data,
          marketResearch: { ...marketResearch, findings } 
        },
        completedSteps: [...(session.completedSteps || []), 2],
        currentStep: 3,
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
      const problemStatement = session?.data?.problemStatement?.refined || session?.data?.problemStatement?.original;
      
      const rootCauseAnalysis = await openaiService.conductRootCauseAnalysis(problemStatement);
      
      await storage.updateSession(req.params.sessionId, {
        data: { 
          ...session?.data,
          rootCause: rootCauseAnalysis 
        },
        completedSteps: [...(session?.completedSteps || []), 3],
        currentStep: 4,
      });
      
      res.json(rootCauseAnalysis);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Step 4: Existing Solutions
  app.post("/api/sessions/:sessionId/existing-solutions", async (req, res) => {
    try {
      const session = await storage.getSession(req.params.sessionId);
      const problemStatement = session?.data?.problemStatement?.refined || session?.data?.problemStatement?.original;
      
      const solutions = await searchService.findExistingSolutions(problemStatement);
      const gapAnalysis = await openaiService.analyzeGaps(solutions, problemStatement);
      
      const existingSolutions = { solutions, gaps: gapAnalysis };
      
      await storage.updateSession(req.params.sessionId, {
        data: { 
          ...session?.data,
          existingSolutions 
        },
        completedSteps: [...(session?.completedSteps || []), 4],
        currentStep: 5,
      });
      
      res.json(existingSolutions);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Step 5: ICP Generation
  app.post("/api/sessions/:sessionId/icp", async (req, res) => {
    try {
      const session = await storage.getSession(req.params.sessionId);
      const problemStatement = session?.data?.problemStatement?.refined || session?.data?.problemStatement?.original;
      
      const icpProfiles = await openaiService.generateICP(problemStatement);
      
      await storage.updateSession(req.params.sessionId, {
        data: { 
          ...session?.data,
          icp: icpProfiles[0] // Use first suggested profile
        },
        completedSteps: [...(session?.completedSteps || []), 5],
        currentStep: 6,
      });
      
      res.json(icpProfiles);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Step 6: Use Case Generation
  app.post("/api/sessions/:sessionId/use-case", async (req, res) => {
    try {
      const session = await storage.getSession(req.params.sessionId);
      const icp = session?.data?.icp;
      const problemStatement = session?.data?.problemStatement?.refined || session?.data?.problemStatement?.original;
      
      const useCase = await openaiService.generateUseCase(problemStatement, icp);
      
      await storage.updateSession(req.params.sessionId, {
        data: { 
          ...session?.data,
          useCase 
        },
        completedSteps: [...(session?.completedSteps || []), 6],
        currentStep: 7,
      });
      
      res.json(useCase);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  // Step 7: Product Requirements
  app.post("/api/sessions/:sessionId/requirements", async (req, res) => {
    try {
      const session = await storage.getSession(req.params.sessionId);
      const useCase = session?.data?.useCase;
      const rootCause = session?.data?.rootCause;
      
      const requirements = await openaiService.generateProductRequirements(useCase, rootCause);
      
      await storage.updateSession(req.params.sessionId, {
        data: { 
          ...session?.data,
          productRequirements: requirements 
        },
        completedSteps: [...(session?.completedSteps || []), 7],
        currentStep: 8,
      });
      
      res.json(requirements);
    } catch (error) {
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
          ...session?.data,
          prioritization 
        },
        completedSteps: [...(session?.completedSteps || []), 8],
        currentStep: 9,
      });
      
      res.json(prioritization);
    } catch (error) {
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
      
      const document = await documentService.generateMVPDocument(session.data, format);
      
      await storage.updateSession(req.params.sessionId, {
        completedSteps: [...(session.completedSteps || []), 9],
        currentStep: 10,
      });
      
      res.json({ downloadUrl: document.url, filename: document.filename });
    } catch (error) {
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
          completedSteps: [...(session.completedSteps || []), 10],
        });
      }
      
      res.json(feedback);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
