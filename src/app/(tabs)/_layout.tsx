import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';

import { DOCK_TABS, Dock } from '@/components/shell/Dock';
import { color } from '@/theme';

/** Three destinations — 今日, 課題, 優惠 — under a floating dock that also holds search. */
export default function TabLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.canvas }, animation: 'fade' }} tabBar={(props) => <DockBar {...props} />}>
      {DOCK_TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{ title: t.label }} />
      ))}
    </Tabs>
  );
}

function DockBar({ state, navigateToTab }: BottomTabBarProps) {
  const active = state.routes[state.index]?.name ?? 'index';
  return (
    <Dock
      activeName={active}
      onTab={(name) => {
        const route = state.routes.find((r) => r.name === name);
        if (route && name !== active) navigateToTab(route.key);
      }}
    />
  );
}
