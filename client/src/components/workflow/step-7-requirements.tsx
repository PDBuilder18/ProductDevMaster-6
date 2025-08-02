import { useMutation } from "@tanstack/react-query";
import { useWorkflow } from "@/hooks/use-workflow";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { apiRequest } from "@/lib/queryClient";
import { LoadingOverlay } from "@/components/ui/loading-overlay";
import { Settings, ArrowRight, ArrowLeft, CheckSquare, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface ProductRequirements {
  features: Array<{
    name: string;
    description: string;
    priority: "must-have" | "should-have" | "could-have" | "wont-have";
  }>;
  functions: string[];
  constraints: string[];
}

export function Step7Requirements() {
  const { sessionId, workflowData, completeStep, goToStep } = useWorkflow();
  const { toast } = useToast();

  const requirementsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/sessions/${sessionId}/requirements`, {});
      return res.json() as Promise<ProductRequirements>;
    },
    onSuccess: (requirements) => {
      toast({
        title: "Requirements generated!",
        description: `Created ${requirements.features.length} features and ${requirements.functions.length} functions.`,
      });
    },
    onError: () => {
      toast({
        title: "Generation failed",
        description: "Failed to generate product requirements. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleGenerateRequirements = () => {
    requirementsMutation.mutate();
  };

  const handleContinue = () => {
    completeStep(7, {
      productRequirements: requirementsMutation.data,
    });
  };

  const handleBack = () => {
    goToStep(6);
  };

  if (requirementsMutation.isPending) {
    return <LoadingOverlay message="Generating product requirements document..." />;
  }

  const requirements = requirementsMutation.data || workflowData.productRequirements;

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "must-have":
        return "bg-red-100 text-red-800";
      case "should-have":
        return "bg-orange-100 text-orange-800";
      case "could-have":
        return "bg-yellow-100 text-yellow-800";
      case "wont-have":
        return "bg-gray-100 text-gray-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center">
            <div className="w-10 h-10 rounded-full bg-primary-600 text-white flex items-center justify-center font-medium">
              7
            </div>
            <div className="ml-4 flex-1">
              <CardTitle className="text-xl">Create the product requirements</CardTitle>
              <p className="text-gray-600">Convert your use case into detailed product features</p>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {!requirements && (
            <Button
              onClick={handleGenerateRequirements}
              className="bg-primary-600 hover:bg-primary-700"
            >
              <Settings className="h-4 w-4 mr-2" />
              Generate Product Requirements
            </Button>
          )}

          {/* Features */}
          {requirements?.features && (
            <div className="space-y-4">
              <h3 className="text-lg font-medium text-gray-900 flex items-center">
                <CheckSquare className="h-5 w-5 mr-2" />
                Features
              </h3>
              
              <div className="space-y-3">
                {requirements.features.map((feature, index) => (
                  <Card key={index} className="border-gray-200">
                    <CardContent className="pt-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h4 className="font-medium text-gray-900">{feature.name}</h4>
                            <Badge className={getPriorityColor(feature.priority)}>
                              {feature.priority.replace('-', ' ')}
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-700">{feature.description}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Functions */}
          {requirements?.functions && requirements.functions.length > 0 && (
            <Card className="bg-blue-50 border-blue-200">
              <CardHeader>
                <CardTitle className="text-lg text-blue-900">Core Functions</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {requirements.functions.map((func, index) => (
                    <li key={index} className="flex items-start">
                      <span className="w-2 h-2 bg-blue-600 rounded-full mr-3 mt-2"></span>
                      <span className="text-sm text-blue-800">{func}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Constraints */}
          {requirements?.constraints && requirements.constraints.length > 0 && (
            <Card className="bg-yellow-50 border-yellow-200">
              <CardHeader>
                <CardTitle className="text-lg text-yellow-900 flex items-center">
                  <AlertCircle className="h-5 w-5 mr-2" />
                  Constraints & Limitations
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {requirements.constraints.map((constraint, index) => (
                    <li key={index} className="flex items-start">
                      <span className="w-2 h-2 bg-yellow-600 rounded-full mr-3 mt-2"></span>
                      <span className="text-sm text-yellow-800">{constraint}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {/* Requirements Summary */}
          {requirements && (
            <Card className="bg-green-50 border-green-200">
              <CardHeader>
                <CardTitle className="text-lg text-green-900">Requirements Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-800">
                      {requirements.features.filter(f => f.priority === "must-have").length}
                    </div>
                    <div className="text-sm text-green-700">Must-Have Features</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-orange-800">
                      {requirements.features.filter(f => f.priority === "should-have").length}
                    </div>
                    <div className="text-sm text-orange-700">Should-Have Features</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-blue-800">
                      {requirements.functions.length}
                    </div>
                    <div className="text-sm text-blue-700">Core Functions</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-yellow-800">
                      {requirements.constraints.length}
                    </div>
                    <div className="text-sm text-yellow-700">Constraints</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Action Buttons */}
          <div className="flex justify-between pt-4">
            <Button variant="outline" onClick={handleBack}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
            {requirements ? (
              <Button
                onClick={handleContinue}
                className="bg-primary-600 hover:bg-primary-700"
              >
                Continue to Prioritization
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            ) : (
              <div className="flex flex-col items-end gap-2">
                <Button
                  disabled
                  className="bg-gray-400 cursor-not-allowed"
                >
                  Continue to Prioritization
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
                <p className="text-sm text-amber-600">
                  Generate product requirements to continue
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
