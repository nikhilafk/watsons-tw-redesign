import { memo, type ReactNode } from 'react';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import type { Concern, SkinType } from '@/data/types';
import { color } from '@/theme';

/**
 * Small vector illustrations drawn for the membership area
 * (points, 美肌檔案 quiz options, store header, empty states). Flat, brand-coloured, no gradients.
 */

const LEMON_EDGE = '#E9C62F';
const SKIN = '#F7DCC8';
const SKIN_SHADE = '#EFC6AB';
const BLUSH = '#FF9C8A';

const sparkle = (x: number, y: number, r: number) =>
  `M${x} ${y - r}c${r * 0.12} ${r * 0.6} ${r * 0.4} ${r * 0.88} ${r} ${r}c${-r * 0.6} ${r * 0.12} ${-r * 0.88} ${r * 0.4} ${-r} ${r}c${-r * 0.12} ${-r * 0.6} ${-r * 0.4} ${-r * 0.88} ${-r} ${-r}c${r * 0.6} ${-r * 0.12} ${r * 0.88} ${-r * 0.4} ${r} ${-r}z`;

// ——— Points: coin stacks ————————————————————————————————————————————————
function Coin({ x, y, r = 22 }: { x: number; y: number; r?: number }) {
  return (
    <G>
      <Rect x={x - r} y={y} width={r * 2} height={7} fill={LEMON_EDGE} />
      <Ellipse cx={x} cy={y + 7} rx={r} ry={r * 0.36} fill={LEMON_EDGE} />
      <Ellipse cx={x} cy={y} rx={r} ry={r * 0.36} fill={color.lemon} />
      <Ellipse cx={x} cy={y} rx={r * 0.66} ry={r * 0.22} fill="none" stroke={LEMON_EDGE} strokeWidth={1.6} />
    </G>
  );
}

export const PointsArt = memo(function PointsArt({ width = 132, height = 110 }: { width?: number; height?: number }) {
  return (
    <Svg width={width} height={height} viewBox="0 0 132 110">
      <Ellipse cx={66} cy={99} rx={50} ry={6} fill="rgba(13,79,81,0.22)" />
      <Coin x={40} y={84} />
      <Coin x={40} y={74} />
      <Coin x={40} y={64} />
      <Coin x={40} y={54} />
      <Coin x={78} y={86} />
      <Coin x={78} y={76} />
      <Circle cx={102} cy={56} r={24} fill={LEMON_EDGE} />
      <Circle cx={99} cy={54} r={24} fill={color.lemon} />
      <Circle cx={99} cy={54} r={16.5} fill="none" stroke={LEMON_EDGE} strokeWidth={2} />
      <Path d={sparkle(99, 54, 9)} fill={color.tealInk} />
      <Path d={sparkle(20, 26, 8)} fill={color.white} />
      <Path d={sparkle(120, 20, 5)} fill={color.white} opacity={0.85} />
    </Svg>
  );
});

// ——— Storefront (store finder header) ——————————————————————————————————
export const StorefrontArt = memo(function StorefrontArt({ width = 150, height = 120 }: { width?: number; height?: number }) {
  const n = 7;
  const w = 130 / n;
  return (
    <Svg width={width} height={height} viewBox="0 0 150 120">
      <Ellipse cx={75} cy={114} rx={68} ry={5} fill="rgba(13,79,81,0.18)" />
      <Rect x={16} y={28} width={118} height={86} rx={5} fill={color.white} />
      <Rect x={16} y={14} width={118} height={20} rx={6} fill={color.tealInk} />
      <Rect x={52} y={19} width={46} height={10} rx={5} fill={color.white} />
      <Rect x={10} y={34} width={130} height={14} fill={color.teal} />
      {Array.from({ length: n }).map((_, i) => (
        <G key={i}>
          {i % 2 === 0 ? <Rect x={10 + i * w} y={34} width={w} height={14} fill={color.white} /> : null}
          <Path d={`M${10 + i * w} 48a${w / 2} 7 0 0 0 ${w} 0z`} fill={i % 2 === 0 ? color.white : color.teal} />
        </G>
      ))}
      <Rect x={24} y={64} width={42} height={36} rx={4} fill={color.mint} />
      <Rect x={30} y={78} width={10} height={16} rx={2} fill={color.lemon} />
      <Rect x={44} y={72} width={12} height={22} rx={2} fill={color.coral} />
      <Rect x={74} y={62} width={28} height={52} rx={4} fill={color.mint} />
      <Circle cx={97} cy={90} r={1.8} fill={color.tealInk} />
      <Rect x={108} y={64} width={20} height={36} rx={4} fill={color.mint} />
      <Rect x={112} y={80} width={6} height={14} rx={1.5} fill={color.lilac} />
      <Rect x={120} y={84} width={5} height={10} rx={1.5} fill={color.teal} />
    </Svg>
  );
});

// ——— 美肌檔案: skin type faces ————————————————————————————————————————————
function Face({ children }: { children?: ReactNode }) {
  return (
    <G>
      <Circle cx={32} cy={34} r={22} fill={SKIN} />
      <Path d="M22 31.5q2.5-2.5 5 0M37 31.5q2.5-2.5 5 0" stroke={color.tealInk} strokeWidth={1.8} strokeLinecap="round" fill="none" />
      <Path d="M27.5 41.5q4.5 3.5 9 0" stroke={color.tealInk} strokeWidth={1.8} strokeLinecap="round" fill="none" />
      {children}
    </G>
  );
}

export const SkinArt = memo(function SkinArt({ type, size = 56 }: { type: SkinType; size?: number }) {
  let extra: ReactNode;
  if (type === 'dry') {
    extra = (
      <>
        <Path d="M14.5 37.5l3 2-1 3M47.5 36.5l2 3-2 2.5" stroke="#D9A486" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Path d="M50 8l1.5 3M56 14l-3 1M45 7l-.5 3" stroke={color.coral} strokeWidth={2} strokeLinecap="round" />
      </>
    );
  } else if (type === 'oily') {
    extra = (
      <>
        <Ellipse cx={32} cy={20} rx={6} ry={2.4} fill={color.white} opacity={0.95} />
        <Ellipse cx={32} cy={35} rx={1.6} ry={3} fill={color.white} opacity={0.95} />
        <Path d="M52 5s5.5 6 5.5 9.5a5.5 5.5 0 0 1-11 0C46.5 11 52 5 52 5z" fill={color.sky} />
      </>
    );
  } else if (type === 'combination') {
    extra = (
      <>
        <Ellipse cx={32} cy={19} rx={7} ry={2.6} fill={color.white} opacity={0.9} />
        <Ellipse cx={32} cy={34.5} rx={1.5} ry={2.6} fill={color.white} opacity={0.9} />
        <Path d="M14.5 37.5l3 2M47.5 36.5l2 3" stroke="#D9A486" strokeWidth={1.6} strokeLinecap="round" />
        <Path d="M53 6s4.5 4.8 4.5 7.6a4.5 4.5 0 0 1-9 0C48.5 10.8 53 6 53 6z" fill={color.sky} />
      </>
    );
  } else if (type === 'sensitive') {
    extra = (
      <>
        <Circle cx={19} cy={39} r={5} fill={BLUSH} opacity={0.55} />
        <Circle cx={45} cy={39} r={5} fill={BLUSH} opacity={0.55} />
        <Circle cx={17.5} cy={38} r={0.9} fill={color.red} />
        <Circle cx={20.5} cy={40.5} r={0.9} fill={color.red} />
        <Circle cx={46.5} cy={38} r={0.9} fill={color.red} />
        <Circle cx={43.5} cy={40.5} r={0.9} fill={color.red} />
      </>
    );
  } else {
    extra = (
      <>
        <Circle cx={19} cy={39} r={3.6} fill={BLUSH} opacity={0.3} />
        <Circle cx={45} cy={39} r={3.6} fill={BLUSH} opacity={0.3} />
        <Path d={sparkle(52, 11, 6)} fill={color.lemon} />
      </>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Face>{extra}</Face>
      <Circle cx={32} cy={34} r={22} fill="none" stroke={SKIN_SHADE} strokeWidth={1} opacity={0.6} />
    </Svg>
  );
});

// ——— 美肌檔案: concerns ————————————————————————————————————————————————
export const ConcernArt = memo(function ConcernArt({ concern, size = 40 }: { concern: Concern; size?: number }) {
  let art: ReactNode;
  switch (concern) {
    case 'hydration':
      art = (
        <>
          <Path d="M20 4s10.5 11.5 10.5 18a10.5 10.5 0 0 1-21 0C9.5 15.5 20 4 20 4z" fill={color.sky} />
          <Path d="M14.5 23a5.5 5.5 0 0 0 4.5 5.5" stroke={color.white} strokeWidth={2.2} strokeLinecap="round" fill="none" />
        </>
      );
      break;
    case 'acne':
      art = (
        <>
          <Circle cx={20} cy={20} r={15} fill={SKIN} />
          <Circle cx={14} cy={17} r={2.8} fill={BLUSH} />
          <Circle cx={24.5} cy={13.5} r={2} fill={BLUSH} />
          <Circle cx={23.5} cy={25} r={3} fill={BLUSH} />
          <Circle cx={14.5} cy={26} r={1.4} fill="#D9A486" />
        </>
      );
      break;
    case 'brightening':
      art = (
        <>
          <Path d={sparkle(17, 17, 12)} fill={color.lemon} />
          <Path d={sparkle(31, 30, 6)} fill={color.peach} />
        </>
      );
      break;
    case 'sensitive':
      art = (
        <>
          <Path d="M7 33C7 18 16 8 34 6c-1.6 17-10.5 27-27 27z" fill="#9FDCD2" />
          <Path d="M7 33l14-14" stroke={color.teal} strokeWidth={2.2} strokeLinecap="round" />
          <Circle cx={29} cy={29} r={5.5} fill={BLUSH} opacity={0.75} />
        </>
      );
      break;
    case 'sun':
      art = (
        <>
          <Circle cx={20} cy={20} r={8} fill={color.lemon} />
          {Array.from({ length: 8 }).map((_, i) => {
            const a = (i * Math.PI) / 4;
            const p = (r: number) => `${(20 + Math.cos(a) * r).toFixed(2)} ${(20 + Math.sin(a) * r).toFixed(2)}`;
            return <Path key={i} d={`M${p(11.5)}L${p(16)}`} stroke={color.coral} strokeWidth={2.4} strokeLinecap="round" />;
          })}
        </>
      );
      break;
    default:
      art = (
        <>
          <Circle cx={20} cy={20} r={15} fill={color.lilacSoft} />
          <Path d="M10 15q5-3 10 0t10 0M10 21q5-3 10 0t10 0M12 27q4-2.5 8 0t8 0" stroke={color.lilac} strokeWidth={2} strokeLinecap="round" fill="none" />
        </>
      );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      {art}
    </Svg>
  );
});

// ——— Empty-state fallbacks ————————————————————————————————————————————————
const BLOB = 'M24 30c0-12 8-20 20-20h86c4 0 6 2 6 6v64c0 20-14 34-34 34H28c-3 0-4-2-4-4z';

export const HeartBagArt = memo(function HeartBagArt({ size = 150 }: { size?: number }) {
  return (
    <Svg width={size} height={size * 0.8} viewBox="0 0 150 120">
      <Path d={BLOB} fill={color.mint} />
      <Ellipse cx={75} cy={112} rx={44} ry={4.5} fill="rgba(13,79,81,0.14)" />
      <Path d="M46 44h58l-4 58a6 6 0 0 1-6 5.5H56a6 6 0 0 1-6-5.5z" fill={color.white} stroke={color.teal} strokeWidth={3} strokeLinejoin="round" />
      <Path d="M62 52V38a13 13 0 0 1 26 0v14" stroke={color.teal} strokeWidth={3} strokeLinecap="round" fill="none" />
      <Path d="M75 94 62.5 82a8 8 0 0 1 11.3-11.3l1.2 1.2 1.2-1.2A8 8 0 0 1 87.5 82z" fill={color.red} />
      <Path d={sparkle(120, 28, 7)} fill={color.lemon} />
    </Svg>
  );
});

export const TicketArt = memo(function TicketArt({ size = 150 }: { size?: number }) {
  return (
    <Svg width={size} height={size * 0.8} viewBox="0 0 150 120">
      <Path d={BLOB} fill={color.coralSoft} />
      <G rotation={-8} origin="75, 62">
        <Path d="M30 40h90v14a8 8 0 0 0 0 16v14H30V70a8 8 0 0 0 0-16z" fill={color.white} stroke={color.red} strokeWidth={3} strokeLinejoin="round" />
        <Path d="M92 44v6M92 58v6M92 72v6" stroke={color.red} strokeWidth={2.6} strokeLinecap="round" />
        <Path d="M56 52v24M50 56.5h9a3.8 3.8 0 0 1 0 7.5h-6a3.8 3.8 0 0 0 0 7.5h9" stroke={color.red} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </G>
      <Path d={sparkle(124, 26, 7)} fill={color.lemon} />
    </Svg>
  );
});
