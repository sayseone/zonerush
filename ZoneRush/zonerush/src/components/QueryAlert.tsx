import { humanError } from '@/lib/errors';
import { Alert } from './ui';

/**
 * Renders ?err= / ?ok= feedback from a redirect.
 * Errors are passed through the human-readable copy map.
 */
export function QueryAlert({
  err,
  ok,
  className,
}: {
  err?: string | string[];
  ok?: string | string[];
  className?: string;
}) {
  const errVal = Array.isArray(err) ? err[0] : err;
  const okVal = Array.isArray(ok) ? ok[0] : ok;
  const errText = humanError(errVal);
  const okText = okVal ? okVal.replace(/\+/g, ' ') : null;

  if (!errText && !okText) return null;

  return (
    <div className={className}>
      {errText && (
        <Alert tone="rose">
          <span className="font-semibold">Hold on — </span>
          {errText}
        </Alert>
      )}
      {okText && !errText && <Alert tone="volt">{okText}</Alert>}
    </div>
  );
}
