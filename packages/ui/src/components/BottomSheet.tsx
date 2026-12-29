import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { colors, radii, shadows } from '../tokens';

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

export function BottomSheet({ visible, onClose, children }: BottomSheetProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.dimArea} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.grabber} />
          {children}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  dimArea: {
    flex: 1,
  },
  sheet: {
    backgroundColor: colors.white,
    borderTopStartRadius: radii.sheet,
    borderTopEndRadius: radii.sheet,
    paddingTop: 10,
    paddingBottom: 36,
    paddingHorizontal: 30,
    gap: 12,
    ...shadows.sheet,
  },
  grabber: {
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(102, 117, 138, 0.35)',
    alignSelf: 'center',
    marginBottom: 6,
  },
});
