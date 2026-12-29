import { Avatar } from '@sportex/ui';
import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { Image } from 'react-native';
import { API_URL } from '@/lib/api';
import { useAuth } from '@/store/auth';

async function load(memberId: string): Promise<string> {
  const res = await fetch(`${API_URL}/files/avatar/${memberId}`, { headers: { Authorization: `Bearer ${useAuth.getState().accessToken}` } });
  if (!res.ok) throw new Error('no photo');
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** The member's photo, or the initials when there is none. */
export function Photo({ memberId, has, ...avatar }: Omit<React.ComponentProps<typeof Avatar>, 'children'> & { memberId?: string; has?: boolean }) {
  const q = useQuery({ queryKey: ['photo', memberId], queryFn: () => load(memberId!), enabled: !!has && !!memberId, retry: false, staleTime: 300_000 });
  return (
    <Avatar {...avatar}>
      {q.data ? <Image source={{ uri: q.data }} style={{ width: '100%', height: '100%' }} /> : undefined}
    </Avatar>
  );
}
