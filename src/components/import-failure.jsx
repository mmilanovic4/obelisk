import { TriangleAlertIcon } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

/**
 * Explains why JSON was not imported. `mustRetry` means that it is not known whether it
 * was. `items` names what the import adds, such as "activities".
 */
export function ImportFailure({ failure, mustRetry, items }) {
  return (
    <Alert variant="destructive">
      <TriangleAlertIcon />
      <AlertTitle>{failure.message}</AlertTitle>
      {mustRetry && (
        <AlertDescription>
          It is not known whether the import was saved. Retry this confirmation to find
          out: it cannot be saved twice. Validating again starts a separate import, which
          can add the same {items} a second time.
        </AlertDescription>
      )}
      {failure.issues.length > 0 && (
        <AlertDescription>
          <ul className="flex flex-col gap-2">
            {failure.issues.map((issue, index) => (
              <li key={index}>
                {issue.path && (
                  <span className="block font-mono text-xs text-foreground">
                    {issue.path}
                  </span>
                )}
                {issue.message}
              </li>
            ))}
          </ul>
        </AlertDescription>
      )}
    </Alert>
  );
}
