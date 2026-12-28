// 中史大冒險：超級英雄漫畫風歷史人物圖鑑 ＋ 15 場歷史人物穿越對話小劇場
// 每位歷史人物搭配原創超級英雄漫畫頭像與超能力記憶點，大大加深小朋友的視覺記憶！

const VOICE_PROFILE_META = {
  emperor:  { id: 'emperor',  icon: '👑', label: '霸氣帝王男聲', desc: '低沉渾厚・帝王威嚴', webPitch: 0.72 },
  warlord:  { id: 'warlord',  icon: '⚡', label: '雷霆霸王男聲', desc: '剛猛雄壯・充滿力量', webPitch: 0.78 },
  sage:     { id: 'sage',     icon: '📜', label: '儒雅宗師男聲', desc: '沉穩溫厚・師者風範', webPitch: 0.85 },
  general:  { id: 'general',  icon: '⚔️', label: '熱血名將男聲', desc: '英氣果敢・英雄豪情', webPitch: 0.90 },
  leader:   { id: 'leader',   icon: '🔥', label: '機智領袖男聲', desc: '爽朗豁達・領袖魅力', webPitch: 0.96 },
  narrator: { id: 'narrator', icon: '🎙️', label: '中史男聲旁白', desc: '清晰有力・標準香港男聲', webPitch: 0.92 },
  youth:    { id: 'youth',    icon: '🦉', label: '少年拍檔聲',   desc: '活潑靈動・對比鮮明', webPitch: 1.12 }
};

const HERO_ROSTER = [
  {
    id: 'xiaoshi',
    name: '小史',
    codename: '時空偵察貓頭鷹',
    img: '/assets/heroes/xiaoshi.webp',
    stage: 1,
    voice: 'youth',
    voiceLabel: '🦉 少年拍檔聲',
    power: '全息卷軸穿越',
    memoryHook: '帶你穿越春秋戰國、大秦與兩漢，用口訣同對話將 22 頁中史一次過印入腦海！'
  },
  {
    id: 'kongzi',
    name: '孔子',
    codename: '仁義光盾導師',
    img: '/assets/heroes/kongzi.webp',
    stage: 2,
    voice: 'sage',
    voiceLabel: '📜 儒雅宗師男聲',
    power: '仁禮能量光盾',
    memoryHook: '春秋魯國人，主張「仁、義、禮」與重建封建禮制；創私學倡「有教無類」，尊稱「萬世師表」！'
  },
  {
    id: 'laozi',
    name: '老子',
    codename: '奇異道法宗師',
    img: '/assets/heroes/laozi.webp',
    stage: 1,
    voice: 'sage',
    voiceLabel: '📜 儒雅宗師男聲',
    power: '陰陽時空法環',
    memoryHook: '道家代表（老子、莊子），主張「道法自然、清靜無為」，反對爭奪與慾望！'
  },
  {
    id: 'mozi',
    name: '墨子',
    codename: '鋼鐵機關和平俠',
    img: '/assets/heroes/mozi.webp',
    stage: 1,
    voice: 'general',
    voiceLabel: '⚔️ 熱血名將男聲',
    power: '和平機關核心',
    memoryHook: '墨家創始人，主張「兼愛、非攻」——平等博愛、互愛互利，反對殘害生命的攻伐兼併！'
  },
  {
    id: 'goujian',
    name: '越王勾踐',
    codename: '金刃復仇越王',
    img: '/assets/heroes/goujian.webp',
    stage: 2,
    voice: 'general',
    voiceLabel: '⚔️ 熱血名將男聲',
    power: '卧薪嘗膽意志刃',
    memoryHook: '敗於吳王夫差赴吳為臣三年；返越「卧薪嘗膽」，重用范蠡、文種廿年轉弱為強、滅吳稱霸！'
  },
  {
    id: 'jingke',
    name: '荊軻',
    codename: '暗影匕首特工',
    img: '/assets/heroes/jingke.webp',
    stage: 2,
    voice: 'general',
    voiceLabel: '⚔️ 熱血名將男聲',
    power: '卷軸光刃奇襲',
    memoryHook: '戰國衛國人，為報燕太子丹知遇之恩刺秦王，獻燕國地圖露出匕首——成語「圖窮匕見」！'
  },
  {
    id: 'qinshihuang',
    name: '秦始皇',
    codename: '大秦鋼鐵龍甲帝王',
    img: '/assets/heroes/qinshihuang.webp',
    stage: 3,
    voice: 'emperor',
    voiceLabel: '👑 霸氣帝王男聲',
    power: '大一統龍甲威勢',
    memoryHook: '「喊趙薇去演戲」前221年建立首個大一統王朝！設皇帝制（朕制詔）、三公九卿、郡縣制、半兩錢、小篆、靈渠與長城！'
  },
  {
    id: 'xiangyu',
    name: '項羽',
    codename: '西楚雷霆霸王',
    img: '/assets/heroes/xiangyu.webp',
    stage: 4,
    voice: 'warlord',
    voiceLabel: '⚡ 雷霆霸王男聲',
    power: '雷電破軍霸王戟',
    memoryHook: '前207鉅鹿之戰以少勝多破秦主力；惜自負輕敵、不善用人，前202垓下「四面楚歌」、烏江自刎！'
  },
  {
    id: 'liubang',
    name: '劉邦',
    codename: '草根聯盟領袖',
    img: '/assets/heroes/liubang.webp',
    stage: 4,
    voice: 'leader',
    voiceLabel: '🔥 機智領袖男聲',
    power: '赤龍聚賢號召力',
    memoryHook: '平民小吏出身，前206先入咸陽受子嬰投降；廣納賢士從善如流，鴻溝和約「西屬漢東屬楚」，前202建立漢朝！'
  },
  {
    id: 'hanxin',
    name: '韓信',
    codename: '背水神算戰術師',
    img: '/assets/heroes/hanxin.webp',
    stage: 4,
    voice: 'general',
    voiceLabel: '⚔️ 熱血名將男聲',
    power: '全息兵法水浪陣',
    memoryHook: '漢軍王牌大將！在井陘之戰故意背水布陣激發士兵求生意志大破趙軍——成語「背水一戰」！'
  }
];

const SPEAKER_HERO_MAP = {
  '小史':       { img: '/assets/heroes/xiaoshi.webp',     codename: '時空偵察貓頭鷹', heroId: 'xiaoshi',     voice: 'youth',   voiceLabel: '🦉 少年拍檔聲' },
  '孟嘗君':     { img: '/assets/heroes/hanxin.webp',      codename: '四公子聯盟隊長', heroId: 'hanxin',      voice: 'leader',  voiceLabel: '🔥 機智領袖男聲' },
  '孔子':       { img: '/assets/heroes/kongzi.webp',      codename: '仁義光盾導師',   heroId: 'kongzi',      voice: 'sage',    voiceLabel: '📜 儒雅宗師男聲' },
  '老子':       { img: '/assets/heroes/laozi.webp',       codename: '奇異道法宗師',   heroId: 'laozi',       voice: 'sage',    voiceLabel: '📜 儒雅宗師男聲' },
  '墨子':       { img: '/assets/heroes/mozi.webp',        codename: '鋼鐵機關和平俠', heroId: 'mozi',        voice: 'general', voiceLabel: '⚔️ 熱血名將男聲' },
  '韓非':       { img: '/assets/heroes/mozi.webp',        codename: '法家鋼鐵判官',   heroId: 'mozi',        voice: 'warlord', voiceLabel: '⚡ 雷霆霸王男聲' },
  '荀子':       { img: '/assets/heroes/kongzi.webp',      codename: '稷下博學宗師',   heroId: 'kongzi',      voice: 'sage',    voiceLabel: '📜 儒雅宗師男聲' },
  '越王勾踐':   { img: '/assets/heroes/goujian.webp',     codename: '金刃復仇越王',   heroId: 'goujian',     voice: 'general', voiceLabel: '⚔️ 熱血名將男聲' },
  '蘇秦':       { img: '/assets/heroes/hanxin.webp',      codename: '六國合縱外交俠', heroId: 'hanxin',      voice: 'leader',  voiceLabel: '🔥 機智領袖男聲' },
  '荊軻':       { img: '/assets/heroes/jingke.webp',      codename: '暗影匕首特工',   heroId: 'jingke',      voice: 'general', voiceLabel: '⚔️ 熱血名將男聲' },
  '范雎':       { img: '/assets/heroes/hanxin.webp',      codename: '遠交近攻戰略師', heroId: 'hanxin',      voice: 'leader',  voiceLabel: '🔥 機智領袖男聲' },
  '秦始皇':     { img: '/assets/heroes/qinshihuang.webp', codename: '大秦鋼鐵龍甲帝王', heroId: 'qinshihuang', voice: 'emperor', voiceLabel: '👑 霸氣帝王男聲' },
  '李斯':       { img: '/assets/heroes/mozi.webp',        codename: '統一大工程師',   heroId: 'mozi',        voice: 'general', voiceLabel: '⚔️ 熱血名將男聲' },
  '陳勝':       { img: '/assets/heroes/jingke.webp',      codename: '大澤鄉起義先鋒', heroId: 'jingke',      voice: 'warlord', voiceLabel: '⚡ 雷霆霸王男聲' },
  '正方辯手':   { img: '/assets/heroes/liubang.webp',     codename: '歷史正方代表',   heroId: 'liubang',     voice: 'leader',  voiceLabel: '🔥 機智領袖男聲' },
  '反方辯手':   { img: '/assets/heroes/xiangyu.webp',     codename: '歷史反方代表',   heroId: 'xiangyu',     voice: 'warlord', voiceLabel: '⚡ 雷霆霸王男聲' },
  '項羽':       { img: '/assets/heroes/xiangyu.webp',     codename: '西楚雷霆霸王',   heroId: 'xiangyu',     voice: 'warlord', voiceLabel: '⚡ 雷霆霸王男聲' },
  '劉邦':       { img: '/assets/heroes/liubang.webp',     codename: '草根聯盟領袖',   heroId: 'liubang',     voice: 'leader',  voiceLabel: '🔥 機智領袖男聲' },
  '韓信':       { img: '/assets/heroes/hanxin.webp',      codename: '背水神算戰術師', heroId: 'hanxin',      voice: 'general', voiceLabel: '⚔️ 熱血名將男聲' },
  '漢武帝':     { img: '/assets/heroes/qinshihuang.webp', codename: '西漢星河雄主',   heroId: 'qinshihuang', voice: 'emperor', voiceLabel: '👑 霸氣帝王男聲' },
  '董仲舒':     { img: '/assets/heroes/kongzi.webp',      codename: '獨尊儒術大軍師', heroId: 'kongzi',      voice: 'sage',    voiceLabel: '📜 儒雅宗師男聲' },
  '霍去病':     { img: '/assets/heroes/goujian.webp',     codename: '閃電驃騎先鋒',   heroId: 'goujian',     voice: 'general', voiceLabel: '⚔️ 熱血名將男聲' },
  '張騫':       { img: '/assets/heroes/hanxin.webp',      codename: '絲路星際探險家', heroId: 'hanxin',      voice: 'leader',  voiceLabel: '🔥 機智領袖男聲' },
  '光武帝劉秀': { img: '/assets/heroes/liubang.webp',     codename: '洛陽中興之主',   heroId: 'liubang',     voice: 'leader',  voiceLabel: '🔥 機智領袖男聲' },
  '太學生':     { img: '/assets/heroes/kongzi.webp',      codename: '正義太學俠士',   heroId: 'kongzi',      voice: 'leader',  voiceLabel: '🔥 機智領袖男聲' },
  '張角':       { img: '/assets/heroes/laozi.webp',       codename: '黃巾雷電道師',   heroId: 'laozi',       voice: 'warlord', voiceLabel: '⚡ 雷霆霸王男聲' }
};

const STEP_DIALOGUES = {
  '1_0': {
    scene: '戰國・齊國孟嘗君府邸',
    title: '為甚麼春秋戰國會出現「百家爭鳴」？',
    lines: [
      { side: 'left', speaker: '小史', role: '時間旅人', avatar: '🦉', pitch: 1.12, text: '孟嘗君你好！嘩，你屋企點解咁熱鬧，有成幾千人食飯嘅？' },
      { side: 'right', speaker: '孟嘗君', role: '齊國貴族・戰國四公子', avatar: '🎩', pitch: 0.92, text: '哈哈！佢哋全部係我請番嚟嘅「{{門客}}」（又叫{{食客}}）！依家傳統{{封建秩序}}瓦解、天下大亂，各國諸侯為咗{{富國強兵}}，都拼命搶人才呀！' },
      { side: 'left', speaker: '小史', role: '時間旅人', avatar: '🦉', pitch: 1.12, text: '原來如此！咁即係唔止你一個「{{養士}}」啦？' },
      { side: 'right', speaker: '孟嘗君', role: '齊國貴族・戰國四公子', avatar: '🎩', pitch: 0.92, text: '冇錯！早喺春秋，{{齊桓公}}已經養士八十人做咗首位霸主。到我哋戰國，最出名就係「{{戰國四公子}}」：趙國{{平原君}}、齊國我{{孟嘗君}}、魏國{{信陵君}}、楚國{{春申君}}，個個養士過千、不問出身！' },
      { side: 'left', speaker: '小史', role: '時間旅人', avatar: '🦉', pitch: 1.12, text: '仲有咩原因令咁多學者湧現㗎？' },
      { side: 'right', speaker: '孟嘗君', role: '齊國貴族・戰國四公子', avatar: '🎩', pitch: 0.92, text: '一來好多沒落貴族流落民間、{{私人講學授徒}}，平民都有得讀書；二來農商業發達、各國廣建道路，學者有錢支持又方便四處交流，所以就百花齊放，形成「{{百家爭鳴}}」啦！' }
    ]
  },

  '1_1': {
    scene: '春秋戰國・諸子四大家圓桌辯論會',
    title: '儒、道、墨、法四派大 PK！',
    lines: [
      { side: 'left', speaker: '小史', role: '主持人', avatar: '🦉', pitch: 1.12, text: '歡迎四位大師！人人都講「{{九流十家}}」，不如請大家用一句話介紹自己學派啦！' },
      { side: 'right', speaker: '孔子', role: '儒家代表', avatar: '🧔', pitch: 0.9, text: '我哋儒家（我、孟子、荀子）最講「{{仁、義、禮}}」！君主應該行{{仁政與德治}}，用品德去感化百姓，唔好下下用武力！' },
      { side: 'left', speaker: '老子', role: '道家代表', avatar: '👴', pitch: 0.85, text: '哎呀，搞咁多規矩反而仲亂！我同莊子講「{{道法自然}}」，順應自然規律、{{清靜無為}}，唔好成日爭權奪利先最太平！' },
      { side: 'right', speaker: '墨子', role: '墨家代表', avatar: '🛠️', pitch: 0.96, text: '打仗最害死百姓！我主張「{{兼愛、非攻}}」——大家要平等博愛、互愛互利，堅決反對殘害生命嘅攻伐兼併！' },
      { side: 'left', speaker: '韓非', role: '法家代表', avatar: '⚖️', pitch: 0.92, text: '亂世講愛心邊夠用？我同商鞅、申不害主張「{{法、術、勢}}」——用嚴格法令、權術同威勢實現{{以法治國}}同{{君主集權}}先至管得掂！' },
      { side: 'right', speaker: '小史', role: '主持人', avatar: '🦉', pitch: 1.12, text: '好精彩！提提大家一個考試陷阱：點解「十家」變「九流」？因為後世把記載傳說軼事、學術性較低嘅「{{小說家}}」排除咗出嚟呀！' }
    ]
  },

  '1_2': {
    scene: '戰國・齊國都城臨淄「稷下學宮」',
    title: '荀子帶你參觀古代最高學府！',
    lines: [
      { side: 'left', speaker: '小史', role: '參觀學生', avatar: '🦉', pitch: 1.12, text: '荀子老師！呢座喺齊國都城{{臨淄}}稷門附近嘅「{{稷下學宮}}」好宏偉呀！點解四方八面嘅學者都湧過嚟？' },
      { side: 'right', speaker: '荀子', role: '儒家學者・曾長期游學稷下', avatar: '📜', pitch: 0.9, text: '因為齊國俾出三大超正條件！第一係「{{優厚待遇}}」：賜我哋千金厚禮、百乘車騎、高門大宅，仲封我哋做「{{上大夫}}」，完全無後顧之憂！' },
      { side: 'left', speaker: '小史', role: '參觀學生', avatar: '🦉', pitch: 1.12, text: '嘩，食住全包仲有官銜！咁齊君會唔會限制大家講嘢㗎？' },
      { side: 'right', speaker: '荀子', role: '儒家學者・曾長期游學稷下', avatar: '📜', pitch: 0.9, text: '完全唔會！第二大特點就係「{{寬鬆環境}}」，齊君歡迎我哋自由議論、著書立說，幫齊國搵富國強兵嘅計策！' },
      { side: 'left', speaker: '小史', role: '參觀學生', avatar: '🦉', pitch: 1.12, text: '前面大廳點解有人喺度辯論得咁激烈？' },
      { side: 'right', speaker: '荀子', role: '儒家學者・曾長期游學稷下', avatar: '📜', pitch: 0.9, text: '嗰度就係第三大特點「{{公平競爭}}」啦！學宮包容各派，定期搞公開演講同{{辯論}}。我正係喺度一邊批判百家、一邊融會貫通，先建立起自己獨特嘅思想體系！' }
    ]
  },

  '2_0': {
    scene: '春秋時光機・魯國杏壇 ＆ 越國宮殿',
    title: '聽孔子與越王勾踐親述人生轉折！',
    lines: [
      { side: 'left', speaker: '小史', role: '時間旅人', avatar: '🦉', pitch: 1.12, text: '孔子老師，你明明係春秋{{魯國}}沒落貴族，周遊列國又未獲諸侯重用，點解後世尊稱你為「{{萬世師表}}」呀？' },
      { side: 'right', speaker: '孔子', role: '春秋魯國・儒家創始人', avatar: '🧔', pitch: 0.9, text: '雖然我主張「{{重建封建禮制}}」同「德治」未被諸侯採納，但我返魯國創辦私學，倡導「{{有教無類}}」——無論貴賤貧富、只要肯學我都教，教出相傳三千門生，令平民都可以受教育！' },
      { side: 'left', speaker: '小史', role: '時間旅人', avatar: '🦉', pitch: 1.12, text: '好偉大！轉過頭嚟睇下春秋另一位名人——越王勾踐！嘩，點解你張床鋪滿柴草，頭頂仲吊住粒苦膽㗎？' },
      { side: 'right', speaker: '越王勾踐', role: '春秋越國君主', avatar: '👑', pitch: 0.88, text: '唉，早年我敗俾吳王{{夫差}}，被迫去吳國做人臣僕三年！返到越國之後，我每晚瞓柴薪、食飯前舔苦膽，呢個就係「{{卧薪嘗膽}}」，提醒自己時刻銘記恥辱、發憤圖強！' },
      { side: 'left', speaker: '小史', role: '時間旅人', avatar: '🦉', pitch: 1.12, text: '咁你最後點樣由弱變強、反敗為勝呀？' },
      { side: 'right', speaker: '越王勾踐', role: '春秋越國君主', avatar: '👑', pitch: 0.88, text: '我重用賢臣{{范蠡}}同{{文種}}整頓內政、暗中練兵二十幾年！最後趁夫差北上爭霸突襲吳國，成功滅吳稱霸！我嘅故事正正反映春秋「{{兼併爭霸}}」同「{{改革圖強}}」嘅時代背景！' }
    ]
  },

  '2_1': {
    scene: '戰國時光機・洛邑街頭 ＆ 咸陽秦宮',
    title: '蘇秦「前倨後恭」與荊軻「圖窮匕見」',
    lines: [
      { side: 'left', speaker: '蘇秦', role: '戰國東周洛邑・縱橫家', avatar: '🗣️', pitch: 0.96, text: '講起都激氣！早年我喺東周洛邑出外遊說碰壁返屋企，連阿嫂都白眼藐視我；點知我發憤讀書、說服燕趙韓魏齊楚六國「{{合縱}}」抗秦，做咗{{六國宰相}}返鄉，全家即時對我恭敬到貼地！' },
      { side: 'right', speaker: '小史', role: '時間旅人', avatar: '🦉', pitch: 1.12, text: '哈哈，呢個咪就係成語「{{前倨後恭}}」（待人勢利、因地位改變而態度迥異）！不過蘇秦你以平民出身坐到六國宰相，亦反映戰國「{{平民崛起}}」、唯才是用，同埋商鞅變法後「{{秦國強盛}}」嚇親六國呀！' },
      { side: 'left', speaker: '荊軻', role: '戰國衛國俠士', avatar: '🗡️', pitch: 0.88, text: '可惜到咗公元前227年，強秦已經席捲六國、冇人擋得住。燕國{{太子丹}}待我如上卿，所謂「士為知己者死」，我就算明知九死一生，都要冒死入秦宮刺殺秦王政！' },
      { side: 'right', speaker: '小史', role: '時間旅人', avatar: '🦉', pitch: 1.12, text: '等等！你本身係{{衛國}}人，點樣可以帶武器入去戒備森嚴嘅秦宮呀？' },
      { side: 'left', speaker: '荊軻', role: '戰國衛國俠士', avatar: '🗡️', pitch: 0.88, text: '我假稱獻上叛將首級同{{燕國地圖}}，將匕首捲喺地圖最入面！捲開到盡頭露出匕首就刺過去——雖然事敗身死，但就留低咗「{{圖窮匕見}}」（潛藏意圖終於暴露）嘅成語，反映戰國{{俠義風盛}}同{{強秦難擋}}！' }
    ]
  },

  '3_0': {
    scene: '戰國末年・秦國作戰地圖室',
    title: '秦國點解能夠十年消滅六國？',
    lines: [
      { side: 'left', speaker: '小史', role: '作戰觀察員', avatar: '🦉', pitch: 1.12, text: '范雎軍師，東方六國以前搞蘇秦嘅「{{合縱}}」一齊對付秦國，你哋點樣逐個擊破㗎？' },
      { side: 'right', speaker: '范雎', role: '秦國客卿・戰略家', avatar: '🗺️', pitch: 0.92, text: '先靠{{張儀}}用「{{連橫}}」分化佢哋嘅同盟；到秦王嬴政親政，就用我提出嘅「{{遠交近攻}}」——同離得遠嘅齊、楚、燕保持友好，集中火力先打隔離嘅韓、趙、魏！' },
      { side: 'left', speaker: '小史', role: '作戰觀察員', avatar: '🦉', pitch: 1.12, text: '我仲幫小朋友作咗句必背口訣記滅六國順序：「{{喊趙薇去演戲}}」——韓(前230) → 趙(前228) → 魏(前225) → 楚(前223) → 燕(前222) → 齊(前221)！前221年就建成中國首個大一統王朝秦朝啦！' },
      { side: 'right', speaker: '范雎', role: '秦國客卿・戰略家', avatar: '🗺️', pitch: 0.92, text: '記性真好！除此之外，秦國能統一仲有三大原因：第一「{{地理優勢}}」——我哋坐擁肥沃嘅{{關中}}（有渭河同{{鄭國渠}}）同{{巴蜀}}，四周有嶢山同{{函谷關}}等四大關隘，易守難攻又可以保存實力！' },
      { side: 'left', speaker: '小史', role: '作戰觀察員', avatar: '🦉', pitch: 1.12, text: '第二同第三個原因呢？' },
      { side: 'right', speaker: '范雎', role: '秦國客卿・戰略家', avatar: '🗺️', pitch: 0.92, text: '第二「{{人才匯聚}}」——秦君不問出身，重用我、商鞅、張儀、李斯等外國客卿；第三「{{民心所向}}」——百姓打仗打到怕、關卡多阻住做生意，人人都渴望和平統一！' }
    ]
  },

  '3_1': {
    scene: '公元前221年・咸陽宮大殿',
    title: '秦始皇親授：中央集權與郡縣制！',
    lines: [
      { side: 'right', speaker: '秦始皇', role: '中國首位皇帝', avatar: '👑', pitch: 0.85, text: '哈哈！{{朕}}功德超越三皇五帝，從此號稱「{{始皇帝}}」，命令叫「{{制}}」同「{{詔}}」，天下大權都要歸我一人掌握！' },
      { side: 'left', speaker: '小史', role: '小記者', avatar: '🦉', pitch: 1.12, text: '始皇帝你好威嚴呀！但全國咁大，你一個人點管得晒呀？' },
      { side: 'right', speaker: '秦始皇', role: '中國首位皇帝', avatar: '👑', pitch: 0.85, text: '所以朕喺中央設「{{三公九卿}}」：{{丞相}}管行政、{{太尉}}管軍事、{{御史大夫}}幫我監察百官！底下仲有九卿打理皇室朝廷事務。' },
      { side: 'left', speaker: '小史', role: '小記者', avatar: '🦉', pitch: 1.12, text: '咁地方呢？你會唔會好似周朝咁分封諸侯？' },
      { side: 'right', speaker: '秦始皇', role: '中國首位皇帝', avatar: '👑', pitch: 0.85, text: '絕對唔會！周朝封建制諸侯權力大又可以世襲，搞到天下大亂！朕廢除封建，改行「{{郡縣制}}」（初設{{三十六郡}}，後增至四十餘郡），由中央直接派{{郡守}}同{{縣令}}管治，全部由皇帝任免、{{不得世襲}}！' },
      { side: 'left', speaker: '小史', role: '小記者', avatar: '🦉', pitch: 1.12, text: '嘩，仲聽講你用法家「{{連坐法}}」——一人犯法一家受罰、一家犯法鄰里牽連？雖然好有威懾力，但係百姓會唔會覺得太嚴苛呀？' }
    ]
  },

  '3_2': {
    scene: '秦朝・咸陽工部與靈渠運河',
    title: '丞相李斯帶你看五大統一工程！',
    lines: [
      { side: 'left', speaker: '小史', role: '實習小書吏', avatar: '🦉', pitch: 1.12, text: '李斯丞相，以前去齊國用刀幣、楚國用蟻鼻錢、寫隻「馬」字又有成七種寫法，買嘢讀信都暈晒頭呀！' },
      { side: 'right', speaker: '李斯', role: '秦朝丞相', avatar: '🖋️', pitch: 0.92, text: '放心！我哋一次過幫全國統一晒！經濟上，統一「{{度量衡}}」（度長、量容、衡重）；貨幣定黃金為上幣、全國流通圓形方孔嘅「{{半兩錢}}」做下幣！' },
      { side: 'left', speaker: '小史', role: '實習小書吏', avatar: '🦉', pitch: 1.12, text: '咁文字呢？係咪由你負責簡化？' },
      { side: 'right', speaker: '李斯', role: '秦朝丞相', avatar: '🖋️', pitch: 0.92, text: '係呀！我將秦文整理成「{{小篆}}」作全國通用字，後來仲簡化成「{{隸書}}」普及全國！不過為咗控制思想，始皇實行「{{焚書坑儒}}」，除咗{{秦國史書}}同{{醫藥、占卜、農業}}書之外一律焚燒，仲喺咸陽坑殺批評政令嘅儒生方士。' },
      { side: 'left', speaker: '小史', role: '實習小書吏', avatar: '🦉', pitch: 1.12, text: '我仲見地圖上面南北都有大工程喎！' },
      { side: 'right', speaker: '李斯', role: '秦朝丞相', avatar: '🖋️', pitch: 0.92, text: '北面擊退{{匈奴}}、修{{萬里長城}}（臨洮至遼東）；南面平百越設嶺南三郡；陸路統一車軌以{{咸陽}}為中心修馳道；水路開鑿「{{靈渠}}」溝通{{湘水}}與{{灕水}}，將{{長江}}與{{珠江}}兩大水系連埋一齊！' }
    ]
  },

  '4_0': {
    scene: '公元前209年・大澤鄉暴雨夜',
    title: '陳勝講述：大秦點解短短十五年就滅亡？',
    lines: [
      { side: 'left', speaker: '小史', role: '時間旅人', avatar: '🦉', pitch: 1.12, text: '陳勝大哥！落緊咁大雨，你同吳廣點解斬竹做旗、高呼反秦呀？' },
      { side: 'right', speaker: '陳勝', role: '大澤鄉起義領袖', avatar: '🚩', pitch: 0.9, text: '我哋被徵去守邊，遇上大雨肯定誤期！按嚴苛秦律，誤期就係死罪！反正橫豎都係死，不如喺{{大澤鄉}}「{{揭竿起義}}」，搏一條生路！' },
      { side: 'left', speaker: '小史', role: '時間旅人', avatar: '🦉', pitch: 1.12, text: '原來係「{{高壓苛法}}」官逼民反！但秦始皇之前明明好強大，點解咁快變天？' },
      { side: 'right', speaker: '陳勝', role: '大澤鄉起義領袖', avatar: '🚩', pitch: 0.9, text: '前210年始皇病逝，幼子{{胡亥}}聯同李斯、宦官{{趙高}}篡改遺詔逼死長子{{扶蘇}}，登基做{{秦二世}}後變本加厲！連年大興土木同重稅令百姓「{{賦役沉重}}」，再加上六國「{{遺民思變}}」，我哋一起義全國就一呼百應！' },
      { side: 'left', speaker: '小史', role: '時間旅人', avatar: '🦉', pitch: 1.12, text: '後來歷史點發展落去呀？' },
      { side: 'right', speaker: '陳勝', role: '大澤鄉起義領袖', avatar: '🚩', pitch: 0.9, text: '我哋起義雖然失敗，但反秦火種燒不停！前207年{{項羽}}喺{{鉅鹿之戰}}以少勝多破秦主力；趙高殺二世立{{子嬰}}反被子嬰殺死；前206年{{劉邦}}率先入咸陽，子嬰投降，強大嘅秦朝僅僅維持咗「{{十五年}}」就滅亡！' }
    ]
  },

  '4_1': {
    scene: '歷史法庭・秦始皇評價大辯論',
    title: '秦始皇係「千古一帝」定「暴君」？',
    lines: [
      { side: 'left', speaker: '正方辯手', role: '讚「千古一帝」', avatar: '🏆', pitch: 1.04, text: '秦始皇梗係「{{千古一帝}}」啦！佢政治上開創{{大一統}}局面；經濟上統一貨幣度量衡利貿易；文化上統一文字促進族群交流；軍事上修長城、開疆拓土奠定中國版圖基礎！' },
      { side: 'right', speaker: '反方辯手', role: '批「殘酷暴君」', avatar: '⚡', pitch: 0.9, text: '佢明明係「{{暴君}}」！政治上{{嚴刑峻法}}令人人自危；經濟上賦稅沉重、農民做苦役冇得耕田；文化上{{焚書坑儒}}摧殘文化；軍事上連年征戰修長城，累死幾多百姓！' },
      { side: 'left', speaker: '小史', role: '裁判老師', avatar: '🦉', pitch: 1.12, text: '兩位都講得有理有據！其實歷史評價唔係非黑即白——秦始皇嘅政策往往「對後世長遠有利，但對當時百姓短期造成沉重苦難」！' },
      { side: 'right', speaker: '小史', role: '裁判老師', avatar: '🦉', pitch: 1.12, text: '所以答考試評價題時，記得用「政、經、文、軍」四個角度，同時講出佢嘅正面功績同負面影響，就係最高分嘅多角度分析啦！' }
    ]
  },

  '4_2': {
    scene: '秦末漢初・井陘、鴻溝與垓下戰場',
    title: '楚漢相爭：劉邦點解贏到霸王項羽？',
    lines: [
      { side: 'left', speaker: '項羽', role: '西楚霸王（貴族出身）', avatar: '⚔️', pitch: 0.84, text: '我武藝天下無敵，初期打到劉邦節節敗退，點解最後竟然會喺{{垓下}}落得「{{四面楚歌}}」、退到{{烏江}}自刎嘅下場？！' },
      { side: 'right', speaker: '劉邦', role: '漢高祖（平民小吏出身）', avatar: '🐉', pitch: 0.94, text: '項羽呀，你分封不公惹怒諸侯，又{{自負輕敵、不善用人才}}！我就剛好相反，我知自己唔夠你打，所以我{{廣納賢士、從善如流}}，重用大將韓信幫手！' },
      { side: 'left', speaker: '韓信', role: '漢軍大將', avatar: '🛡️', pitch: 0.96, text: '冇錯！喺{{井陘之戰}}對趙軍時，我故意將軍隊擺喺河水前面無路可退，激發士兵拚死求生嘅「{{背水一戰}}」大獲全勝，成功威脅楚軍後方！' },
      { side: 'right', speaker: '小史', role: '戰場解說員', avatar: '🦉', pitch: 1.12, text: '雙方勢均力敵，公元前203年喺滎陽訂立「{{鴻溝和約}}」——約定「{{西屬漢，東屬楚}}」，呢條界線仲變成今日中國象棋嘅「{{楚河漢界}}」添！' },
      { side: 'left', speaker: '小史', role: '戰場解說員', avatar: '🦉', pitch: 1.12, text: '不過劉邦好快毀約突襲！公元前202年將楚軍圍困垓下，夜晚四周齊唱楚歌令楚軍以為家鄉江東失陷而崩潰；項羽烏江自刎，劉邦就建立咗{{漢朝}}！' }
    ]
  },

  '5_0': {
    scene: '西漢・長安未央宮與太學',
    title: '漢武帝與董仲舒點樣打造「士人政府」？',
    lines: [
      { side: 'left', speaker: '漢武帝', role: '西漢雄主', avatar: '👑', pitch: 0.88, text: '董愛卿，漢初啲高官差唔多全部俾宗室同功臣壟斷晒，民間賢才難入朝，朕又想鞏固大一統同中央集權，你有咩好計呀？' },
      { side: 'right', speaker: '董仲舒', role: '西漢大儒', avatar: '📖', pitch: 0.92, text: '啟奏陛下！儒家講尊君、仁義、忠孝，最有利穩固皇權！微臣建議實行「{{罷黜百家，獨尊儒術}}」，確立儒家為正統思想！' },
      { side: 'left', speaker: '小史', role: '旁聽小書童', avatar: '🦉', pitch: 1.12, text: '等等！咁係咪好似秦始皇焚書坑儒咁燒晒其他學派嘅書、完全禁止佢哋存在呀？' },
      { side: 'right', speaker: '董仲舒', role: '西漢大儒', avatar: '📖', pitch: 0.92, text: '千祈唔好撈亂！「{{罷黜百家}}」並唔係完全禁止其他學派存在，只係朝廷唔再加以提倡同推廣，溫和得多㗎！' },
      { side: 'left', speaker: '漢武帝', role: '西漢雄主', avatar: '👑', pitch: 0.88, text: '好！朕即刻開兩條路俾平民讀書人入仕：第一，喺{{長安}}設「{{太學}}」，選青年做{{博士弟子員}}讀《{{五經}}》（詩、書、禮、易、春秋），每年考核，考得好就做中央官，稍遜做地方吏！' },
      { side: 'right', speaker: '漢武帝', role: '西漢雄主', avatar: '👑', pitch: 0.88, text: '第二，確立「{{察舉制}}」，要地方官按儒家標準，每年舉薦品行端正嘅「{{孝子}}」同「{{廉吏}}」上京做官！從此打破宗室功臣壟斷，形成儒生主導嘅「{{士人政府}}」！' }
    ]
  },

  '5_1': {
    scene: '西漢・河西走廊與西域絲綢之路',
    title: '霍去病北擊匈奴 ＆ 張騫開通西域！',
    lines: [
      { side: 'left', speaker: '小史', role: '邊疆特派員', avatar: '🦉', pitch: 1.12, text: '霍將軍，以前漢初對住匈奴都係用被動嘅「{{和親政策}}」，漢武帝點解派你同衛青主動北伐呀？' },
      { side: 'right', speaker: '霍去病', role: '西漢名將', avatar: '🐎', pitch: 0.92, text: '因為西漢國力強大啦！前127至前119年間，我同舅父{{衛青}}三次大破匈奴，收復河套、把佢哋趕去{{漠北}}！朝廷順勢喺西北設咗「{{河西四郡}}」：{{武威、張掖、酒泉、敦煌}}（口訣：武張酒敦）！' },
      { side: 'left', speaker: '張騫', role: '西漢外交使節', avatar: '🐪', pitch: 0.95, text: '武帝仲派我出使{{西域}}，原本想搵盟友聯手夾擊匈奴！雖然未即時結盟，但我成功打通中原同西域聯繫，為後來聞名世界嘅「{{絲綢之路}}」奠定基礎！' },
      { side: 'right', speaker: '小史', role: '邊疆特派員', avatar: '🦉', pitch: 1.12, text: '嘩！咁「{{西域都護府}}」係咪漢武帝即時設立㗎？' },
      { side: 'left', speaker: '張騫', role: '西漢外交使節', avatar: '🐪', pitch: 0.95, text: '⚠️ 考試大陷阱呀！武帝時期已經靠朝貢駐軍控制西域，但正式設立「西域都護府」係喺{{公元前60年}}由「{{漢宣帝}}」設立！另外武帝仲平定南方{{南越}}、攻滅東北{{衛氏朝鮮}}同降服{{西南夷}}，版圖勁闊！' }
    ]
  },

  '6_0': {
    scene: '公元25年・東漢洛陽皇宮',
    title: '光武帝劉秀：東漢盛世與戚宦干政的伏線',
    lines: [
      { side: 'left', speaker: '小史', role: '歷史小記者', avatar: '🦉', pitch: 1.12, text: '光武帝你好！西漢末年{{王莽}}稱帝建新朝，點解短短{{十五年}}就被推翻，由你喺{{公元25年}}重建東漢呀？' },
      { side: 'right', speaker: '光武帝劉秀', role: '東漢開國皇帝', avatar: '👑', pitch: 0.9, text: '因為王莽改革急於求成、朝令夕改（好似不斷亂改幣制搞亂經濟），加上天災不斷，激起民變！我作為漢宗室起兵稱帝，定都{{洛陽}}，史稱「{{東漢}}」。' },
      { side: 'left', speaker: '小史', role: '歷史小記者', avatar: '🦉', pitch: 1.12, text: '你登基後與民休息締造「{{光武中興}}」，之後明帝、章帝又開創「{{明章之治}}」，咁點解東漢中後期會出現「戚宦相爭」㗎？' },
      { side: 'right', speaker: '光武帝劉秀', role: '東漢開國皇帝', avatar: '👑', pitch: 0.9, text: '唉，係我一個鞏固皇權嘅做法意外留低禍根……我為咗削弱「{{外朝三公}}」（{{太尉}}管軍、{{司徒}}管民、{{司空}}管建）嘅實權，倚重宮入面好似私人秘書嘅「{{內朝尚書}}」處理決策。' },
      { side: 'left', speaker: '小史', role: '歷史小記者', avatar: '🦉', pitch: 1.12, text: '哦！！但可以自由出入宮禁做內朝官員嘅，咪正正係皇帝身邊嘅「{{外戚}}」同「{{宦官}}」（東漢起全部由閹人擔任）？結果就俾咗佢哋日後交替干政專權嘅機會啦！' }
    ]
  },

  '6_1': {
    scene: '東漢後期・太學門前 ＆ 公元184年鉅鹿',
    title: '黨錮之禍與黃巾起義：東漢點樣走向分裂？',
    lines: [
      { side: 'left', speaker: '太學生', role: '東漢清議士人', avatar: '🎓', pitch: 1.0, text: '光武帝推崇氣節，我哋士人關心國家，忍唔住批評專權嘅宦官！點知漢桓帝縱容宦官，誣指朝臣{{陳蕃}}、{{李膺}}同我哋結黨營私，下獄又{{終身禁錮}}——呢次就係「{{第一次黨錮}}」！' },
      { side: 'right', speaker: '太學生', role: '東漢清議士人', avatar: '🎓', pitch: 1.0, text: '到{{漢靈帝}}即位，外戚{{竇武}}重用陳蕃、李膺密謀除掉宦官，可惜宦官先發制人，{{竇、陳、李}}三人都遇害，大量士人被殺或禁錮——「{{第二次黨錮}}」令朝廷良臣賢士盡失，政局徹底敗壞！' },
      { side: 'left', speaker: '張角', role: '太平道首領・黃巾軍', avatar: '🧣', pitch: 0.86, text: '朝廷腐敗、外戚宦官壓迫百姓，又天災頻仍！我創立「{{太平道}}」用{{符水治病}}傳教，公元{{184年}}高呼「{{蒼天已死，黃天當立}}」，號召數十萬頭裹黃巾嘅信徒起義反抗腐敗東漢！' },
      { side: 'right', speaker: '小史', role: '歷史總結員', avatar: '🦉', pitch: 1.12, text: '雖然黃巾軍主力唔夠一年就被平定，但餘部轉戰二十幾年重創東漢！最致命嘅係，朝廷為咗鎮壓起義，將原本權力有限嘅刺史改為掌握實權嘅「{{州牧}}」……' },
      { side: 'left', speaker: '小史', role: '歷史總結員', avatar: '🦉', pitch: 1.12, text: '結果地方軍政勢力坐大，埋下「{{州牧割據}}」嘅伏線，東漢統治就咁一步步瓦解啦！' }
    ]
  }
};
