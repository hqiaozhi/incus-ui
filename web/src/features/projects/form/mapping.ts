import type { LxdProject } from '@/shared/types/project';

import { PROJECT_FEATURES, PROJECT_FIELDS, PROJECT_KNOWN_CONFIG_KEYS } from './options';

export interface ProjectFormValues {
  name: string;
  description: string;
  restricted: boolean;
  features: Record<string, boolean>;
  config: Record<string, string>;
  defaultPool: string;
  defaultNetwork: string;
}

export interface ProjectFormState {
  values: ProjectFormValues;
  extraConfig: Record<string, string>;
}

export function createProjectFormState(project?: LxdProject): ProjectFormState {
  const features: Record<string, boolean> = {};
  for (const feature of PROJECT_FEATURES) {
    const raw = project?.config?.[feature.key];
    features[feature.key] = raw === undefined ? feature.defaultEnabled : raw === 'true';
  }
  const config: Record<string, string> = {};
  for (const field of PROJECT_FIELDS) {
    config[field.key] = project?.config?.[field.key] ?? '';
  }
  const extraConfig: Record<string, string> = {};
  for (const [key, value] of Object.entries(project?.config ?? {})) {
    if (!PROJECT_KNOWN_CONFIG_KEYS.has(key) && value !== undefined) extraConfig[key] = value;
  }
  return {
    values: {
      name: project?.name ?? '',
      description: project?.description ?? '',
      restricted: project?.config?.restricted === 'true',
      features,
      config,
      defaultPool: '',
      defaultNetwork: '',
    },
    extraConfig,
  };
}

export function buildProjectConfig(
  values: ProjectFormValues,
  extraConfig: Record<string, string>,
): Record<string, string> {
  const config: Record<string, string> = { ...extraConfig };
  config.restricted = String(values.restricted);

  for (const feature of PROJECT_FEATURES) {
    config[feature.key] = String(Boolean(values.features?.[feature.key]));
  }

  for (const field of PROJECT_FIELDS) {
    const raw = values.config?.[field.key];
    const value = typeof raw === 'string' ? raw.trim() : '';
    const isRestriction = field.key.startsWith('restricted.');
    if (value && (!isRestriction || values.restricted)) {
      config[field.key] = value;
    }
  }

  return config;
}
