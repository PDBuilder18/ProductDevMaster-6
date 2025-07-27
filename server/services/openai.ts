import OpenAI from "openai";
import type { 
  ProblemStatement, 
  RootCause, 
  ICP, 
  UseCase, 
  ProductRequirements,
  Prioritization 
} from "@shared/schema";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY_ENV_VAR || "default_key" 
});

interface ProblemAnalysis {
  refined: string;
  aiSuggestions: string[];
}

export class OpenAIService {
  async analyzeProblemStatement(problemStatement: string): Promise<ProblemAnalysis & { clarifyingQuestions?: string[] }> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a product development expert. Your task is to analyze problem statements and provide refined versions along with suggestions. 
            
            Respond with JSON in this format:
            {
              "refined": "A clear, specific problem statement (only if problem is already detailed enough)",
              "aiSuggestions": ["Alternative suggestion 1", "Alternative suggestion 2"],
              "clarifyingQuestions": ["Who specifically faces this problem?", "What exactly do they struggle with?", "How does this impact them?"]
            }
            
            Guidelines:
            - If the problem statement is vague or needs more detail, provide clarifyingQuestions instead of refined
            - Only provide refined statement if the problem is already specific and actionable
            - Always include 2-3 clarifying questions to gather more details
            - Questions should help identify target audience, specific pain points, and impact`
          },
          {
            role: "user",
            content: `Analyze this problem statement and provide a refined version with suggestions: "${problemStatement}"`
          }
        ],
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      
      return {
        refined: result.refined || problemStatement,
        aiSuggestions: result.aiSuggestions || [],
        clarifyingQuestions: result.clarifyingQuestions || []
      };
    } catch (error) {
      console.error('OpenAI problem analysis failed:', error);
      return {
        refined: problemStatement,
        aiSuggestions: [],
        clarifyingQuestions: []
      };
    }
  }

  async handleProblemConversation(
    question: string, 
    answer: string, 
    originalProblem: string, 
    conversationHistory: Array<{ type: 'question' | 'answer'; content: string }>
  ): Promise<{ nextQuestion?: string; refinedProblem?: string; isComplete: boolean }> {
    try {
      const historyText = conversationHistory.map(msg => 
        `${msg.type.toUpperCase()}: ${msg.content}`
      ).join('\n');

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are helping refine a problem statement through conversation. Based on the conversation history and latest answer, decide whether to ask another clarifying question or provide the final refined problem statement.

            Respond with JSON in this format:
            {
              "nextQuestion": "Next clarifying question (if more info needed)",
              "refinedProblem": "Final refined problem statement (if ready to conclude)",
              "isComplete": true/false
            }

            Guidelines:
            - Ask maximum 3-4 questions total
            - Each question should build on previous answers
            - When you have enough information, provide the refined problem statement
            - The refined problem should incorporate insights from all answers`
          },
          {
            role: "user",
            content: `Original problem: "${originalProblem}"
            
Conversation history:
${historyText}

Latest answer: "${answer}"

Should I ask another question or provide the final refined problem statement?`
          }
        ],
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      
      return {
        nextQuestion: result.nextQuestion,
        refinedProblem: result.refinedProblem,
        isComplete: result.isComplete || false
      };
    } catch (error) {
      console.error('OpenAI conversation handling failed:', error);
      return {
        refinedProblem: originalProblem,
        isComplete: true
      };
    }
  }

  async conductRootCauseAnalysis(problemStatement: string): Promise<RootCause> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a business analyst expert in root cause analysis. Use the "5 Whys" technique to dig deep into the problem.
            
            Respond with JSON in this format:
            {
              "causes": [
                {"level": 1, "question": "Why does this problem occur?", "answer": "Because..."},
                {"level": 2, "question": "Why does that happen?", "answer": "Because..."},
                ...
              ],
              "primaryCause": "The fundamental root cause identified"
            }
            
            Guidelines:
            - Ask "Why" questions iteratively (typically 3-5 levels)
            - Each answer should lead to the next question
            - Identify the primary root cause that addresses the fundamental issue
            - Be specific and actionable in your analysis`
          },
          {
            role: "user",
            content: `Conduct a root cause analysis for this problem: "${problemStatement}"`
          }
        ],
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      
      return {
        causes: result.causes || [],
        primaryCause: result.primaryCause || "Root cause analysis incomplete"
      };
    } catch (error) {
      console.error('OpenAI root cause analysis failed:', error);
      return {
        causes: [],
        primaryCause: "Failed to analyze root cause"
      };
    }
  }

  async analyzeGaps(solutions: any[], problemStatement: string): Promise<string[]> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a market analysis expert. Analyze existing solutions and identify gaps and opportunities.
            
            Respond with JSON in this format:
            {
              "gaps": ["Gap 1 description", "Gap 2 description", "Gap 3 description"]
            }
            
            Guidelines:
            - Identify what existing solutions are missing
            - Look for underserved market segments
            - Find opportunities for improvement
            - Focus on actionable gaps that could be addressed by a new product`
          },
          {
            role: "user",
            content: `Problem: "${problemStatement}"
            
            Existing solutions: ${JSON.stringify(solutions)}
            
            What gaps and opportunities exist in the market?`
          }
        ],
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      return result.gaps || [];
    } catch (error) {
      console.error('OpenAI gap analysis failed:', error);
      return [];
    }
  }

  async generateICP(problemStatement: string): Promise<ICP[]> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a customer research expert. Create detailed ideal customer profiles for the given problem.
            
            Respond with JSON in this format:
            {
              "profiles": [
                {
                  "name": "Customer Persona Name",
                  "description": "Brief description of this customer",
                  "demographics": {
                    "age": "Age range",
                    "jobRole": "Job title/role",
                    "income": "Income range",
                    "location": "Geographic location"
                  },
                  "psychographics": {
                    "goals": ["Goal 1", "Goal 2", "Goal 3"],
                    "frustrations": ["Frustration 1", "Frustration 2", "Frustration 3"],
                    "values": ["Value 1", "Value 2", "Value 3"]
                  }
                }
              ]
            }
            
            Guidelines:
            - Create 1-2 detailed customer profiles
            - Make them specific and realistic
            - Focus on customers who would benefit most from solving this problem
            - Include both demographic and psychographic information`
          },
          {
            role: "user",
            content: `Create ideal customer profiles for this problem: "${problemStatement}"`
          }
        ],
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      return result.profiles || [];
    } catch (error) {
      console.error('OpenAI ICP generation failed:', error);
      return [];
    }
  }

  async generateUseCase(problemStatement: string, icp: ICP | undefined): Promise<UseCase> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a UX expert specializing in detailed user journey mapping and comprehensive use case development. Create an extremely detailed, realistic use case scenario that tells a complete story.
            
            Respond with JSON in this format:
            {
              "narrative": "A comprehensive, detailed story (300-500 words) that includes: specific context, user background, emotional state, environment, time constraints, business impact, and detailed interaction flow. Include specific names, times, locations, and realistic details.",
              "steps": [
                {
                  "step": 1, 
                  "action": "Detailed description of exactly what the user does, including specific UI interactions, data they input, decisions they make",
                  "outcome": "Specific results, system responses, emotional reactions, business benefits, time saved, problems solved"
                },
                {"step": 2, "action": "Next detailed action...", "outcome": "Specific outcome..."},
                ...
              ]
            }
            
            Enhanced Guidelines:
            - Create a realistic day-in-the-life scenario with specific context (time, place, situation)
            - Include 8-12 detailed steps in the journey (more comprehensive than basic use cases)
            - Add emotional elements: frustrations, relief, satisfaction
            - Include specific business metrics: time saved, revenue impact, efficiency gains
            - Show pain points and how the solution addresses them
            - Add realistic interruptions, edge cases, and human behavior
            - Include collaboration with other team members or systems
            - Specify exact data types, numbers, and realistic business scenarios
            - Make each step actionable with clear inputs and outputs
            - Show progressive value building throughout the journey`
          },
          {
            role: "user",
            content: `Problem: "${problemStatement}"
            
            Customer Profile: ${icp ? JSON.stringify(icp) : "General user"}
            
            Create an extremely detailed, comprehensive use case that tells a complete story. I need:
            
            1. A rich narrative (300-500 words) with specific context:
               - Exact time/location/situation
               - User's emotional state and business pressures
               - Realistic background details and constraints
               - Specific business goals and metrics they care about
            
            2. Detailed step-by-step journey (8-12 steps) including:
               - Exact actions and UI interactions
               - Specific data they input or review
               - System responses and feedback
               - Emotional reactions at each step
               - Time saved or business value gained
               - Any obstacles or interruptions
               - Collaboration with team members
               - Integration with existing tools/processes
            
            Make this as realistic and specific as possible - include actual numbers, times, names, and business scenarios.`
          }
        ],
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      
      return {
        narrative: result.narrative || "Use case generation incomplete",
        steps: result.steps || []
      };
    } catch (error) {
      console.error('OpenAI use case generation failed:', error);
      return {
        narrative: "Failed to generate use case",
        steps: []
      };
    }
  }

  async generateProductRequirements(useCase: UseCase | undefined, rootCause: RootCause | undefined): Promise<ProductRequirements> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a product manager expert. Convert use cases into detailed product requirements.
            
            Respond with JSON in this format:
            {
              "features": [
                {
                  "name": "Feature name",
                  "description": "Detailed description of what this feature does",
                  "priority": "must-have" | "should-have" | "could-have" | "wont-have"
                }
              ],
              "functions": ["Core function 1", "Core function 2"],
              "constraints": ["Technical constraint 1", "Business constraint 2"]
            }
            
            Guidelines:
            - Convert each use case step into relevant features
            - Use MoSCoW prioritization (Must, Should, Could, Won't)
            - Focus on MVP-essential features for "must-have"
            - Include technical and business constraints
            - Make features specific and measurable`
          },
          {
            role: "user",
            content: `Use Case: ${useCase ? JSON.stringify(useCase) : "Not available"}
            
            Root Cause: ${rootCause ? JSON.stringify(rootCause) : "Not available"}
            
            Generate detailed product requirements focusing on MVP features.`
          }
        ],
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      
      return {
        features: result.features || [],
        functions: result.functions || [],
        constraints: result.constraints || []
      };
    } catch (error) {
      console.error('OpenAI requirements generation failed:', error);
      return {
        features: [],
        functions: [],
        constraints: []
      };
    }
  }

  async prioritizeFeatures(features: any[], method: "RICE" | "ICE" | "MoSCoW"): Promise<any[]> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You are a product prioritization expert. Analyze and score features using the ${method} method.
            
            ${method === "RICE" ? `
            RICE Scoring:
            - Reach: How many customers will benefit (1-10)
            - Impact: How much will it impact each customer (1-10)
            - Confidence: How confident are you in the estimates (0.1-1.0)
            - Effort: How much effort to implement (1-10, lower is better)
            - Score = (Reach × Impact × Confidence) / Effort
            ` : method === "ICE" ? `
            ICE Scoring:
            - Impact: How much impact will this have (1-10)
            - Confidence: How confident are you (1-10)
            - Ease: How easy is it to implement (1-10)
            - Score = (Impact + Confidence + Ease) / 3
            ` : `
            MoSCoW Prioritization:
            - Must Have: Critical for MVP launch
            - Should Have: Important but not critical
            - Could Have: Nice to have if time permits
            - Won't Have: Not for this version
            `}
            
            Respond with JSON in this format:
            {
              "features": [
                {
                  "name": "Feature name",
                  "description": "Feature description",
                  "reach": 8, // for RICE
                  "impact": 9, // for RICE/ICE
                  "confidence": 0.8, // for RICE
                  "effort": 5, // for RICE
                  "ease": 7, // for ICE
                  "score": 11.52, // calculated score
                  "priority": "must-have" // for MoSCoW
                }
              ]
            }`
          },
          {
            role: "user",
            content: `Prioritize these features using ${method} method:
            
            ${JSON.stringify(features)}
            
            Provide scores and rationale for each feature.`
          }
        ],
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      return result.features || features;
    } catch (error) {
      console.error('OpenAI feature prioritization failed:', error);
      return features;
    }
  }

  async conductDetailedMarketResearch(problemStatement: string): Promise<any> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
        messages: [
          {
            role: "system",
            content: `You are a market research expert with deep knowledge of companies, market sizes, and industry trends. Provide specific, detailed market analysis with real company names and precise data.
            
            Respond with JSON in this format:
            {
              "marketSize": "Detailed market size with specific numbers, growth rates, and TAM/SAM/SOM breakdown",
              "competitors": [
                "Company Name 1: Their specific solution, pricing model, pros (strength 1, strength 2), cons (weakness 1, weakness 2)",
                "Company Name 2: Their approach, market position, pros (what they do well), cons (their limitations)",
                "Company Name 3: Their unique value proposition, target market, pros and cons"
              ],
              "trends": [
                "Specific trend 1: Growth rate, market impact, timeline",
                "Specific trend 2: Technology adoption, customer behavior change",
                "Specific trend 3: Regulatory/economic factors, future implications"
              ],
              "confidence": 0.8
            }
            
            Focus on providing specific company names, actual market numbers, and detailed competitive analysis rather than generic categories.`
          },
          {
            role: "user",
            content: `Conduct comprehensive market research for this problem: "${problemStatement}"
            
            I need specific companies that are solving this problem, their exact solutions, their pros and cons, market size with numbers, and current trends with data.`
          }
        ],
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      return {
        marketSize: result.marketSize || "Market size analysis not available",
        competitors: result.competitors || [],
        trends: result.trends || [],
        confidence: result.confidence || 0.7
      };
    } catch (error) {
      console.error('OpenAI detailed market research failed:', error);
      return {
        marketSize: "Research recommended: Use industry reports (IBISWorld, Statista), government data, and competitor analysis to determine Total Addressable Market (TAM), Serviceable Addressable Market (SAM), and Serviceable Obtainable Market (SOM).",
        competitors: [
          "Direct competitors: Companies solving the exact same problem with similar solutions",
          "Indirect competitors: Companies solving the same problem with different approaches",
          "Substitute solutions: Alternative ways customers currently address this need"
        ],
        trends: [
          "Industry growth rates and market dynamics",
          "Technology adoption patterns affecting customer behavior",
          "Regulatory changes that could impact the market",
          "Investment and funding trends in this sector"
        ],
        confidence: 0.4
      };
    }
  }

  async findExistingSolutions(problemStatement: string): Promise<any[]> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
        messages: [
          {
            role: "system",
            content: `You are a market research expert specializing in competitive analysis. Provide detailed information about existing solutions for the given problem.
            
            Respond with JSON in this format:
            {
              "solutions": [
                {
                  "name": "Company/Product Name",
                  "description": "Detailed description of their solution and approach",
                  "pros": ["Strength 1", "Strength 2", "Strength 3"],
                  "cons": ["Weakness 1", "Weakness 2", "Weakness 3"],
                  "pricing": "Pricing model and typical costs",
                  "targetAudience": "Who they serve"
                }
              ]
            }
            
            Focus on real companies and specific solutions rather than generic categories.`
          },
          {
            role: "user",
            content: `Find existing solutions for this problem: "${problemStatement}"
            
            I need specific company names, their exact solutions, detailed pros and cons, pricing information, and target audiences.`
          }
        ],
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0].message.content || "{}");
      return result.solutions || [];
    } catch (error) {
      console.error('OpenAI existing solutions research failed:', error);
      return [
        {
          name: "Research Framework",
          description: "Use this framework to identify existing solutions in your market",
          pros: [
            "Systematic approach to competitive analysis",
            "Helps identify market gaps and opportunities",
            "Provides baseline for feature comparison"
          ],
          cons: [
            "Requires manual research effort",
            "May miss newer or niche solutions",
            "Analysis quality depends on research depth"
          ],
          pricing: "Research tools: G2 ($), Crunchbase ($), industry reports ($$)",
          targetAudience: "Entrepreneurs conducting market validation"
        }
      ];
    }
  }

  // Alias method for backwards compatibility  
  async analyzeProblem(problemStatement: string): Promise<ProblemAnalysis & { clarifyingQuestions?: string[] }> {
    return this.analyzeProblemStatement(problemStatement);
  }
}

export const openaiService = new OpenAIService();
