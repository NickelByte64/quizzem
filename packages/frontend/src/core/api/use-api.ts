import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "./api";

/** GET `path` on mount and on `reload()`. `error.status === 401`: show the PIN form. */
export function useApi<T>(path: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<ApiError>();
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let current = true;
    api<T>("GET", path).then(
      (result) => {
        if (!current) return;
        setData(result);
        setError(undefined);
      },
      (err: ApiError) => current && setError(err),
    );
    return () => {
      current = false;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  /** Runs a change, then reloads; errors end up in `error`. */
  const run = useCallback(
    async (fn: () => Promise<unknown>) => {
      try {
        await fn();
        reload();
      } catch (err) {
        setError(err as ApiError);
      }
    },
    [reload],
  );

  return { data, error, reload, run, setError };
}
