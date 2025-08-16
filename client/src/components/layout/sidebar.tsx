import { useWorkflow } from "@/hooks/use-workflow";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Lightbulb, BookOpen, Clock } from "lucide-react";

export function Sidebar() {
  const { completedSteps, currentStep } = useWorkflow();

  const timeSpent = Math.floor(Math.random() * 15) + 5; // Mock time tracking

  return (
    <div className="space-y-6">
      {/* Pro Tip */}
      {currentStep === 1 && (
        <Card className="bg-blue-50 border-blue-200">
          <CardContent className="p-4">
            <h3 className="text-sm font-semibold text-blue-900 mb-2">Pro Tip</h3>
            <p className="text-sm text-blue-800">
              Think about problems you've personally experienced - these often make the best product ideas.
            </p>
          </CardContent>
        </Card>
      )}
      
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
            <Lightbulb className="h-5 w-5 text-amber-500 mr-2" />
            Helpful Tips
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {currentStep === 1 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
              <h4 className="text-sm font-medium text-amber-900">Problem Discovery</h4>
              <p className="text-sm text-amber-800 mt-1">
                Describe the specific problem you want to solve. AI will analyze and refine your statement with clarifying questions.
              </p>
            </div>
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
            <BookOpen className="h-5 w-5 text-green-600 mr-2" />
            Resources
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer">
            <h4 className="text-sm font-medium text-gray-900">Problem Validation Guide</h4>
            <p className="text-xs text-gray-600 mt-1">
              Learn how to validate if your problem is worth solving
            </p>
          </div>
          <div className="p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer">
            <h4 className="text-sm font-medium text-gray-900">Customer Interview Template</h4>
            <p className="text-xs text-gray-600 mt-1">
              Questions to ask potential customers about their problems
            </p>
          </div>
          <div className="p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer">
            <h4 className="text-sm font-medium text-gray-900">MVP Examples</h4>
            <p className="text-xs text-gray-600 mt-1">
              See how successful products started with simple MVPs
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
