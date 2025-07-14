import { pgTable, text, serial, integer, boolean, jsonb, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// User sessions for knowledge graph progress
export const sessions = pgTable("sessions", {
  id: serial("id").primaryKey(),
  sessionId: text("session_id").notNull().unique(),
  currentStage: text("current_stage").notNull().default("problem-discovery"),
  completedStages: text("completed_stages").array().notNull().default([]),
  conversationHistory: jsonb("conversation_history").array().notNull().default([]),
  data: jsonb("data").notNull().default({}),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Feedback submissions
export const feedback = pgTable("feedback", {
  id: serial("id").primaryKey(),
  sessionId: text("session_id").notNull(),
  rating: integer("rating").notNull(),
  helpfulness: integer("helpfulness").notNull(),
  improvements: text("improvements"),
  mostValuable: text("most_valuable"),
  wouldRecommend: text("would_recommend"),
  recommendationReason: text("recommendation_reason"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Knowledge graph stages
export const knowledgeGraphStages = [
  "problem-discovery",
  "customer-interviews", 
  "icp-definition",
  "use-case-definition",
  "market-size-estimation",
  "product-requirements",
  "mvp-scope",
  "prototype",
  "user-testing",
  "product-market-fit-check"
] as const;

export type KnowledgeGraphStage = typeof knowledgeGraphStages[number];

// Conversation message schema
export const conversationMessageSchema = z.object({
  id: z.string(),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  stage: z.enum(knowledgeGraphStages),
  timestamp: z.number(),
  metadata: z.record(z.any()).optional(),
});

// AI conversation schema
export const aiConversationSchema = z.object({
  message: z.string(),
  stage: z.enum(knowledgeGraphStages).optional(),
  action: z.enum(["continue", "move-to-next", "clarify", "provide-example"]).optional(),
});

// Workflow data types
export const problemStatementSchema = z.object({
  original: z.string().min(10, "Problem description must be at least 10 characters"),
  refined: z.string().optional(),
  aiSuggestions: z.array(z.string()).optional(),
});

export const marketResearchSchema = z.object({
  permission: z.boolean(),
  existingData: z.string().optional(),
  findings: z.object({
    marketSize: z.string().optional(),
    competitors: z.array(z.string()).optional(),
    trends: z.array(z.string()).optional(),
    confidence: z.number().min(0).max(1).optional(),
  }).optional(),
});

export const rootCauseSchema = z.object({
  causes: z.array(z.object({
    level: z.number(),
    question: z.string(),
    answer: z.string(),
  })),
  primaryCause: z.string(),
});

export const existingSolutionsSchema = z.object({
  solutions: z.array(z.object({
    name: z.string(),
    description: z.string(),
    pros: z.array(z.string()),
    cons: z.array(z.string()),
    pricing: z.string().optional(),
    targetAudience: z.string().optional(),
  })),
  gaps: z.array(z.string()).optional(),
});

export const icpSchema = z.object({
  demographics: z.object({
    age: z.string(),
    jobRole: z.string(),
    income: z.string(),
    location: z.string().optional(),
  }),
  psychographics: z.object({
    goals: z.array(z.string()),
    frustrations: z.array(z.string()),
    values: z.array(z.string()),
  }),
  name: z.string(),
  description: z.string(),
});

export const useCaseSchema = z.object({
  narrative: z.string(),
  steps: z.array(z.object({
    step: z.number(),
    action: z.string(),
    outcome: z.string(),
  })),
});

export const productRequirementsSchema = z.object({
  features: z.array(z.object({
    name: z.string(),
    description: z.string(),
    priority: z.enum(["must-have", "should-have", "could-have", "wont-have"]),
  })),
  functions: z.array(z.string()),
  constraints: z.array(z.string()),
});

export const prioritizationSchema = z.object({
  method: z.enum(["RICE", "ICE", "MoSCoW"]),
  features: z.array(z.object({
    name: z.string(),
    description: z.string(),
    reach: z.number().optional(),
    impact: z.number().optional(),
    confidence: z.number().optional(),
    effort: z.number().optional(),
    score: z.number().optional(),
    priority: z.string(),
  })),
});

export const workflowDataSchema = z.object({
  problemStatement: problemStatementSchema.optional(),
  marketResearch: marketResearchSchema.optional(),
  rootCause: rootCauseSchema.optional(),
  existingSolutions: existingSolutionsSchema.optional(),
  icp: icpSchema.optional(),
  useCase: useCaseSchema.optional(),
  productRequirements: productRequirementsSchema.optional(),
  prioritization: prioritizationSchema.optional(),
});

export const insertSessionSchema = createInsertSchema(sessions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertFeedbackSchema = createInsertSchema(feedback).omit({
  id: true,
  createdAt: true,
});

export type InsertSession = z.infer<typeof insertSessionSchema>;
export type Session = typeof sessions.$inferSelect;
export type InsertFeedback = z.infer<typeof insertFeedbackSchema>;
export type Feedback = typeof feedback.$inferSelect;
export type WorkflowData = z.infer<typeof workflowDataSchema>;
export type ProblemStatement = z.infer<typeof problemStatementSchema>;
export type MarketResearch = z.infer<typeof marketResearchSchema>;
export type RootCause = z.infer<typeof rootCauseSchema>;
export type ExistingSolutions = z.infer<typeof existingSolutionsSchema>;
export type ICP = z.infer<typeof icpSchema>;
export type UseCase = z.infer<typeof useCaseSchema>;
export type ProductRequirements = z.infer<typeof productRequirementsSchema>;
export type Prioritization = z.infer<typeof prioritizationSchema>;
export type ConversationMessage = z.infer<typeof conversationMessageSchema>;
export type AiConversation = z.infer<typeof aiConversationSchema>;
