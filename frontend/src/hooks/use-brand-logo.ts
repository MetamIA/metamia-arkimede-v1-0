import { fetchApi } from "@/lib/rete";
import { useState, useEffect } from 'react';

interface BrandLogo {
  identifier: string;
  logoUrl: string;
  name?: string;
  domain?: string;
}

interface UseBrandLogoResult {
  logoUrl: string | null;
  isLoading: boolean;
  error: boolean;
}

export function useBrandLogo(identifier: string | null): UseBrandLogoResult {
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!identifier) {
      setLogoUrl(null);
      setIsLoading(false);
      setError(false);
      return;
    }

    let isMounted = true;
    setIsLoading(true);
    setError(false);

    fetchApi(`/api/logo/${encodeURIComponent(identifier)}`)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('Failed to fetch logo');
        }
        return res.json();
      })
      .then((data: BrandLogo) => {
        if (isMounted) {
          setLogoUrl(data.logoUrl);
          setIsLoading(false);
        }
      })
      .catch((err) => {
        console.error('Error loading brand logo:', err);
        if (isMounted) {
          setError(true);
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [identifier]);

  return { logoUrl, isLoading, error };
}
