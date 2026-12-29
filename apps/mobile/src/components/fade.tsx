import React, { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

/** Darkens the lower part of a photo, so that white text on it can be read. */
export function Fade() {
  const id = `fade${useId().replace(/\W/g, '')}`;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0.2" x2="0" y2="1">
            <Stop offset="0" stopColor="#10182D" stopOpacity="0" />
            <Stop offset="1" stopColor="#10182D" stopOpacity="0.92" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
