import { useWorkflow } from "@/hooks/use-workflow";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { WORKFLOW_STEPS } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ProgressStepper() {
  const { currentStep, completedSteps } = useWorkflow();

  const progressPercentage = (completedSteps.length / WORKFLOW_STEPS.length) * 100;

  return (
    <div className="mb-8">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">MVP Development Progress</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between mb-4 overflow-x-auto">
            {WORKFLOW_STEPS.slice(0, 3).map((step, index) => (
              <div key={step.id} className="flex items-center flex-shrink-0">
                {index > 0 && <div className="w-16 h-0.5 bg-gray-200 mx-2" />}
                <div className="flex items-center">
                  <div
                    className={cn(
                      "w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium",
                      currentStep === step.id
                        ? "bg-primary-600 text-white"
                        : completedSteps.includes(step.id)
                        ? "bg-green-600 text-white"
                        : "bg-gray-200 text-gray-500"
                    )}
                  >
                    {step.id}
                  </div>
                  <div className="ml-3 text-sm min-w-0">
                    <p
                      className={cn(
                        "font-medium",
                        currentStep === step.id || completedSteps.includes(step.id)
                          ? "text-gray-900"
                          : "text-gray-500"
                      )}
                    >
                      {step.title}
                    </p>
                    <p
                      className={cn(
                        "text-xs",
                        currentStep === step.id || completedSteps.includes(step.id)
                          ? "text-gray-600"
                          : "text-gray-400"
                      )}
                    >
                      {step.description}
                    </p>
                  </div>
                </div>
              </div>
            ))}
            {WORKFLOW_STEPS.length > 3 && (
              <div className="text-sm text-gray-500 ml-4">
                +{WORKFLOW_STEPS.length - 3} more steps
              </div>
            )}
          </div>
          <Progress value={progressPercentage} className="h-2" />
          <div className="flex justify-between text-sm text-gray-500 mt-2">
            <span>Step {currentStep} of {WORKFLOW_STEPS.length}</span>
            <span>{Math.round(progressPercentage)}% Complete</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
