import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { Session, WorkflowData } from "@shared/schema";
import { nanoid } from "nanoid";

export function useWorkflow() {
  const [sessionId, setSessionId] = useState<string>(() => {
    return localStorage.getItem("pdbuilder-session") || nanoid();
  });
  
  const queryClient = useQueryClient();

  // Store session ID in localStorage
  useEffect(() => {
    localStorage.setItem("pdbuilder-session", sessionId);
  }, [sessionId]);

  // Fetch session data
  const { data: session, isLoading } = useQuery<Session>({
    queryKey: [`/api/sessions/${sessionId}`],
    retry: false,
    refetchOnWindowFocus: false,
  });

  // Create session if it doesn't exist
  const createSessionMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/sessions", {
        sessionId,
        currentStep: 1,
        completedSteps: [],
        data: {},
      });
      return res.json();
    },
    onSuccess: (newSession: Session) => {
      setSessionId(newSession.sessionId);
      queryClient.setQueryData([`/api/sessions/${newSession.sessionId}`], newSession);
    },
  });

  // Update session
  const updateSessionMutation = useMutation({
    mutationFn: async (updates: Partial<Omit<Session, 'id' | 'sessionId' | 'createdAt'>>) => {
      const res = await apiRequest("PATCH", `/api/sessions/${sessionId}`, updates);
      return res.json();
    },
    onSuccess: (updatedSession: Session) => {
      queryClient.setQueryData([`/api/sessions/${sessionId}`], updatedSession);
    },
  });

  // Initialize session if it doesn't exist
  useEffect(() => {
    if (!isLoading && !session && !createSessionMutation.isPending) {
      createSessionMutation.mutate();
    }
  }, [isLoading, session, createSessionMutation]);

  const currentStep = session?.currentStep || 1;
  const completedSteps = session?.completedSteps || [];
  const workflowData = session?.data || {};

  const goToStep = (step: number) => {
    updateSessionMutation.mutate({ currentStep: step });
  };

  const completeStep = (step: number, data: Partial<WorkflowData>) => {
    const newCompletedSteps = [...completedSteps];
    if (!newCompletedSteps.includes(step)) {
      newCompletedSteps.push(step);
    }
    
    updateSessionMutation.mutate({
      currentStep: Math.min(step + 1, 10),
      completedSteps: newCompletedSteps,
      data: { ...workflowData, ...data },
    });
  };

  const updateWorkflowData = (data: Partial<WorkflowData>) => {
    updateSessionMutation.mutate({
      data: { ...workflowData, ...data },
    });
  };

  const startNewSession = () => {
    // Generate new session ID
    const newSessionId = nanoid();
    
    // Clear localStorage and update state
    localStorage.setItem("pdbuilder-session", newSessionId);
    setSessionId(newSessionId);
    
    // Clear cached data for old session
    queryClient.removeQueries({ queryKey: [`/api/sessions/${sessionId}`] });
    
    // The useEffect will automatically create the new session
  };

  return {
    sessionId,
    session,
    currentStep,
    completedSteps,
    workflowData,
    isLoading: isLoading || createSessionMutation.isPending,
    goToStep,
    completeStep,
    updateWorkflowData,
    updateSession: updateSessionMutation.mutate,
    startNewSession,
  };
}
