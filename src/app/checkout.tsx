import { router, type Href } from 'expo-router';
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, View, type ScrollViewInstance } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { buyArt } from '@/components/buy/art';
import {
  appliedRows,
  deliveryIcon,
  deliveryShort,
  formatTime,
  newOrderId,
  oddMultiBuy,
  paymentOptions,
  storeById,
  type BuyOrder,
  type InvoiceInfo,
  type InvoiceKind,
  type PaymentId,
} from '@/components/buy/orderMeta';
import { CouponSheet, LedgerLabel, LedgerRow, LedgerTotal, SelectCell, SelectRow, StageThumb, StepHead, StoreSheet } from '@/components/buy/parts';
import { TopBar } from '@/components/chrome';
import { Icon } from '@/components/Icon';
import { EmptyState, Field, Press } from '@/components/primitives';
import { T } from '@/components/T';
import { brandById } from '@/data/brands';
import { deliveryOptions, stores } from '@/data/catalog';
import { haptic } from '@/lib/haptics';
import { formatNumber, useBag, useStore, type Order } from '@/store/store';
import { color, font, layout, motion, space } from '@/theme';

type StepKey = 'delivery' | 'recipient' | 'payment' | 'invoice' | 'review';
type Errors = Partial<Record<'name' | 'phone' | 'address' | 'card' | 'exp' | 'cvc' | 'carrier' | 'taxId' | 'member', string>>;
const ERROR_STEP: Record<keyof Errors, StepKey> = {
  name: 'recipient',
  phone: 'recipient',
  address: 'recipient',
  card: 'payment',
  exp: 'payment',
  cvc: 'payment',
  carrier: 'invoice',
  taxId: 'invoice',
  member: 'invoice',
};
const STEP_ORDER: StepKey[] = ['delivery', 'recipient', 'payment', 'invoice', 'review'];

const digits = (s: string) => s.replace(/\D/g, '');
const maskCard = (s: string) =>
  digits(s)
    .slice(0, 16)
    .replace(/(\d{4})(?=\d)/g, '$1 ');
const maskExp = (s: string) => {
  const d = digits(s).slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

/**
 * 結帳 — one continuous, ruled page. Five numbered decisions, each a quiet list where the
 * chosen row is marked by a charcoal hairline; the last one shows, line by line, what the
 * app already applied so the amount on the 墨綠 button is never a surprise.
 */
export default function CheckoutScreen() {
  const insets = useSafeAreaInsets();
  const { state, dispatch } = useStore();
  const bag = useBag();
  const scroll = useRef<ScrollViewInstance>(null);
  const stepY = useRef<Partial<Record<StepKey, number>>>({});

  const [name, setName] = useState(state.member?.name ?? '');
  const [phone, setPhone] = useState(state.member?.phone ?? '');
  const [address, setAddress] = useState('');
  const [payment, setPayment] = useState<PaymentId>('card');
  const [card, setCard] = useState('');
  const [exp, setExp] = useState('');
  const [cvc, setCvc] = useState('');
  const [invoice, setInvoice] = useState<InvoiceKind>(state.member ? 'member' : 'mobile');
  const [carrier, setCarrier] = useState('');
  const [taxId, setTaxId] = useState('');
  const [taxTitle, setTaxTitle] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [placed, setPlaced] = useState(false);
  const [couponOpen, setCouponOpen] = useState(false);
  const [storeOpen, setStoreOpen] = useState(false);

  const delivery = bag.delivery;
  const pickup = storeById(state.pickupStoreId);
  const needsAddress = delivery !== 'pickup';
  const clear = (k: keyof Errors) => errors[k] && setErrors((e) => ({ ...e, [k]: undefined }));

  // The store hydrates after first render (and the shopper may sign in from here): once a
  // member is known, bring their details in without overwriting anything already typed.
  const member = state.hydrated ? state.member : null;
  const memberPhone = member?.phone;
  useEffect(() => {
    if (!member) return;
    setName((v) => v || member.name);
    setPhone((v) => v || member.phone);
    setInvoice((kind) => (kind === 'mobile' ? 'member' : kind));
    setErrors((e) => ({ ...e, member: undefined }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memberPhone]);

  // A hand-picked coupon that stops qualifying (delivery changed, item removed) falls back to the automatic pick.
  const staleCoupon = !!bag.couponCode && !!bag.couponError;
  useEffect(() => {
    if (staleCoupon) dispatch({ type: 'coupon/apply', code: null });
  }, [staleCoupon, dispatch]);

  if (!bag.lines.length && !placed) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + layout.appBarHeight }]}>
        <TopBar title="結帳" />
        <EmptyState illustration={buyArt.emptyBag} title="購物袋是空的" body="先挑幾件想帶走的，再回來結帳。" action="回購物袋" onAction={() => router.replace('/bag' as Href)} style={{ marginTop: 24 }} />
      </View>
    );
  }

  const validate = (): Errors => {
    const e: Errors = {};
    if (name.trim().length < 2) e.name = '請輸入收件人姓名';
    if (!/^09\d{8}$/.test(phone)) e.phone = '請輸入 09 開頭的 10 碼手機號碼';
    if (needsAddress && address.trim().length < 6) e.address = '請輸入完整地址（含縣市、路名與門牌）';
    if (payment === 'card') {
      if (digits(card).length !== 16) e.card = '請輸入 16 碼信用卡號';
      const [mm, yy] = exp.split('/').map(Number);
      const now = new Date();
      const nowYY = now.getFullYear() % 100;
      if (!mm || !yy || mm > 12 || yy < nowYY || (yy === nowYY && mm < now.getMonth() + 1)) e.exp = '請輸入有效期限（MM/YY）';
      if (!/^\d{3}$/.test(cvc)) e.cvc = '請輸入卡片背面 3 碼';
    }
    if (invoice === 'mobile' && !/^\/[0-9A-Z.+-]{7}$/.test(carrier)) e.carrier = '手機條碼為「/」開頭共 8 碼，例如 /AB12C3D';
    if (invoice === 'company' && !/^\d{8}$/.test(taxId)) e.taxId = '統一編號為 8 位數字';
    if (invoice === 'member' && !state.member) e.member = '登入寵i會員後才能使用會員載具，或改選其他方式';
    return e;
  };

  const submit = () => {
    if (submitting) return;
    const e = validate();
    setErrors(e);
    const keys = Object.keys(e) as (keyof Errors)[];
    if (keys.length) {
      haptic.warn();
      const first = STEP_ORDER.find((s) => keys.some((k) => ERROR_STEP[k] === s));
      const y = first ? stepY.current[first] : undefined;
      if (y !== undefined) scroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
      return;
    }
    setSubmitting(true);
    // Simulated payment authorisation.
    setTimeout(() => {
      const now = new Date();
      const id = newOrderId(now);
      const expressStore = pickup?.expressReady ? pickup : stores.find((s) => s.expressReady);
      const inv: InvoiceInfo =
        invoice === 'mobile' ? { kind: 'mobile', carrier } : invoice === 'company' ? { kind: 'company', taxId, title: taxTitle.trim() || undefined } : { kind: 'member' };
      const order: BuyOrder = {
        id,
        createdAt: now.toISOString(),
        lines: bag.lines.map((l) => ({
          key: l.key,
          productId: l.productId,
          sizeId: l.sizeId,
          shadeId: l.shadeId,
          qty: l.qty,
          name: l.product.name,
          brand: brandById(l.product.brandId)?.name ?? '',
          unitPrice: l.size.price,
          payable: l.lineTotal,
          sizeLabel: l.size.label,
          shadeName: l.shadeName,
        })),
        subtotal: bag.subtotal,
        discount: bag.discount,
        shipping: bag.shipping,
        total: bag.total,
        delivery,
        storeId: delivery === 'pickup' ? state.pickupStoreId : delivery === 'express' ? expressStore?.id : undefined,
        address: needsAddress ? address.trim() : undefined,
        recipient: name.trim(),
        phone,
        payment,
        couponCode: bag.discount > 0 ? bag.coupon?.code : undefined,
        pointsUsed: bag.pointsUsed,
        pointsDiscount: bag.pointsDiscount,
        // Points are only earned by members (simulated rule: 1 點 / NT$1).
        pointsEarned: state.member ? bag.pointsEarned : 0,
        savings: bag.savings + bag.discount,
        status: 'placed',
        invoice: inv,
      };
      setPlaced(true);
      dispatch({ type: 'order/place', order: order as unknown as Order });
      haptic.success();
      router.replace(`/order/${id}` as Href);
    }, 900);
  };

  const errorCount = Object.values(errors).filter(Boolean).length;
  const step = (key: StepKey) => ({
    onLayout: (e: { nativeEvent: { layout: { y: number } } }) => (stepY.current[key] = e.nativeEvent.layout.y),
  });

  const { gross, rows: applied } = appliedRows(bag.lines);
  const option = deliveryOptions.find((d) => d.id === delivery)!;
  const freeShipApplied = bag.shipping === 0 && option.fee > 0;
  const couponOn = bag.discount > 0 && !!bag.coupon;
  const saved = bag.savings + bag.discount + bag.pointsDiscount;
  const odd = oddMultiBuy(bag.lines);
  const canUsePoints = bag.maxPointsDiscount > 0;
  const payLabel = submitting ? '付款處理中…' : payment === 'cod' ? '送出訂單' : '確認付款';

  return (
    <View style={styles.screen}>
      <TopBar title="結帳" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingTop: insets.top + layout.appBarHeight, paddingBottom: 150 + insets.bottom }}>
          <View style={styles.intro}>
            <T variant="eyebrow">結帳・{bag.itemCount} 件</T>
            <T variant="hero" style={{ marginTop: 8 }} accessibilityRole="header">
              最後一步，{'\n'}優惠都幫你算好了。
            </T>
            <View style={styles.digest} accessibilityLabel={`${bag.itemCount} 件商品`}>
              {bag.lines.slice(0, 5).map((l) => (
                <StageThumb key={l.key} product={l.product} size={44} />
              ))}
              {bag.lines.length > 5 ? (
                <T variant="latin" color={color.ink2} style={{ fontSize: 16 }}>
                  +{bag.lines.length - 5}
                </T>
              ) : null}
            </View>
            <View style={styles.trust}>
              <Icon name="info" size={14} color={color.ink2} strokeWidth={1.6} />
              <T variant="caption" color={color.ink2} style={{ flex: 1 }}>
                學術研究用的模擬結帳，不會實際扣款或出貨。
              </T>
            </View>
          </View>

          {/* 01 怎麼拿 */}
          <Section {...step('delivery')}>
            <StepHead
              n={1}
              title="怎麼拿"
              note={delivery === 'pickup' ? '到門市拿，不用運費' : bag.freeShippingGap > 0 ? `再買 $${formatNumber(bag.freeShippingGap)}，${deliveryShort[delivery]}就免運` : `這筆訂單${deliveryShort[delivery]}免運`}
            />
            <View accessibilityRole="radiogroup">
              {deliveryOptions.map((d) => {
                const on = delivery === d.id;
                const fee = d.freeOver > 0 && bag.subtotal >= d.freeOver ? 0 : d.fee;
                return (
                  <Fragment key={d.id}>
                  <SelectRow
                    on={on}
                    icon={deliveryIcon[d.id]}
                    title={d.title}
                    detail={
                      d.id === 'express'
                        ? on
                          ? `預計 ${formatTime(new Date(Date.now() + 60 * 60000))} 前送到・鄰近門市出貨`
                          : '鄰近門市出貨，最快 1 小時'
                        : d.id === 'pickup'
                          ? '1 小時後可取・免運費'
                          : '2–3 個工作天送達'
                    }
                    label={`${d.title}，${fee ? `運費 ${fee} 元` : '免運費'}`}
                    onPress={() => dispatch({ type: 'delivery/set', method: d.id })}
                    right={
                      <View style={styles.fee}>
                        {!fee && d.fee ? (
                          <T variant="caption" style={styles.strike}>
                            ${d.fee}
                          </T>
                        ) : null}
                        <T variant={fee ? 'priceS' : 'labelS'} color={on ? color.ink : color.ink2}>
                          {fee ? `$${fee}` : '免運'}
                        </T>
                      </View>
                    }
                  />
                  {d.id === 'pickup' && on ? (
                    <Animated.View entering={FadeIn.duration(motion.base)}>
                      <Press onPress={() => setStoreOpen(true)} haptics scaleTo={0.99} style={styles.store} accessibilityLabel={`取貨門市 ${pickup?.name ?? ''}，更換門市`}>
                        <Icon name="pin" size={18} color={color.ink2} strokeWidth={1.5} />
                        <View style={{ flex: 1 }}>
                          <T variant="label">在 {pickup?.name ?? '門市'} 取貨</T>
                          <T variant="caption">
                            {pickup?.district}・{pickup?.hours}・{pickup?.expressReady === false ? '約 1 個工作天可取' : '約 1 小時可取'}
                          </T>
                        </View>
                        <T variant="labelS" color={color.tealDeep}>
                          更換門市
                        </T>
                      </Press>
                    </Animated.View>
                  ) : null}
                  </Fragment>
                );
              })}
            </View>
          </Section>

          {/* 02 收件人 */}
          <Section {...step('recipient')}>
            <StepHead n={2} title={delivery === 'pickup' ? '誰來取' : '送給誰'} note={state.member ? '已帶入寵i會員資料，可以直接改' : undefined} />
            <View style={{ gap: space.md }}>
              <View style={{ flexDirection: 'row', gap: space.md }}>
                <Field
                  label="姓名"
                  value={name}
                  onChangeText={(t) => {
                    setName(t);
                    clear('name');
                  }}
                  placeholder="王小明"
                  autoComplete="name"
                  textContentType="name"
                  error={errors.name}
                  style={{ flex: 1 }}
                />
                <Field
                  label="手機"
                  value={phone}
                  onChangeText={(t) => {
                    setPhone(digits(t).slice(0, 10));
                    clear('phone');
                  }}
                  placeholder="0912345678"
                  keyboardType="phone-pad"
                  autoComplete="tel"
                  textContentType="telephoneNumber"
                  maxLength={10}
                  error={errors.phone}
                  style={{ flex: 1.25 }}
                />
              </View>
              {needsAddress ? (
                <Field
                  label={delivery === 'express' ? '外送地址' : '收件地址'}
                  value={address}
                  onChangeText={(t) => {
                    setAddress(t);
                    clear('address');
                  }}
                  placeholder="台北市信義區松高路 11 號 5 樓"
                  autoComplete="street-address"
                  textContentType="fullStreetAddress"
                  hint={delivery === 'express' ? '閃電送限門市周邊 5 公里內（示意）' : undefined}
                  error={errors.address}
                />
              ) : (
                <T variant="caption">取貨時出示訂單編號與手機末 3 碼。</T>
              )}
            </View>
          </Section>

          {/* 03 付款 */}
          <Section {...step('payment')}>
            <StepHead n={3} title="怎麼付" note="模擬付款，不會扣款" />
            <View accessibilityRole="radiogroup">
              {paymentOptions.map((p) => {
                const cod = p.id === 'cod';
                return (
                  <SelectRow
                    key={p.id}
                    on={payment === p.id}
                    icon={p.icon}
                    title={cod && delivery === 'pickup' ? '取貨付款' : p.title}
                    detail={cod ? (delivery === 'pickup' ? '到門市櫃檯付現或刷卡' : '送達時付現給配送人員') : p.detail}
                    onPress={() => setPayment(p.id)}
                  />
                );
              })}
            </View>
            {payment === 'card' ? (
              <Animated.View entering={FadeIn.duration(motion.base)} exiting={FadeOut.duration(motion.fast)} style={{ marginTop: space.xl, gap: space.md }}>
                <Field
                  label="信用卡號"
                  value={card}
                  onChangeText={(t) => {
                    setCard(maskCard(t));
                    clear('card');
                  }}
                  placeholder="0000 0000 0000 0000"
                  keyboardType="number-pad"
                  autoComplete="cc-number"
                  textContentType="creditCardNumber"
                  maxLength={19}
                  error={errors.card}
                />
                <View style={{ flexDirection: 'row', gap: space.md }}>
                  <Field
                    label="有效期限"
                    value={exp}
                    onChangeText={(t) => {
                      setExp(maskExp(t));
                      clear('exp');
                    }}
                    placeholder="MM/YY"
                    keyboardType="number-pad"
                    autoComplete="cc-exp"
                    maxLength={5}
                    error={errors.exp}
                    style={{ flex: 1 }}
                  />
                  <Field
                    label="安全碼"
                    value={cvc}
                    onChangeText={(t) => {
                      setCvc(digits(t).slice(0, 3));
                      clear('cvc');
                    }}
                    placeholder="背面 3 碼"
                    keyboardType="number-pad"
                    autoComplete="cc-csc"
                    secureTextEntry
                    maxLength={3}
                    error={errors.cvc}
                    style={{ flex: 1 }}
                  />
                </View>
                <T variant="caption">卡號只用來示意畫面，不會被儲存或傳送。</T>
              </Animated.View>
            ) : payment !== 'cod' ? (
              <T variant="caption" style={{ marginTop: space.md }}>
                這個原型不會真的跳轉到{payment === 'linepay' ? ' LINE Pay' : '街口支付'}。
              </T>
            ) : null}
          </Section>

          {/* 04 發票 */}
          <Section {...step('invoice')}>
            <StepHead n={4} title="發票存哪裡" note="電子發票，不印紙本" />
            <View style={{ flexDirection: 'row' }} accessibilityRole="radiogroup">
              {(
                [
                  { id: 'member', label: '會員載具' },
                  { id: 'mobile', label: '手機條碼' },
                  { id: 'company', label: '統一編號' },
                ] as const
              ).map((o, i) => (
                <SelectCell
                  key={o.id}
                  first={i === 0}
                  on={invoice === o.id}
                  title={o.label}
                  onPress={() => {
                    setInvoice(o.id);
                    setErrors((e) => ({ ...e, carrier: undefined, taxId: undefined, member: undefined }));
                  }}
                />
              ))}
            </View>
            <Animated.View key={invoice} entering={FadeIn.duration(motion.base)} style={{ marginTop: space.lg }}>
              {invoice === 'mobile' ? (
                <Field
                  label="手機條碼載具"
                  value={carrier}
                  onChangeText={(t) => {
                    const v = t.toUpperCase().replace(/[^0-9A-Z.+\-/]/g, '');
                    setCarrier(v && !v.startsWith('/') ? `/${v}`.slice(0, 8) : v.slice(0, 8));
                    clear('carrier');
                  }}
                  placeholder="/AB12C3D"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={8}
                  error={errors.carrier}
                />
              ) : invoice === 'company' ? (
                <View style={{ flexDirection: 'row', gap: space.md }}>
                  <Field
                    label="統一編號"
                    value={taxId}
                    onChangeText={(t) => {
                      setTaxId(digits(t).slice(0, 8));
                      clear('taxId');
                    }}
                    placeholder="8 位數字"
                    keyboardType="number-pad"
                    maxLength={8}
                    error={errors.taxId}
                    style={{ flex: 1 }}
                  />
                  <Field label="公司抬頭（選填）" value={taxTitle} onChangeText={setTaxTitle} placeholder="公司名稱" style={{ flex: 1.2 }} />
                </View>
              ) : (
                <View style={styles.carrier}>
                  <T variant="bodyS" color={errors.member ? color.red : color.ink} style={{ flex: 1 }}>
                    {state.member
                      ? `存進寵i會員載具（${state.member.phone.slice(0, 4)}***${state.member.phone.slice(-3)}），中獎會通知你。`
                      : (errors.member ?? '會員載具需要先登入寵i會員。')}
                  </T>
                  {!state.member ? (
                    <Press onPress={() => router.push('/pass' as Href)} style={styles.link} accessibilityLabel="登入寵i會員">
                      <T variant="labelS" color={color.tealDeep}>
                        登入
                      </T>
                    </Press>
                  ) : null}
                </View>
              )}
            </Animated.View>
          </Section>

          {/* 05 確認明細 */}
          <Section {...step('review')}>
            <StepHead
              n={5}
              title="確認明細"
              note="每一筆折抵都列在這裡"
              right={
                <Press onPress={() => (router.canGoBack() ? router.back() : router.replace('/bag' as Href))} style={styles.link} accessibilityLabel="回購物袋修改">
                  <T variant="labelS" color={color.tealDeep}>
                    修改
                  </T>
                </Press>
              }
            />
            {bag.lines.map((l, i) => {
              const off = l.lineCompareAt > l.lineTotal;
              return (
                <View key={l.key} style={[styles.item, i > 0 && styles.rule]}>
                  <StageThumb product={l.product} size={52} />
                  <View style={{ flex: 1 }}>
                    <T variant="name" numberOfLines={2}>
                      {l.product.name}
                    </T>
                    <T variant="caption" numberOfLines={1} style={{ marginTop: 1 }}>
                      {[l.size.label, l.shadeName].filter(Boolean).join('・')}　× {l.qty}
                    </T>
                    {l.isBogo || l.isSecondHalf ? (
                      <T variant="tag" color={color.tealDeep} style={{ marginTop: 4 }}>
                        {l.isBogo ? '買1送1' : '第2件5折'}
                        {l.qty % 2 === 1 ? '・再 1 件才成立' : ''}
                      </T>
                    ) : null}
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <T variant="price" color={off ? color.red : color.ink}>
                      ${formatNumber(l.lineTotal)}
                    </T>
                    {off ? (
                      <T variant="caption" style={styles.strike}>
                        ${formatNumber(l.lineCompareAt)}
                      </T>
                    ) : null}
                  </View>
                </View>
              );
            })}
            {odd ? (
              <View style={[styles.nudge, styles.rule]}>
                <T variant="bodyS" color={color.ink} style={{ flex: 1 }}>
                  {brandById(odd.product.brandId)?.nameEn} 再加 1 件，{odd.isBogo ? '第 2 件免費' : '第 2 件 5 折'}。
                </T>
                <Press onPress={() => dispatch({ type: 'bag/setQty', key: odd.key, qty: odd.qty + 1 })} haptics scaleTo={0.95} style={styles.pill} accessibilityLabel={`${odd.product.name} 加 1 件`}>
                  <T variant="labelS">加 1 件</T>
                </Press>
              </View>
            ) : null}

            <View style={styles.ledger}>
              <LedgerRow label="商品原價" note={`${bag.itemCount} 件`} value={`$${formatNumber(gross)}`} />
              {applied.length || couponOn || freeShipApplied ? <LedgerLabel>已自動套用</LedgerLabel> : null}
              {applied.map((r) => (
                <LedgerRow key={r.key} label={r.label} note={r.note} value={`−$${formatNumber(r.amount)}`} tone={color.red} />
              ))}
              <LedgerRow
                label={couponOn ? `折價券「${bag.coupon!.title}」` : '折價券'}
                note={couponOn ? undefined : bag.nextCoupon ? `再買 $${formatNumber(bag.nextCoupon.gap)} 自動套用「${bag.nextCoupon.coupon.title}」` : '這筆還沒有符合的'}
                value={couponOn ? `−$${formatNumber(bag.discount)}` : '—'}
                tone={couponOn ? color.red : color.muted}>
                <Press onPress={() => setCouponOpen(true)} style={styles.sublink} accessibilityLabel={couponOn ? '更換折價券' : '看看有哪些折價券'}>
                  <T variant="caption" color={color.ink2}>
                    {couponOn ? (bag.couponAuto ? '自動挑了最划算的一張・' : '你選的這一張・') : ''}
                  </T>
                  <T variant="labelS" color={color.tealDeep}>
                    {couponOn ? '更換折價券' : '看看折價券'}
                  </T>
                </Press>
              </LedgerRow>
              <LedgerRow
                label="運費"
                note={delivery === 'pickup' ? '門市取貨' : bag.shipping === 0 ? `${deliveryShort[delivery]}・已達免運` : `${deliveryShort[delivery]}・再買 $${formatNumber(bag.freeShippingGap)} 免運`}
                strike={freeShipApplied ? `$${option.fee}` : undefined}
                value={bag.shipping ? `$${formatNumber(bag.shipping)}` : '免運'}
              />

              <View style={[styles.points, styles.rule]}>
                <View style={{ flex: 1 }}>
                  <T variant="body" color={color.ink}>
                    用寵i 點數折抵
                  </T>
                  <T variant="caption">
                    {state.member
                      ? bag.usePoints && bag.pointsDiscount > 0
                        ? `用掉 ${formatNumber(bag.pointsUsed)} 點（每 300 點折 $1，示意）`
                        : canUsePoints
                          ? `${formatNumber(bag.pointsBalance)} 點・最多折 $${formatNumber(bag.maxPointsDiscount)}（示意）`
                          : `${formatNumber(bag.pointsBalance)} 點・滿 300 點才能折 $1（示意）`
                      : '登入寵i會員後可以折抵'}
                  </T>
                </View>
                {bag.pointsDiscount > 0 ? (
                  <T variant="num" color={color.red} style={styles.pointsValue}>
                    −${formatNumber(bag.pointsDiscount)}
                  </T>
                ) : null}
                {state.member ? (
                  <Switch
                    value={bag.usePoints && canUsePoints}
                    disabled={!canUsePoints}
                    onValueChange={(on) => {
                      haptic.select();
                      dispatch({ type: 'points/use', on });
                    }}
                    trackColor={{ true: color.tealInk, false: color.lineStrong }}
                    thumbColor={color.white}
                    {...(Platform.OS === 'web' ? ({ activeThumbColor: color.white } as object) : {})}
                    accessibilityLabel="使用寵i點數折抵"
                  />
                ) : (
                  <Press onPress={() => router.push('/pass' as Href)} style={styles.link} accessibilityLabel="登入寵i會員">
                    <T variant="labelS" color={color.tealDeep}>
                      登入
                    </T>
                  </Press>
                )}
              </View>

              <LedgerTotal label="應付金額" value={bag.total}>
                <View style={styles.totalFoot}>
                  <T variant="caption" color={color.ink2}>
                    {saved > 0 ? `比原價省 $${formatNumber(saved)}` : '含運費與所有折抵'}
                  </T>
                  <T variant="caption" color={color.ink2}>
                    {state.member ? `完成後累積 ${formatNumber(bag.pointsEarned)} 點（示意）` : '登入會員可累積點數'}
                  </T>
                </View>
              </LedgerTotal>
            </View>
          </Section>

          <T variant="caption" style={styles.legal}>
            送出即表示同意屈臣氏網路商店服務條款與隱私權政策（示意）。
          </T>
        </ScrollView>

        <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 14) }]}>
          {errorCount ? (
            <Animated.View entering={FadeIn.duration(motion.fast)} style={styles.errBar} accessibilityLiveRegion="polite">
              <Icon name="info" size={14} color={color.red} strokeWidth={1.8} />
              <T variant="caption" color={color.red} style={{ fontFamily: font.sansMedium }}>
                還有 {errorCount} 個欄位要確認，已捲到第一個
              </T>
            </Animated.View>
          ) : null}
          <View style={styles.barRow}>
            <View>
              <T variant="caption">應付金額</T>
              <T variant="priceL">${formatNumber(bag.total)}</T>
            </View>
            <Press onPress={submit} scaleTo={0.97} haptics dimmed={submitting} accessibilityState={{ disabled: submitting, busy: submitting }} style={styles.pay} accessibilityLabel={`${payLabel}，${bag.total} 元`}>
              <T variant="button" color={color.onDark}>
                {payLabel}
              </T>
              {submitting ? null : <Icon name="arrowRight" size={17} color={color.onDark} />}
            </Press>
          </View>
        </View>
      </KeyboardAvoidingView>

      <CouponSheet visible={couponOpen} onClose={() => setCouponOpen(false)} />
      <StoreSheet visible={storeOpen} onClose={() => setStoreOpen(false)} />
    </View>
  );
}

function Section({ children, onLayout }: { children: ReactNode; onLayout?: (e: { nativeEvent: { layout: { y: number } } }) => void }) {
  return (
    <Animated.View layout={LinearTransition.duration(motion.base)} onLayout={onLayout} style={styles.section}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.canvas },
  intro: { paddingHorizontal: space.gutter, paddingTop: space.xxl },
  digest: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: space.lg },
  trust: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.lg },
  section: { marginTop: space.xxl, paddingTop: space.xl, paddingHorizontal: space.gutter, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  fee: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  strike: { textDecorationLine: 'line-through', fontFamily: font.num },
  store: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: space.md, paddingLeft: 34 },
  carrier: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  link: { minHeight: 36, justifyContent: 'center', paddingLeft: 8 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  nudge: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  pill: { height: 34, paddingHorizontal: 14, borderRadius: 17, borderWidth: 1, borderColor: color.ink, justifyContent: 'center' },
  ledger: { marginTop: space.sm, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  sublink: { flexDirection: 'row', alignItems: 'center', minHeight: 28, alignSelf: 'flex-start' },
  points: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: space.md, paddingTop: space.md, paddingBottom: 2 },
  pointsValue: { fontFamily: font.num, fontSize: 15 },
  totalFoot: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 12, marginTop: 10 },
  legal: { marginTop: space.xxl, paddingHorizontal: space.gutter },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.gutter, paddingTop: 12, backgroundColor: color.porcelain, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.line },
  errBar: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 8 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  pay: { flex: 1, height: 54, borderRadius: 27, backgroundColor: color.tealInk, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
});
