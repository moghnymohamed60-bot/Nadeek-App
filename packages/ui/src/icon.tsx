import React from 'react';
import { I18nManager, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { icons, logoXml } from './icons';
import { Color, colors } from './tokens';

export type IconName = keyof typeof icons;
const MIRRORED: IconName[] = ['chevronSmall', 'chevronLeft', 'arrowRight', 'returnArrow', 'logout'];

export function Icon({ name, size = 20, c = 'ink' }: { name: IconName; size?: number; c?: Color }) {
  const flip = I18nManager.isRTL && MIRRORED.includes(name);
  return (
    <View aria-hidden style={{ width: size, height: size, transform: flip ? [{ scaleX: -1 }] : [] }}>
      <SvgXml xml={icons[name]} width={size} height={size} color={colors[c]} />
    </View>
  );
}

export function SportexLogo({ onDark = false, width = 160 }: { onDark?: boolean; width?: number }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Sportex">
      <SvgXml xml={logoXml} width={width} height={(width * 38) / 161} color={onDark ? colors.onDark : colors.navy} />
    </View>
  );
}
