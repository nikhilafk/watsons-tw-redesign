/**
 * Concept explorations (design process artefacts, not shipped navigation).
 * Three structurally different directions, each rendered as two real mobile frames:
 *   A 今日儀式  — needs-led concierge (課題 → 儀式 → 購物袋)
 *   B 隨手屈臣氏 — thumb-first dock, persistent bag, product sheets that swipe to compare
 *   C 靈感牆    — immersive, shoppable full-screen stories
 * View at /concepts/a1 … /concepts/c2 (393 × 852).
 */
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { WatsonsLogo } from '@/components/brand/WatsonsLogo';
import { Icon } from '@/components/Icon';
import { Photo, ProductImage } from '@/components/primitives';
import { T } from '@/components/T';
import { brandLogos } from '@/data/brandLogos';
import type { PhotoKey } from '@/data/photos';
import { color, font, windowShape } from '@/theme';

const W = 393;

// ═══════════════════════════════ A · 今日儀式 ═══════════════════════════════
const NEEDS: { n: string; title: string; sub: string; photo: PhotoKey }[] = [
  { n: '01', title: '換季乾癢', sub: '保濕修護 · 9 件', photo: 'campaignSunlight' },
  { n: '02', title: '痘痘粉刺', sub: '控油淨膚 · 3 件', photo: 'freshMirrorCleanse' },
  { n: '03', title: '敏感泛紅', sub: '溫和舒緩 · 4 件', photo: 'portraitSereneHand' },
  { n: '04', title: '日常底妝', sub: '粉底遮瑕 · 6 件', photo: 'mkCampaignCoral' },
];

export function A1() {
  return (
    <View style={[s.frame, { backgroundColor: color.canvas }]}>
      <View style={[s.row, { paddingHorizontal: 22, paddingTop: 18 }]}>
        <WatsonsLogo height={20} />
        <View style={{ flex: 1 }} />
        <Icon name="search" size={22} />
        <View style={{ width: 16 }} />
        <Icon name="bag" size={22} />
      </View>
      <View style={{ paddingHorizontal: 22, marginTop: 30 }}>
        <T variant="eyebrow">11 月 27 日 · 星期五</T>
        <T variant="display" style={{ marginTop: 10, fontSize: 36, lineHeight: 48 }}>
          早安。{'\n'}今天想照顧什麼？
        </T>
      </View>
      <View style={{ marginTop: 26 }}>
        {NEEDS.map((n, i) => {
          const right = i % 2 === 0;
          return (
            <View key={n.n} style={[s.aBand, { flexDirection: right ? 'row' : 'row-reverse' }]}>
              <View style={{ flex: 1, paddingHorizontal: 22, justifyContent: 'center' }}>
                <T variant="latin" color={color.coral}>
                  {n.n}
                </T>
                <T variant="h1" style={{ marginTop: 2 }}>
                  {n.title}
                </T>
                <T variant="caption" style={{ marginTop: 2 }}>
                  {n.sub}
                </T>
              </View>
              <View style={[{ width: 168, height: 118, overflow: 'hidden' }, right ? { borderTopLeftRadius: 59, borderBottomLeftRadius: 59 } : { borderTopRightRadius: 59, borderBottomRightRadius: 59 }]}>
                <Photo photo={n.photo} style={StyleSheet.absoluteFill} />
              </View>
            </View>
          );
        })}
      </View>
      <View style={s.aNav}>
        {['今日', '課題', '寵i'].map((t, i) => (
          <View key={t} style={{ alignItems: 'center', flex: 1 }}>
            <T variant="h3" color={i === 0 ? color.ink : color.muted}>
              {t}
            </T>
            {i === 0 ? <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: color.coral, marginTop: 4 }} /> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

const A_STEPS = [
  { n: '01', step: '溫和清潔', id: 'cetaphil-daily-cleanser', name: '舒特膚 每日清爽潔面露', price: '$520' },
  { n: '02', step: '補水保濕', id: 'cerave-daily-lotion', name: '適樂膚 長效清爽保濕乳', price: '$899' },
  { n: '03', step: '鎖水修護', id: 'cerave-moisturizing-cream', name: '適樂膚 長效潤澤修護霜', price: '$999' },
] as const;

export function A2() {
  return (
    <View style={[s.frame, { backgroundColor: color.canvas }]}>
      <View style={{ height: 330, overflow: 'hidden', borderBottomRightRadius: 120 }}>
        <Photo photo="campaignSunlight" style={StyleSheet.absoluteFill} />
        <LinearGradient colors={['rgba(0,0,0,0.25)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.45)']} style={StyleSheet.absoluteFill} />
        <View style={[s.row, { paddingHorizontal: 18, paddingTop: 18 }]}>
          <Icon name="chevronLeft" size={24} color={color.white} />
        </View>
        <View style={{ position: 'absolute', left: 22, bottom: 26 }}>
          <T variant="eyebrow" color="rgba(255,255,255,0.85)">
            課題 01
          </T>
          <T variant="display" color={color.white} style={{ marginTop: 6 }}>
            換季乾癢
          </T>
        </View>
      </View>
      <View style={{ paddingHorizontal: 22, marginTop: 22 }}>
        <T variant="h2">三步驟，把水分留住</T>
        <T variant="body" style={{ marginTop: 4 }}>
          由清到潤、由薄到厚。照順序擦，比多擦更重要。
        </T>
      </View>
      <View style={{ paddingHorizontal: 22, marginTop: 14 }}>
        {A_STEPS.map((st, i) => (
          <View key={st.n} style={[s.row, { paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong }, i === 2 && { borderBottomWidth: StyleSheet.hairlineWidth }]}>
            <T variant="numL" color={color.coral} style={{ width: 58 }}>
              {st.n}
            </T>
            <View style={{ width: 56, height: 68, backgroundColor: color.stage, alignItems: 'center', justifyContent: 'center', ...windowShape(56) }}>
              <ProductImage image={st.id} style={{ width: 40, height: 54 }} />
            </View>
            <View style={{ flex: 1, marginLeft: 14 }}>
              <T variant="eyebrow">{st.step}</T>
              <T variant="label" style={{ marginTop: 2 }}>
                {st.name}
              </T>
              <T variant="price" style={{ marginTop: 2 }}>
                {st.price}
              </T>
            </View>
            <Icon name="plus" size={20} />
          </View>
        ))}
      </View>
      <View style={[s.aCta]}>
        <T variant="button">整套加入　$2,418</T>
      </View>
    </View>
  );
}

// ═══════════════════════════════ B · 隨手屈臣氏 ═══════════════════════════════
const B_NEEDS: { title: string; photo: PhotoKey }[] = [
  { title: '換季乾癢', photo: 'campaignSunlight' },
  { title: '痘痘粉刺', photo: 'freshMirrorCleanse' },
  { title: '敏感泛紅', photo: 'portraitSereneHand' },
  { title: '日常底妝', photo: 'mkCampaignCoral' },
  { title: '頭皮髮絲', photo: 'portraitBraids' },
];

function BDock() {
  return (
    <>
      <View style={s.bMini}>
        <View style={s.row}>
          <View style={[s.bMiniThumb, { zIndex: 2 }]}>
            <ProductImage image="cerave-moisturizing-cream" style={{ width: 24, height: 26 }} />
          </View>
          <View style={[s.bMiniThumb, { marginLeft: -10 }]}>
            <ProductImage image="maybelline-fitme-matte" style={{ width: 16, height: 26 }} />
          </View>
        </View>
        <View style={{ flex: 1, marginLeft: 10 }}>
          <T variant="labelS">購物袋 · 3 件</T>
          <T variant="caption" color={color.tealDeep}>
            已套用最划算優惠，省 $861
          </T>
        </View>
        <T variant="price">$1,898</T>
        <View style={s.bMiniGo}>
          <Icon name="arrowRight" size={16} color={color.onDark} />
        </View>
        <View style={s.bMiniProgress}>
          <View style={{ width: '100%', height: 2, backgroundColor: color.teal }} />
        </View>
      </View>
      <View style={s.bDock}>
        {(
          [
            ['home', '今日', true],
            ['leaf', '課題', false],
            ['tag', '優惠', false],
          ] as const
        ).map(([icon, label, on]) => (
          <View key={label} style={s.bTab}>
            <Icon name={icon} size={21} color={on ? color.onDark : color.onDark2} strokeWidth={on ? 1.8 : 1.5} />
            <T variant="caption" color={on ? color.onDark : color.onDark2} style={{ fontSize: 10, marginTop: 2 }}>
              {label}
            </T>
            {on ? <View style={s.bTabDot} /> : null}
          </View>
        ))}
        <View style={s.bSearch}>
          <Icon name="search" size={19} color={color.ink2} />
          <T variant="bodyS" color={color.ink2} numberOfLines={1}>
            想找什麼？
          </T>
        </View>
      </View>
    </>
  );
}

export function B1({ dim = false }: { dim?: boolean }) {
  return (
    <View style={[s.frame, { backgroundColor: color.canvas }]}>
      <View style={s.bHero}>
        <View style={[s.row, { paddingHorizontal: 20, paddingTop: 16 }]}>
          <WatsonsLogo height={22} />
          <View style={{ flex: 1 }} />
          <View style={s.bPass}>
            <Icon name="crown" size={14} color={color.gold} />
            <T variant="labelS" color={color.onDark}>
              寵i　3,000 點
            </T>
          </View>
        </View>

        <View style={[s.bWindow, windowShape(262)]}>
          <Photo photo="campaignLeaf" style={StyleSheet.absoluteFill} contentPosition={{ top: '20%', left: '50%' }} />
        </View>

        <View style={{ position: 'absolute', left: 20, top: 86 }}>
          <T variant="eyebrow" color={color.onDark2}>
            本週主題
          </T>
          <T variant="display" color={color.onDark} style={{ marginTop: 10, fontSize: 44, lineHeight: 54 }}>
            冬季{'\n'}保濕週
          </T>
        </View>

        <View style={{ position: 'absolute', left: 20, top: 318, flexDirection: 'row', alignItems: 'flex-end' }}>
          <ProductImage image="cerave-moisturizing-cream" style={{ width: 118, height: 124 }} />
          <ProductImage image="cerave-daily-lotion" style={{ width: 74, height: 158, marginLeft: -22 }} />
        </View>

        <View style={{ position: 'absolute', left: 20, bottom: 26, right: 20, flexDirection: 'row', alignItems: 'flex-end' }}>
          <View>
            <T variant="labelS" color={color.onDark2}>
              指定保養・11/20 – 12/10
            </T>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 2 }}>
              <T variant="h2" color={color.onDark}>
                第 2 件
              </T>
              <T style={s.bFive}>5</T>
              <T variant="h2" color={color.onDark}>
                折
              </T>
            </View>
            <View style={{ width: 44, height: 3, backgroundColor: color.logoRed, marginTop: 2 }} />
          </View>
          <View style={{ flex: 1 }} />
          <View style={s.bCta}>
            <T variant="labelS" color={color.tealInk}>
              逛活動
            </T>
            <Icon name="arrowRight" size={14} color={color.tealInk} />
          </View>
        </View>
      </View>

      <View style={[s.row, { paddingHorizontal: 20, marginTop: 20 }]}>
        <T variant="h2">今天想照顧什麼？</T>
        <View style={{ flex: 1 }} />
        <T variant="labelS" color={color.tealDeep}>
          全部課題
        </T>
      </View>
      <View style={[s.row, { paddingLeft: 20, marginTop: 14, gap: 12 }]}>
        {B_NEEDS.map((n) => (
          <View key={n.title} style={{ width: 76 }}>
            <View style={[{ width: 76, height: 92, overflow: 'hidden' }, windowShape(76, 0.42)]}>
              <Photo photo={n.photo} style={StyleSheet.absoluteFill} />
            </View>
            <T variant="labelS" style={{ marginTop: 8 }} numberOfLines={1}>
              {n.title}
            </T>
          </View>
        ))}
      </View>

      {dim ? <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,22,20,0.55)' }]} /> : <BDock />}
    </View>
  );
}

export function B2() {
  return (
    <View style={s.frame}>
      <B1 dim />
      {/* neighbouring product sheets peeking at both edges */}
      <View style={[s.bSheet, { left: -W + 14, right: W - 6, opacity: 0.96 }]} />
      <View style={[s.bSheet, { left: W - 6, right: -W + 14, opacity: 0.96 }]} />
      <View style={[s.bSheet, { left: 14, right: 14 }]}>
        <View style={s.bGrab} />
        <View style={[s.row, { paddingHorizontal: 20, marginTop: 6 }]}>
          <T variant="latin" style={{ fontSize: 15 }}>
            2 / 5
          </T>
          <T variant="caption" style={{ marginLeft: 8 }}>
            左右滑動，比較同類商品
          </T>
          <View style={{ flex: 1 }} />
          <Icon name="heart" size={21} />
          <View style={{ width: 14 }} />
          <Icon name="close" size={21} />
        </View>

        <View style={{ flexDirection: 'row', marginTop: 16, paddingLeft: 20 }}>
          <View style={[{ width: 206, height: 232, backgroundColor: color.stage, alignItems: 'center', justifyContent: 'center' }, windowShape(206)]}>
            <ProductImage image="cerave-moisturizing-cream" style={{ width: 170, height: 178 }} />
          </View>
          <View style={{ flex: 1, paddingLeft: 16, paddingRight: 16, justifyContent: 'flex-end' }}>
            {[
              ['容量', '453 g'],
              ['每 100 g', '$221'],
              ['適合', '乾性・敏感'],
            ].map(([k, v], i) => (
              <View key={k} style={{ paddingVertical: 9, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderColor: color.lineStrong }}>
                <T variant="caption">{k}</T>
                <T variant="label" style={{ marginTop: 1 }}>
                  {v}
                </T>
              </View>
            ))}
          </View>
        </View>

        <View style={{ paddingHorizontal: 20, marginTop: 18 }}>
          <Image source={brandLogos.cerave} style={{ width: 74, height: 20 }} contentFit="contain" contentPosition="left" />
          <T variant="h1" style={{ marginTop: 8 }}>
            適樂膚 長效潤澤修護霜
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', marginTop: 8 }}>
            <T variant="priceL" color={color.red}>
              $999
            </T>
            <T variant="caption" style={{ marginLeft: 8, textDecorationLine: 'line-through' }}>
              $1,150
            </T>
            <T variant="labelS" color={color.red} style={{ marginLeft: 10 }}>
              省 $151
            </T>
          </View>
        </View>

        <View style={s.bOffer}>
          <View style={{ flex: 1 }}>
            <T variant="labelS" color={color.onDark}>
              第 2 件 5 折
            </T>
            <T variant="caption" color={color.onDark2} style={{ marginTop: 2 }}>
              買 2 件 $1,499，平均每件 $749
            </T>
          </View>
          <View style={s.bOfferBtn}>
            <T variant="labelS" color={color.tealInk}>
              帶 2 件
            </T>
          </View>
        </View>

        <View style={{ paddingHorizontal: 20, marginTop: 16 }}>
          <T variant="eyebrow">為什麼適合你</T>
          <T variant="body" style={{ marginTop: 6 }}>
            含 3 種必需神經醯胺與玻尿酸，無香料。你的美肌檔案是乾性肌、在意保濕。
          </T>
        </View>

        <View style={s.bBuy}>
          <View style={s.bQty}>
            <Icon name="minus" size={14} />
            <T variant="num">1</T>
            <Icon name="plus" size={14} />
          </View>
          <View style={s.bAdd}>
            <T variant="button" color={color.onDark}>
              放入購物袋　$999
            </T>
          </View>
        </View>
      </View>
    </View>
  );
}

// ═══════════════════════════════ C · 靈感牆 ═══════════════════════════════
function CChrome() {
  return (
    <>
      <View style={[s.row, { position: 'absolute', top: 14, left: 16, right: 16, gap: 4 }]}>
        {[1, 0.45, 0, 0].map((p, i) => (
          <View key={i} style={{ flex: 1, height: 2, backgroundColor: 'rgba(255,255,255,0.35)' }}>
            <View style={{ width: `${p * 100}%`, height: 2, backgroundColor: color.white }} />
          </View>
        ))}
      </View>
      <View style={[s.row, { position: 'absolute', top: 30, left: 16, right: 16 }]}>
        <WatsonsLogo height={18} />
        <View style={{ flex: 1 }} />
        <Icon name="search" size={22} color={color.white} />
      </View>
    </>
  );
}

function CNav() {
  return (
    <View style={s.cNav}>
      {(['play', 'search', 'bag', 'account'] as const).map((n, i) => (
        <Icon key={n} name={n} size={23} color={i === 0 ? color.white : 'rgba(255,255,255,0.6)'} />
      ))}
    </View>
  );
}

function Hotspot({ x, y, label }: { x: number; y: number; label: string }) {
  return (
    <View style={{ position: 'absolute', left: x, top: y, flexDirection: 'row', alignItems: 'center' }}>
      <View style={s.cDotRing}>
        <View style={s.cDot} />
      </View>
      <View style={s.cTag}>
        <T variant="labelS" color={color.ink}>
          {label}
        </T>
      </View>
    </View>
  );
}

export function C1({ tray = false }: { tray?: boolean }) {
  return (
    <View style={[s.frame, { backgroundColor: '#111' }]}>
      <Photo photo="mkCampaignCoral" style={StyleSheet.absoluteFill} />
      <LinearGradient colors={['rgba(0,0,0,0.35)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.7)']} locations={[0, 0.35, 1]} style={StyleSheet.absoluteFill} />
      <CChrome />
      {!tray ? (
        <>
          <Hotspot x={214} y={250} label="底妝" />
          <Hotspot x={150} y={392} label="唇彩" />
          <View style={{ position: 'absolute', right: 16, top: 470, gap: 22, alignItems: 'center' }}>
            <Icon name="heart" size={26} color={color.white} />
            <Icon name="share" size={24} color={color.white} />
          </View>
          <View style={{ position: 'absolute', left: 20, bottom: 112, right: 80 }}>
            <T variant="labelS" color="rgba(255,255,255,0.8)">
              妝容 · 03 / 12
            </T>
            <T style={s.cTitle}>5 分鐘{'\n'}裸肌底妝</T>
            <T variant="body" color="rgba(255,255,255,0.85)" style={{ marginTop: 8 }}>
              點一下畫面上的圓點，看這個妝用了什麼。
            </T>
          </View>
        </>
      ) : (
        <>
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.35)' }]} />
          <View style={s.cTray}>
            <View style={s.bGrab} />
            <T variant="h2" style={{ marginTop: 10 }}>
              這個妝容用到的 3 樣
            </T>
            {(
              [
                ['maybelline-fitme-matte', '底妝', 'FIT ME 反孔特霧粉底液', '$399'],
                ['maybelline-fitme-concealer', '遮瑕', 'FIT ME 遮瑕膏', '$299'],
                ['maybelline-matte-ink', '唇彩', '超持久霧感液態唇膏', '$380'],
              ] as const
            ).map(([id, step, name, price]) => (
              <View key={id} style={[s.row, { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: color.line }]}>
                <View style={{ width: 52, height: 60, backgroundColor: color.stage, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}>
                  <ProductImage image={id} style={{ width: 30, height: 48 }} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <T variant="caption">{step}</T>
                  <T variant="label">{name}</T>
                </View>
                <T variant="price">{price}</T>
                <View style={s.cAdd}>
                  <Icon name="plus" size={16} color={color.white} />
                </View>
              </View>
            ))}
            <View style={[s.aCta, { position: 'relative', left: 0, right: 0, bottom: 0, marginTop: 16, backgroundColor: color.ink }]}>
              <T variant="button">整套帶走　$1,078</T>
            </View>
          </View>
        </>
      )}
      <CNav />
    </View>
  );
}

export const C2 = () => <C1 tray />;

const s = StyleSheet.create({
  frame: { flex: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center' },
  // A
  aBand: { height: 118, alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  aNav: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 74, flexDirection: 'row', alignItems: 'center', backgroundColor: color.canvas, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.lineStrong },
  aCta: { position: 'absolute', left: 22, right: 22, bottom: 28, height: 54, backgroundColor: color.coral, alignItems: 'center', justifyContent: 'center', borderRadius: 27 },
  // B
  bHero: { height: 548, backgroundColor: color.tealInk, borderBottomRightRadius: 72, overflow: 'hidden' },
  bPass: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: color.lineDark },
  bWindow: { position: 'absolute', right: -22, top: 70, width: 262, height: 346, overflow: 'hidden', backgroundColor: color.botanical },
  bFive: { fontFamily: font.numLight, fontSize: 68, lineHeight: 70, color: color.onDark, marginHorizontal: 4 },
  bCta: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: color.onDark },
  bMini: { position: 'absolute', left: 16, right: 16, bottom: 92, height: 56, borderRadius: 18, backgroundColor: color.porcelain, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, overflow: 'hidden', shadowColor: '#0A1614', shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } },
  bMiniThumb: { width: 34, height: 34, borderRadius: 17, backgroundColor: color.stage, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: color.porcelain },
  bMiniGo: { width: 34, height: 34, borderRadius: 17, backgroundColor: color.tealInk, alignItems: 'center', justifyContent: 'center', marginLeft: 10 },
  bMiniProgress: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, backgroundColor: color.line },
  bDock: { position: 'absolute', left: 16, right: 16, bottom: 22, height: 62, borderRadius: 31, backgroundColor: color.tealInk, flexDirection: 'row', alignItems: 'center', paddingLeft: 10, paddingRight: 8, shadowColor: '#0A1614', shadowOpacity: 0.28, shadowRadius: 22, shadowOffset: { width: 0, height: 10 } },
  bTab: { width: 58, alignItems: 'center', justifyContent: 'center' },
  bTabDot: { position: 'absolute', bottom: -7, width: 4, height: 4, borderRadius: 2, backgroundColor: color.teal },
  bSearch: { flex: 1, height: 46, borderRadius: 23, backgroundColor: color.onDark, marginLeft: 8, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16 },
  bSheet: { position: 'absolute', top: 58, bottom: 0, backgroundColor: color.porcelain, borderTopLeftRadius: 30, borderTopRightRadius: 30 },
  bGrab: { alignSelf: 'center', width: 38, height: 4, borderRadius: 2, backgroundColor: color.lineStrong, marginTop: 10 },
  bOffer: { marginHorizontal: 20, marginTop: 16, backgroundColor: color.tealInk, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' },
  bOfferBtn: { height: 32, paddingHorizontal: 14, borderRadius: 16, backgroundColor: color.onDark, justifyContent: 'center' },
  bBuy: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 26, flexDirection: 'row', gap: 12, backgroundColor: color.porcelain, borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.line },
  bQty: { width: 104, height: 52, borderRadius: 26, borderWidth: 1, borderColor: color.lineStrong, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  bAdd: { flex: 1, height: 52, borderRadius: 26, backgroundColor: color.tealInk, alignItems: 'center', justifyContent: 'center' },
  // C
  cNav: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 78, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingBottom: 14 },
  cDotRing: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.3)', alignItems: 'center', justifyContent: 'center' },
  cDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: color.white },
  cTag: { marginLeft: 6, backgroundColor: color.white, paddingHorizontal: 10, height: 26, borderRadius: 13, justifyContent: 'center' },
  cTitle: { fontFamily: font.sansBold, fontSize: 44, lineHeight: 52, color: color.white, marginTop: 6, letterSpacing: 1 },
  cTray: { position: 'absolute', left: 0, right: 0, bottom: 78, backgroundColor: color.porcelain, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingBottom: 20 },
  cAdd: { width: 32, height: 32, borderRadius: 16, backgroundColor: color.ink, alignItems: 'center', justifyContent: 'center', marginLeft: 12 },
});
