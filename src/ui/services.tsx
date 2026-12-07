import { createContext, useContext, type ReactNode } from 'react';
import type { Services } from '@/application/services';

// The UI reaches the application's use cases through this context. main.tsx provides the real
// ones; a test or a story can provide fakes.

const ServicesContext = createContext<Services | null>(null);

export function ServicesProvider({ services, children }: { services: Services; children: ReactNode }) {
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>;
}

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services) throw new Error('useServices must be used inside <ServicesProvider>');
  return services;
}
