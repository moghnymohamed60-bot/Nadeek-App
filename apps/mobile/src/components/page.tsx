import { Screen, StateView, T, tr } from '@sportex/ui';
import type { UseQueryResult } from '@tanstack/react-query';
import React from 'react';
import { errorText, isOffline } from '@/lib/api';
import { back } from '@/lib/nav';

type ScreenProps = React.ComponentProps<typeof Screen>;

/** Shows a loading, error or retry state until the data is there. */
export function Load<T>({ q, children }: { q: UseQueryResult<T>; children: (data: T) => React.ReactNode }) {
  if (q.data !== undefined) return <>{children(q.data)}</>;
  if (q.isError) {
    return (
      <StateView
        mode="error"
        title={isOffline(q.error) ? tr('You are offline') : undefined}
        message={errorText(q.error)}
        action={tr('Try again')}
        onAction={() => void q.refetch()}
      />
    );
  }
  return <StateView mode="loading" />;
}

/** A screen that is filled from one API answer. Pull down to refresh. */
export function Page<T>({
  q, children, noBack, ...screen
}: Omit<ScreenProps, 'children' | 'onRefresh' | 'refreshing'> & { q: UseQueryResult<T>; children: (data: T) => React.ReactNode; noBack?: boolean }) {
  return (
    <Screen onBack={noBack ? undefined : back} {...screen} onRefresh={() => void q.refetch()} refreshing={q.isRefetching && !q.isStale}>
      <Load q={q}>{children}</Load>
    </Screen>
  );
}

export function ErrorLine({ error }: { error: unknown }) {
  return error ? <T v="13S" c="red" accessibilityLiveRegion="polite" accessibilityRole="alert">{errorText(error)}</T> : null;
}
