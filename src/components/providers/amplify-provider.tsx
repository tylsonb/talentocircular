'use client';

import { Hub } from 'aws-amplify/utils';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { configureAmplify } from '@/lib/amplify/config';

// Configura Amplify en el navegador (ssr: true → cookies) y escucha Hub:
// si la renovación de tokens falla, la sesión ya no es válida y se vuelve
// al login (TC-009.3).
export function AmplifyProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  useEffect(() => {
    configureAmplify();
    const removeListener = Hub.listen('auth', ({ payload }) => {
      if (payload.event === 'tokenRefresh_failure') {
        router.replace('/iniciar-sesion');
      }
    });
    return removeListener;
  }, [router]);

  return <>{children}</>;
}
