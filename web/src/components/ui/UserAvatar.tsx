import { Avatar } from 'antd';

import { getAvatarColor, getAvatarInitial } from '@/lib/avatar';

interface UserAvatarProps {
  name: string;
  size?: number;
}

export function UserAvatar({ name, size = 28 }: UserAvatarProps) {
  return (
    <Avatar
      size={size}
      style={{
        backgroundColor: getAvatarColor(name),
        color: '#33415c',
        fontWeight: 600,
        flexShrink: 0,
      }}
    >
      {getAvatarInitial(name)}
    </Avatar>
  );
}
