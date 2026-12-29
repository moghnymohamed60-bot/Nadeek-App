import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { colors, radii, typography } from '../tokens';

export interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  isPassword?: boolean;
  containerStyle?: ViewStyle;
}

export function Input({
  label,
  error,
  isPassword = false,
  containerStyle,
  style,
  ...rest
}: InputProps) {
  const [hidden, setHidden] = useState(isPassword);

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.inputWrapper, error ? styles.inputError : null]}>
        <TextInput
          placeholderTextColor={colors.muted}
          secureTextEntry={hidden}
          style={[styles.input, style]}
          {...rest}
        />
        {isPassword ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            hitSlop={10}
            style={styles.eyeButton}
          >
            <Text style={styles.eyeText}>{hidden ? 'Show' : 'Hide'}</Text>
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: 6,
  },
  label: {
    fontFamily: typography.semiBold,
    fontSize: 12,
    fontWeight: '600',
    color: colors.navy,
  },
  inputWrapper: {
    height: 50,
    backgroundColor: colors.inputBg,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.input,
    flexDirection: 'row',
    alignItems: 'center',
    paddingStart: 15,
    paddingEnd: 12,
  },
  inputError: {
    borderColor: colors.red,
    backgroundColor: colors.redTint,
  },
  input: {
    flex: 1,
    fontFamily: typography.medium,
    fontSize: 14,
    color: colors.navy,
    height: '100%',
    textAlign: 'auto',
  },
  eyeButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyeText: {
    fontFamily: typography.semiBold,
    fontSize: 12,
    fontWeight: '600',
    color: colors.blue,
  },
  errorText: {
    fontFamily: typography.medium,
    fontSize: 12,
    color: colors.red,
  },
});
