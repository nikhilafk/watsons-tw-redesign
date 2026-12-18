/*
 * Project configuration shared by every page of the site: prototype addresses, the four timed
 * tasks, default interview prompts, course milestones and the optional Google Sheets address.
 * Change things here and nowhere else. Nothing in this file is research data.
 */
window.UX_CONFIG = {
  project: {
    name: { zh: '屈臣氏 App 重新設計', en: 'Watsons Taiwan app redesign' },
    course: { zh: '使用者經驗設計（B）', en: 'User Experience Design (B)' },
    disclaimer: { zh: '非官方學術專題，與屈臣氏無關', en: 'Unofficial academic project, not affiliated with Watsons' },
  },

  /* Both prototypes live on this same site, so the testing kit can embed and reset them. */
  prototypes: {
    old: {
      url: 'old/index.html',
      storageKey: 'watsons.old.v1',
      label: { zh: '舊版（現行 App 介面重現）', en: 'Old version (current app, recreated)' },
    },
    new: {
      url: 'new/',
      quietUrl: 'new/?splash=0', // skips the opening animation when the kit reloads it between tasks
      storageKey: 'watsons.tw.v2',
      label: { zh: '新版（重新設計）', en: 'New version (redesign)' },
    },
  },

  /* What the participant types at checkout, so nobody enters real personal data. */
  testPersona: { name: '王小美', phone: '0912345678', address: '台北市信義區松高路 1 號', invoiceCarrier: '/AB12C3D' },

  /*
   * The four tasks. Each participant does all four on the OLD version first, then on the NEW one.
   * Both versions carry the same products, prices, coupons and stores, so every task has one right answer.
   * "detect" lists the prototype events that mark progress; "completes: true" means the event itself is
   * the end of the task, otherwise the researcher stops the timer when the participant gives the answer.
   */
  tasks: [
    {
      id: 1,
      key: 't1',
      title: { zh: '搜尋商品', en: 'Find a product' },
      scenario: {
        zh: '你常用的卸妝水快用完了。請找到「貝膚黛瑪 舒敏高效潔膚液」，並打開它的商品頁。',
        en: 'Your cleansing water is running out. Find "貝膚黛瑪 舒敏高效潔膚液" (Bioderma Sensibio H2O) and open its product page.',
      },
      success: { zh: '畫面上出現這項商品的商品頁（看得到名稱與價格）。', en: 'The product page for this item is on screen (name and price visible).' },
      answer: null,
      detect: { event: 'product-view', productId: 'bioderma-sensibio-h2o', completes: true },
    },
    {
      id: 2,
      key: 't2',
      title: { zh: '查看優惠價格', en: 'Check a price or offer' },
      scenario: {
        zh: '你想買「雅漾 控油清爽潔膚凝膠」。請找出它現在的優惠，並說出買 2 件一共要付多少錢。',
        en: 'You want to buy "雅漾 控油清爽潔膚凝膠" (Avène Cleanance gel). Find its current offer and say how much two of them cost in total.',
      },
      success: { zh: '受測者說出正確的優惠與金額。', en: 'The participant states the correct offer and amount.' },
      answer: { zh: '第 2 件 5 折；2 件共 NT$885（原價每件 NT$590）。', en: 'Second item half price; two cost NT$885 in total (NT$590 each at full price).' },
      detect: { event: 'product-view', productId: 'avene-cleanance-gel', completes: false },
    },
    {
      id: 3,
      key: 't3',
      title: { zh: '加入購物車並結帳', en: 'Add to cart and check out' },
      scenario: {
        zh: '請購買 2 罐「適樂膚 長效潤澤修護霜」：選擇「門市取貨」，用上最划算的折價券，完成結帳。取貨人填「王小美」、手機「0912345678」，付款選「取貨付款」，發票選手機條碼並填「/AB12C3D」。',
        en: 'Buy two jars of "適樂膚 長效潤澤修護霜" (CeraVe Moisturizing Cream): choose store pickup, use the best coupon available, and complete checkout. Recipient "王小美", mobile "0912345678", pay on pickup, e-invoice by mobile barcode "/AB12C3D".',
      },
      success: { zh: '出現訂單完成畫面。', en: 'The order confirmation screen appears.' },
      answer: { zh: '最划算的折價券是 JCDD（滿 NT$1,200 折 NT$100）；門市取貨免運，應付 NT$1,399。', en: 'The best coupon is JCDD (NT$100 off NT$1,200); pickup is free, so the total is NT$1,399.' },
      detect: { event: 'order-placed', productId: 'cerave-moisturizing-cream', completes: true },
      expected: { coupon: 'JCDD', total: 1399, delivery: 'pickup' },
    },
    {
      id: 4,
      key: 't4',
      title: { zh: '查詢門市', en: 'Find a store' },
      scenario: {
        zh: '你想下班後順路去拿貨。請找出「板橋車站店」的營業時間，並說出來。',
        en: 'You want to pick up on the way home. Find the opening hours of the "板橋車站店" (Banqiao Station) store and say them aloud.',
      },
      success: { zh: '受測者說出正確的營業時間。', en: 'The participant states the correct opening hours.' },
      answer: { zh: '08:00 – 22:00。', en: '08:00 to 22:00.' },
      detect: { event: 'store-view', storeId: 'banqiao', alsoScreen: '/stores', completes: false },
    },
  ],

  /*
   * Default interview prompts (the course asks for 3-5 questions on usability, efficiency, visual design
   * and experience). They are prompts for the team to ask, and can be edited in the testing kit.
   */
  interviewQuestions: [
    { topic: 'usability', zh: '剛才的操作裡，哪一步最讓你不確定接下來該怎麼做？當時你原本預期會看到什麼？', en: 'Which step left you most unsure about what to do next? What did you expect to see at that point?' },
    { topic: 'efficiency', zh: '舊版和新版相比，哪一個讓你比較快完成任務？是哪個環節造成差別？', en: 'Between the old and the new version, which let you finish faster? Which part made the difference?' },
    { topic: 'visual', zh: '兩個版本的畫面，哪些地方讓你覺得容易閱讀、哪些地方讓你覺得吃力？', en: 'On the two versions, which parts of the screens were easy to read and which took effort?' },
    { topic: 'experience', zh: '整體來說，你會怎麼形容使用新版的感受？有沒有什麼會讓你不想繼續用？', en: 'Overall, how would you describe using the new version? Is there anything that would make you stop using it?' },
    { topic: 'followup', zh: '你在問卷裡有幾題給分比較低，可以多說一點原因嗎？', en: 'You gave lower scores on a few questionnaire items. Could you tell me more about why?' },
  ],

  /* Course milestones from the brief. */
  milestones: [
    { date: '2026-12-04', title: { zh: '易用性測試報告（一）', en: 'Usability testing report (1)' } },
    { date: '2026-12-11', title: { zh: '易用性測試報告（二）', en: 'Usability testing report (2)' } },
    { date: '2026-12-18', title: { zh: '期末發表與 1–3 分鐘影片', en: 'Final presentation and 1-3 minute video' } },
    { date: '2027-01-08', title: { zh: '期末繳交（不得遲交）', en: 'Final submission (no late submissions)' } },
  ],

  /*
   * Google Sheets collection (optional). Paste the team's Apps Script web-app address here to make it the
   * default for every visitor, or leave it empty and set it per device on the settings page.
   * Never put the team key in this file.
   */
  sheets: { endpoint: '' },
};
window.UX_SHEETS_DEFAULT = { endpoint: window.UX_CONFIG.sheets.endpoint };
