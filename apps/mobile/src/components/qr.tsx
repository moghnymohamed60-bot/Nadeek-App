import { colors } from '@sportex/ui';
import { create } from 'qrcode';
import React from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

const QUIET = 2;

function draw(value: string) {
  const { size, data } = create(value, { errorCorrectionLevel: 'M' }).modules;
  let path = '';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (data[y * size + x]) path += `M${x + QUIET} ${y + QUIET}h1v1h-1z`;
  return { path, box: size + QUIET * 2 };
}

export function Qr({ value, size, label }: { value: string; size: number; label: string }) {
  const { path, box } = React.useMemo(() => draw(value), [value]);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${box} ${box}`} accessibilityLabel={label} accessibilityRole="image" testID="qr">
      <Rect width={box} height={box} fill={colors.white} />
      <Path d={path} fill="#000" />
    </Svg>
  );
}

/** The same drawing for the PDF. */
export function qrSvg(value: string) {
  const { path, box } = draw(value);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box} ${box}"><path d="${path}"/></svg>`;
}
