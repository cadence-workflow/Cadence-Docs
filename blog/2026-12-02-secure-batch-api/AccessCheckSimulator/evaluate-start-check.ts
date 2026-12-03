export type RequestPath = "old" | "batch-api";

export type StartCheckInput = {
  path: RequestPath;
  callerDomains: string[];
  targetDomain: string;
};

export type StartCheckResult = {
  checkedDomain: string;
  callerHasAccess: boolean;
  checkedDomainHasPolicy: boolean;
  allowed: boolean;
  explanation: string;
};

export const BATCHER_DOMAIN = "cadence-batcher";

// A simplified model of the start check, for illustration only. In this model
// cadence-batcher has no access policy, so the old path never looks at the
// domain the batch changes.
export function evaluateStartCheck({
  path,
  callerDomains,
  targetDomain,
}: StartCheckInput): StartCheckResult {
  const callerHasTargetAccess = callerDomains.includes(targetDomain);

  if (path === "old") {
    return {
      checkedDomain: BATCHER_DOMAIN,
      callerHasAccess: true,
      checkedDomainHasPolicy: false,
      allowed: true,
      explanation: callerHasTargetAccess
        ? `The check saw ${BATCHER_DOMAIN}, which has no access policy here. The caller does have access to ${targetDomain}, but the check never verified it.`
        : `The check saw ${BATCHER_DOMAIN}, which has no access policy here. The caller has no access to ${targetDomain}, and the batch can still act on it.`,
    };
  }

  return {
    checkedDomain: targetDomain,
    callerHasAccess: callerHasTargetAccess,
    checkedDomainHasPolicy: true,
    allowed: callerHasTargetAccess,
    explanation: callerHasTargetAccess
      ? `The check saw ${targetDomain} and the caller has access to it, so the batch starts.`
      : `The check saw ${targetDomain} and the caller has no access to it, so no batch is started.`,
  };
}
