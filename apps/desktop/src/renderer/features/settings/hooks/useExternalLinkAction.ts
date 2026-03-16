import { useCallback, useState } from "react";

import { openExternalUrl } from "../actions";
import { getErrorMessage } from "../utils/getErrorMessage";

export function useExternalLinkAction() {
  const [linkBusyUrl, setLinkBusyUrl] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);

  const handleOpenLink = useCallback(async (url: string) => {
    setLinkBusyUrl(url);
    setLinkError(null);

    try {
      await openExternalUrl({ url });
    } catch (error) {
      setLinkError(getErrorMessage(error));
    } finally {
      setLinkBusyUrl(null);
    }
  }, []);

  return {
    handleOpenLink,
    linkBusyUrl,
    linkError,
  };
}
