import { useCallback, useState } from "react";

import { createAsyncActionLogEntry, writeRendererLogEntry } from "../logging";

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function useAsyncAppAction() {
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const execute = useCallback<ExecuteAsyncAction>(
    async <T>(
      actionId: string,
      operation: () => Promise<T>,
      options?: {
        onError?: (message: string) => void;
      },
    ) => {
      setBusyAction(actionId);
      setError(null);

      try {
        return await operation();
      } catch (actionError) {
        const message = getErrorMessage(actionError);
        void writeRendererLogEntry(createAsyncActionLogEntry(actionId, actionError));
        setError(message);
        options?.onError?.(message);
        return null;
      } finally {
        setBusyAction(null);
      }
    },
    [],
  );

  const reportError = useCallback((message: string) => {
    setError(message);
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    busyAction,
    error,
    clearError,
    execute,
    reportError,
  };
}

export type ExecuteAsyncAction = <T>(
  actionId: string,
  operation: () => Promise<T>,
  options?: {
    onError?: (message: string) => void;
  },
) => Promise<T | null>;
