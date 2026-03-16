import { useCallback, useState } from "react";
import type { Dispatch, SetStateAction } from "react";

import type { AppState, BeginGithubAuthResult } from "@essaysaver/contracts";

import { beginGithubAuth, completeGithubAuth, signOut } from "../actions";
import type { ExecuteAsyncAction } from "../../../shared/hooks/useAsyncAppAction";

type UseAuthFlowOptions = {
  execute: ExecuteAsyncAction;
  setAppState: Dispatch<SetStateAction<AppState>>;
};

export function useAuthFlow({ execute, setAppState }: UseAuthFlowOptions) {
  const [pendingAuth, setPendingAuth] = useState<BeginGithubAuthResult | null>(null);
  const [authStatusError, setAuthStatusError] = useState<string | null>(null);

  const startGithubAuth = useCallback(async () => {
    setAuthStatusError(null);
    const nextPendingAuth = await execute("auth:begin", beginGithubAuth, {
      onError: setAuthStatusError,
    });
    if (nextPendingAuth) {
      setPendingAuth(nextPendingAuth);
    }
  }, [execute]);

  const finishGithubAuth = useCallback(async () => {
    setAuthStatusError(null);
    const nextState = await execute("auth:complete", completeGithubAuth, {
      onError: setAuthStatusError,
    });
    if (nextState) {
      setAuthStatusError(null);
      setPendingAuth(null);
      setAppState(nextState);
    }
  }, [execute, setAppState]);

  const handleSignOut = useCallback(async () => {
    setAuthStatusError(null);
    const nextState = await execute("auth:signout", signOut, {
      onError: setAuthStatusError,
    });
    if (nextState) {
      setAuthStatusError(null);
      setPendingAuth(null);
      setAppState(nextState);
    }
  }, [execute, setAppState]);

  const clearPendingAuth = useCallback(() => {
    setPendingAuth(null);
  }, []);

  const clearAuthStatusError = useCallback(() => {
    setAuthStatusError(null);
  }, []);

  return {
    authStatusError,
    clearAuthStatusError,
    clearPendingAuth,
    finishGithubAuth,
    handleSignOut,
    pendingAuth,
    startGithubAuth,
  };
}
