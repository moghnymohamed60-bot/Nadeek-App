import { T, Tap, tr } from '@sportex/ui';
import React from 'react';

/** The "Done" word at the top right of a finished flow. */
export const Done = ({ onPress }: { onPress: () => void }) => (
  <Tap onPress={onPress} label={tr('Done')} testID="done" style={{ minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'flex-end' }}>
    <T v="17S" c="ink">{tr('Done')}</T>
  </Tap>
);
