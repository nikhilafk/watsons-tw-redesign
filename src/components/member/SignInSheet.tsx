import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useToast } from '@/components/chrome';
import { Icon, type IconName } from '@/components/Icon';
import { Button, Field } from '@/components/primitives';
import { Sheet } from '@/components/Sheet';
import { T } from '@/components/T';
import { haptic } from '@/lib/haptics';
import { WELCOME_POINTS, formatNumber, useStore } from '@/store/store';
import { color, leaf, space } from '@/theme';

const PERKS: { icon: IconName; label: string; bg: string; fg: string }[] = [
  { icon: 'coin', label: `入會禮 ${formatNumber(WELCOME_POINTS)} 點`, bg: color.lemonSoft, fg: color.ink },
  { icon: 'tag', label: '會員價', bg: color.mint, fg: color.tealDeep },
  { icon: 'gift', label: '生日禮', bg: color.coralSoft, fg: color.redDeep },
];

/** 登入 / 註冊 寵i會員 — demo sign-in (name + mobile), no SMS is sent. */
export function SignInSheet({ visible, onClose, onSignedIn }: { visible: boolean; onClose: () => void; onSignedIn?: () => void }) {
  const { state, dispatch } = useStore();
  const toast = useToast();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [tried, setTried] = useState(false);

  useEffect(() => {
    if (visible) {
      setName(state.member?.name ?? '');
      setPhone(state.member?.phone ?? '');
      setTried(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const nameError = tried && !name.trim() ? '請輸入姓名或暱稱' : null;
  const phoneOk = /^09\d{8}$/.test(phone);
  const phoneError = tried && !phoneOk ? '請輸入 09 開頭的 10 碼手機號碼' : null;

  const submit = () => {
    setTried(true);
    if (!name.trim() || !phoneOk) {
      haptic.warn();
      return;
    }
    const isNew = !state.points.some((p) => p.id === 'welcome');
    haptic.success();
    dispatch({ type: 'member/signIn', member: { name: name.trim(), phone, since: new Date().toISOString() } });
    toast.show({
      title: `歡迎，${name.trim()}`,
      body: isNew ? `已獲得入會禮 ${formatNumber(WELCOME_POINTS)} 點（示意）` : '已登入寵i會員',
    });
    onClose();
    onSignedIn?.();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      eyebrow="寵i會員"
      title="登入 / 註冊"
      footer={<Button label="登入 / 註冊 寵i會員" onPress={submit} />}>
      <View style={styles.body}>
        <View style={styles.perks}>
          {PERKS.map((p) => (
            <View key={p.label} style={[styles.perk, leaf(12, 4), { backgroundColor: p.bg }]}>
              <Icon name={p.icon} size={15} color={p.fg} strokeWidth={2} />
              <T variant="tag" color={p.fg}>
                {p.label}
              </T>
            </View>
          ))}
        </View>
        <Field
          label="姓名"
          value={name}
          onChangeText={setName}
          placeholder="王小美"
          autoComplete="name"
          textContentType="name"
          maxLength={20}
          error={nameError}
          returnKeyType="next"
        />
        <Field
          label="手機號碼"
          value={phone}
          onChangeText={(t) => setPhone(t.replace(/\D/g, '').slice(0, 10))}
          placeholder="0912345678"
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          maxLength={10}
          error={phoneError}
          onSubmitEditing={submit}
          style={{ marginTop: space.md }}
        />
        <View style={[styles.note, leaf(12, 4)]}>
          <Icon name="info" size={15} color={color.tealDeep} strokeWidth={2} />
          <T variant="bodyS" color={color.tealInk} style={{ flex: 1 }}>
            示範登入，不會傳送簡訊。資料只儲存在這台裝置上，會員權益與點數皆為示意。
          </T>
        </View>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: space.gutter, paddingBottom: space.lg },
  perks: { flexDirection: 'row', gap: 6, marginBottom: space.lg, marginTop: 2 },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 6 },
  note: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: color.mintSoft, padding: space.md, marginTop: space.lg },
});
