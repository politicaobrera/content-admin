'use client'

import { createContext, useState, useEffect } from 'react';
import getSections from '../actions/data/sections/getSections';
import { Section } from '../types/sections';

const SectionsContext = createContext<{sections: Section[]}>({sections:[]});

interface SectionsProviderProps {
  children: React.ReactNode
}

const RETRY_DELAY_MS = 2000

export function SectionsProvider({ children }: SectionsProviderProps) {
  const [sections, setSections] = useState<Section[]>([]);

  useEffect(() => {
    let cancelled = false
    let retryTimeout: ReturnType<typeof setTimeout>

    const fetchSections = async () => {
      const {data, error} = await getSections();
      if (cancelled) return

      if (error || !data) {
        console.log("error obteniendo secciones, reintentando")
        retryTimeout = setTimeout(fetchSections, RETRY_DELAY_MS)
        return
      }

      setSections(data);
    };

    fetchSections();

    return () => {
      cancelled = true
      clearTimeout(retryTimeout)
    }
  }, []);

  return (
    <SectionsContext.Provider value={{ sections }}>
      {children}
    </SectionsContext.Provider>
  );
}

export default SectionsContext;