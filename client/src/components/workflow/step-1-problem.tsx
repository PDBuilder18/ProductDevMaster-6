import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useWorkflow } from "@/hooks/use-workflow";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiRequest } from "@/lib/queryClient";
import { LoadingOverlay } from "@/components/ui/loading-overlay";
import { Bot, CheckCircle, ArrowRight, Save, Info, ChevronRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface ProblemAnalysis {
  refined: string;
  aiSuggestions: string[];
}

interface ProblemSteps {
  industry: string;
  targetAudience: string;
  specificChallenge: string;
  costImpact: string;
  consequences: string;
}

export function Step1Problem() {
  const { sessionId, workflowData, completeStep, updateWorkflowData } = useWorkflow();
  const { toast } = useToast();
  const [currentStep, setCurrentStep] = useState(1);
  const [problemSteps, setProblemSteps] = useState<ProblemSteps>({
    industry: (workflowData as any)?.problemStatement?.industry || "",
    targetAudience: (workflowData as any)?.problemStatement?.targetAudience || "",
    specificChallenge: (workflowData as any)?.problemStatement?.specificChallenge || "",
    costImpact: (workflowData as any)?.problemStatement?.costImpact || "",
    consequences: (workflowData as any)?.problemStatement?.consequences || ""
  });

  const analysisMutation = useMutation({
    mutationFn: async (problemData: ProblemSteps) => {
      const combinedProblem = `Industry: ${problemData.industry}. Target Audience: ${problemData.targetAudience}. Challenge: ${problemData.specificChallenge}. Cost Impact: ${problemData.costImpact}. Consequences: ${problemData.consequences}`;
      const res = await apiRequest("POST", `/api/sessions/${sessionId}/problem-analysis`, {
        problem: { original: combinedProblem }
      });
      return res.json() as Promise<ProblemAnalysis>;
    },
    onSuccess: (analysis) => {
      updateWorkflowData({
        problemStatement: {
          ...problemSteps,
          original: `Industry: ${problemSteps.industry}. Target: ${problemSteps.targetAudience}. Challenge: ${problemSteps.specificChallenge}. Impact: ${problemSteps.costImpact}. Consequences: ${problemSteps.consequences}`,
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

  const validateStep = (step: number) => {
    switch (step) {
      case 1:
        return problemSteps.industry.trim().length > 2;
      case 2:
        return problemSteps.targetAudience.trim().length > 5;
      case 3:
        return problemSteps.specificChallenge.trim().length > 10;
      case 4:
        return problemSteps.costImpact.trim().length > 5;
      case 5:
        return problemSteps.consequences.trim().length > 10;
      default:
        return false;
    }
  };

  const canProceedToNext = (step: number) => {
    return validateStep(step);
  };

  const allStepsCompleted = () => {
    return [1, 2, 3, 4, 5].every(step => validateStep(step));
  };

  const handleAnalyze = () => {
    if (!allStepsCompleted()) {
      toast({
        title: "Complete all steps first",
        description: "Please fill out all 5 steps before analyzing your problem.",
        variant: "destructive",
      });
      return;
    }
    
    analysisMutation.mutate(problemSteps);
  };

  const handleNextStep = () => {
    if (canProceedToNext(currentStep)) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const updateStepField = (field: keyof ProblemSteps, value: string) => {
    setProblemSteps(prev => ({ ...prev, [field]: value }));
  };

  const handleContinue = () => {
    completeStep(1, {
      problemStatement: {
        ...problemSteps,
        original: `Industry: ${problemSteps.industry}. Target: ${problemSteps.targetAudience}. Challenge: ${problemSteps.specificChallenge}. Impact: ${problemSteps.costImpact}. Consequences: ${problemSteps.consequences}`,
        refined: (workflowData as any)?.problemStatement?.refined,
        aiSuggestions: (workflowData as any)?.problemStatement?.aiSuggestions,
      }
    });
  };

  const handleSaveDraft = () => {
    updateWorkflowData({
      problemStatement: {
        ...problemSteps,
        original: `Industry: ${problemSteps.industry}. Target: ${problemSteps.targetAudience}. Challenge: ${problemSteps.specificChallenge}. Impact: ${problemSteps.costImpact}. Consequences: ${problemSteps.consequences}`,
        refined: (workflowData as any)?.problemStatement?.refined,
        aiSuggestions: (workflowData as any)?.problemStatement?.aiSuggestions,
      }
    });
    toast({
      title: "Draft saved",
      description: "Your progress has been saved.",
    });
  };

  const applySuggestion = (suggestion: string) => {
    // Parse the suggestion and apply it to the current step or all steps
    const words = suggestion.split(' ');
    if (currentStep === 1) {
      updateStepField('industry', suggestion);
    } else {
      updateStepField('specificChallenge', suggestion);
    }
  };

  if (analysisMutation.isPending) {
    return <LoadingOverlay message="Analyzing your problem statement..." />;
  }

  const stepQuestions = [
    { title: "Industry or Area", placeholder: "e.g., education, healthcare, finance, productivity", field: "industry" as keyof ProblemSteps },
    { title: "Target Audience", placeholder: "e.g., graduate students working full-time, small business owners", field: "targetAudience" as keyof ProblemSteps },
    { title: "Specific Challenge", placeholder: "What specific task or process do they struggle with?", field: "specificChallenge" as keyof ProblemSteps },
    { title: "Cost Impact", placeholder: "How much time/money does this problem cost them?", field: "costImpact" as keyof ProblemSteps },
    { title: "Consequences", placeholder: "What happens if this problem continues unsolved?", field: "consequences" as keyof ProblemSteps }
  ];

  const currentStepData = stepQuestions[currentStep - 1];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center">
            <div className="w-10 h-10 rounded-full bg-primary-600 text-white flex items-center justify-center font-medium">
              1
            </div>
            <div className="ml-4 flex-1">
              <CardTitle className="text-xl">Problem Discovery - Step {currentStep} of 5</CardTitle>
              <p className="text-gray-600">Let's break down your problem into focused questions</p>
            </div>
            <Button variant="ghost" size="sm">
              <Info className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Progress indicator */}
          <div className="flex items-center space-x-2">
            {[1, 2, 3, 4, 5].map((step) => (
              <div key={step} className="flex items-center">
                <div 
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                    step < currentStep ? 'bg-green-500 text-white' :
                    step === currentStep ? 'bg-primary-600 text-white' :
                    'bg-gray-200 text-gray-500'
                  }`}
                >
                  {step < currentStep ? '✓' : step}
                </div>
                {step < 5 && <div className="w-8 h-1 bg-gray-200 mx-1" />}
              </div>
            ))}
          </div>

          {/* Current step form */}
          <div>
            <Label htmlFor="current-step">{currentStepData.title} *</Label>
            {currentStepData.field === 'specificChallenge' || currentStepData.field === 'consequences' ? (
              <Textarea
                id="current-step"
                rows={3}
                value={problemSteps[currentStepData.field]}
                onChange={(e) => updateStepField(currentStepData.field, e.target.value)}
                placeholder={currentStepData.placeholder}
                className="mt-2"
              />
            ) : (
              <Input
                id="current-step"
                value={problemSteps[currentStepData.field]}
                onChange={(e) => updateStepField(currentStepData.field, e.target.value)}
                placeholder={currentStepData.placeholder}
                className="mt-2"
              />
            )}
            <p className="text-sm text-gray-500 mt-1">
              {currentStepData.placeholder}
            </p>
          </div>

          {/* Step navigation */}
          <div className="flex gap-2">
            {currentStep > 1 && (
              <Button variant="outline" onClick={handlePrevStep}>
                Previous
              </Button>
            )}
            {currentStep < 5 && (
              <Button 
                onClick={handleNextStep}
                disabled={!canProceedToNext(currentStep)}
                className="bg-primary-600 hover:bg-primary-700"
              >
                Next Step
                <ChevronRight className="h-4 w-4 ml-2" />
              </Button>
            )}
            {currentStep === 5 && allStepsCompleted() && (
              <Button 
                onClick={handleAnalyze}
                className="bg-primary-600 hover:bg-primary-700"
              >
                <Bot className="h-4 w-4 mr-2" />
                Analyze with AI
              </Button>
            )}
          </div>

          {/* AI Suggestions */}
          {(workflowData as any)?.problemStatement?.aiSuggestions && (
            <Card className="bg-blue-50 border-blue-200">
              <CardContent className="pt-4">
                <div className="flex items-start">
                  <Bot className="h-5 w-5 text-primary-600 mt-0.5" />
                  <div className="ml-3 flex-1">
                    <h4 className="text-sm font-medium text-blue-900">AI Suggestions</h4>
                    <div className="mt-2 space-y-2">
                      {(workflowData as any).problemStatement.aiSuggestions.map((suggestion: string, index: number) => (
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
          {(workflowData as any)?.problemStatement?.refined && (
            <Card className="bg-green-50 border-green-200">
              <CardContent className="pt-4">
                <div className="flex items-start">
                  <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                  <div className="ml-3">
                    <h4 className="text-sm font-medium text-green-900">Refined Problem Statement</h4>
                    <p className="text-sm text-gray-700 mt-1">
                      {(workflowData as any).problemStatement.refined}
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
              disabled={!(workflowData as any)?.problemStatement?.refined && !allStepsCompleted()}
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
