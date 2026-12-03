import React, { useState } from "react";
import styles from "./styles.module.css";
import {
  BATCHER_DOMAIN,
  evaluateStartCheck,
  type RequestPath,
} from "./evaluate-start-check";

const DOMAINS = ["orders", "billing"];

const PATHS: { value: RequestPath; label: string; detail: string }[] = [
  {
    value: "old",
    label: "Old way",
    detail: `start a workflow in ${BATCHER_DOMAIN}`,
  },
  {
    value: "batch-api",
    label: "BatchAPI",
    detail: "StartBatchOperation names the target domain",
  },
];

export default function AccessCheckSimulator() {
  const [callerDomains, setCallerDomains] = useState<string[]>(["orders"]);
  const [targetDomain, setTargetDomain] = useState("billing");
  const [path, setPath] = useState<RequestPath>("old");

  const result = evaluateStartCheck({ path, callerDomains, targetDomain });

  const toggleCallerDomain = (domain: string) =>
    setCallerDomains((current) =>
      current.includes(domain)
        ? current.filter((d) => d !== domain)
        : [...current, domain]
    );

  return (
    <div className={styles.root}>
      <div className={styles.controls}>
        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>The caller has access to</legend>
          {DOMAINS.map((domain) => (
            <label key={domain} className={styles.option}>
              <input
                type="checkbox"
                checked={callerDomains.includes(domain)}
                onChange={() => toggleCallerDomain(domain)}
              />
              <span>{domain}</span>
            </label>
          ))}
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>The batch changes workflows in</legend>
          {DOMAINS.map((domain) => (
            <label key={domain} className={styles.option}>
              <input
                type="radio"
                name="target-domain"
                checked={targetDomain === domain}
                onChange={() => setTargetDomain(domain)}
              />
              <span>{domain}</span>
            </label>
          ))}
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>The batch is started through</legend>
          {PATHS.map((option) => (
            <label key={option.value} className={styles.option}>
              <input
                type="radio"
                name="request-path"
                checked={path === option.value}
                onChange={() => setPath(option.value)}
              />
              <span>
                <strong>{option.label}</strong>
                <span className={styles.detail}>{option.detail}</span>
              </span>
            </label>
          ))}
        </fieldset>
      </div>

      <div
        className={`${styles.result} ${
          result.allowed ? styles.allowed : styles.denied
        }`}
        role="status"
        aria-live="polite"
      >
        <div className={styles.verdict}>
          {!result.allowed
            ? "Denied"
            : result.checkedDomainHasPolicy
              ? "Allowed"
              : "Allowed (never checked against the target domain)"}
        </div>
        <div className={styles.facts}>
          <span>
            Access check sees: <code>{result.checkedDomain}</code>
          </span>
          {result.checkedDomainHasPolicy ? (
            <span>
              Caller has access to it: <strong>{result.callerHasAccess ? "yes" : "no"}</strong>
            </span>
          ) : (
            <span>
              Access policy on it: <strong>none, so it is open</strong>
            </span>
          )}
        </div>
        <p className={styles.explanation}>{result.explanation}</p>
      </div>

      <p className={styles.note}>
        A simplified model for illustration. Real policies depend on the
        authorizer you run. Here, {BATCHER_DOMAIN} has no access policy.
      </p>
    </div>
  );
}
