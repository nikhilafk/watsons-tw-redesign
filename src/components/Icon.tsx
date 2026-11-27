import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { color as palette } from '@/theme';

/**
 * Custom icon set (24pt grid, rounded 1.7 stroke) drawn for this redesign.
 * `filled` renders the solid variant used for active tabs.
 */
const paths = {
  home: <Path d="M4 10.6 12 4l8 6.6V19a1.5 1.5 0 0 1-1.5 1.5h-3.8v-5.3a2.7 2.7 0 0 0-5.4 0v5.3H5.5A1.5 1.5 0 0 1 4 19z" />,
  shop: (
    <>
      <Rect x={4} y={4} width={7} height={7} rx={2.2} />
      <Rect x={13} y={4} width={7} height={7} rx={3.5} />
      <Rect x={4} y={13} width={7} height={7} rx={2.2} />
      <Rect x={13} y={13} width={7} height={7} rx={2.2} />
    </>
  ),
  discover: <Path d="M12 3.2c.8 4.6 3.2 7 8 8-4.8 1-7.2 3.4-8 8-.8-4.6-3.2-7-8-8 4.8-1 7.2-3.4 8-8z" />,
  cart: (
    <>
      <Path d="M3 4.5h2.2l2.3 10.3a1.6 1.6 0 0 0 1.6 1.2h8a1.6 1.6 0 0 0 1.5-1.1L20.5 8H6.4" />
      <Circle cx={9.5} cy={19.6} r={1.4} />
      <Circle cx={17} cy={19.6} r={1.4} />
    </>
  ),
  bag: (
    <>
      <Path d="M5.2 8.2h13.6l-1 11a1.6 1.6 0 0 1-1.6 1.4H7.8a1.6 1.6 0 0 1-1.6-1.4z" />
      <Path d="M9 10.5V7a3 3 0 0 1 6 0v3.5" />
    </>
  ),
  account: (
    <>
      <Circle cx={12} cy={8.4} r={3.8} />
      <Path d="M4.8 20.2c.9-3.8 3.7-5.9 7.2-5.9s6.3 2.1 7.2 5.9z" />
    </>
  ),
  search: (
    <>
      <Circle cx={10.8} cy={10.8} r={6.2} />
      <Path d="M15.5 15.5 20 20" />
    </>
  ),
  heart: <Path d="M12 20.2 4.9 13.3a4.6 4.6 0 0 1 6.5-6.5l.6.6.6-.6a4.6 4.6 0 0 1 6.5 6.5z" />,
  close: <Path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  chevronRight: <Path d="M9.5 5.5 16 12l-6.5 6.5" />,
  chevronLeft: <Path d="M14.5 5.5 8 12l6.5 6.5" />,
  chevronDown: <Path d="M5.5 9.5 12 16l6.5-6.5" />,
  chevronUp: <Path d="M5.5 14.5 12 8l6.5 6.5" />,
  arrowLeft: <Path d="M19.5 12h-15m6-6-6 6 6 6" />,
  arrowRight: <Path d="M4.5 12h15m-6-6 6 6-6 6" />,
  plus: <Path d="M12 5v14M5 12h14" />,
  minus: <Path d="M5 12h14" />,
  filter: (
    <>
      <Path d="M4 7.5h9.5M17.5 7.5H20M4 16.5h3.5M11.5 16.5H20" />
      <Circle cx={15.5} cy={7.5} r={2} />
      <Circle cx={9.5} cy={16.5} r={2} />
    </>
  ),
  sort: <Path d="M7.5 4.5v15M4.5 16.5l3 3 3-3M16.5 19.5v-15M13.5 7.5l3-3 3 3" />,
  check: <Path d="M5 12.5 9.5 17 19 7.5" />,
  pin: (
    <>
      <Path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11z" />
      <Circle cx={12} cy={10} r={2.2} />
    </>
  ),
  bolt: <Path d="M13.2 3 5.8 13.4h6l-1 7.6 7.4-10.4h-6z" />,
  store: (
    <>
      <Path d="M4 9.5 5.6 4.5h12.8L20 9.5" />
      <Path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0" />
      <Path d="M5.5 11.8V20.5h13v-8.7M10 20.5v-5h4v5" />
    </>
  ),
  ticket: (
    <>
      <Path d="M3.5 7h17v3.2a1.8 1.8 0 0 0 0 3.6V17h-17v-3.2a1.8 1.8 0 0 0 0-3.6z" />
      <Path d="M15 7.5v1.5M15 11.2v1.6M15 15v1.5" />
    </>
  ),
  camera: (
    <>
      <Path d="M4 8h3.5l1.5-2.5h6L16.5 8H20v11H4z" />
      <Circle cx={12} cy={13} r={3.2} />
    </>
  ),
  share: <Path d="M12 3.5v11.5M7.8 7.7 12 3.5l4.2 4.2M5.5 12.5v8h13v-8" />,
  trash: <Path d="M4.5 7h15M10 7V4.5h4V7M6.5 7l1 13.5h9l1-13.5" />,
  gift: (
    <>
      <Path d="M4 9.5h16v3.2H4zM5.5 12.7v7.8h13v-7.8M12 9.5v11" />
      <Path d="M12 9.5S10.6 5 8.3 5.4C6.8 5.7 7 8 8.6 8.8c1.3.7 3.4.7 3.4.7zM12 9.5s1.4-4.5 3.7-4.1c1.5.3 1.3 2.6-.3 3.4-1.3.7-3.4.7-3.4.7z" />
    </>
  ),
  truck: (
    <>
      <Path d="M3 6.5h11v10H3zM14 9.8h3.6l3 3.3v3.4H14" />
      <Circle cx={7} cy={17.6} r={1.7} />
      <Circle cx={17} cy={17.6} r={1.7} />
    </>
  ),
  card: (
    <>
      <Rect x={3} y={5.5} width={18} height={13} rx={2} />
      <Path d="M3 9.8h18M6.5 14.8h3.5" />
    </>
  ),
  clock: (
    <>
      <Circle cx={12} cy={12} r={8.2} />
      <Path d="M12 7.5V12l3 2" />
    </>
  ),
  play: <Path d="M8 5.5v13l10.5-6.5z" />,
  bell: (
    <>
      <Path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z" />
      <Path d="M10 20.5a2 2 0 0 0 4 0" />
    </>
  ),
  settings: (
    <>
      <Circle cx={12} cy={12} r={2.6} />
      <Path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M6 18l1.6-1.6M16.4 7.6 18 6" />
      <Circle cx={12} cy={12} r={5.8} />
    </>
  ),
  chat: <Path d="M4.5 5.5h15v10.2h-9.2l-4.3 3.8v-3.8H4.5z" />,
  help: (
    <>
      <Circle cx={12} cy={12} r={8.2} />
      <Path d="M9.7 9.6a2.4 2.4 0 1 1 3.3 2.2c-.6.3-1 .8-1 1.5v.6" />
      <Path d="M12 16.6v.4" />
    </>
  ),
  leaf: <Path d="M5 19.5C5 11.5 10 6 19.5 4.5 18.5 14 13.5 19.5 5 19.5zM5 19.5l7.5-7.5" />,
  drop: <Path d="M12 3.5s6 6.6 6 10.6a6 6 0 0 1-12 0c0-4 6-10.6 6-10.6z" />,
  package: <Path d="M4 7.8 12 4l8 3.8v8.4L12 20l-8-3.8zM4 7.8l8 3.9 8-3.9M12 11.7V20" />,
  logout: <Path d="M14 4.5h5.5v15H14M10 8l-4 4 4 4M6 12h10" />,
  moon: <Path d="M19 14.6A7.6 7.6 0 0 1 9.4 5a7.6 7.6 0 1 0 9.6 9.6z" />,
  sun: (
    <>
      <Circle cx={12} cy={12} r={3.8} />
      <Path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
    </>
  ),
  info: (
    <>
      <Circle cx={12} cy={12} r={8.2} />
      <Path d="M12 11v5.5M12 7.6v.4" />
    </>
  ),
  live: (
    <>
      <Rect x={3.5} y={6} width={12} height={12} rx={2.5} />
      <Path d="m15.5 10.5 5-3v9l-5-3" />
    </>
  ),
  crown: <Path d="M4 8.5l3.8 3.2L12 5.5l4.2 6.2L20 8.5l-1.6 9.5H5.6zM6 20.5h12" />,
  coin: (
    <>
      <Circle cx={12} cy={12} r={8.2} />
      <Path d="M14.6 9.3c-.5-.9-1.5-1.4-2.6-1.4-1.5 0-2.6.8-2.6 2s1.1 1.7 2.6 2.1 2.7.9 2.7 2.1-1.2 2-2.7 2c-1.2 0-2.2-.5-2.7-1.4M12 6.3v1.6M12 16.1v1.6" />
    </>
  ),
  fire: <Path d="M12 21c-3.9 0-6.5-2.6-6.5-6.1 0-3.4 2.6-5.3 3.6-8.4 1.9 1.1 2.6 3 2.4 4.6 1.4-.6 2.3-2.1 2.4-3.7 2.3 1.8 4.6 4.5 4.6 7.5C18.5 18.4 15.9 21 12 21z" />,
  tag: (
    <>
      <Path d="M3.8 12.6V4.8a1 1 0 0 1 1-1h7.8l8.2 8.2a1.4 1.4 0 0 1 0 2l-6.6 6.6a1.4 1.4 0 0 1-2 0z" />
      <Circle cx={8.3} cy={8.3} r={1.5} />
    </>
  ),
  percent: (
    <>
      <Path d="M18.5 5.5 5.5 18.5" />
      <Circle cx={7.5} cy={7.5} r={2.3} />
      <Circle cx={16.5} cy={16.5} r={2.3} />
    </>
  ),
  sparkles: (
    <>
      <Path d="M10 4c.6 3.6 2.4 5.4 6 6-3.6.6-5.4 2.4-6 6-.6-3.6-2.4-5.4-6-6 3.6-.6 5.4-2.4 6-6z" />
      <Path d="M18 14.5c.3 1.7 1.1 2.5 2.8 2.8-1.7.3-2.5 1.1-2.8 2.8-.3-1.7-1.1-2.5-2.8-2.8 1.7-.3 2.5-1.1 2.8-2.8z" />
    </>
  ),
  receipt: (
    <>
      <Path d="M6 3.5h12v17l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4z" />
      <Path d="M9 8h6M9 11.5h6M9 15h3.5" />
    </>
  ),
  wallet: (
    <>
      <Path d="M4 7.5a2 2 0 0 1 2-2h11.5v3H6a2 2 0 0 1-2-1z" />
      <Path d="M4 7.5v10a2 2 0 0 0 2 2h14v-11H6" />
      <Circle cx={16.2} cy={14} r={1.2} />
    </>
  ),
  history: (
    <>
      <Path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9" />
      <Path d="M4.5 4.5V9H9M12 8v4l2.8 1.8" />
    </>
  ),
  more: (
    <>
      <Circle cx={6} cy={12} r={0.8} />
      <Circle cx={12} cy={12} r={0.8} />
      <Circle cx={18} cy={12} r={0.8} />
    </>
  ),
  phone: <Path d="M7 3.5h10v17H7zM10.5 17.5h3" />,
} as const;

export type IconName = keyof typeof paths;

type Props = {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  filled?: boolean;
  fillColor?: string;
};

export function Icon({ name, size = 22, color = palette.ink, strokeWidth = 1.7, filled = false, fillColor }: Props) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? (fillColor ?? color) : 'none'}
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round">
      {paths[name]}
    </Svg>
  );
}
