import { useTranslation } from 'react-i18next';

import { ConfigKeyValues } from '@/components/ui/ConfigKeyValues';

import { CONFIG_FIELD_BY_KEY, CONFIG_SECTIONS } from './form/options';

interface ProfileConfigSectionsProps {
  config?: Record<string, string | undefined> | null;
  emptyText: string;
}

interface ConfigGroup {
  key: string;
  title: string;
  config: Record<string, string>;
}

export function ProfileConfigSections({ config, emptyText }: ProfileConfigSectionsProps) {
  const { t } = useTranslation();
  const entries = Object.entries(config ?? {}).filter((entry): entry is [string, string] => {
    return entry[1] !== undefined;
  });

  if (entries.length === 0) {
    return <ConfigKeyValues config={{}} emptyText={emptyText} />;
  }

  const main: Record<string, string> = {};
  const extra: Record<string, string> = {};
  const ssh: Record<string, string> = {};
  const user: Record<string, string> = {};
  const buckets = new Map<string, Record<string, string>>();

  for (const [key, value] of entries) {
    if (key.startsWith('cloud-init.ssh-keys.')) {
      ssh[key.slice('cloud-init.ssh-keys.'.length)] = value;
      continue;
    }
    if (key.startsWith('user.')) {
      user[key.slice('user.'.length)] = value;
      continue;
    }
    const field = CONFIG_FIELD_BY_KEY.get(key);
    if (!field) {
      extra[key] = value;
      continue;
    }
    if (field.section === 'main') {
      main[key] = value;
      continue;
    }
    const bucket = buckets.get(field.section) ?? {};
    bucket[key] = value;
    buckets.set(field.section, bucket);
  }

  const groups: ConfigGroup[] = [];
  if (Object.keys(main).length > 0) {
    groups.push({ key: 'main', title: t('profileForm.menu.main'), config: main });
  }
  for (const def of CONFIG_SECTIONS) {
    const bucket = buckets.get(def.id);
    if (bucket && Object.keys(bucket).length > 0) {
      groups.push({ key: def.id, title: t(def.labelKey), config: bucket });
    }
  }
  if (Object.keys(ssh).length > 0) {
    groups.push({ key: 'ssh', title: t('profileForm.sshKeysTitle'), config: ssh });
  }
  if (Object.keys(user).length > 0) {
    groups.push({ key: 'user', title: t('profileForm.userKeysTitle'), config: user });
  }
  if (Object.keys(extra).length > 0) {
    groups.push({ key: 'extra', title: t('profileForm.otherConfigTitle'), config: extra });
  }

  return (
    <div className="config-sections">
      {groups.map((group) => (
        <section key={group.key} className="config-section-block">
          <h3 className="section-title">{group.title}</h3>
          <ConfigKeyValues config={group.config} emptyText={emptyText} />
        </section>
      ))}
    </div>
  );
}
