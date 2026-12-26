import { createContext, useContext } from 'react';

import type { LxdProject } from '@/shared/types/project';

export interface ProjectContextValue {
  project: string;
  setProject: (name: string) => void;
  projects: LxdProject[];
  isLoading: boolean;
}

export const ProjectContext = createContext<ProjectContextValue | null>(null);

export function useProjectContext(): ProjectContextValue {
  const context = useContext(ProjectContext);
  if (!context) {
    throw new Error('useProjectContext must be used within ProjectProvider');
  }
  return context;
}
