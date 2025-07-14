import { useWorkflow } from "@/hooks/use-workflow";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Lightbulb, BookOpen, Clock, CheckCircle } from "lucide-react";
import { WORKFLOW_STEPS } from "@/lib/types";
import { ProgressStepper } from "@/components/workflow/progress-stepper";

export function Sidebar() {
  const { completedSteps, currentStep } = useWorkflow();

  const timeSpent = Math.floor(Math.random() * 15) + 5; // Mock time tracking

  return (
    <div className="space-y-6">
      {/* Progress Stepper */}
      <ProgressStepper />
      
      {/* Progress Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Your Progress</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">Steps Completed</span>
            <span className="text-sm font-medium text-gray-900">
              {completedSteps.length} / 10
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">Time Invested</span>
            <span className="text-sm font-medium text-gray-900">{timeSpent} min</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600">Last Saved</span>
            <span className="text-sm font-medium text-gray-900">Just now</span>
          </div>
        </CardContent>
      </Card>

      {/* Helpful Tips */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center">
            <Lightbulb className="h-5 w-5 text-accent-600 mr-2" />
            Helpful Tips
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {currentStep === 1 && (
            <>
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                <h4 className="text-sm font-medium text-amber-900">Problem Definition</h4>
                <p className="text-sm text-amber-700 mt-1">
                  Be specific about who experiences the problem and in what context. Avoid generalizations.
                </p>
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <h4 className="text-sm font-medium text-blue-900">Pro Tip</h4>
                <p className="text-sm text-blue-700 mt-1">
                  Think about problems you've personally experienced - these often make the best product ideas.
                </p>
              </div>
            </>
          )}
          
          {currentStep === 2 && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-3">
              <h4 className="text-sm font-medium text-green-900">Market Research</h4>
              <p className="text-sm text-green-700 mt-1">
                AI will search for market data, competitors, and trends. This helps validate your idea and understand the landscape.
              </p>
            </div>
          )}

          {currentStep >= 3 && (
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
              <h4 className="text-sm font-medium text-purple-900">Keep Going!</h4>
              <p className="text-sm text-purple-700 mt-1">
                You're making great progress. Each step builds on the previous one to create a comprehensive MVP plan.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Resources */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center">
            <BookOpen className="h-5 w-5 text-secondary-600 mr-2" />
            Resources
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <a 
            href="#" 
            className="block p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <h4 className="text-sm font-medium text-gray-900">Problem Validation Guide</h4>
            <p className="text-xs text-gray-600 mt-1">
              Learn how to validate if your problem is worth solving
            </p>
          </a>
          <a 
            href="#" 
            className="block p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <h4 className="text-sm font-medium text-gray-900">Customer Interview Template</h4>
            <p className="text-xs text-gray-600 mt-1">
              Questions to ask potential customers about their problems
            </p>
          </a>
          <a 
            href="#" 
            className="block p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <h4 className="text-sm font-medium text-gray-900">MVP Examples</h4>
            <p className="text-xs text-gray-600 mt-1">
              See how successful products started with simple MVPs
            </p>
          </a>
        </CardContent>
      </Card>
    </div>
  );
}
