import { Button } from "@/components/ui/button";
import { useWorkflow } from "@/hooks/use-workflow";
import { Save, HelpCircle } from "lucide-react";

export function Header() {
  const { updateSession } = useWorkflow();

  const handleSaveProgress = () => {
    // Session is auto-saved, this is just for user feedback
    updateSession({});
  };

  return (
    <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <h1 className="text-2xl font-bold text-primary-600">PDBUILDER</h1>
              <p className="text-xs text-gray-500 -mt-1">AI MVP Development Tool</p>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <button className="text-gray-500 hover:text-gray-700 transition-colors">
              <HelpCircle className="h-5 w-5" />
            </button>
            <Button 
              onClick={handleSaveProgress}
              className="bg-primary-600 hover:bg-primary-700"
            >
              <Save className="h-4 w-4 mr-2" />
              Save Progress
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}
