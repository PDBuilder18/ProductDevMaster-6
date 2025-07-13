import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useWorkflow } from "@/hooks/use-workflow";
import { ChatInterface } from "@/components/conversation/chat-interface";
import { KnowledgeGraphProgress } from "@/components/conversation/knowledge-graph-progress";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Sparkles } from "lucide-react";

export default function Conversation() {
  const { session, isLoading, error } = useWorkflow();

  // Auto-create session on page load
  useEffect(() => {
    if (!session && !isLoading) {
      // Session will be created by the useWorkflow hook
    }
  }, [session, isLoading]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Starting your MVP journey...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-red-600">Error</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Unable to start your session. Please refresh the page and try again.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!session) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white dark:from-gray-900 dark:to-gray-800">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-2 mb-4">
            <Sparkles className="h-8 w-8 text-blue-600" />
            <h1 className="text-3xl font-bold">PDBUILDER</h1>
          </div>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Your AI-powered guide from idea to MVP
          </p>
          <p className="text-sm text-muted-foreground mt-2">
            Let's transform your startup idea into a structured, investor-ready product plan
          </p>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 max-w-7xl mx-auto">
          {/* Progress Sidebar */}
          <div className="lg:col-span-1">
            <KnowledgeGraphProgress sessionId={session.sessionId} />
          </div>

          {/* Chat Interface */}
          <div className="lg:col-span-3">
            <div className="h-[calc(100vh-200px)] min-h-[600px]">
              <ChatInterface sessionId={session.sessionId} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}