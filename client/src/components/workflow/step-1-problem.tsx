import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useWorkflow } from "@/hooks/use-workflow";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { apiRequest } from "@/lib/queryClient";
import { LoadingOverlay } from "@/components/ui/loading-overlay";
import { Bot, CheckCircle, ArrowRight, Save, Info } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface ProblemAnalysis {
  refined: string;
  aiSuggestions: string[];
}

export function Step1Problem() {
  const { sessionId, workflowData, completeStep, updateWorkflowData } = useWorkflow();
  const { toast } = useToast();
  const [problemDescription, setProblemDescription] = useState(
    workflowData.problemStatement?.original || ""
  );
  const [clarifyingQuestions, setClarifyingQuestions] = useState<string[]>([]);
  const [showClarification, setShowClarification] = useState(false);

  const analysisMutation = useMutation({
    mutationFn: async (problem: string) => {
      const res = await apiRequest("POST", `/api/sessions/${sessionId}/problem-analysis`, {
        problem: { original: problem }
      });
      return res.json() as Promise<ProblemAnalysis>;
    },
    onSuccess: (analysis) => {
      updateWorkflowData({
        problemStatement: {
          original: problemDescription,
          refined: analysis.refined,
          aiSuggestions: analysis.aiSuggestions,
        }
      });
      toast({
        title: "Problem analyzed successfully!",
        description: "AI has refined your problem statement.",
      });
    },
    onError: (error) => {
      toast({
        title: "Analysis failed",
        description: "Failed to analyze problem statement. Please try again.",
        variant: "destructive",
      });
    },
  });

  const validateInput = (text: string) => {
    const trimmed = text.trim();
    const wordCount = trimmed.split(/\s+/).filter(word => word.length > 0).length;
    const questions = [];

    if (trimmed.length < 10) {
      return { isValid: false, reason: "Problem description must be at least 10 characters long." };
    }

    if (wordCount < 5) {
      return { isValid: false, reason: "Please provide more detail. Your problem description is too brief." };
    }

    // Check for vague descriptions
    const vaguePhrases = ['something', 'stuff', 'things', 'issue', 'problem', 'better', 'improve'];
    const hasVagueWords = vaguePhrases.some(phrase => trimmed.toLowerCase().includes(phrase));
    
    if (hasVagueWords && wordCount < 15) {
      questions.push("Can you be more specific about what exactly the problem is?");
    }

    // Check for missing context - who experiences the problem
    const whoKeywords = ['who', 'people', 'user', 'users', 'customer', 'customers', 'business', 'businesses', 'owner', 'owners', 'manager', 'managers', 'employee', 'employees', 'individual', 'individuals', 'person', 'company', 'companies', 'organization', 'organizations', 'team', 'teams', 'student', 'students', 'professional', 'professionals'];
    const hasWhoContext = whoKeywords.some(keyword => trimmed.toLowerCase().includes(keyword));
    
    if (!hasWhoContext) {
      questions.push("Who specifically experiences this problem?");
    }

    // Check for missing context - when/situation
    const whenKeywords = ['when', 'time', 'during', 'while', 'after', 'before', 'situation', 'process', 'workflow', 'daily', 'weekly', 'monthly', 'regularly', 'frequently', 'often', 'sometimes', 'always', 'never', 'occasion', 'moment'];
    const hasWhenContext = whenKeywords.some(keyword => trimmed.toLowerCase().includes(keyword));
    
    if (!hasWhenContext) {
      questions.push("When or in what situation does this problem occur?");
    }

    // Check for missing context - why it's a problem
    const whyKeywords = ['why', 'because', 'since', 'due to', 'leads to', 'causes', 'results in', 'impact', 'affects', 'hurts', 'damages', 'prevents', 'blocks', 'hinders', 'problem', 'issue', 'challenge', 'difficulty', 'struggle', 'pain', 'frustration', 'cost', 'loss', 'waste'];
    const hasWhyContext = whyKeywords.some(keyword => trimmed.toLowerCase().includes(keyword));
    
    if (!hasWhyContext) {
      questions.push("Why is this a problem that needs to be solved?");
    }

    if (questions.length > 0) {
      return { isValid: false, reason: "Your description needs more detail.", questions };
    }

    return { isValid: true };
  };

  const handleAnalyze = () => {
    const validation = validateInput(problemDescription);
    
    if (!validation.isValid) {
      if (validation.questions) {
        setClarifyingQuestions(validation.questions);
        setShowClarification(true);
      } else {
        toast({
          title: "Input needs improvement",
          description: validation.reason,
          variant: "destructive",
        });
      }
      return;
    }
    
    analysisMutation.mutate(problemDescription);
  };

  const handleContinue = () => {
    completeStep(1, {
      problemStatement: {
        original: problemDescription,
        refined: workflowData.problemStatement?.refined,
        aiSuggestions: workflowData.problemStatement?.aiSuggestions,
      }
    });
  };

  const handleSaveDraft = () => {
    updateWorkflowData({
      problemStatement: {
        original: problemDescription,
        refined: workflowData.problemStatement?.refined,
        aiSuggestions: workflowData.problemStatement?.aiSuggestions,
      }
    });
    toast({
      title: "Draft saved",
      description: "Your progress has been saved.",
    });
  };

  const applySuggestion = (suggestion: string) => {
    setProblemDescription(suggestion);
  };

  if (analysisMutation.isPending) {
    return <LoadingOverlay message="Analyzing your problem statement..." />;
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center">
            <div className="w-10 h-10 rounded-full bg-primary-600 text-white flex items-center justify-center font-medium">
              1
            </div>
            <div className="ml-4 flex-1">
              <CardTitle className="text-xl">What problem do you want to solve?</CardTitle>
              <p className="text-gray-600">Describe the problem you've observed or experienced</p>
            </div>
            <Button variant="ghost" size="sm">
              <Info className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <Label htmlFor="problem-description">Problem Description *</Label>
            <Textarea
              id="problem-description"
              rows={4}
              value={problemDescription}
              onChange={(e) => {
                setProblemDescription(e.target.value);
                if (showClarification) {
                  setShowClarification(false);
                }
              }}
              placeholder="Describe the problem you want to solve in detail..."
              className="mt-2"
            />
            
            {showClarification && (
              <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
                <h4 className="font-medium text-amber-900 mb-2">Please provide more details:</h4>
                <ul className="text-sm text-amber-800 space-y-1">
                  {clarifyingQuestions.map((question, index) => (
                    <li key={index} className="flex items-start">
                      <span className="text-amber-600 mr-2">•</span>
                      {question}
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-amber-700 mt-2">
                  Update your description above to include these details, then try analyzing again.
                </p>
              </div>
            )}
            <p className="text-sm text-gray-500 mt-1">
              Be specific about who experiences this problem and when
            </p>
          </div>

          <div className="flex gap-2">
            <Button 
              onClick={handleAnalyze}
              disabled={problemDescription.trim().length < 10}
              className="bg-primary-600 hover:bg-primary-700"
            >
              <Bot className="h-4 w-4 mr-2" />
              Analyze with AI
            </Button>
          </div>

          {/* AI Suggestions */}
          {workflowData.problemStatement?.aiSuggestions && (
            <Card className="bg-blue-50 border-blue-200">
              <CardContent className="pt-4">
                <div className="flex items-start">
                  <Bot className="h-5 w-5 text-primary-600 mt-0.5" />
                  <div className="ml-3 flex-1">
                    <h4 className="text-sm font-medium text-blue-900">AI Suggestions</h4>
                    <div className="mt-2 space-y-2">
                      {workflowData.problemStatement.aiSuggestions.map((suggestion, index) => (
                        <div
                          key={index}
                          className="bg-white rounded border border-blue-200 p-3 cursor-pointer hover:bg-blue-50 transition-colors"
                          onClick={() => applySuggestion(suggestion)}
                        >
                          <p className="text-sm text-gray-700">{suggestion}</p>
                          <p className="text-xs text-gray-500 mt-1">Click to apply this suggestion</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Refined Problem Statement */}
          {workflowData.problemStatement?.refined && (
            <Card className="bg-green-50 border-green-200">
              <CardContent className="pt-4">
                <div className="flex items-start">
                  <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                  <div className="ml-3">
                    <h4 className="text-sm font-medium text-green-900">Refined Problem Statement</h4>
                    <p className="text-sm text-gray-700 mt-1">
                      {workflowData.problemStatement.refined}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Action Buttons */}
          <div className="flex justify-between pt-4">
            <Button variant="ghost" onClick={handleSaveDraft}>
              <Save className="h-4 w-4 mr-2" />
              Save Draft
            </Button>
            <Button
              onClick={handleContinue}
              disabled={!workflowData.problemStatement?.refined && !problemDescription.trim()}
              className="bg-primary-600 hover:bg-primary-700"
            >
              Continue to Market Research
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
