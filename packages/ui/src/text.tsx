import React from 'react';
import { Text, TextProps, TextStyle } from 'react-native';
import { Color, colors, fonts } from './tokens';

export interface TProps extends TextProps {
  /** Size and weight as in the design file: "15S" is 15 px SemiBold. */
  v?: `${number}${'R' | 'M' | 'S' | 'B'}`;
  c?: Color;
  center?: boolean;
  flex?: boolean;
  style?: TextStyle | (TextStyle | false | undefined)[];
}

export function T({ v = '14M', c = 'navy', center, flex, style, ...rest }: TProps) {
  const weight = v.slice(-1) as keyof typeof fonts;
  return (
    <Text
      maxFontSizeMultiplier={1.4}
      {...rest}
      style={[
        { fontFamily: fonts[weight], fontSize: parseFloat(v), color: colors[c], textAlign: center ? 'center' : 'auto' },
        flex && { flex: 1 },
        style,
      ]}
    />
  );
}
