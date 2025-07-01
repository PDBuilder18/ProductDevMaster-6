import { useWorkflow } from "@/hooks/use-workflow";
import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { ProgressStepper } from "@/components/workflow/progress-stepper";
import { LoadingOverlay } from "@/components/ui/loading-overlay";

// Step components
import { Step1Problem } from "@/components/workflow/step-1-problem";
import { Step2MarketResearch } from "@/components/workflow/step-2-market-research";
import { Step3RootCause } from "@/components/workflow/step-3-root-cause";
import { Step4ExistingSolutions } from "@/components/workflow/step-4-existing-solutions";
import { Step5ICP } from "@/components/workflow/step-5-icp";
import { Step6UseCase } from "@/components/workflow/step-6-use-case";
import { Step7Requirements } from "@/components/workflow/step-7-requirements";
import { Step8Prioritization } from "@/components/workflow/step-8-prioritization";
import { Step9Export } from "@/components/workflow/step-9-export";
import { Step10Feedback } from "@/components/workflow/step-10-feedback";

export default function Home() {
  const { currentStep, isLoading } = useWorkflow();

  if (isLoading) {
    return <LoadingOverlay message="Loading your workspace..." />;
  }

  const renderCurrentStep = () => {
    switch (currentStep) {
      case 1:
        return <Step1Problem />;
      case 2:
        return <Step2MarketResearch />;
      case 3:
        return <Step3RootCause />;
      case 4:
        return <Step4ExistingSolutions />;
      case 5:
        return <Step5ICP />;
      case 6:
        return <Step6UseCase />;
      case 7:
        return <Step7Requirements />;
      case 8:
        return <Step8Prioritization />;
      case 9:
        return <Step9Export />;
      case 10:
        return <Step10Feedback />;
      default:
        return <Step1Problem />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 font-roboto">
      <Header />
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <ProgressStepper />
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            {renderCurrentStep()}
          </div>
          
          <div className="lg:col-span-1">
            <Sidebar />
          </div>
        </div>
      </main>

      {/* Quick Actions */}
      <div className="fixed bottom-6 right-6 space-y-3">
        <button className="w-12 h-12 bg-white shadow-lg rounded-full flex items-center justify-center text-gray-600 hover:text-gray-800 transition-colors">
          <i className="fas fa-question text-lg"></i>
        </button>
        <button className="w-12 h-12 bg-primary-600 shadow-lg rounded-full flex items-center justify-center text-white hover:bg-primary-700 transition-colors">
          <i className="fas fa-save text-lg"></i>
        </button>
      </div>
    </div>
  );
}
