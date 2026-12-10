import { useCallback, useEffect, useRef, useState } from 'react';

export interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  setData: React.Dispatch<React.SetStateAction<T | null>>;
}

/** Loads data from a stable callback and exposes a manual reload. */
export function useAsyncData<T>(load: () => Promise<T>): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  const run = useCallback(async (): Promise<void> => {

    setLoading(true);
    setError(null);
    try {
      const result = await load();
      if (mounted.current) setData(result);
    } catch (caught) {
      if (mounted.current) {
        setError(caught instanceof Error ? caught.message : 'Gagal memuat data.');
      }
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [load]);

  useEffect(() => {
    mounted.current = true;
    load()
      .then((result) => {
        if (mounted.current) {
          setError(null);
          setData(result);
        }
      })
      .catch((caught) => {
        if (mounted.current) {
          setError(caught instanceof Error ? caught.message : 'Gagal memuat data.');
        }
      })
      .finally(() => {
        if (mounted.current) setLoading(false);
      });
    return () => {
      mounted.current = false;
    };
  }, [load]);

  return { data, loading, error, reload: run, setData };
}
