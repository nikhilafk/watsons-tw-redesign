import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { A1, A2, B1, B2, C1, C2 } from '@/concepts/frames';

const FRAMES = { a1: A1, a2: A2, b1: B1, b2: B2, c1: C1, c2: C2 } as const;

/** Design-process route: renders one concept exploration frame (see src/concepts/frames.tsx). */
export default function ConceptFrame() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const Frame = FRAMES[(id ?? 'b1') as keyof typeof FRAMES] ?? B1;
  return (
    <View style={{ flex: 1 }}>
      <Frame />
    </View>
  );
}
