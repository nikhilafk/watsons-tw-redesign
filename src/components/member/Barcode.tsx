import { memo, useMemo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import { color } from '@/theme';

// EAN-13 element patterns (L / G / R) and first-digit parity table.
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

/** Encodes a 13-digit number as an EAN-13 module string (95 modules). */
function encode(n: string) {
  const d = n.replace(/\D/g, '').padStart(13, '0').slice(0, 13).split('').map(Number);
  const parity = PARITY[d[0]];
  let bits = '101';
  for (let i = 1; i <= 6; i++) bits += (parity[i - 1] === 'L' ? L : G)[d[i]];
  bits += '01010';
  for (let i = 7; i <= 12; i++) bits += R[d[i]];
  return bits + '101';
}

/** Guard bars (start, centre, end) drop a little lower, like a printed EAN. */
const isGuard = (i: number) => i < 3 || (i >= 45 && i < 50) || i >= 92;

/**
 * Simulated member barcode (EAN-13 layout) drawn with react-native-svg.
 * For the prototype only — never scannable at a real Watsons counter.
 */
export const Barcode = memo(function Barcode({
  value,
  width,
  height,
  ink = color.ink,
  style,
}: {
  value: string;
  width: number;
  height: number;
  ink?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const bars = useMemo(() => {
    const bits = encode(value);
    const out: { x: number; w: number; guard: boolean }[] = [];
    for (let i = 0; i < bits.length; i++) {
      if (bits[i] !== '1') continue;
      const last = out[out.length - 1];
      if (last && last.x + last.w === i && last.guard === isGuard(i)) last.w += 1;
      else out.push({ x: i, w: 1, guard: isGuard(i) });
    }
    return out;
  }, [value]);
  const unit = width / 95;
  return (
    <View style={style} accessible accessibilityRole="image" accessibilityLabel={`會員條碼（示意）${value}`}>
      <Svg width={width} height={height}>
        {bars.map((b) => (
          <Rect key={b.x} x={b.x * unit} y={0} width={b.w * unit} height={b.guard ? height : height * 0.9} fill={ink} />
        ))}
      </Svg>
    </View>
  );
});
