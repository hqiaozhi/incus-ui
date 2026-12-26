import { dump, load } from 'js-yaml';

export function objectToYaml(value: object): string {
  return dump(value, { lineWidth: -1, noRefs: true });
}

export function yamlToObject(text: string): Record<string, unknown> {
  const parsed = load(text.trim());
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('YAML root must be a mapping');
  }
  return parsed as Record<string, unknown>;
}
