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
          <div className="flex items-center mb-4 overflow-x-auto pb-2 gap-1">
            {WORKFLOW_STEPS.map((step, index) => (
              <div key={step.id} className="flex items-center flex-shrink-0">
                {index > 0 && <div className="w-4 h-0.5 bg-gray-200 mx-1" />}
                <div className="flex flex-col items-center min-w-[70px] max-w-[70px]">
                  <div
                    className={cn(
                      "w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium mb-1",
                      currentStep === step.id
                        ? "bg-primary-600 text-white"
                        : completedSteps.includes(step.id)
                        ? "bg-green-600 text-white"
                        : "bg-gray-200 text-gray-500"
                    )}
                  >
                    {step.id}
                  </div>
                  <div className="text-center">
                    <p
                      className={cn(
                        "text-xs font-medium leading-tight text-center truncate w-full",
                        currentStep === step.id || completedSteps.includes(step.id)
                          ? "text-gray-900"
                          : "text-gray-500"
                      )}
                      title={step.title}
                    >
                      {step.title}
                    </p>
                    <p
                      className={cn(
                        "text-xs leading-tight mt-0.5",
                        currentStep === step.id || completedSteps.includes(step.id)
                          ? "text-gray-600"
                          : "text-gray-400"
                      )}
                    >
                      {step.estimatedTime}
                    </p>
                  </div>
                </div>
              </div>
            ))}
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
