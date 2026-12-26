import { useCallback, useMemo, useState, type PropsWithChildren } from 'react';

import { readStorage, writeStorage } from '@/lib/storage';
import { DEFAULT_PROJECT, PROJECT_STORAGE_KEY } from '@/shared/constants';

import { useAuth } from '../auth/authContext';
import type { ProjectContextValue } from './projectContext';
import { ProjectContext } from './projectContext';
import { useProjects } from './queries';

export function ProjectProvider({ children }: PropsWithChildren) {
  const { user } = useAuth();
  const [storedProject, setStoredProject] = useState<string>(
    () => readStorage(PROJECT_STORAGE_KEY) || DEFAULT_PROJECT,
  );
  const projectsQuery = useProjects(Boolean(user));
  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data]);

  const project = useMemo(() => {
    if (projects.length === 0) {
      return storedProject;
    }
    if (projects.some((item) => item.name === storedProject)) {
      return storedProject;
    }
    return projects[0]?.name ?? DEFAULT_PROJECT;
  }, [projects, storedProject]);

  const setProject = useCallback((next: string) => {
    setStoredProject(next);
    writeStorage(PROJECT_STORAGE_KEY, next);
  }, []);

  const value = useMemo<ProjectContextValue>(
    () => ({
      project,
      setProject,
      projects,
      isLoading: projectsQuery.isLoading,
    }),
    [project, setProject, projects, projectsQuery.isLoading],
  );

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}
