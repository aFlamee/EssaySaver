import { useEffect, useState } from "react";

import type { BeginGithubAuthResult } from "@essaysaver/contracts";

import { Button } from "../../../components/ui/Button";
import { Card } from "../../../components/ui/Card";
import { SectionHeader } from "../../../components/ui/SectionHeader";
import { useI18n } from "../../../shared/i18n/useI18n";
import "./auth.css";

type AuthVerificationCardProps = {
  busyAction: string | null;
  pendingAuth: BeginGithubAuthResult;
  onComplete: () => void;
};

export function AuthVerificationCard({
  busyAction,
  pendingAuth,
  onComplete,
}: AuthVerificationCardProps) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setCopied(false);
    }, 1800);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [copied]);

  const handleCopyCode = async () => {
    await navigator.clipboard.writeText(pendingAuth.userCode);
    setCopied(true);
  };

  return (
    <Card className="app-verification-panel">
      <SectionHeader title={t("auth.verifyTitle")} />
      <div className="app-verification-code-row">
        <div className="app-verification-code">{pendingAuth.userCode}</div>
        <Button variant="secondary" onClick={() => void handleCopyCode()}>
          {copied ? t("auth.copied") : t("auth.copy")}
        </Button>
      </div>

      <div className="app-inline-actions">
        <Button variant="secondary" disabled={busyAction !== null} onClick={onComplete}>
          {busyAction === "auth:complete" ? t("auth.checking") : t("auth.confirmed")}
        </Button>
      </div>
    </Card>
  );
}
