// ── Data ──────────────────────────────────────────────
const ZH_MONTHS = ['一','二','三','四','五','六','七','八','九','十','十一','十二'];

// ── Rotation config (editable) ────────────────────────
// 初始数据现在从 config.js 里的 window.APP_CONFIG 读取（内容与 config.json 一致），
// 而不是直接写死在这个文件里，方便单独维护/编辑数据。
let rotationConfig = window.APP_CONFIG.rotationConfig;

// Per-Sunday sermon: { 'YYYY-MM-DD': '证道人' }
let sermonByDate = window.APP_CONFIG.sermonByDate;

// 特别聚会日期：除了每周固定的主日之外，管理员可以额外添加的排班日期
// （比如培灵会、退修会这种一周里连续好几天都要排班的场合）。
// 结构：{ 'YYYY-MM-DD': '标签文字，比如"特别聚会"' }
let customEventDates = (window.APP_CONFIG.customEventDates && typeof window.APP_CONFIG.customEventDates === 'object' && !Array.isArray(window.APP_CONFIG.customEventDates)) ? window.APP_CONFIG.customEventDates : {};

// 教会主页（church.html）用的站点素材：logo 和欢迎横幅背景图，管理员在"设置"里上传
// roleBgImages：排班分类卡片（主领/伴唱/键盘…）的自定义背景图，结构 { '主领': 图片URL, ... }，没设置的分类沿用原来的颜色
// headerBgUrl：首页顶部日期卡片的背景图；headerTextTone：'dark' | 'light'（图片偏亮/偏暗时文字用深色/浅色）；
// headerSlogan：卡片标语，undefined 用默认文案，空字符串表示不显示
let churchSite = { logoUrl: '', bannerUrl: '', roleBgImages: {}, headerBgUrl: '', headerTextTone: 'dark' };
const DEFAULT_HEADER_SLOGAN = '与主同行 每天更近一步';

// 首页标题旁的图标：和「设置 → 教会主页图片 → 头部 Logo」用同一张图；没上传或加载失败时显示默认十字图标
function applyTopbarLogo() {
  const box = document.querySelector('.app-topbar-logo');
  if (!box) return;
  let url = (churchSite && churchSite.logoUrl) || '';
  try {
    if (url) localStorage.setItem('churchTopbarLogo', url);
    else url = localStorage.getItem('churchTopbarLogo') || '';   // 云端数据还没回来时先用上次的
  } catch (e) {}
  if (!/^https?:\/\//i.test(url) || box.dataset.url === url) return;
  box.dataset.url = url;
  const img = new Image();
  img.alt = '';
  img.onload = () => { if (box.dataset.url === url) { box.replaceChildren(img); box.classList.add('has-img'); } };
  img.onerror = () => { if (box.dataset.url === url) delete box.dataset.url; };
  img.src = url;
}
function getHeaderBgImage() {
  const url = churchSite && churchSite.headerBgUrl;
  return typeof url === 'string' && /^https?:\/\//i.test(url) ? url : '';
}
function getHeaderTextTone() {
  return churchSite && churchSite.headerTextTone === 'light' ? 'light' : 'dark';
}
function getHeaderSlogan() {
  const t = churchSite && churchSite.headerSlogan;
  return typeof t === 'string' ? t.trim() : DEFAULT_HEADER_SLOGAN;
}
// 把日期卡片的背景图、文字色调、标语应用到页面（render() 每次都会调用，重复调用是安全的）
// 排班编辑页顶部卡片：与首页日期卡片使用同一张背景图和文字色调
function applyWeekBannerStyle() {
  const banner = document.getElementById('weekBanner');
  if (!banner) return;
  const url = getHeaderBgImage();
  const bg = document.getElementById('weekBannerBg');
  bg.style.backgroundImage = url ? cssUrl(url) : '';
  banner.classList.toggle('has-bg', !!url);
  banner.classList.toggle('tone-light', !!url && getHeaderTextTone() === 'light');
}
function applyHeaderCardStyle() {
  applyNewYearBanner();
  applyLoaderVerseSetting();
  const card = document.getElementById('headerCard');
  if (!card) return;
  const url = getHeaderBgImage();
  const bg = document.getElementById('headerCardBg');
  if (bg) bg.style.backgroundImage = url ? cssUrl(url) : '';
  card.classList.toggle('has-bg', !!url);
  card.classList.toggle('tone-light', !!url && getHeaderTextTone() === 'light');
  const slogan = document.getElementById('hdrSlogan');
  if (slogan) {
    const lines = getHeaderSlogan().split(/\s+/).filter(Boolean);
    slogan.innerHTML = lines.map(l => `<span>${escapeHtml(l)}</span>`).join('');
    slogan.style.display = lines.length ? '' : 'none';
  }
  applyWeekBannerStyle();
}

// 取某个排班分类的自定义背景图 URL（没设置返回空字符串）
function getRoleBgImage(role) {
  const map = churchSite && churchSite.roleBgImages;
  const url = map && typeof map === 'object' ? map[role] : '';
  return typeof url === 'string' && /^https?:\/\//i.test(url) ? url : '';
}
// 拼成安全的 CSS url("...")，避免 URL 里的引号/反斜杠/换行破坏样式
function cssUrl(url) {
  return 'url("' + String(url).replace(/["\\\n\r]/g, c => encodeURIComponent(c)) + '")';
}

// ── 同一个人的不同写法 → 统一成一个名字 ──────────────
// 以后遇到同样情况，在这里加一行：'别的写法': '统一显示的名字'
const PERSON_ALIASES={ '吴家乐':'家乐' };
function canonName(name){
  const n=String(name||'').trim();
  return Object.prototype.hasOwnProperty.call(PERSON_ALIASES,n) ? PERSON_ALIASES[n] : n;
}
function canonNames(list){ return [...new Set((list||[]).map(canonName).filter(Boolean))]; }
// 把已载入的数据里的旧写法换成统一名字（本地数据载入后、云端数据载入后各调用一次）
function applyPersonAliases(){
  Object.values(scheduleData||{}).forEach(rows=>(rows||[]).forEach(row=>{
    if(!Array.isArray(row.persons)) return;
    row.persons=canonNames(row.persons);
    row.name=row.persons.join('/');
    if(row.leavePersons) row.leavePersons=canonNames(row.leavePersons);
  }));
  const lib=rotationConfig?.peopleByRole||{};
  Object.keys(lib).forEach(role=>{ lib[role]=canonNames(lib[role]); });
  // 轮流名单按顺序排班，只改名字，不去重，避免打乱轮次
  ['leader','prayer'].forEach(k=>{ const c=rotationConfig?.[k]; if(Array.isArray(c?.list)) c.list=c.list.map(canonName); Object.keys(c?.overrides||{}).forEach(d=>{ c.overrides[d]=canonName(c.overrides[d]); }); });
  Object.keys(sermonByDate||{}).forEach(k=>{ sermonByDate[k]=canonName(sermonByDate[k]); });
}

function getRotationPerson(cfg, key) {
  // 单周替换：只影响这一天，轮流顺序照旧
  return cfg.overrides?.[key] || getRotationDefault(cfg, key);
}

function getRotationDefault(cfg, key) {
  const base = new Date(cfg.base + 'T00:00:00');
  const cur  = new Date(key + 'T00:00:00');
  const week = Math.round((cur - base) / (7 * 24 * 60 * 60 * 1000));
  const list = cfg.list;
  return list[((week % list.length) + list.length) % list.length];
}

function getSermonForKey(key) {
  return sermonByDate[key] || '（待上传）';
}

function getNoticeForKey(key) {
  return {
    leader: getRotationPerson(rotationConfig.leader, key),
    sermon: getSermonForKey(key),
    prayer: getRotationPerson(rotationConfig.prayer, key),
  };
}

// songData: { key: [{title, src}] }
let songData = window.APP_CONFIG.songData;

// ── Song library (歌单库) ──────────────────────────────
const LS_SONG_LIBRARY = 'churchSongLibrary';
let songLibrary = []; // [{id, title, category, lyrics, keys:[{id,label,src}], createdAt}]
function loadSongLibrary() {
  try {
    const raw = localStorage.getItem(LS_SONG_LIBRARY);
    songLibrary = normalizeSongLibrary(raw ? JSON.parse(raw) : []);
  } catch (e) { songLibrary = []; }
}
function persistSongLibrary() {
  try { localStorage.setItem(LS_SONG_LIBRARY, JSON.stringify(songLibrary)); } catch (e) {}
}
// ── "我的收藏"只存在本机 localStorage，不随歌单库同步到云端 ──
// （收藏是个人偏好，换设备/换人登录不应该互相影响，所以刻意不放进 song_library 的同步字段里）
const LS_SONG_LIB_FAVORITES = 'churchSongLibFavoritesLocal';
let songLibFavoriteIds = new Set();
function loadSongLibFavorites() {
  try {
    const raw = localStorage.getItem(LS_SONG_LIB_FAVORITES);
    songLibFavoriteIds = new Set(raw ? JSON.parse(raw) : []);
  } catch (e) { songLibFavoriteIds = new Set(); }
}
function persistSongLibFavorites() {
  try { localStorage.setItem(LS_SONG_LIB_FAVORITES, JSON.stringify([...songLibFavoriteIds])); } catch (e) {}
}
function isSongLibFavorite(id) {
  return songLibFavoriteIds.has(id);
}
// ── 管理员手动添加的分类（即使还没有歌曲用到，也会出现在侧边分类栏里）──
const LS_SONG_LIB_CATEGORIES = 'churchSongLibCategories';
let songLibCategories = [];
function normalizeSongLibCategoryList(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  raw.forEach(c => {
    const v = String(c || '').trim();
    if (v && !seen.has(v.toLowerCase())) { seen.add(v.toLowerCase()); out.push(v); }
  });
  return out;
}
function loadSongLibCategories() {
  try {
    const raw = localStorage.getItem(LS_SONG_LIB_CATEGORIES);
    songLibCategories = normalizeSongLibCategoryList(raw ? JSON.parse(raw) : []);
  } catch (e) { songLibCategories = []; }
}
function persistSongLibCategories() {
  try { localStorage.setItem(LS_SONG_LIB_CATEGORIES, JSON.stringify(songLibCategories)); } catch (e) {}
}
async function syncSongLibCategoriesToRemote() {
  try { await syncRemoteField('song_lib_categories', songLibCategories); } catch (e) {}
}
// ── 管理员手动添加的诗歌本（与分类联动：选中某个分类后，诗歌本栏只显示该分类下用到的诗歌本）──
const LS_SONG_LIB_SONGBOOKS = 'churchSongLibSongbooks';
let songLibSongbooks = [];
function normalizeSongLibSongbookList(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  raw.forEach(c => {
    const v = String(c || '').trim();
    if (v && !seen.has(v.toLowerCase())) { seen.add(v.toLowerCase()); out.push(v); }
  });
  return out;
}
function loadSongLibSongbooks() {
  try {
    const raw = localStorage.getItem(LS_SONG_LIB_SONGBOOKS);
    songLibSongbooks = normalizeSongLibSongbookList(raw ? JSON.parse(raw) : []);
  } catch (e) { songLibSongbooks = []; }
}
function persistSongLibSongbooks() {
  try { localStorage.setItem(LS_SONG_LIB_SONGBOOKS, JSON.stringify(songLibSongbooks)); } catch (e) {}
}
async function syncSongLibSongbooksToRemote() {
  try { await syncRemoteField('song_lib_songbooks', songLibSongbooks); } catch (e) {}
}
// ── 诗歌库专属 Supabase 存储配置（仅管理员可修改，用于 mp3 上传）──
const LS_SONGLIB_SB_CONFIG = 'churchSongLibSbConfig';
let songLibSupabaseConfig = { url: '', anonKey: '', bucket: 'songs' };
let songLibSupabaseClient = null;
let songLibSupabaseClientKey = '';
function normalizeSongLibSbConfig(raw) {
  const o = raw && typeof raw === 'object' ? raw : {};
  return {
    url: typeof o.url === 'string' ? o.url.trim() : '',
    anonKey: typeof o.anonKey === 'string' ? o.anonKey.trim() : '',
    bucket: (typeof o.bucket === 'string' && o.bucket.trim()) ? o.bucket.trim() : 'songs',
  };
}
function loadSongLibSupabaseConfig() {
  try {
    const raw = localStorage.getItem(LS_SONGLIB_SB_CONFIG);
    songLibSupabaseConfig = normalizeSongLibSbConfig(raw ? JSON.parse(raw) : {});
  } catch (e) { songLibSupabaseConfig = normalizeSongLibSbConfig({}); }
}
function persistSongLibSupabaseConfig() {
  try { localStorage.setItem(LS_SONGLIB_SB_CONFIG, JSON.stringify(songLibSupabaseConfig)); } catch (e) {}
}
function getSongLibSupabaseClient() {
  const cfg = songLibSupabaseConfig;
  if (!cfg.url || !cfg.anonKey || !window.supabase) return null;
  const key = cfg.url + '|' + cfg.anonKey;
  if (!songLibSupabaseClient || songLibSupabaseClientKey !== key) {
    songLibSupabaseClient = window.supabase.createClient(cfg.url, cfg.anonKey);
    songLibSupabaseClientKey = key;
  }
  return songLibSupabaseClient;
}
function fillSongLibStorageSettingsInputs() {
  const u = document.getElementById('songLibSbUrl');
  const k = document.getElementById('songLibSbAnonKey');
  const b = document.getElementById('songLibSbBucket');
  if (u) u.value = songLibSupabaseConfig.url || '';
  if (k) k.value = songLibSupabaseConfig.anonKey || '';
  if (b) b.value = songLibSupabaseConfig.bucket || 'songs';
}
async function saveSongLibStorageConfig() {
  if (!isAdmin) return;
  const url = (document.getElementById('songLibSbUrl').value || '').trim();
  const anonKey = (document.getElementById('songLibSbAnonKey').value || '').trim();
  const bucket = (document.getElementById('songLibSbBucket').value || '').trim() || 'songs';
  songLibSupabaseConfig = normalizeSongLibSbConfig({ url, anonKey, bucket });
  songLibSupabaseClient = null; // 强制用新配置重新建立连接
  persistSongLibSupabaseConfig();
  showToast('✅ 诗歌库存储配置已保存');
  try { await syncRemoteField('song_lib_storage_config', songLibSupabaseConfig); } catch (e) {}
}
// ── 全局通知弹窗（管理员配置，全体用户可见）──────────────
const LS_GLOBAL_NOTICE_DISMISS = 'churchGlobalNoticeDismiss';
let globalNotice = {
  enabled: false,
  tag: '重要通知',
  title: '',
  dateText: '',
  audience: '全体同工',
  content: '',
  attachments: [],
  showTimeCompare: false,
  timeCompareLabel: '调整后的主要时间',
  timeFromLabel: '原时间',
  timeFrom: '',
  timeToLabel: '现时间',
  timeTo: '',
  showLocation: false,
  locationLabel: '地点',
  locationValue: '',
};
function normalizeGlobalNotice(raw) {
  const o = raw && typeof raw === 'object' ? raw : {};
  const att = Array.isArray(o.attachments) ? o.attachments : [];
  return {
    enabled: !!o.enabled,
    tag: typeof o.tag === 'string' ? o.tag : '重要通知',
    title: typeof o.title === 'string' ? o.title : '',
    dateText: typeof o.dateText === 'string' ? o.dateText : '',
    audience: typeof o.audience === 'string' ? o.audience : '全体同工',
    content: typeof o.content === 'string' ? o.content : '',
    attachments: att.filter(a => a && typeof a === 'object').map(a => ({
      name: typeof a.name === 'string' ? a.name : '附件',
      size: typeof a.size === 'string' ? a.size : '',
      url: typeof a.url === 'string' ? a.url : '',
    })),
    showTimeCompare: !!o.showTimeCompare,
    timeCompareLabel: typeof o.timeCompareLabel === 'string' ? o.timeCompareLabel : '调整后的主要时间',
    timeFromLabel: typeof o.timeFromLabel === 'string' ? o.timeFromLabel : '原时间',
    timeFrom: typeof o.timeFrom === 'string' ? o.timeFrom : '',
    timeToLabel: typeof o.timeToLabel === 'string' ? o.timeToLabel : '现时间',
    timeTo: typeof o.timeTo === 'string' ? o.timeTo : '',
    showLocation: !!o.showLocation,
    locationLabel: typeof o.locationLabel === 'string' ? o.locationLabel : '地点',
    locationValue: typeof o.locationValue === 'string' ? o.locationValue : '',
  };
}
function todayDateKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}
// 每次进入网页都尝试显示（若已开启且有内容），除非用户今天勾选过"不再显示"
function maybeShowGlobalNotice() {
  if (!globalNotice || !globalNotice.enabled) return;
  if (!globalNotice.title && !globalNotice.content) return;
  try {
    if (localStorage.getItem(LS_GLOBAL_NOTICE_DISMISS) === todayDateKey()) return;
  } catch (e) {}
  renderGlobalNotice();
  const overlay = document.getElementById('globalNoticeOverlay');
  if (overlay) overlay.classList.add('open');
}
function renderGlobalNotice() {
  const n = globalNotice;
  const titleEl = document.getElementById('globalNoticeTag');
  if (titleEl) titleEl.textContent = n.tag || '重要通知';
  const titleH = document.getElementById('globalNoticeTitle');
  if (titleH) titleH.textContent = n.title || '';
  const metaDate = document.getElementById('globalNoticeDate');
  if (metaDate) metaDate.textContent = n.dateText || '';
  const metaDateWrap = document.getElementById('globalNoticeDateWrap');
  if (metaDateWrap) metaDateWrap.style.display = n.dateText ? '' : 'none';
  const audienceEl = document.getElementById('globalNoticeAudience');
  if (audienceEl) { audienceEl.textContent = n.audience || ''; audienceEl.style.display = n.audience ? '' : 'none'; }
  const contentEl = document.getElementById('globalNoticeContent');
  if (contentEl) contentEl.textContent = n.content || '';

  const attSec = document.getElementById('globalNoticeAttachSection');
  const attList = document.getElementById('globalNoticeAttachList');
  const attCount = document.getElementById('globalNoticeAttachCount');
  if (attSec && attList) {
    if (n.attachments.length) {
      attSec.style.display = '';
      if (attCount) attCount.textContent = n.attachments.length;
      attList.innerHTML = n.attachments.map(a => `
        <div class="gn-attach-row">
          <div class="gn-attach-icon"><i class="ti ti-file-text"></i></div>
          <div class="gn-attach-body">
            <div class="gn-attach-name">${escapeHtml(a.name)}</div>
            ${a.size ? `<div class="gn-attach-size">${escapeHtml(a.size)}</div>` : ''}
          </div>
          ${a.url ? `<a class="gn-attach-dl" href="${escapeHtml(a.url)}" target="_blank" rel="noopener" title="下载"><i class="ti ti-download"></i></a>` : ''}
        </div>`).join('');
    } else {
      attSec.style.display = 'none';
    }
  }

  const timeSec = document.getElementById('globalNoticeTimeSection');
  if (timeSec) {
    if (n.showTimeCompare) {
      timeSec.style.display = '';
      const lbl = document.getElementById('globalNoticeTimeLabel');
      if (lbl) lbl.textContent = n.timeCompareLabel || '调整后的主要时间';
      const fl = document.getElementById('globalNoticeFromLabel'); if (fl) fl.textContent = n.timeFromLabel || '原时间';
      const fv = document.getElementById('globalNoticeFromValue'); if (fv) fv.textContent = n.timeFrom || '';
      const tl = document.getElementById('globalNoticeToLabel'); if (tl) tl.textContent = n.timeToLabel || '现时间';
      const tv = document.getElementById('globalNoticeToValue'); if (tv) tv.textContent = n.timeTo || '';
    } else {
      timeSec.style.display = 'none';
    }
  }

  const locSec = document.getElementById('globalNoticeLocationSection');
  if (locSec) {
    if (n.showLocation) {
      locSec.style.display = '';
      const ll = document.getElementById('globalNoticeLocLabel'); if (ll) ll.textContent = n.locationLabel || '地点';
      const lv = document.getElementById('globalNoticeLocValue'); if (lv) lv.textContent = n.locationValue || '';
    } else {
      locSec.style.display = 'none';
    }
  }

  const cb = document.getElementById('globalNoticeDontShowToday');
  if (cb) cb.checked = false;
}
function closeGlobalNotice() {
  const cb = document.getElementById('globalNoticeDontShowToday');
  if (cb && cb.checked) {
    try { localStorage.setItem(LS_GLOBAL_NOTICE_DISMISS, todayDateKey()); } catch (e) {}
  }
  const overlay = document.getElementById('globalNoticeOverlay');
  if (overlay) overlay.classList.remove('open');
}
// ── 全局通知：管理员设置面板 ───────────────────────────
let gnEditAttachments = [];
function fillGlobalNoticeSettingsInputs() {
  const n = globalNotice;
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
  const el = document.getElementById('gnEnabledToggle'); if (el) el.checked = !!n.enabled;
  set('gnTagInput', n.tag);
  set('gnTitleInput', n.title);
  set('gnDateInput', n.dateText);
  set('gnAudienceInput', n.audience);
  set('gnContentInput', n.content);
  const tc = document.getElementById('gnShowTimeCompare'); if (tc) tc.checked = !!n.showTimeCompare;
  set('gnTimeCompareLabel', n.timeCompareLabel);
  set('gnTimeFromLabel', n.timeFromLabel);
  set('gnTimeFrom', n.timeFrom);
  set('gnTimeToLabel', n.timeToLabel);
  set('gnTimeTo', n.timeTo);
  const sl = document.getElementById('gnShowLocation'); if (sl) sl.checked = !!n.showLocation;
  set('gnLocationLabel', n.locationLabel);
  set('gnLocationValue', n.locationValue);
  gnEditAttachments = n.attachments.map(a => ({ ...a }));
  renderGnAttachEditList();
}
function renderGnAttachEditList() {
  const wrap = document.getElementById('gnAttachEditList');
  if (!wrap) return;
  if (!gnEditAttachments.length) {
    wrap.innerHTML = `<div style="font-size:12px;color:var(--text-3)">暂无附件</div>`;
    return;
  }
  wrap.innerHTML = gnEditAttachments.map((a, i) => `
    <div style="display:flex;align-items:center;gap:6px;padding:6px 8px;background:var(--bg-subtle);border-radius:8px">
      <i class="ti ti-file-text" style="color:var(--text-3);flex-shrink:0"></i>
      <div style="flex:1;min-width:0;font-size:12.5px;color:var(--text-1);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(a.name)}${a.size ? ` · ${escapeHtml(a.size)}` : ''}</div>
      <button type="button" class="modal-close-btn" style="position:static;width:24px;height:24px" onclick="removeGnAttachment(${i})" title="删除"><i class="ti ti-x" style="font-size:13px"></i></button>
    </div>`).join('');
}
function addGnAttachmentPrompt() {
  const name = prompt('附件名称（如：主日流程安排.pdf）');
  if (!name) return;
  const url = prompt('附件下载链接（可粘贴 Supabase Storage 或其它公开链接，留空则不可下载）') || '';
  const size = prompt('附件大小说明（可选，如 2.3 MB）') || '';
  gnEditAttachments.push({ name: name.trim(), url: url.trim(), size: size.trim() });
  renderGnAttachEditList();
}
function removeGnAttachment(i) {
  gnEditAttachments.splice(i, 1);
  renderGnAttachEditList();
}
async function saveGlobalNoticeSettings() {
  if (!isAdmin) return;
  const val = id => (document.getElementById(id)?.value || '').trim();
  globalNotice = normalizeGlobalNotice({
    enabled: !!document.getElementById('gnEnabledToggle')?.checked,
    tag: val('gnTagInput') || '重要通知',
    title: val('gnTitleInput'),
    dateText: val('gnDateInput'),
    audience: val('gnAudienceInput'),
    content: document.getElementById('gnContentInput')?.value || '',
    attachments: gnEditAttachments,
    showTimeCompare: !!document.getElementById('gnShowTimeCompare')?.checked,
    timeCompareLabel: val('gnTimeCompareLabel'),
    timeFromLabel: val('gnTimeFromLabel'),
    timeFrom: val('gnTimeFrom'),
    timeToLabel: val('gnTimeToLabel'),
    timeTo: val('gnTimeTo'),
    showLocation: !!document.getElementById('gnShowLocation')?.checked,
    locationLabel: val('gnLocationLabel'),
    locationValue: val('gnLocationValue'),
  });
  try {
    await syncRemoteField('global_notice', globalNotice);
    showToast('✅ 通知弹窗已保存并全局生效');
  } catch (e) {
    console.error('保存全局通知失败', e);
    showToast('保存失败，请检查网络后重试');
  }
}
function previewGlobalNoticeFromSettings() {
  globalNotice = normalizeGlobalNotice({
    enabled: true,
    tag: (document.getElementById('gnTagInput')?.value || '').trim() || '重要通知',
    title: (document.getElementById('gnTitleInput')?.value || '').trim(),
    dateText: (document.getElementById('gnDateInput')?.value || '').trim(),
    audience: (document.getElementById('gnAudienceInput')?.value || '').trim(),
    content: document.getElementById('gnContentInput')?.value || '',
    attachments: gnEditAttachments,
    showTimeCompare: !!document.getElementById('gnShowTimeCompare')?.checked,
    timeCompareLabel: (document.getElementById('gnTimeCompareLabel')?.value || '').trim(),
    timeFromLabel: (document.getElementById('gnTimeFromLabel')?.value || '').trim(),
    timeFrom: (document.getElementById('gnTimeFrom')?.value || '').trim(),
    timeToLabel: (document.getElementById('gnTimeToLabel')?.value || '').trim(),
    timeTo: (document.getElementById('gnTimeTo')?.value || '').trim(),
    showLocation: !!document.getElementById('gnShowLocation')?.checked,
    locationLabel: (document.getElementById('gnLocationLabel')?.value || '').trim(),
    locationValue: (document.getElementById('gnLocationValue')?.value || '').trim(),
  });
  renderGlobalNotice();
  document.getElementById('globalNoticeOverlay')?.classList.add('open');
}

async function uploadMusicMp3File(file) {
  const client = getSongLibSupabaseClient();
  if (!client) throw new Error('尚未配置诗歌库 Supabase 存储，请联系管理员在"设置"中配置');
  const bucket = songLibSupabaseConfig.bucket || 'songs';
  const safeName = file.name.replace(/[^\w.\-\u4e00-\u9fa5]/g, '_');
  const filePath = `${Date.now()}_${safeName}`;
  const { error } = await client.storage.from(bucket).upload(filePath, file, {
    contentType: file.type || 'audio/mpeg',
    upsert: true,
  });
  if (error) throw new Error(error.message || '上传失败');
  const { data } = client.storage.from(bucket).getPublicUrl(filePath);
  return data.publicUrl;
}
async function handleMusicLinkMp3Select(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const errEl = document.getElementById('musicLinkAddError');
  const urlInput = document.getElementById('musicLinkAddUrl');
  const labelInput = document.getElementById('musicLinkAddLabel');
  errEl.classList.remove('show');
  urlInput.disabled = true;
  const prevPlaceholder = urlInput.placeholder;
  urlInput.value = '';
  urlInput.placeholder = '⏳ 正在上传 mp3…';
  try {
    const publicUrl = await uploadMusicMp3File(file);
    urlInput.value = publicUrl;
    if (!labelInput.value.trim()) labelInput.value = file.name.replace(/\.[^.]+$/, '');
    showToast('✅ mp3 上传成功');
  } catch (e) {
    errEl.textContent = e.message || '上传失败，请检查诗歌库存储设置';
    errEl.classList.add('show');
  } finally {
    urlInput.disabled = false;
    urlInput.placeholder = prevPlaceholder;
    input.value = '';
  }
}
function genSongLibId() {
  return Date.now() + '_' + Math.random().toString(36).slice(2, 8);
}
function normalizeSongLibrary(raw) {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set();
  return raw.map(item => {
    let id = item?.id || genSongLibId();
    while (seenIds.has(id)) id = id + '_' + Math.random().toString(36).slice(2, 4);
    seenIds.add(id);
    let keys;
    if (Array.isArray(item?.keys)) {
      const seenKeyIds = new Set();
      keys = item.keys.map(k => {
        let kid = k?.id || genSongLibId();
        while (seenKeyIds.has(kid)) kid = kid + '_' + Math.random().toString(36).slice(2, 4);
        seenKeyIds.add(kid);
        return { id: kid, label: (k?.label || '').trim(), src: k?.src || '' };
      }).filter(k => k.src);
    } else {
      keys = [];
    }
    // 旧数据迁移：早期版本每首歌只有单个 src 字段，没有"调"的概念，
    // 迁移成 keys 数组里唯一一项，标签留空（显示为"默认"）
    if (!keys.length && item?.src) {
      keys = [{ id: genSongLibId(), label: '', src: item.src }];
    }
    let music;
    if (Array.isArray(item?.music)) {
      const seenMusicIds = new Set();
      music = item.music.map(m => {
        let mid = m?.id || genSongLibId();
        while (seenMusicIds.has(mid)) mid = mid + '_' + Math.random().toString(36).slice(2, 4);
        seenMusicIds.add(mid);
        return { id: mid, label: (m?.label || '').trim(), url: (m?.url || '').trim() };
      }).filter(m => m.url);
    } else {
      music = [];
    }
    return {
      id,
      title: (item?.title || '').trim(),
      category: (item?.category || '').trim(),
      band: (item?.band || '').trim(),
      songbook: (item?.songbook || '').trim(),
      lyrics: item?.lyrics || '',
      lyricsLrc: item?.lyricsLrc || '',
      keys,
      music,
      lastPlayedAt: item?.lastPlayedAt || null,
      createdAt: item?.createdAt || new Date().toISOString(),
    };
  }).filter(item => item.title);
}
// 确保某首歌（按标题去重）存在于歌单库；已存在则在没有任何调的情况下补充一个默认调，返回库内记录
function ensureSongInLibrary(title, src) {
  const t = (title || '').trim();
  if (!t) return null;
  let entry = songLibrary.find(s => s.title === t);
  if (entry) {
    if (src && !entry.keys.length) entry.keys.push({ id: genSongLibId(), label: '', src });
    return entry;
  }
  entry = {
    id: genSongLibId(),
    title: t,
    category: '',
    band: '',
    songbook: '',
    lyrics: '',
    lyricsLrc: '',
    keys: src ? [{ id: genSongLibId(), label: '', src }] : [],
    music: [],
    lastPlayedAt: null,
    createdAt: new Date().toISOString(),
  };
  songLibrary.unshift(entry);
  return entry;
}
// 查重专用：trim + 大小写不敏感比对，避免"奇异恩典 "和"奇异恩典"、"Amazing Grace"和"amazing grace"被误判为不同歌曲
function findDuplicateSongInLibrary(title) {
  const t = (title || '').trim().toLowerCase();
  if (!t) return null;
  return songLibrary.find(s => s.title.trim().toLowerCase() === t) || null;
}
function removeSongFromLibrary(id) {
  songLibrary = songLibrary.filter(s => s.id !== id);
}
// 歌单库里当前用过的所有分类/乐团/诗歌本（去重、去空），用于筛选栏和上传表单的建议列表
// 分类还会并入管理员手动添加的"预设分类"（即使还没有歌曲用到，也会出现在列表里）
function getSongLibCategories() {
  const set = new Set();
  songLibrary.forEach(s => { if (s.category) set.add(s.category); });
  songLibCategories.forEach(c => { if (c) set.add(c); });
  return [...set].sort((a, b) => a.localeCompare(b, 'zh'));
}
function getSongLibBands() {
  const set = new Set();
  songLibrary.forEach(s => { if (s.band) set.add(s.band); });
  return [...set].sort((a, b) => a.localeCompare(b, 'zh'));
}
function getSongLibSongbooks() {
  const set = new Set();
  songLibrary.forEach(s => { if (s.songbook) set.add(s.songbook); });
  songLibSongbooks.forEach(sb => { if (sb) set.add(sb); });
  return [...set].sort((a, b) => a.localeCompare(b, 'zh'));
}
// 诗歌本筛选栏专用：与当前选中的分类联动——只列出"预设诗歌本" + "该分类下歌曲实际用到的诗歌本"
function getSongLibSongbookChipOptions() {
  const set = new Set();
  songLibrary.forEach(s => {
    if (songLibCategoryFilter && s.category !== songLibCategoryFilter) return;
    if (s.songbook) set.add(s.songbook);
  });
  songLibSongbooks.forEach(sb => { if (sb) set.add(sb); });
  return [...set].sort((a, b) => a.localeCompare(b, 'zh'));
}
function getSongLibKeyDisplayLabel(key) {
  return key?.label ? key.label : '默认';
}
// ── 诗歌音乐链接（YouTube / mp3 直链等在线收听）──────────
// 按标题（trim + 大小写不敏感）在歌单库中查找对应记录，供"本周诗歌"列表与歌单库网格共用
function findSongLibEntryByTitle(title) {
  const t = (title || '').trim().toLowerCase();
  if (!t) return null;
  return songLibrary.find(s => s.title.trim().toLowerCase() === t) || null;
}
// 转义正则特殊字符，供高亮搜索词使用
function escapeRegExpChars(s){ return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
// 在文本中高亮所有匹配到的搜索关键词（忽略大小写），内部已做 HTML 转义
function highlightKeyword(text, keyword){
  const t = text || '';
  const kw = (keyword || '').trim();
  if (!kw) return escapeHtml(t);
  const re = new RegExp(escapeRegExpChars(kw), 'ig');
  let result = '', lastIndex = 0, m;
  while ((m = re.exec(t)) !== null) {
    result += escapeHtml(t.slice(lastIndex, m.index));
    result += `<mark class="song-lib-hl">${escapeHtml(m[0])}</mark>`;
    lastIndex = m.index + m[0].length;
    if (m[0].length === 0) re.lastIndex++;
  }
  result += escapeHtml(t.slice(lastIndex));
  return result;
}
// 通用：把一组字符串填充进某个 <datalist>，供多处输入建议列表复用
function fillDatalist(id, values) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = (values || []).map(c => `<option value="${escapeHtml(c)}">`).join('');
}
function getMusicLinksForTitle(title) {
  const s = findSongLibEntryByTitle(title);
  return s?.music || [];
}
// 仅取"音频文件"类型的链接（用于列表播放/上一个/下一个，跳过 YouTube、外部链接）
function getAudioLinksForTitle(title) {
  return getMusicLinksForTitle(title).filter(l => detectMusicPlatform(l.url) === 'audio');
}
function detectMusicPlatform(url) {
  const u = (url || '').toLowerCase();
  if (/youtu\.?be/.test(u)) return 'youtube';
  if (/\.(mp3|m4a|wav|ogg|aac|flac)(\?|#|$)/.test(u)) return 'audio';
  return 'link';
}
function getYoutubeEmbedSrc(url) {
  const patterns = [/[?&]v=([^&]+)/, /youtu\.be\/([^?&]+)/, /youtube\.com\/embed\/([^?&]+)/, /youtube\.com\/shorts\/([^?&]+)/];
  let id = '';
  for (const p of patterns) {
    const m = url.match(p);
    if (m && m[1]) { id = m[1]; break; }
  }
  return id ? `https://www.youtube.com/embed/${id}?autoplay=1` : '';
}
function getMusicPlatformIcon(platform) {
  return platform === 'youtube' ? 'ti-brand-youtube' : platform === 'audio' ? 'ti-file-music' : 'ti-link';
}
function getMusicPlatformLabel(platform) {
  return platform === 'youtube' ? 'YouTube' : platform === 'audio' ? '音频文件' : '外部链接';
}
// 某首歌（按标题）在哪些主日被使用过，倒序返回 key 列表
function findSongUsageWeeks(title) {
  const t = (title || '').trim();
  if (!t) return [];
  return Object.keys(songData)
    .filter(key => (songData[key] || []).some(s => s.title === t))
    .sort((a, b) => b.localeCompare(a));
}
async function syncSongLibraryToRemote(successMsg) {
  if (!initSupabaseClient()) return false;
  try {
    await syncRemoteField('song_library', songLibrary);
    if (successMsg) showToast(successMsg);
    return true;
  } catch (e) {
    console.error('同步歌单库失败', e);
    if (isMissingRemoteColumnError(e, 'song_library')) {
      showToast('后端缺少 song_library 字段，请先执行修复 SQL');
    } else {
      showToast('已保存到本地，但云端同步失败');
    }
    return false;
  }
}
const LS_SERMON_PASSAGES = 'churchSermonPassages';
const LS_SERMON_THEMES = 'churchSermonThemes';
const LS_SERMON_AUDIO = 'churchSermonAudio';
const LS_SERMON_NOTES = 'churchSermonNotes';
const LS_SERMON_COLLAPSED = 'churchSermonCollapsed';
let sermonPassagesByDate = {}; // { 'YYYY-MM-DD': [{ bookAbbr, chapter, verseStart, verseEnd }] }
let sermonThemesByDate = {};   // { 'YYYY-MM-DD': '主题' }
let sermonAudioByDate = {};    // { 'YYYY-MM-DD': '音频链接' }
let sermonNotesByDate = {};    // { 'YYYY-MM-DD': '笔记' }
let sermonCollapsedByDate = {}; // { 'YYYY-MM-DD': boolean }
let sermonExtrasCollapsedByDate = {}; // { 'YYYY-MM-DD': boolean }
let sermonPassageEditKey = null, sermonPassageDraft = [], sermonThemeDraft = '', sermonAudioDraft = '', sermonDraftTestament = 'ot';

function getBibleBookByAbbr(abbr) {
  return BIBLE_BOOKS.find(b => b.abbr === abbr);
}
function loadSermonPassages() {
  try {
    const raw = localStorage.getItem(LS_SERMON_PASSAGES);
    sermonPassagesByDate = raw ? JSON.parse(raw) : {};
  } catch(e) { sermonPassagesByDate = {}; }
}
function loadSermonThemes() {
  try {
    const raw = localStorage.getItem(LS_SERMON_THEMES);
    sermonThemesByDate = raw ? JSON.parse(raw) : {};
  } catch(e) { sermonThemesByDate = {}; }
}
function loadSermonAudio() {
  try {
    const raw = localStorage.getItem(LS_SERMON_AUDIO);
    sermonAudioByDate = raw ? JSON.parse(raw) : {};
  } catch(e) { sermonAudioByDate = {}; }
}
function loadSermonNotes() {
  try {
    const raw = localStorage.getItem(LS_SERMON_NOTES);
    sermonNotesByDate = raw ? JSON.parse(raw) : {};
  } catch(e) { sermonNotesByDate = {}; }
}
function loadSermonCollapsed() {
  try {
    const raw = localStorage.getItem(LS_SERMON_COLLAPSED);
    sermonCollapsedByDate = raw ? JSON.parse(raw) : {};
  } catch(e) { sermonCollapsedByDate = {}; }
}
function persistSermonPassages() {
  try { localStorage.setItem(LS_SERMON_PASSAGES, JSON.stringify(sermonPassagesByDate)); } catch(e) {}
}
function persistSermonThemes() {
  try { localStorage.setItem(LS_SERMON_THEMES, JSON.stringify(sermonThemesByDate)); } catch(e) {}
}
function persistSermonAudio() {
  try { localStorage.setItem(LS_SERMON_AUDIO, JSON.stringify(sermonAudioByDate)); } catch(e) {}
}
function persistSermonNotes() {
  try { localStorage.setItem(LS_SERMON_NOTES, JSON.stringify(sermonNotesByDate)); } catch(e) {}
}
function persistSermonCollapsed() {
  try { localStorage.setItem(LS_SERMON_COLLAPSED, JSON.stringify(sermonCollapsedByDate)); } catch(e) {}
}
function getSermonPassagesForKey(key) {
  return Array.isArray(sermonPassagesByDate[key]) ? sermonPassagesByDate[key] : [];
}
function getSermonThemeForKey(key) {
  return sermonThemesByDate[key] || '';
}
function getSermonAudioForKey(key) {
  return sermonAudioByDate[key] || '';
}
function getSermonNotesForKey(key) {
  return sermonNotesByDate[key] || '';
}
function isSermonSectionCollapsed(key) {
  // 默认收起，展示紧凑摘要；用户主动展开过则记住该状态
  return sermonCollapsedByDate[key] === undefined ? true : !!sermonCollapsedByDate[key];
}
function toggleSermonSectionCollapse(key) {
  sermonCollapsedByDate[key] = !isSermonSectionCollapsed(key);
  persistSermonCollapsed();
  animateToggle('sermonPassageSection', () => renderSermonPassages(key));
}
function isSermonExtraCollapsed(key) {
  return sermonExtrasCollapsedByDate[key] !== false;
}
function toggleSermonExtraCollapse(key) {
  sermonExtrasCollapsedByDate[key] = !isSermonExtraCollapsed(key);
  animateToggle('sermonPassageSection', () => renderSermonPassages(key));
}
function getSafeExternalUrl(url) {
  const val = String(url || '').trim();
  if(!val) return '';
  try {
    const parsed = new URL(val);
    return /^https?:$/.test(parsed.protocol) ? parsed.href : '';
  } catch(e) {
    return '';
  }
}
function normalizeExternalUrlInput(url) {
  const val = String(url || '').trim();
  if(!val) return '';
  if(/^https?:\/\//i.test(val)) return val;
  if(/^\/\//.test(val)) return `https:${val}`;
  if(/^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(val)) return `https://${val}`;
  return val;
}
function saveSermonNotesLocal(key, value, showIndicator=true) {
  const raw = String(value || '');
  if(raw.trim()) sermonNotesByDate[key] = raw;
  else delete sermonNotesByDate[key];
  persistSermonNotes();
  const el = document.getElementById('sermonNotesSaved');
  if(el){
    el.textContent = '已保存到本地缓存';
    if(showIndicator){
      el.classList.add('show');
      clearTimeout(el._hideTimer);
      el._hideTimer = setTimeout(() => el.classList.remove('show'), 1400);
    }
  }
}
function queueSermonNotesSave(key){
  const input = document.getElementById('sermonNotesEditor');
  const indicator = document.getElementById('sermonNotesSaved');
  if(indicator){
    indicator.textContent = '正在保存...';
    indicator.classList.add('show');
  }
  clearTimeout(sermonNotesSaveTimer);
  sermonNotesSaveTimer = setTimeout(() => {
    saveSermonNotesLocal(key, input?.value || '', true);
  }, 320);
}
function flushSermonNotesSave(key){
  clearTimeout(sermonNotesSaveTimer);
  const input = document.getElementById('sermonNotesEditor');
  saveSermonNotesLocal(key, input?.value || '', true);
}
function formatSermonPassageRef(item) {
  const book = getBibleBookByAbbr(item.bookAbbr);
  const name = book ? book.name : item.bookAbbr;
  const start = Number(item.verseStart) || 1;
  const end = Math.max(start, Number(item.verseEnd) || start);
  return `${name} ${item.chapter}:${start}${end !== start ? '-' + end : ''}`;
}

const roleColors = {
  '主领':{ bg:'#FAECE7',text:'#993C1D',badgeBg:'#993C1D',badgeText:'#fff',icon:'ti-microphone' },
  '伴唱':{ bg:'#B5D4F4',text:'#185FA5',badgeBg:'#185FA5',badgeText:'#fff',icon:'ti-music' },
  '键盘':{ bg:'#F4C0D1',text:'#993556',badgeBg:'#993556',badgeText:'#fff',icon:'ti-piano' },
  '吉他':{ bg:'#FAC775',text:'#854F0B',badgeBg:'#854F0B',badgeText:'#fff',icon:'ti-guitar-pick' },
  '贝斯':{ bg:'#C0DD97',text:'#3B6D11',badgeBg:'#3B6D11',badgeText:'#fff',icon:'ti-wave-sine' },
  '鼓':  { bg:'#AFA9EC',text:'#534AB7',badgeBg:'#534AB7',badgeText:'#fff',icon:'ti-circle' },
  '教歌':{ bg:'#85B7EB',text:'#0C447C',badgeBg:'#0C447C',badgeText:'#fff',icon:'ti-book' },
};

let scheduleData = {
  '2026-06-07':[
    {role:'主领',name:'根英',persons:['根英']},
    {role:'伴唱',name:'曼茹/建蝉/张荣/小小',persons:['曼茹','建蝉','张荣','小小']},
    {role:'键盘',name:'慧慧/雨婷',persons:['慧慧','雨婷']},
    {role:'吉他',name:'佳欣/嘉乐',persons:['佳欣','嘉乐']},
    {role:'贝斯',name:'诗诗',persons:['诗诗']},
    {role:'鼓',name:'周阳',persons:['周阳']},
    {role:'教歌',name:'张荣',persons:['张荣']},
  ],
  '2026-06-14':[
    {role:'主领',name:'佳欣/丽娜',persons:['佳欣','丽娜']},
    {role:'伴唱',name:'加恩/嘉乐/婷婷/Irene',persons:['加恩','嘉乐','婷婷','Irene']},
    {role:'键盘',name:'孙望/叶合均',persons:['孙望','叶合均']},
    {role:'吉他',name:'智博/周周',persons:['智博','周周']},
    {role:'贝斯',name:'诗诗',persons:['诗诗']},
    {role:'鼓',name:'Isaac',persons:['Isaac']},
    {role:'教歌',name:'美美',persons:['美美']},
  ],
  '2026-06-21':[
    {role:'主领',name:'张荣/嘉乐',persons:['张荣','嘉乐']},
    {role:'伴唱',name:'小小/安娜/雨婷/曼茹',persons:['小小','安娜','雨婷','曼茹']},
    {role:'键盘',name:'美美/叶合均',persons:['美美','叶合均']},
    {role:'吉他',name:'佳欣/周周',persons:['佳欣','周周']},
    {role:'贝斯',name:'Isaac',persons:['Isaac']},
    {role:'鼓',name:'Irene',persons:['Irene']},
    {role:'教歌',name:'慧慧',persons:['慧慧']},
  ],
  '2026-06-28':[
    {role:'主领',name:'美美/雨婷',persons:['美美','雨婷']},
    {role:'伴唱',name:'富雄/加恩/根英/婷婷',persons:['富雄','加恩','根英','婷婷']},
    {role:'键盘',name:'玲晓/孙望',persons:['玲晓','孙望']},
    {role:'吉他',name:'智博/嘉乐',persons:['智博','嘉乐']},
    {role:'贝斯',name:'Isaac',persons:['Isaac']},
    {role:'鼓',name:'周阳',persons:['周阳']},
    {role:'教歌',name:'根英',persons:['根英']},
  ],
};

// ── Helpers ───────────────────────────────────────────
const BIBLE_BOOKS = [
  {name:'创世记', abbr:'gen', chapters:50},
  {name:'出埃及记', abbr:'exo', chapters:40},
  {name:'利未记', abbr:'lev', chapters:27},
  {name:'民数记', abbr:'num', chapters:36},
  {name:'申命记', abbr:'deu', chapters:34},
  {name:'约书亚记', abbr:'jos', chapters:24},
  {name:'士师记', abbr:'jdg', chapters:21},
  {name:'路得记', abbr:'rut', chapters:4},
  {name:'撒母耳记上', abbr:'1sa', chapters:31},
  {name:'撒母耳记下', abbr:'2sa', chapters:24},
  {name:'列王纪上', abbr:'1ki', chapters:22},
  {name:'列王纪下', abbr:'2ki', chapters:25},
  {name:'历代志上', abbr:'1ch', chapters:29},
  {name:'历代志下', abbr:'2ch', chapters:36},
  {name:'以斯拉记', abbr:'ezr', chapters:10},
  {name:'尼希米记', abbr:'neh', chapters:13},
  {name:'以斯帖记', abbr:'est', chapters:10},
  {name:'约伯记', abbr:'job', chapters:42},
  {name:'诗篇', abbr:'psa', chapters:150},
  {name:'箴言', abbr:'pro', chapters:31},
  {name:'传道书', abbr:'ecc', chapters:12},
  {name:'雅歌', abbr:'sng', chapters:8},
  {name:'以赛亚书', abbr:'isa', chapters:66},
  {name:'耶利米书', abbr:'jer', chapters:52},
  {name:'耶利米哀歌', abbr:'lam', chapters:5},
  {name:'以西结书', abbr:'ezk', chapters:48},
  {name:'但以理书', abbr:'dan', chapters:12},
  {name:'何西阿书', abbr:'hos', chapters:14},
  {name:'约珥书', abbr:'jol', chapters:3},
  {name:'阿摩司书', abbr:'amo', chapters:9},
  {name:'俄巴底亚书', abbr:'oba', chapters:1},
  {name:'约拿书', abbr:'jon', chapters:4},
  {name:'弥迦书', abbr:'mic', chapters:7},
  {name:'那鸿书', abbr:'nam', chapters:3},
  {name:'哈巴谷书', abbr:'hab', chapters:3},
  {name:'西番雅书', abbr:'zep', chapters:3},
  {name:'哈该书', abbr:'hag', chapters:2},
  {name:'撒迦利亚书', abbr:'zec', chapters:14},
  {name:'玛拉基书', abbr:'mal', chapters:4},
  {name:'马太福音', abbr:'mat', chapters:28},
  {name:'马可福音', abbr:'mar', chapters:16},
  {name:'路加福音', abbr:'luk', chapters:24},
  {name:'约翰福音', abbr:'joh', chapters:21},
  {name:'使徒行传', abbr:'act', chapters:28},
  {name:'罗马书', abbr:'rom', chapters:16},
  {name:'哥林多前书', abbr:'1co', chapters:16},
  {name:'哥林多后书', abbr:'2co', chapters:13},
  {name:'加拉太书', abbr:'gal', chapters:6},
  {name:'以弗所书', abbr:'eph', chapters:6},
  {name:'腓立比书', abbr:'phi', chapters:4},
  {name:'歌罗西书', abbr:'col', chapters:4},
  {name:'帖撒罗尼迦前书', abbr:'1th', chapters:5},
  {name:'帖撒罗尼迦后书', abbr:'2th', chapters:3},
  {name:'提摩太前书', abbr:'1ti', chapters:6},
  {name:'提摩太后书', abbr:'2ti', chapters:4},
  {name:'提多书', abbr:'tit', chapters:3},
  {name:'腓利门书', abbr:'phm', chapters:1},
  {name:'希伯来书', abbr:'heb', chapters:13},
  {name:'雅各书', abbr:'jas', chapters:5},
  {name:'彼得前书', abbr:'1pe', chapters:5},
  {name:'彼得后书', abbr:'2pe', chapters:3},
  {name:'约翰一书', abbr:'1jn', chapters:5},
  {name:'约翰二书', abbr:'2jn', chapters:1},
  {name:'约翰三书', abbr:'3jn', chapters:1},
  {name:'犹大书', abbr:'jud', chapters:1},
  {name:'启示录', abbr:'rev', chapters:22},
];
const NT_START_INDEX = BIBLE_BOOKS.findIndex(b => b.abbr === 'mat'); // 马太福音起为新约
function isNewTestamentBook(bookAbbr) {
  const idx = BIBLE_BOOKS.findIndex(b => b.abbr === bookAbbr);
  return idx >= NT_START_INDEX;
}
let currentTestament = 'ot'; // 'ot' | 'nt' — drives the book dropdown filter
// ── Bible versions (local text files, format: BOOK chap:verse text) ──
const BIBLE_VERSIONS = [
  { id:'cunp',   name:'和合本（CUNP）',     file:'./cmn-cu89s_vpl.txt' },
  { id:'cunpss', name:'和合本（神版）',     file:'./cmn-cu89ss_vpl.txt' },
  { id:'rcuv',   name:'和合本修订版（RCUV）', file:'./cmn-rcuv_vpl.txt' },
];
let currentBibleVersion = BIBLE_VERSIONS[0].id;
const bibleLinesCache = {};   // versionId -> lines[]
const bibleIndexCache = {};   // versionId -> { 'BOOK_chap': [{verse,text}] }
const bibleLoadErrors = {};   // versionId -> error message
let bibleFontSize = 15;

function getBibleVersionMeta(versionId){
  return BIBLE_VERSIONS.find(v=>v.id===versionId);
}
function isBibleSourceUnavailable(versionId){
  return !!bibleLoadErrors[versionId];
}
function getBibleSourceUnavailableHtml(versionId, compact=false){
  const ver=getBibleVersionMeta(versionId);
  const extra=compact
    ? '当前目录未放入圣经文本文件，暂时无法显示经文预览'
    : `未找到经文文件 <code style="font-size:11px">${ver?ver.file:''}</code><br>请将该文本文件与本页面放在同一目录下。`;
  return `<div class="bible-empty">
    <i class="ti ti-book-off" style="font-size:26px;display:block;margin-bottom:8px;color:#ddd"></i>
    ${extra}
  </div>`;
}
async function loadBibleFile(versionId){
  if(bibleIndexCache[versionId]) return;
  if(bibleLoadErrors[versionId]) throw new Error(bibleLoadErrors[versionId]);
  const ver = getBibleVersionMeta(versionId);
  if(!ver) throw new Error('未知版本');
  try{
    const res = await fetch(ver.file);
    if(!res.ok) throw new Error(`无法加载 ${ver.file}`);
    const text = await res.text();
    const lines = text.split(/\r?\n/);
    const index = {};
    lines.forEach(line=>{
      const match = line.match(/^([A-Z0-9]+)\s+(\d+):(\d+)\s+(.*)$/);
      if(!match) return;
      const key = `${match[1]}_${match[2]}`;
      if(!index[key]) index[key]=[];
      index[key].push({ verse:Number(match[3]), text:match[4] });
    });
    bibleLinesCache[versionId]=lines;
    bibleIndexCache[versionId]=index;
    delete bibleLoadErrors[versionId];
  }catch(err){
    bibleLoadErrors[versionId] = err?.message || `无法加载 ${ver.file}`;
    throw err;
  }
}

function escapeHtml(str){ return String(str).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c])); }

function initBibleSelectors(){
  const verSel=document.getElementById('bibleVersionSelect');
  if(verSel){
    verSel.innerHTML=BIBLE_VERSIONS.map(v=>`<option value="${v.id}">${v.name}</option>`).join('');
    verSel.value=currentBibleVersion;
  }
  const bookSel=document.getElementById('bibleBookSelect');
  if(!bookSel) return;
  populateBookOptions();
  bookSel.value='gen';
  updateBibleChapterOptions(1);
  // restore saved font size
  const fs=document.getElementById('fontSlider');
  if(fs){ fs.value=bibleFontSize; document.getElementById('fontSizeVal').textContent=bibleFontSize+'px'; }
  // restore last-read position
  restoreLastRead();
}
function populateBookOptions(){
  const bookSel=document.getElementById('bibleBookSelect');
  if(!bookSel) return;
  const books = currentTestament==='nt' ? BIBLE_BOOKS.slice(NT_START_INDEX) : BIBLE_BOOKS.slice(0, NT_START_INDEX);
  bookSel.innerHTML = books.map(b=>`<option value="${b.abbr}">${b.name}</option>`).join('');
}
function getTestamentLastPosition(testament){
  const saved = getLastRead(testament);
  if (saved && saved.bookAbbr && isNewTestamentBook(saved.bookAbbr) === (testament === 'nt')) return saved;
  return { bookAbbr: testament==='nt' ? 'mat' : 'gen', chapter: 1 };
}
function setTestamentFilter(testament, skipLoad){
  currentTestament = testament;
  document.getElementById('testamentBtnOT').classList.toggle('active', testament==='ot');
  document.getElementById('testamentBtnNT').classList.toggle('active', testament==='nt');
  populateBookOptions();
  const bookSel=document.getElementById('bibleBookSelect');
  const target = getTestamentLastPosition(testament);
  bookSel.value = target.bookAbbr;
  updateBibleChapterOptions(target.chapter);
  if(!skipLoad) loadBibleChapter();
}
function onBibleVersionChange(){
  currentBibleVersion=document.getElementById('bibleVersionSelect').value;
  loadBibleChapter();
  if(selectedSunday) renderSermonPassages(toKey(selectedSunday));
}
function getSelectedBibleBook(){
  const bookSel=document.getElementById('bibleBookSelect');
  return BIBLE_BOOKS.find(b=>b.abbr===(bookSel?.value||''))||BIBLE_BOOKS[0];
}
function updateBibleChapterOptions(preferredChapter){
  const book=getSelectedBibleBook();
  const chapterSel=document.getElementById('bibleChapterSelect');
  if(!chapterSel) return;
  const current=preferredChapter||parseInt(chapterSel.value,10)||1;
  chapterSel.innerHTML=Array.from({length:book.chapters},(_,i)=>`<option value="${i+1}">${i+1}</option>`).join('');
  chapterSel.value=String(Math.min(current,book.chapters));
  updateBibleSourceLink();
  updateBibleNavState();
}
function updateBibleSourceLink(){
  const link=document.getElementById('bibleSourceLink');
  if(!link) return;
  const ver=BIBLE_VERSIONS.find(v=>v.id===currentBibleVersion);
  link.innerHTML=`${ver?ver.name:''} · 本地版`;
}
function updateBibleNavState(){
  const book=getSelectedBibleBook();
  const chapterSel=document.getElementById('bibleChapterSelect');
  const chapter=parseInt(chapterSel?.value,10)||1;
  const bookIdx=BIBLE_BOOKS.findIndex(b=>b.abbr===book.abbr);
  const isFirst = bookIdx===0 && chapter===1;
  const isLast  = bookIdx===BIBLE_BOOKS.length-1 && chapter===book.chapters;
  ['bibleChapPrev','bfsPrev'].forEach(id=>{ const el=document.getElementById(id); if(el) el.disabled=isFirst; });
  ['bibleChapNext','bfsNext'].forEach(id=>{ const el=document.getElementById(id); if(el) el.disabled=isLast; });
  const label=`${book.name} 第 ${chapter} 章`;
  const navLabel=document.getElementById('bibleNavLabel'); if(navLabel) navLabel.textContent=label;
  const bfsLabel=document.getElementById('bfsLabel'); if(bfsLabel) bfsLabel.textContent=label;
  const bfsTitle=document.getElementById('bfsTitle'); if(bfsTitle) bfsTitle.textContent=label;
}

function stepBibleChapter(delta, fromFullscreen){
  const book=getSelectedBibleBook();
  const chapterSel=document.getElementById('bibleChapterSelect');
  let chapter=parseInt(chapterSel.value,10)||1;
  let bookIdx=BIBLE_BOOKS.findIndex(b=>b.abbr===book.abbr);

  chapter += delta;
  if(chapter < 1){
    bookIdx -= 1;
    if(bookIdx < 0) return; // already at very start
    chapter = BIBLE_BOOKS[bookIdx].chapters;
  } else if(chapter > book.chapters){
    bookIdx += 1;
    if(bookIdx >= BIBLE_BOOKS.length) return; // already at very end
    chapter = 1;
  }

  const newBook = bookIdx===BIBLE_BOOKS.findIndex(b=>b.abbr===book.abbr) ? book : BIBLE_BOOKS[bookIdx];
  const newTestament = isNewTestamentBook(newBook.abbr) ? 'nt' : 'ot';
  if(newTestament !== currentTestament){
    currentTestament = newTestament;
    document.getElementById('testamentBtnOT').classList.toggle('active', newTestament==='ot');
    document.getElementById('testamentBtnNT').classList.toggle('active', newTestament==='nt');
    populateBookOptions();
  }
  document.getElementById('bibleBookSelect').value = newBook.abbr;
  updateBibleChapterOptions(chapter);
  loadBibleChapter().then(()=>{ if(fromFullscreen) document.getElementById('bfsBody').scrollTop = 0; });
}

async function loadBibleChapter(){
  const list=document.getElementById('bibleResultList');
  if(!list) return;
  const book=getSelectedBibleBook();
  const chapter=Number(document.getElementById('bibleChapterSelect').value);
  updateBibleSourceLink();
  updateBibleNavState();
  list.innerHTML='<div class="bible-loading">正在加载经文...</div>';
  try{
    await loadBibleFile(currentBibleVersion);
    const index=bibleIndexCache[currentBibleVersion];
    const key=`${book.abbr.toUpperCase()}_${chapter}`;
    const verses=index[key]||[];
    if(!verses.length){
      list.innerHTML=`<div class="bible-empty">没有找到经文</div>`;
      syncFullscreenBody(list.innerHTML);
      return;
    }
    const html=renderBibleVerses(book.name, chapter, verses);
    list.innerHTML=html;
    applyBibleFontSize();
    syncFullscreenBody(html);
    // ── Save last-read position
    saveLastRead(book.abbr, chapter);
  }catch(err){
    if(!isBibleSourceUnavailable(currentBibleVersion)) console.error(err);
    const msg=getBibleSourceUnavailableHtml(currentBibleVersion,false);
    list.innerHTML=msg;
    syncFullscreenBody(msg);
  }
}
function renderBibleVerses(bookName, chapter, verses){
  const bookAbbr = getSelectedBibleBook().abbr;
  let html=`<div class="bible-result-item"><div class="bible-chapter-title">${escapeHtml(bookName)} 第 ${chapter} 章</div>`;
  verses.forEach(v=>{
    const bKey = `${bookAbbr}_${chapter}_${v.verse}`;
    const isBookmarked = bibleBookmarks[bKey] ? 'bookmarked' : '';
    html+=`<div class="bible-verse">
      <span class="bible-verse-num">${v.verse}</span>
      <div class="bible-verse-text">${escapeHtml(v.text)}</div>
      <button class="verse-bookmark-btn ${isBookmarked}" title="收藏此经节"
        onclick="toggleVerseBookmark('${bookAbbr}','${escapeHtml(bookName)}',${chapter},${v.verse},'${escapeHtml(v.text).replace(/'/g,"\\'")}',this)">
        <i class="ti ti-star${isBookmarked ? '-filled' : ''}"></i>
      </button>
    </div>`;
  });
  html+='</div>';
  return html;
}

// ── Font size control ─────────────────────────────────
function toggleFontPopover(e){
  if(e) e.stopPropagation();
  const pop=document.getElementById('fontPopover');
  const backdrop=document.getElementById('fontPopoverBackdrop');
  const isOpen=pop.classList.contains('open');
  if(isOpen){ closeFontPopover(); }
  else{ pop.classList.add('open'); backdrop.classList.add('open'); }
}
function closeFontPopover(){
  const pop=document.getElementById('fontPopover');
  const backdrop=document.getElementById('fontPopoverBackdrop');
  if(pop) pop.classList.remove('open');
  if(backdrop) backdrop.classList.remove('open');
}
function onFontSliderChange(val){
  bibleFontSize=Number(val);
  document.getElementById('fontSizeVal').textContent=bibleFontSize+'px';
  applyBibleFontSize();
}
function applyBibleFontSize(){
  document.querySelectorAll('.bible-verse-text').forEach(el=>{ el.style.fontSize=bibleFontSize+'px'; });
  document.querySelectorAll('.bible-chapter-title').forEach(el=>{ el.style.fontSize=(bibleFontSize+2)+'px'; });
}

// ── Fullscreen reading mode ───────────────────────────
function openBibleFullscreen(){
  const overlay=document.getElementById('bibleFullscreenOverlay');
  const body=document.getElementById('bfsBody');
  body.innerHTML=document.getElementById('bibleResultList').innerHTML;
  applyBibleFontSize();
  updateBibleNavState();
  overlay.classList.add('open');
  document.body.style.overflow='hidden';
}
function closeBibleFullscreen(){
  document.getElementById('bibleFullscreenOverlay').classList.remove('open');
  document.body.style.overflow='';
}
function syncFullscreenBody(html){
  const overlay=document.getElementById('bibleFullscreenOverlay');
  if(overlay && overlay.classList.contains('open')){
    document.getElementById('bfsBody').innerHTML=html;
    applyBibleFontSize();
  }
}
function getInitials(n){ if(!n)return'?'; const t=n.trim(); return /[a-zA-Z]/.test(t[0])?t.slice(0,2).toUpperCase():t.slice(0,1); }
function getSundaysOfMonth(y,m){ const d=new Date(y,m,1),r=[]; while(d.getMonth()===m){if(d.getDay()===0)r.push(new Date(d));d.setDate(d.getDate()+1);}return r; }
function toKey(d){ return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
function monthHasData(y,m){ const p=`${y}-${String(m+1).padStart(2,'0')}-`; return Object.keys(scheduleData).some(k=>k.startsWith(p)); }
// 特别聚会日期：从 customEventDates（YYYY-MM-DD -> 标签）里挑出属于某个月份的，转成 Date 数组
function getExtraDatesOfMonth(y,m){
  return Object.keys(customEventDates)
    .filter(k=>{ const parts=k.split('-'); return +parts[0]===y && (+parts[1]-1)===m; })
    .map(k=>{ const parts=k.split('-'); return new Date(+parts[0], +parts[1]-1, +parts[2]); })
    .sort((a,b)=>a-b);
}
// 某个日期在导航条 / 标题里应该显示的标签：主日显示"主日"，特别聚会显示管理员填的标签，
// 其他情况（理论上不会被选中，兜底用）显示对应的中文星期
function getDateNavLabel(d){
  if (d.getDay()===0) return '主日';
  const custom = customEventDates[toKey(d)];
  if (custom) return custom;
  const zhWeek=['周日','周一','周二','周三','周四','周五','周六'];
  return zhWeek[d.getDay()];
}
// 合并"当月所有主日" + "当月所有特别聚会日期"，按日期先后排序，用于导航条和月份总览
function getAllScheduleDatesOfMonth(y,m){
  const merged=[...getSundaysOfMonth(y,m), ...getExtraDatesOfMonth(y,m)];
  merged.sort((a,b)=>a-b);
  return merged;
}
// 特别聚会日期的本地持久化：云端字段（custom_event_dates）不存在或同步失败时，刷新页面也不会丢
const LS_CUSTOM_EVENT_DATES='churchAppCustomEventDates';
const LS_CUSTOM_EVENT_PENDING='churchAppCustomEventDatesPending';
function loadCustomEventDatesLocal(){
  try{
    const raw=localStorage.getItem(LS_CUSTOM_EVENT_DATES);
    if(!raw) return;
    const obj=JSON.parse(raw);
    if(obj && typeof obj==='object' && !Array.isArray(obj)) customEventDates=obj;
  }catch(e){}
}
function persistCustomEventDatesLocal(){
  try{ localStorage.setItem(LS_CUSTOM_EVENT_DATES, JSON.stringify(customEventDates)); }catch(e){}
}
function isCustomEventDatesPending(){
  try{ return localStorage.getItem(LS_CUSTOM_EVENT_PENDING)==='1'; }catch(e){ return false; }
}
function setCustomEventDatesPending(v){
  try{ if(v) localStorage.setItem(LS_CUSTOM_EVENT_PENDING,'1'); else localStorage.removeItem(LS_CUSTOM_EVENT_PENDING); }catch(e){}
}
// 保存到本地 + 同步到云端。返回 true=云端成功，false=云端失败（本地已保存），null=没有启用云端
async function syncCustomEventDates(){
  persistCustomEventDatesLocal();
  if(!initSupabaseClient()) return null;
  try{
    await syncRemoteField('custom_event_dates', customEventDates);
    setCustomEventDatesPending(false);
    return true;
  }catch(e){
    console.error('同步特别聚会日期失败', e);
    setCustomEventDatesPending(true);
    if(isMissingRemoteColumnError(e,'custom_event_dates')){
      showToast('云端缺少 custom_event_dates 字段，请先在 Supabase 执行修复 SQL');
    }else{
      showToast('特别聚会已保存在本机，但云端同步失败，其他设备暂时看不到');
    }
    return false;
  }
}
// 启动时：上次同步失败留下的改动，管理员登录后自动补传
async function flushPendingCustomEventDates(){
  if(!isAdmin || !isCustomEventDatesPending()) return;
  const ok=await syncCustomEventDates();
  if(ok) showToast('☁️ 特别聚会日期已补传到云端');
}
// 添加一个特别聚会日期（管理员操作），成功后自动跳转过去查看
async function addCustomEventDate(){
  if(!isAdmin) return;
  const dateStr=(prompt('添加特别聚会日期（格式：YYYY-MM-DD，例如 2026-08-21）：','')||'').trim();
  if(!dateStr) return;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)){ showToast('日期格式不对，请填 YYYY-MM-DD'); return; }
  const d=new Date(dateStr+'T00:00:00');
  if(isNaN(d) || toKey(d)!==dateStr){ showToast('日期不存在，请检查后重新输入'); return; }
  if(d.getDay()===0){ showToast('这一天本来就是主日，不用重复添加'); return; }
  const label=(prompt('给这一天起个名字（比如：特别聚会、培灵会）：','特别聚会')||'').trim();
  if(!label) return;
  customEventDates[dateStr]=label;
  persistCustomEventDatesLocal();
  selectedSunday=d;
  render();
  showToast(`✅ 已添加「${label}」· ${d.getMonth()+1}月${d.getDate()}日`);
  await syncCustomEventDates();
}
// 删除一个特别聚会日期（管理员操作）
async function removeCustomEventDate(dateStr){
  if(!isAdmin) return;
  const label=customEventDates[dateStr]||'这个日期';
  if(!confirm(`确定要删除"${label}"吗？该日期已经排好的班/上传的诗歌等数据不会被删除，只是不再出现在日期导航里。`)) return;
  delete customEventDates[dateStr];
  persistCustomEventDatesLocal();
  // 如果删掉的正好是当前正在查看的日期，跳回最近的主日，避免停留在一个导航条里已经消失的日期上
  if(selectedSunday && toKey(selectedSunday)===dateStr) selectedSunday=getCurrentWeekSunday();
  render();
  showToast('已删除该特别聚会日期');
  await syncCustomEventDates();
}
// 日期的完整文字：主日 → "周日"，特别聚会 → "周五 · 培灵会"
function getDateWeekdayText(d){
  if(d.getDay()===0) return '周日';
  const zhWeek=['周日','周一','周二','周三','周四','周五','周六'];
  const custom=customEventDates[toKey(d)];
  return custom ? `${zhWeek[d.getDay()]} · ${custom}` : zhWeek[d.getDay()];
}
// 当月日期统计文字："4 个主日 + 2 个特别聚会"
function describeMonthDates(y,m){
  const n=getSundaysOfMonth(y,m).length, e=getExtraDatesOfMonth(y,m).length;
  return e ? `${n} 个主日 + ${e} 个特别聚会` : `${n} 个主日`;
}

// ── State ─────────────────────────────────────────────
let selectedSunday=null, pickerYear=new Date().getFullYear(), headerCollapsed=true, isAdmin=false, viewMode='list';
// 记住顶部卡片的收起 / 展开状态
const LS_HEADER_COLLAPSED='ws_header_collapsed';
try{ headerCollapsed = localStorage.getItem(LS_HEADER_COLLAPSED) !== '0'; }catch(e){}
document.getElementById('headerCard').classList.toggle('hc3',headerCollapsed);
document.getElementById('collapseLabel').textContent=headerCollapsed?'展开':'收起';
// 记住列表 / 卡片视图
const LS_VIEW_MODE='ws_view_mode';
try{ if(localStorage.getItem(LS_VIEW_MODE)==='card') viewMode='card'; }catch(e){}
document.getElementById('viewBtnList')?.classList.toggle('active', viewMode==='list');
document.getElementById('viewBtnCard')?.classList.toggle('active', viewMode==='card');

// ── View mode toggle ──────────────────────────────────
function setViewMode(mode){
  viewMode=mode;
  try{ localStorage.setItem(LS_VIEW_MODE, mode); }catch(e){}
  document.getElementById('viewBtnList').classList.toggle('active', mode==='list');
  document.getElementById('viewBtnCard').classList.toggle('active', mode==='card');
  renderNotice(toKey(selectedSunday)); // 服侍卡片样式随视图切换
  renderShifts(toKey(selectedSunday));
}

// ── Bible collapse ────────────────────────────────────
let bibleCollapsed = true;
let sermonNotesSaveTimer = null;
const APP_LOADER_MIN_MS = 400;
const APP_VERSE_MIN_MS = 4000; // 经文卡片最少显示时间
const appLoaderStartedAt = Date.now();

// ── 收起 / 展开：高度过渡 + 内容淡入 ──────────────────
function animateToggle(id, change, fixedTiming){
  const el=document.getElementById(id);
  if(!el || matchMedia('(prefers-reduced-motion: reduce)').matches){ change(); return; }
  const from=el.offsetHeight;                 // 动画中途再点，从当前高度接着走
  el._toggleAnim?.cancel();
  change();
  const to=el.offsetHeight;
  if(from===to) return;
  const timing=fixedTiming || {duration:Math.min(420,240+Math.abs(to-from)/4), easing:'cubic-bezier(.22,.8,.24,1)'};
  el._toggleAnim=el.animate([
    {height:from+'px', minHeight:0, overflow:'hidden'},
    {height:to+'px',   minHeight:0, overflow:'hidden'}
  ], timing);
  [...el.children].forEach(child=>{
    if(child.offsetHeight && !child.classList.contains('header-card-bg')) child.animate([{opacity:.25},{opacity:1}], timing);
  });
}
function toggleBible(){
  bibleCollapsed = !bibleCollapsed;
  animateToggle('bibleCard', updateBibleCollapseUI);
}
function hideAppLoader(){
  const loader = document.getElementById('appLoader');
  if(!loader || loader.classList.contains('hidden')) return;
  const elapsed = Date.now() - appLoaderStartedAt;
  const wait = Math.max(0, APP_LOADER_MIN_MS - elapsed);
  setTimeout(() => {
    loader.classList.add('hidden');
    document.body.classList.remove('app-loading');
  }, wait);
  setTimeout(() => {
    document.getElementById('appVerseCard')?.classList.add('hidden');
  }, Math.max(wait, APP_VERSE_MIN_MS - elapsed));
}
function updateBibleCollapseUI(){
  const card = document.getElementById('bibleCard');
  const btn = document.getElementById('bibleCollapseBtn');
  const txt = document.getElementById('bibleCollapseText');
  if(card) card.classList.toggle('collapsed', bibleCollapsed);
  if(btn) btn.classList.toggle('collapsed', bibleCollapsed);
  if(txt) txt.textContent = bibleCollapsed ? '展开' : '收起';
}

// ── Collapse ──────────────────────────────────────────
// ── 顶部卡片背景：从右上角泼墨铺开（图片本身不缩放）──
const SPLASH_TIMING={duration:500, easing:'cubic-bezier(.3,.6,.3,1)'};
function splashShape(w,h,scale){
  const reach=Math.hypot(w,h)*scale;
  const pts=[`${w+40}px -40px`];
  for(let i=0;i<=150;i++){
    const ang=(60+i)*Math.PI/180;
    // 几道甩开的水花（圆头）+ 起伏的毛边
    const spike=[[38,.3],[62,.22],[91,.34],[117,.2]].reduce((s,[c,v])=>s+v*Math.exp(-((i-c)**2)/14),0);
    const k=1.14+spike+.035*Math.sin(i*.73)+.025*Math.sin(i*1.9+1)+.018*Math.sin(i*4.1);
    pts.push(`${(w+Math.cos(ang)*reach*k).toFixed(1)}px ${(Math.sin(ang)*reach*k).toFixed(1)}px`);
  }
  return `polygon(${pts.join(',')})`;
}
function snapshotHeaderBg(bg){
  const s=getComputedStyle(bg), g=document.createElement('div');
  g.className='hcb-ghost'; g.setAttribute('aria-hidden','true');
  ['backgroundImage','backgroundSize','backgroundPosition','backgroundRepeat','opacity','maskImage','webkitMaskImage']
    .forEach(p=>{ g.style[p]=s[p]; });
  const veil=getComputedStyle(bg,'::after');
  g.style.setProperty('--veil', veil.display==='none' ? 'none' : veil.backgroundImage);
  g.style.width=bg.offsetWidth+'px'; g.style.height=bg.offsetHeight+'px';
  g.style.left=bg.offsetLeft+'px'; g.style.top=bg.offsetTop+'px';
  return g;
}
function toggleHeaderWithSplash(change){
  const card=document.getElementById('headerCard'), bg=document.getElementById('headerCardBg');
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  card.querySelectorAll('.hcb-ghost').forEach(g=>g.remove());
  bg.getAnimations().forEach(x=>x.cancel());
  const ghost=!still && card.classList.contains('has-bg') ? snapshotHeaderBg(bg) : null;
  animateToggle('headerCard', change, SPLASH_TIMING);
  if(!ghost) return;
  bg.after(ghost);
  const w=ghost.offsetWidth, h=ghost.offsetHeight;
  let run;
  if(!headerCollapsed){           // 展开：整图泼过来，原来的一角淡出
    bg.animate([{clipPath:splashShape(bg.offsetWidth,bg.offsetHeight,0)},{clipPath:splashShape(bg.offsetWidth,bg.offsetHeight,1)}], SPLASH_TIMING);
    run=ghost.animate([{opacity:ghost.style.opacity},{opacity:0}], {...SPLASH_TIMING, fill:'forwards'});
  }else{                          // 收起：整图退回右上角，柔和的一角淡入
    bg.animate([{opacity:0},{opacity:getComputedStyle(bg).opacity}], SPLASH_TIMING);
    run=ghost.animate([{clipPath:splashShape(w,h,1)},{clipPath:splashShape(w,h,0)}], {...SPLASH_TIMING, fill:'forwards'});
  }
  run.onfinish=()=>ghost.remove();
}
// 服侍卡片跟随顶部卡片变形：重绘后先回到旧样式，再过渡到新样式
function morphServiceCards(){
  const box=document.querySelector('#noticeSection .ws-cards');
  if(!box) return;
  box.classList.add('no-anim');
  box.classList.toggle('open', headerCollapsed);
  void box.offsetHeight;
  box.classList.remove('no-anim');
  box.classList.toggle('open', !headerCollapsed);
}
// ── 敬拜列表跟随顶部卡片：记录旧位置，重绘后平滑移到新位置 ──
const SL_PARTS='.sl-row, .sl-icon, .sl-role, .sl-num, .sl-names > span';
function measureShiftList(){
  const card=document.querySelector('#shiftList .sl-card');
  if(!card) return null;
  const base=card.getBoundingClientRect();
  return { height:base.height, items:[...card.querySelectorAll(SL_PARTS)].map(el=>{
    const r=el.getBoundingClientRect();
    return {x:r.left-base.left, y:r.top-base.top, h:r.height};
  })};
}
function morphShiftList(before){
  const card=document.querySelector('#shiftList .sl-card');
  if(!before || !card || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const after=measureShiftList(), els=[...card.querySelectorAll(SL_PARTS)];
  if(after.items.length!==before.items.length) return;
  const rows=new Map();           // 行自身的位移，子元素要扣掉
  card.animate([{height:before.height+'px',overflow:'hidden'},{height:after.height+'px',overflow:'hidden'}], SPLASH_TIMING);
  els.forEach((el,i)=>{
    const from=before.items[i], to=after.items[i];
    if(!from.h || !to.h) return;   // 合并卡片里隐藏的元素不做动画
    let dx=from.x-to.x, dy=from.y-to.y;
    if(el.classList.contains('sl-row')){
      rows.set(el,{dx,dy});
      el.animate([{transform:`translate(${dx}px,${dy}px)`,height:from.h+'px',overflow:'hidden'},
                  {transform:'none',height:to.h+'px',overflow:'hidden'}], SPLASH_TIMING);
      return;
    }
    const row=rows.get(el.closest('.sl-row'))||{dx:0,dy:0};
    el.animate([{transform:`translate(${dx-row.dx}px,${dy-row.dy}px)`},{transform:'none'}], SPLASH_TIMING);
  });
}
function toggleCollapse(){
  headerCollapsed=!headerCollapsed;
  try{ localStorage.setItem(LS_HEADER_COLLAPSED, headerCollapsed?'1':'0'); }catch(e){}
  const shiftBefore=measureShiftList();
  const myBefore=document.getElementById('myEntry')?.offsetHeight;
  toggleHeaderWithSplash(()=>{
    document.getElementById('headerCard').classList.toggle('hc3',headerCollapsed);
    document.getElementById('collapseLabel').textContent=headerCollapsed?'展开':'收起';
    render();
  });
  morphServiceCards();
  morphShiftList(shiftBefore);
  morphMyEntry(myBefore);
}

// ── Auth ──────────────────────────────────────────────
function openLogin(){ document.getElementById('loginUser').value=''; document.getElementById('loginPass').value=''; document.getElementById('loginError').classList.remove('show'); document.getElementById('loginOverlay').classList.add('open'); setTimeout(()=>document.getElementById('loginUser').focus(),300); }
function closeLogin(e){ if(!e||e.target===document.getElementById('loginOverlay')) document.getElementById('loginOverlay').classList.remove('open'); }
function doLogin(){
  const u=document.getElementById('loginUser').value.trim(), p=document.getElementById('loginPass').value;
  if(u==='admin'&&p==='church2026'){ isAdmin=true; document.getElementById('loginOverlay').classList.remove('open'); updateAdminUI(); render(); }
  else{ document.getElementById('loginError').classList.add('show'); document.getElementById('loginPass').value=''; document.getElementById('loginPass').focus(); }
}
function logout(){ isAdmin=false; closeAdminMenu(); updateAdminUI(); render(); }
function toggleAdminMenu(e){
  if(e) e.stopPropagation();
  document.getElementById('adminMenu').classList.toggle('open');
}
function closeAdminMenu(){
  const menu=document.getElementById('adminMenu');
  if(menu) menu.classList.remove('open');
}
document.addEventListener('click', (e)=>{
  const menu=document.getElementById('adminMenu');
  if(menu && menu.classList.contains('open') && !e.target.closest('.admin-menu-wrap')) closeAdminMenu();
});
function updateAdminUI(){
  document.getElementById('adminBar').classList.toggle('show',isAdmin);
  const tb=document.getElementById('topbarAdminBadge'); if(tb) tb.style.display=isAdmin?'flex':'none';
  const gb=document.getElementById('topbarGuestBadge'); if(gb) gb.style.display=isAdmin?'none':'flex';
  updateSchedFab();
  document.querySelectorAll('.upload-song-btn').forEach(el=>el.classList.toggle('show',isAdmin));
  if (songLibDetailCurrent) renderSongLibLrc();
  document.querySelectorAll('.sermon-edit-btn').forEach(el=>el.classList.toggle('show',isAdmin));
  updateLeaveBadge();
  updateSongLibImportHint();
}

// ── 新增排班悬浮按钮 ──────────────────────────────────
function updateSchedFab(){
  const fab=document.getElementById('schedFab'); if(!fab) return;
  const show=isAdmin && settings.scheduleFab!==false;
  fab.classList.toggle('show', show);
}
function setScheduleFabEnabled(on){ settings.scheduleFab=on; saveSettings(); updateSchedFab(); }
// ── 个人本月排班页 ───────────────────────────────────
let ppName='', ppYear=0, ppMonth=0;
function getPersonDuties(name, year, month){
  const list=[];
  getAllScheduleDatesOfMonth(year, month).forEach(date=>{
    const key=toKey(date), n=getNoticeForKey(key);
    [['主理',n.leader,'ti-microphone-2','#C2603C'],['证道',n.sermon,'ti-book','#2F75C0'],['祷告',n.prayer,'ti-pray','#578C2E']]
      .forEach(([role,who,icon,color])=>{ if(who===name) list.push({date,role,icon,color,leave:false}); });
    (scheduleData[key]||[]).forEach(s=>{
      if(!s.persons || !s.persons.includes(name)) return;
      list.push({date, role:s.role, icon:(roleColors[s.role]||{}).icon||'ti-user', color:MONTH_ROLE_COLORS[s.role]||'#5C6577',
        leave:Array.isArray(s.leavePersons) && s.leavePersons.includes(name)});
    });
  });
  return list;
}
function renderPersonPage(){
  if(!ppName){ document.getElementById('personBody').innerHTML='<div class="me-empty"><i class="ti ti-user-search"></i>请选择人名</div>'; return; }
  const today=toKey(new Date());
  const list=getPersonDuties(ppName, ppYear, ppMonth), valid=list.filter(x=>!x.leave);
  const done=valid.filter(x=>toKey(x.date)<today).length;
  const counts={}; valid.forEach(x=>counts[x.role]=(counts[x.role]||0)+1);
  const summary=Object.entries(counts).map(([r,c])=>`${r} ${c} 次`).join(' · ')||'本月暂无服侍';
  const month=`${ppYear}年${ppMonth+1}月`;
  const rows=list.map(x=>{
    const key=toKey(x.date), isToday=key===today;
    const state=x.leave ? '<em class="pp-leave">已请假</em>'
      : isToday ? '<em class="pp-today">今天</em>'
      : key<today ? '<i class="ti ti-check pp-tick" aria-label="已完成"></i>' : '<em class="pp-next">待服侍</em>';
    return `<div class="pp-row${isToday?' today':''}">
      <div class="pp-day"><b>${x.date.getDate()}</b><span>${x.date.getDay()===0?'主日':getDateWeekdayText(x.date)}</span></div>
      <div class="pp-axis"></div>
      <div class="pp-box"><i class="ti ${x.icon}" style="color:${x.color};background:${x.color}1A"></i>
        <div><b>${escapeHtml(x.role)}</b><span>${x.date.getDay()===0?'主日崇拜':'特别聚会'}</span></div>${state}</div>
    </div>`;
  }).join('');
  document.getElementById('personBody').innerHTML=`
    <div class="pp-card">
      <div class="pp-who"><span class="pp-avatar">${escapeHtml(ppName.slice(0,1))}</span><div><b>${escapeHtml(ppName)}</b><span>${escapeHtml(summary)}</span></div></div>
      <div class="pp-month">
        <button type="button" onclick="shiftPersonMonth(-1)" aria-label="上个月"><i class="ti ti-chevron-left"></i></button>
        <b>${month}</b>
        <button type="button" onclick="shiftPersonMonth(1)" aria-label="下个月"><i class="ti ti-chevron-right"></i></button>
      </div>
      <div class="pp-bar"><i style="width:${valid.length?Math.round(done/valid.length*100):0}%"></i></div>
      <div class="pp-count"><span>本月服侍 ${valid.length} 次</span><span>已完成 ${done} 次</span></div>
    </div>
    ${rows || '<div class="me-empty"><i class="ti ti-calendar-off"></i>本月暂无服侍</div>'}`;
}
function openPersonPage(name){
  ppName=name; ppYear=selectedSunday.getFullYear(); ppMonth=selectedSunday.getMonth();
  closePersonPicker();
  renderPersonPage(); renderPersonChips();
  const page=document.getElementById('personPage'); page.classList.add('open'); page.scrollTop=0;
  if(!history.state?.personPage) history.pushState({personPage:true},'');
}
function closePersonPage(){
  document.getElementById('personPage').classList.remove('open');
  if(history.state?.personPage) history.back();
}
function shiftPersonMonth(delta){
  const d=new Date(ppYear, ppMonth+delta, 1); ppYear=d.getFullYear(); ppMonth=d.getMonth(); renderPersonPage(); renderPersonChips();
}

// ── 我的排班入口 + 快速切换人名 ─────────────────────────
const LS_MY_NAME='churchMyScheduleName';
const PN_DEFAULT_COUNT=6;
let pickingMyName=false;
function getMyName(){ try{ return canonName(localStorage.getItem(LS_MY_NAME)); }catch(e){ return ''; } }
function setMyName(name){
  try{ localStorage.setItem(LS_MY_NAME,name); }catch(e){}
  renderMyEntry(); renderPersonChips();
  showToast(`已设「${name}」为我的名字`);
}
function getMonthPeople(year,month){
  const names=[];
  getAllScheduleDatesOfMonth(year,month).forEach(date=>{
    const key=toKey(date), n=getNoticeForKey(key);
    (scheduleData[key]||[]).forEach(s=>names.push(...(s.persons||[])));
    names.push(n.leader,n.sermon,n.prayer);
  });
  return uniqPeople(names).filter(n=>n!=='（待上传）');
}
function getAllPeople(){
  return uniqPeople([...getMonthPeople(ppYear,ppMonth), ...ROLES.flatMap(r=>getRolePeople(r))]);
}
function renderPersonChips(){
  const box=document.getElementById('personChips'); if(!box) return;
  const me=getMyName();
  const names=uniqPeople([me, ...getMonthPeople(ppYear,ppMonth)]);
  if(ppName && !names.includes(ppName)) names.splice(me?1:0,0,ppName);
  box.innerHTML=names.map(n=>`<button type="button" class="pn-chip${n===ppName?' active':''}" data-name="${escapeHtml(n)}">${escapeHtml(n)}${n===me?'<small>我</small>':''}</button>`).join('');
  box.querySelectorAll('button').forEach(b=>b.onclick=()=>switchPerson(b.dataset.name));
  // 把当前人名滚到中间
  const cur=box.querySelector('.active');
  if(cur) box.scrollLeft=cur.offsetLeft-(box.clientWidth-cur.offsetWidth)/2;
}
function switchPerson(name){
  ppName=name; renderPersonPage(); renderPersonChips();
  document.getElementById('personPage').scrollTop=0;
}
function loadPersonPinyin(){
  if(window.pinyinPro || document.getElementById('pinyinLib')) return;
  const s=document.createElement('script');
  s.id='pinyinLib'; s.src=PINYIN_LIB_URL;
  s.onload=()=>{ if(document.getElementById('personPicker').classList.contains('open')) renderPersonPickerList(); };
  s.onerror=()=>s.remove();
  document.head.appendChild(s);
}
function openPersonPicker(forMe=false){
  pickingMyName=forMe;
  document.getElementById('pnTitle').textContent=forMe?'选择你的名字':'切换人名';
  document.getElementById('pnSearch').value='';
  renderPersonPickerList();
  document.getElementById('personPicker').classList.add('open');
  loadPersonPinyin();
}
function closePersonPicker(){ document.getElementById('personPicker').classList.remove('open'); }
function renderPersonPickerList(){
  const kw=document.getElementById('pnSearch').value.trim().toLowerCase().replace(/\s+/g,'');
  const list=document.getElementById('pnList'), me=getMyName();
  // 人名很多：不搜索时只显示本月有服侍的前几个，其余靠搜索
  const all=getAllPeople();
  const names=kw
    ? all.filter(n=>n.toLowerCase().includes(kw) || !!window.pinyinPro?.match(n,kw))
    : uniqPeople([pickingMyName?'':ppName, ...all]).slice(0,PN_DEFAULT_COUNT);
  const more=!kw && all.length>names.length
    ? `<div class="pn-more">没看到？在上面搜索全部 ${all.length} 人</div>` : '';
  const setBtn=!pickingMyName && ppName && ppName!==me
    ? `<button type="button" class="pn-setme" id="pnSetMe"><i class="ti ti-user-check"></i>把「${escapeHtml(ppName)}」设为我</button>` : '';
  list.innerHTML=(names.map(n=>`<button type="button" class="pn-name${n===ppName&&!pickingMyName?' active':''}" data-name="${escapeHtml(n)}">${escapeHtml(n)}</button>`).join('')
    || '<div class="pn-empty">没有找到这个名字</div>') + more + setBtn;
  list.querySelectorAll('.pn-name').forEach(b=>b.onclick=()=>{
    const name=b.dataset.name;
    if(pickingMyName){ closePersonPicker(); setMyName(name); switchPerson(name); }
    else { closePersonPicker(); switchPerson(name); }
  });
  const sm=document.getElementById('pnSetMe');
  if(sm) sm.onclick=()=>{ setMyName(ppName); closePersonPicker(); };
}
function openMySchedule(){
  const me=getMyName();
  if(me){ openPersonPage(me); return; }
  openPersonPage('');
  openPersonPicker(true);
}
// 首页入口卡片：显示我下一次的服侍
function setMyEntryEnabled(on){ settings.myEntry=on; saveSettings(); renderMyEntry(); }
function renderMyEntry(){
  const box=document.getElementById('myEntry'); if(!box) return;
  const show=settings.myEntry!==false;
  box.style.display=show?'':'none';
  if(!show) return;
  const me=getMyName();
  const today=toKey(new Date()), now=new Date();
  let next=null;
  for(let i=0;me && i<3 && !next;i++){
    const m=new Date(now.getFullYear(),now.getMonth()+i,1);
    const list=getPersonDuties(me,m.getFullYear(),m.getMonth()).filter(x=>!x.leave && toKey(x.date)>=today);
    if(list.length){
      const key=toKey(list[0].date);
      next={date:list[0].date, roles:list.filter(x=>toKey(x.date)===key).map(x=>x.role)};
    }
  }
  const open=!headerCollapsed, arrow='<i class="ti ti-chevron-right"></i>';
  const av=`<span class="my-entry-av">${me?escapeHtml(me.slice(0,1)):'<i class="ti ti-user"></i>'}</span>`;
  const text=(title,sub)=>`<span class="my-entry-text"><b>${title}</b><small>${sub}</small></span>`;
  box.className='my-entry'+(open?' open':'')+(!open?' slim':'');
  if(!me){
    box.innerHTML=av+(open ? text('我的排班','点这里选择你的名字，查看个人排班')
      : '<span class="my-entry-text"><b>我的排班</b><span class="my-entry-none">点击选择名字</span></span>')+arrow;
    return;
  }
  const name=escapeHtml(me);
  if(!next){
    box.innerHTML=open
      ? `<span class="my-entry-cal empty"><em>暂无</em><strong>—</strong></span>`+text(`${name}的排班`,'近期暂无服侍安排')+arrow
      : av+`<span class="my-entry-text"><b>${name}</b><span class="my-entry-none">近期暂无服侍</span></span>`+arrow;
    return;
  }
  const d=next.date, roles=escapeHtml(next.roles.join('、'));
  const days=Math.round((new Date(toKey(d)+'T00:00:00')-new Date(today+'T00:00:00'))/86400000);
  const left=days===0?'就是今天':`还有 ${days} 天`;
  box.innerHTML=open
    ? `<span class="my-entry-cal"><em>${d.getMonth()+1}月</em><strong>${d.getDate()}</strong></span>`
      +text(`${name} · ${roles}`,`周${'日一二三四五六'[d.getDay()]} · ${left}`)+arrow
    : av+`<span class="my-entry-text"><b>${name}</b><span class="my-entry-none">${d.getMonth()+1}月${d.getDate()}日 · ${roles}</span></span><span class="my-entry-days">${left}</span>`;
}
// 跟随顶部卡片切换样式：高度平滑过渡，新内容滑入
function morphMyEntry(fromHeight){
  const box=document.getElementById('myEntry');
  if(!box) return;
  renderMyEntry();
  if(!fromHeight || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  box.animate([{height:fromHeight+'px',minHeight:0,overflow:'hidden'},{height:box.offsetHeight+'px',minHeight:0,overflow:'hidden'}], SPLASH_TIMING);
  [...box.children].forEach((el,i)=>el.animate(
    [{opacity:0,transform:i?'translateX(12px)':'scale(.7)'},{opacity:1,transform:'none'}], SPLASH_TIMING));
}
// 右上角分享按钮：把当前人名、当前月份的排班导出成图片
function exportPersonPage(){
  if(!ppName){ openPersonPicker(true); return; }
  doExportPerson(ppName, ppYear, ppMonth);
  showToast('已导出排班图片');
}
window.addEventListener('popstate',()=>{ if(!history.state?.personPage){ closePersonPicker(); document.getElementById('personPage').classList.remove('open'); } });
// 点首页的人名进入个人页（捕获阶段拦截，避免同时触发整行的编辑）
document.addEventListener('click',e=>{
  const el=e.target.closest('.sl-names > :not(.sl-dot), .cvi-chip, .ws-card:not(.pending) b');
  if(!el) return;
  const name=(el.querySelector('s') || el.childNodes[0])?.textContent.trim();
  if(!name) return;
  e.stopPropagation(); e.preventDefault();
  openPersonPage(name);
},true);

// ── Month picker ──────────────────────────────────────
function openMonthPicker(){ pickerYear=(selectedSunday||new Date()).getFullYear(); renderPickerGrid(); document.getElementById('monthPickerOverlay').classList.add('open'); }
function closeMonthPicker(e){ document.getElementById('monthPickerOverlay').classList.remove('open'); }
function shiftYear(d){ pickerYear+=d; renderPickerGrid(); }
function renderPickerGrid(){
  document.getElementById('pickerYear').textContent=pickerYear+'年';
  const cy=selectedSunday?selectedSunday.getFullYear():-1, cm=selectedSunday?selectedSunday.getMonth():-1;
  document.getElementById('monthGrid').innerHTML=['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月'].map((l,i)=>{
    const a=pickerYear===cy&&i===cm, h=monthHasData(pickerYear,i);
    return `<div class="month-cell ${a?'active':''} ${h?'has-data':'no-data'}" onclick="pickMonth(${pickerYear},${i})">${l}</div>`;
  }).join('');
}
function pickMonth(y,m){ closeMonthPicker(); const s=getSundaysOfMonth(y,m); selectedSunday=s.length?s[0]:new Date(y,m,1); render(); }
function shiftMonth(d){ const n=new Date(selectedSunday.getFullYear(),selectedSunday.getMonth()+d,1); const s=getSundaysOfMonth(n.getFullYear(),n.getMonth()); selectedSunday=s.length?s[0]:n; render(); }

// ── Notice ────────────────────────────────────────────
// 视图切换/月排班/导出按钮放在「服侍」标题行；该板块隐藏时退回原位置，避免按钮消失
let scheduleActionsEl=null;
function placeScheduleActions(){
  scheduleActionsEl = scheduleActionsEl || document.getElementById('scheduleActions');
  const sec=document.getElementById('noticeSection'), home=document.querySelector('.schedule-head');
  if(!scheduleActionsEl || !sec || !home) return;
  const slot=sec.querySelector('.ws-head');
  const target=(slot && getComputedStyle(sec).display!=='none') ? slot : home;
  if(scheduleActionsEl.parentNode!==target) target.appendChild(scheduleActionsEl);
}
window.addEventListener('resize', placeScheduleActions);
function renderNotice(key){
  const sec=document.getElementById('noticeSection');
  const d=selectedSunday, dateStr=`${d.getMonth()+1}月${d.getDate()}日（${getDateNavLabel(d)}）`;
  const data=getNoticeForKey(key);
  const cur=getCurrentWeekSunday();
  const title=getRelativeWeekSectionTitle(weekEditorDate(key),'服侍');
  const card=(label,value,icon,tone)=>`
    <button type="button" class="ws-card ${tone}${!value||value==='（待上传）'?' pending':''}" onclick="${tone==='sermon'?`openSermonDetail('${key}')`:`openNoticeDetail('${key}','${dateStr}')`}">
      <i class="ti ${icon}"></i>
      <b>${escapeHtml(value==='（待上传）'?'待定':(value||'待定'))}</b>
      <span>${label}</span>
    </button>`;
  scheduleActionsEl = scheduleActionsEl || document.getElementById('scheduleActions'); // 重绘前先留住按钮
  sec.innerHTML=`
    <div class="ws-head"><div class="ws-title"><div class="schedule-section-label">${title}</div><small class="ws-sub">${d.getMonth()+1}月${d.getDate()}日 ${getDateNavLabel(d)}</small></div></div>
    <div class="ws-cards ${viewMode==='card'||!headerCollapsed?'v-card':'v-list'}${headerCollapsed?'':' open'}">
      ${card('主理',data.leader,'ti-microphone-2','leader')}
      ${card('证道',data.sermon,'ti-book','sermon')}
      ${card('祷告',data.prayer,'ti-pray','prayer')}
    </div>`;
  placeScheduleActions();
}
const LS_WEEKLY_NOTICE_SHOWN='churchWeeklyNoticeShown';
// 每天第一次进入网站时，居中弹出本周通知
function maybeShowWeeklyNotice(){
  if(location.search) return; // 通过分享链接打开时不打扰
  try {
    if(localStorage.getItem(LS_WEEKLY_NOTICE_SHOWN)===todayDateKey()) return;
    localStorage.setItem(LS_WEEKLY_NOTICE_SHOWN,todayDateKey());
  } catch(e) {}
  const d=getCurrentWeekSunday();
  openNoticeDetail(toKey(d),`${d.getMonth()+1}月${d.getDate()}日（${getDateNavLabel(d)}）`);
}
function openNoticeDetail(key,dateStr){
  const data=getNoticeForKey(key);
  document.getElementById('noticeDetailTitle').textContent=`本周通知 · ${dateStr}`;
  document.getElementById('noticeDetailBody').innerHTML=`
    <div class="notice-detail-row">
      <div class="nd-icon" style="background:#FAECE7"><i class="ti ti-microphone-2" style="color:#993C1D"></i></div>
      <div><div class="nd-label">主理</div><div class="nd-value">${escapeHtml(data.leader)}</div></div>
    </div>
    <div class="notice-detail-row">
      <div class="nd-icon" style="background:#B5D4F4"><i class="ti ti-book" style="color:#185FA5"></i></div>
      <div><div class="nd-label">证道</div><div class="nd-value">${escapeHtml(data.sermon)}</div></div>
    </div>
    <div class="notice-detail-row">
      <div class="nd-icon" style="background:#C0DD97"><i class="ti ti-pray" style="color:#3B6D11"></i></div>
      <div><div class="nd-label">祷告</div><div class="nd-value">${escapeHtml(data.prayer)}</div></div>
    </div>`;
  document.getElementById('noticeDetailOverlay').classList.add('open');
}

// ── Songs ─────────────────────────────────────────────
let uploadEditKey=null, uploadDraft=[];
let lightboxSongs=[], lightboxIndex=0;

function renderSongs(key){
  const sec=document.getElementById('songSection');
  const songs=songData[key]||[];
  const songTitle=getRelativeWeekSectionTitle(selectedSunday,'诗歌');
  const uploadBtn=`<button class="song-compact-icon-btn ${isAdmin?'show':''}" onclick="openUploadSong('${key}')" title="上传诗歌"><i class="ti ti-upload"></i></button>`;
  const header=`<div class="section-title-row">
      <div class="sermon-section-head-left">
        <div class="song-section-icon"><i class="ti ti-music"></i></div>
        <span class="section-ttl">${songTitle}</span>
      </div>
      ${uploadBtn}
    </div>`;
  const viewAllLink='';
  if(!songs.length){
    sec.innerHTML=`<div class="song-compact-card">
      ${header}
      <div class="song-empty" style="margin-bottom:0"><i class="ti ti-music-off"></i>${songTitle}暂无上传</div>
      ${viewAllLink}
    </div>`;
    return;
  }
  const rows=songs.map((s,i)=>{
    return `<div class="song-compact-row">
      <div class="song-compact-num">${i+1}</div>
      <div class="song-compact-title" title="${escapeHtml(s.title)}" onclick="${s.src?`openLightbox('${key}',${i})`:''}">${escapeHtml(s.title)}</div>
      <div class="song-compact-actions">
        <button class="song-compact-btn ghost" onclick="downloadSongDirect('${key}',${i})" ${s.src?'':'disabled'}><i class="ti ti-download"></i><span>下载</span></button>
      </div>
    </div>`;
  }).join('');
  sec.innerHTML=`<div class="song-compact-card">
    ${header}
    <div class="song-compact-list">${rows}</div>
    ${viewAllLink}
  </div>`;
}

function openLightbox(key, index){
  const songs=(songData[key]||[]).filter(s=>s.src);
  // map index from full list to filtered list with src
  const fullList=songData[key]||[];
  const filteredIdx=songs.findIndex(s=>s===fullList[index]);
  openLightboxWithList(songs, filteredIdx>=0?filteredIdx:0);
}
// 通用底层方法：传入任意 {title, src} 数组与起始索引即可打开大图查看器，
// 供"本周诗歌"、"歌单库搜索结果"等不同来源复用同一套放大/翻页/下载体验
function openLightboxWithList(list, index){
  lightboxSongs=(list||[]).filter(s=>s && s.src);
  lightboxIndex=Math.max(0, Math.min(index||0, lightboxSongs.length-1));
  showLightboxImage();
  document.getElementById('lightbox').classList.add('open');
  document.addEventListener('keydown', onLightboxKeydown);
}
function showLightboxImage(){
  const s=lightboxSongs[lightboxIndex];
  if(!s) return;
  document.getElementById('lightboxImg').src=s.src;
  document.getElementById('lightboxTitle').textContent=s.title;
  const total=lightboxSongs.length;
  document.getElementById('lightboxCounter').textContent=total>1?`${lightboxIndex+1} / ${total}`:'';
  document.getElementById('lightboxPrev').style.display=total>1?'flex':'none';
  document.getElementById('lightboxNext').style.display=total>1?'flex':'none';
  document.getElementById('lightboxPrev').disabled=lightboxIndex<=0;
  document.getElementById('lightboxNext').disabled=lightboxIndex>=total-1;
}
function stepLightbox(delta){
  const newIdx=lightboxIndex+delta;
  if(newIdx<0||newIdx>=lightboxSongs.length) return;
  lightboxIndex=newIdx;
  showLightboxImage();
}
function onLightboxKeydown(e){
  if(e.key==='ArrowLeft') stepLightbox(-1);
  else if(e.key==='ArrowRight') stepLightbox(1);
  else if(e.key==='Escape') closeLightbox();
}
function closeLightbox(){
  document.getElementById('lightbox').classList.remove('open');
  document.removeEventListener('keydown', onLightboxKeydown);
}
// 下载当前 lightbox 显示的图片
async function downloadLightboxImage(){
  const s=lightboxSongs[lightboxIndex];
  if(!s || !s.src) return;
  await downloadImageFile(s.src, s.title);
}
// 供"本周诗歌"列表的下载按钮直接使用，无需先打开大图查看器
async function downloadSongDirect(key, index){
  const s=(songData[key]||[])[index];
  if(!s || !s.src) return;
  await downloadImageFile(s.src, s.title);
}
// 通用图片下载方法
async function downloadImageFile(src, title){
  const safeName=(title||'诗歌图片').replace(/[\\/:*?"<>|]/g,'_');
  try{
    if(src.startsWith('data:')){
      // 本地 base64 图片：直接触发下载
      const a=document.createElement('a');
      a.href=src;
      a.download=safeName;
      document.body.appendChild(a); a.click(); a.remove();
      return;
    }
    // 远程图片：fetch 成 blob 后下载，避免点击直接跳转到图片新标签页
    const resp=await fetch(src, {mode:'cors'});
    if(!resp.ok) throw new Error('fetch failed');
    const blob=await resp.blob();
    const ext=(blob.type && blob.type.split('/')[1]) ? '.'+blob.type.split('/')[1].replace('jpeg','jpg') : '';
    const blobUrl=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=blobUrl;
    a.download=safeName.match(/\.[a-zA-Z0-9]+$/)?safeName:(safeName+ext);
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(blobUrl), 4000);
  }catch(err){
    // 跨域等原因 fetch 失败时，退而求其次在新标签页打开，用户可手动长按/右键保存
    console.error('下载图片失败，改为新标签页打开', err);
    window.open(src, '_blank');
    showToast('该图片暂不支持直接下载，已为您在新标签页打开，请长按或右键保存');
  }
}

// Swipe support for lightbox
(function(){
  let touchStartX=0, touchStartY=0;
  document.addEventListener('touchstart', e=>{
    const lb=document.getElementById('lightbox');
    if(!lb||!lb.classList.contains('open')) return;
    touchStartX=e.touches[0].clientX;
    touchStartY=e.touches[0].clientY;
  }, {passive:true});
  document.addEventListener('touchend', e=>{
    const lb=document.getElementById('lightbox');
    if(!lb||!lb.classList.contains('open')) return;
    const dx=e.changedTouches[0].clientX-touchStartX;
    const dy=e.changedTouches[0].clientY-touchStartY;
    if(Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy)){
      if(dx>0) stepLightbox(-1); else stepLightbox(1);
    }
  }, {passive:true});
})();

// Upload songs
function openUploadSong(key){
  uploadEditKey=key;
  uploadDraft=JSON.parse(JSON.stringify(songData[key]||[]));
  const d=new Date(key+'T00:00:00'), lbl=`${d.getMonth()+1}月${d.getDate()}日（周日）`;
  document.getElementById('uploadSongSub').textContent=lbl;
  document.getElementById('newSongName').value='';
  document.getElementById('newSongUrl').value='';
  document.getElementById('localFileInput').value='';
  document.getElementById('uploadLibPickSearch').value='';
  pendingLocalSrc='';
  setUploadSourceTab('new');
  renderUploadList();
  document.getElementById('uploadSongOverlay').classList.add('open');
}
function closeUploadSong(e){ if(!e||e.target===document.getElementById('uploadSongOverlay')) document.getElementById('uploadSongOverlay').classList.remove('open'); }
function renderUploadList(){
  const list=document.getElementById('uploadSongList');
  if(!uploadDraft.length){ list.innerHTML='<div style="color:#bbb;font-size:13px;text-align:center;padding:8px 0">暂无诗歌</div>'; return; }
  list.innerHTML=uploadDraft.map((s,i)=>`
    <div class="upload-song-row">
      <div class="upload-song-thumb">${s.src?`<img src="${s.src}" alt="${escapeHtml(s.title||'歌曲封面')}">`:'<i class="ti ti-photo"></i>'}</div>
      <span class="upload-song-name">${s.title}</span>
      <button class="remove-song-btn" onclick="removeSongDraft(${i})"><i class="ti ti-trash"></i></button>
    </div>`).join('');
}
function removeSongDraft(i){ uploadDraft.splice(i,1); renderUploadList(); }
let pendingLocalSrc='';
function handleLocalFile(e){
  const file=e.target.files[0]; if(!file) return;
  const reader=new FileReader();
  reader.onload=ev=>{ pendingLocalSrc=ev.target.result; };
  reader.readAsDataURL(file);
}
function addSongEntry(){
  const name=document.getElementById('newSongName').value.trim();
  if(!name){ alert('请输入诗歌名称'); return; }
  if(uploadDraft.some(s=>s.title===name)){ alert('本周诗歌列表中已经有同名诗歌了'); return; }
  const urlInput=document.getElementById('newSongUrl').value.trim();
  const src=pendingLocalSrc||urlInput||'';
  uploadDraft.push({title:name, src});
  ensureSongInLibrary(name, src); // 新建的诗歌自动归档进歌单库，供以后复用
  pendingLocalSrc='';
  document.getElementById('newSongName').value='';
  document.getElementById('newSongUrl').value='';
  document.getElementById('localFileInput').value='';
  renderUploadList();
}
function setUploadSourceTab(tab){
  document.getElementById('uploadTabNew').classList.toggle('active', tab==='new');
  document.getElementById('uploadTabLib').classList.toggle('active', tab==='lib');
  document.getElementById('uploadNewPanel').style.display = tab==='new' ? '' : 'none';
  document.getElementById('uploadLibPanel').style.display = tab==='lib' ? '' : 'none';
  if (tab==='lib') renderUploadLibPickList();
}
function renderUploadLibPickList(){
  const kw = document.getElementById('uploadLibPickSearch').value.trim().toLowerCase();
  const totalEl = document.getElementById('uploadLibTotalCount');
  if (totalEl) totalEl.textContent = songLibrary.length;
  const list = songLibrary
    .slice()
    .sort((a,b)=> new Date(b.createdAt) - new Date(a.createdAt))
    .filter(s => !kw || s.title.toLowerCase().includes(kw));
  const wrap = document.getElementById('uploadLibPickList');
  if (!songLibrary.length) {
    wrap.innerHTML = `<div class="upload-lib-pick-empty">歌单库还是空的，先在"新建诗歌"里添加几首吧</div>`;
    return;
  }
  if (!list.length) {
    wrap.innerHTML = `<div class="upload-lib-pick-empty">没有找到匹配的诗歌</div>`;
    return;
  }
  wrap.innerHTML = list.map(s => {
    const already = uploadDraft.some(d => d.title === s.title);
    const firstSrc = s.keys[0]?.src || '';
    const thumb = firstSrc ? `<img src="${firstSrc}" alt="${escapeHtml(s.title||'歌曲封面')}">` : `<i class="ti ti-photo"></i>`;
    return `<div class="upload-lib-pick-row${already?' already-added':''}" onclick="${already?'':`pickSongFromLibrary('${s.id}')`}">
      <div class="upload-lib-pick-thumb">${thumb}</div>
      <span class="upload-lib-pick-name">${escapeHtml(s.title)}</span>
      <span class="upload-lib-pick-add">${already?'已添加':'+ 添加'}</span>
    </div>`;
  }).join('');
}
function pickSongFromLibrary(id){
  const s = songLibrary.find(x => x.id === id);
  if (!s) return;
  if (uploadDraft.some(d => d.title === s.title)) return;
  uploadDraft.push({title: s.title, src: s.keys[0]?.src || ''});
  renderUploadList();
  renderUploadLibPickList();
}
function saveUploadedSongs(){
  songData[uploadEditKey]=JSON.parse(JSON.stringify(uploadDraft));
  document.getElementById('uploadSongOverlay').classList.remove('open');
  persistSongLibrary();
  render();
}

// ── Song library (歌单库) ──────────────────────────────
let songLibSearchKeyword = '';
let songLibCategoryFilter = '';
let songLibSongbookFilter = '';
let songLibTab = 'all'; // 'all' | 'favorite' | 'recent'
function openSongLibrary(){
  document.getElementById('songLibSearchInput').value = '';
  songLibSearchKeyword = '';
  songLibCategoryFilter = '';
  songLibSongbookFilter = '';
  songLibTab = 'all';
  songLibSearchOpen = false;
  document.getElementById('songLibSearchWrap')?.classList.remove('open');
  document.getElementById('songLibSearchToggleBtn')?.classList.remove('active');
  document.getElementById('songLibSearchClear').classList.remove('visible');
  renderSongLibTabs();
  renderSongLibFilterBar();
  renderSongLibraryGrid();
  updateSongLibImportHint();
  document.getElementById('songLibraryOverlay').classList.add('open');
}
function renderSongLibTabs(){
  const wrap = document.getElementById('songLibTabs');
  if (!wrap) return;
  const tabs = [
    { id: 'all', label: '全部' },
    { id: 'favorite', label: '我的收藏' },
    { id: 'recent', label: '最近使用' },
  ];
  wrap.innerHTML = tabs.map(t =>
    `<button class="song-lib-tab${songLibTab === t.id ? ' active' : ''}" onclick="setSongLibTab('${t.id}')">${t.label}</button>`
  ).join('');
}
function setSongLibTab(tab){
  songLibTab = tab;
  renderSongLibTabs();
  renderSongLibraryGrid();
}
// 扫描 songData 中所有周次，按标题去重，找出尚未收录进 songLibrary 的历史诗歌
// 同名歌曲优先采用带图片链接的版本，便于一键导入时图片不缺失
function getUnimportedHistoricalSongs(){
  const byTitle = new Map();
  Object.keys(songData).forEach(key => {
    (songData[key] || []).forEach(s => {
      const title = (s?.title || '').trim();
      if (!title) return;
      const existing = byTitle.get(title);
      if (!existing || (!existing.src && s.src)) byTitle.set(title, { title, src: s.src || '' });
    });
  });
  const libTitles = new Set(songLibrary.map(s => s.title));
  return Array.from(byTitle.values()).filter(s => !libTitles.has(s.title));
}
function updateSongLibImportHint(){
  const hint = document.getElementById('songLibImportHint');
  if (!hint) return;
  if (!isAdmin) { hint.classList.remove('show'); return; }
  const pending = getUnimportedHistoricalSongs();
  document.getElementById('songLibImportCount').textContent = pending.length;
  hint.classList.toggle('show', pending.length > 0);
}
async function importHistoricalSongs(){
  const hint = document.getElementById('songLibImportHint');
  const pending = getUnimportedHistoricalSongs();
  if (!pending.length) return;
  hint.classList.add('importing');
  pending.forEach(s => ensureSongInLibrary(s.title, s.src));
  persistSongLibrary();
  updateSongLibImportHint();
  renderSongLibraryGrid();
  hint.classList.remove('importing');
  showToast(`✅ 已导入 ${pending.length} 首历史诗歌到歌单库`);
  await syncSongLibraryToRemote('☁️ 歌单库已同步到云端');
}

// 浏览器里触发文件下载的小工具：优先 fetch 成 blob 再下载（能拿到正确的文件名和跨域图片），
// fetch 失败（比如图片源不支持 CORS）就退化成直接新开页面，至少能让用户手动保存
async function triggerFileDownload(url, filename) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('fetch failed: ' + res.status);
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
    return true;
  } catch (e) {
    console.error('下载失败，改为新窗口打开', e);
    window.open(url, '_blank');
    return false;
  }
}
function downloadTextFile(text, filename) {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
}
// 文件名不能带 / \ : * ? " < > | 这些字符，简单替换成下划线
function sanitizeFileName(str) {
  return String(str || '').replace(/[\/\\:*?"<>|]/g, '_').trim() || '未命名';
}

// ── Song library: add new song (open to everyone) ─────
let songLibAddPendingSrc = '';
function openSongLibAdd(){
  document.getElementById('songLibAddName').value = '';
  document.getElementById('songLibAddCategory').value = '';
  document.getElementById('songLibAddBand').value = '';
  document.getElementById('songLibAddSongbook').value = '';
  document.getElementById('songLibAddKeyLabel').value = '';
  document.getElementById('songLibAddUrl').value = '';
  document.getElementById('songLibAddLyrics').value = '';
  document.getElementById('songLibAddFileInput').value = '';
  songLibAddPendingSrc = '';
  document.getElementById('songLibAddPreview').classList.remove('show');
  document.getElementById('songLibAddDupHint').classList.remove('show');
  document.getElementById('songLibAddError').classList.remove('show');
  document.getElementById('songLibAddSubmitBtn').disabled = false;
  const fillDatalist = (id, values) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = values.map(c => `<option value="${escapeHtml(c)}">`).join('');
  };
  fillDatalist('songLibCategoryDatalist', getSongLibCategories());
  fillDatalist('songLibBandDatalist', getSongLibBands());
  fillDatalist('songLibSongbookDatalist', getSongLibSongbooks());
  document.getElementById('songLibAddOverlay').classList.add('open');
}
function closeSongLibAdd(e){
  if (e && e.target !== e.currentTarget) return;
  document.getElementById('songLibAddOverlay').classList.remove('open');
}
function onSongLibAddNameInput(){
  const name = document.getElementById('songLibAddName').value;
  const dup = findDuplicateSongInLibrary(name);
  document.getElementById('songLibAddDupHint').classList.toggle('show', !!dup);
  document.getElementById('songLibAddError').classList.remove('show');
}
function handleSongLibAddFile(e){
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    songLibAddPendingSrc = ev.target.result;
    const preview = document.getElementById('songLibAddPreview');
    preview.innerHTML = `<img src="${songLibAddPendingSrc}" alt="封面预览"><span>${escapeHtml(file.name)}</span><button onclick="clearSongLibAddPreview()"><i class="ti ti-x"></i></button>`;
    preview.classList.add('show');
  };
  reader.readAsDataURL(file);
}
function clearSongLibAddPreview(){
  songLibAddPendingSrc = '';
  document.getElementById('songLibAddFileInput').value = '';
  document.getElementById('songLibAddPreview').classList.remove('show');
  document.getElementById('songLibAddPreview').innerHTML = '';
}
async function submitSongLibAdd(){
  const name = document.getElementById('songLibAddName').value.trim();
  const errEl = document.getElementById('songLibAddError');
  if (!name) {
    errEl.textContent = '请输入诗歌名称';
    errEl.classList.add('show');
    return;
  }
  const dup = findDuplicateSongInLibrary(name);
  if (dup) {
    errEl.textContent = `歌单库中已经有《${dup.title}》了，无法重复上传`;
    errEl.classList.add('show');
    document.getElementById('songLibAddDupHint').classList.add('show');
    return;
  }
  errEl.classList.remove('show');
  const category = document.getElementById('songLibAddCategory').value.trim();
  const band = document.getElementById('songLibAddBand').value.trim();
  const songbook = document.getElementById('songLibAddSongbook').value.trim();
  const keyLabel = document.getElementById('songLibAddKeyLabel').value.trim();
  const lyrics = document.getElementById('songLibAddLyrics').value.trim();
  const urlInput = document.getElementById('songLibAddUrl').value.trim();
  const src = songLibAddPendingSrc || urlInput || '';
  const submitBtn = document.getElementById('songLibAddSubmitBtn');
  submitBtn.disabled = true;
  submitBtn.textContent = '上传中…';
  try {
    let finalSrc = src;
    // 本地图片优先上传到 Storage 换取真实链接，避免歌单库长期存着巨大的 base64
    if (finalSrc.startsWith('data:') && typeof uploadSongDataUrl === 'function' && initSupabaseClient()) {
      try {
        finalSrc = await uploadSongDataUrl('song-library', finalSrc, Date.now());
      } catch (e) {
        console.error('图片上传到 Storage 失败，保留本地图片', e);
        // 失败时不阻断流程，退回本地 base64，至少在本机可用
      }
    }
    const entry = ensureSongInLibrary(name, '');
    entry.category = category;
    entry.band = band;
    entry.songbook = songbook;
    entry.lyrics = lyrics;
    if (finalSrc) entry.keys.push({ id: genSongLibId(), label: keyLabel, src: finalSrc });
    persistSongLibrary();
    closeSongLibAdd();
    renderSongLibFilterBar();
    renderSongLibraryGrid();
    updateSongLibImportHint();
    showToast(`✅ 《${entry.title}》已上传到歌单库`);
    await syncSongLibraryToRemote();
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = '上传';
  }
}

function closeSongLibrary(e){
  if (e && e.target !== e.currentTarget) return;
  document.getElementById('songLibraryOverlay').classList.remove('open');
}
let songLibSearchOpen = false;
// 点击顶部搜索按钮：展开/收起搜索框（再次点击即可关闭）
function toggleSongLibSearch(){
  const wrap = document.getElementById('songLibSearchWrap');
  const btn = document.getElementById('songLibSearchToggleBtn');
  if (!wrap || !btn) return;
  songLibSearchOpen = !songLibSearchOpen;
  if (songLibSearchOpen) {
    wrap.classList.add('open');
    btn.classList.add('active');
    setTimeout(() => document.getElementById('songLibSearchInput')?.focus(), 200);
  } else {
    wrap.classList.remove('open');
    btn.classList.remove('active');
    document.getElementById('songLibSearchInput')?.blur();
    if (songLibSearchKeyword) {
      document.getElementById('songLibSearchInput').value = '';
      songLibSearchKeyword = '';
      document.getElementById('songLibSearchClear').classList.remove('visible');
      renderSongLibraryGrid();
    }
  }
}
function onSongLibrarySearch(){
  songLibSearchKeyword = document.getElementById('songLibSearchInput').value.trim();
  document.getElementById('songLibSearchClear').classList.toggle('visible', songLibSearchKeyword.length > 0);
  renderSongLibraryGrid();
}
function clearSongLibrarySearch(){
  document.getElementById('songLibSearchInput').value = '';
  songLibSearchKeyword = '';
  document.getElementById('songLibSearchClear').classList.remove('visible');
  renderSongLibraryGrid();
  document.getElementById('songLibSearchInput').focus();
}
function renderSongLibFilterBar(){
  const bar = document.getElementById('songLibFilterBar');
  if (!bar) return;
  // 左侧栏只按诗歌本分类，不再提供"分类"筛选模式
  const options = getSongLibSongbookChipOptions();
  const chips = [{ label: '全部', value: '' }, ...options.map(sb => ({ label: sb, value: sb }))];
  const itemsHtml = chips.map(c => {
    const safeVal = escapeHtml(c.value).replace(/'/g,"\\'");
    const editBtn = (isAdmin && c.value) ? `<button class="song-lib-sidebar-item-edit" onclick="event.stopPropagation();renameSongLibSongbook('${safeVal}')" title="重命名诗歌本"><i class="ti ti-pencil"></i></button>` : '';
    const delBtn = (isAdmin && c.value) ? `<button class="song-lib-sidebar-item-del" onclick="event.stopPropagation();deleteSongLibSongbook('${safeVal}')" title="删除诗歌本"><i class="ti ti-x"></i></button>` : '';
    return `<div class="song-lib-sidebar-item${songLibSongbookFilter === c.value ? ' active' : ''}" onclick="setSongLibSongbookFilter('${safeVal}')">${escapeHtml(c.label)}${editBtn}${delBtn}</div>`;
  }).join('') + (isAdmin ? `<button class="song-lib-sidebar-add-btn" onclick="addSongLibSongbookPrompt()"><i class="ti ti-plus"></i>诗歌本</button>` : '');
  bar.innerHTML = itemsHtml;
}
function openSongLibCategoryAdd(){
  document.getElementById('songLibCategoryAddInput').value = '';
  document.getElementById('songLibCategoryAddError').classList.remove('show');
  document.getElementById('songLibCategoryAddOverlay').classList.add('open');
  setTimeout(() => document.getElementById('songLibCategoryAddInput')?.focus(), 100);
}
function closeSongLibCategoryAdd(e){
  if (e && e.target !== e.currentTarget) return;
  document.getElementById('songLibCategoryAddOverlay').classList.remove('open');
}
async function submitSongLibCategoryAdd(){
  const val = document.getElementById('songLibCategoryAddInput').value.trim();
  const errEl = document.getElementById('songLibCategoryAddError');
  if (!val) { errEl.textContent = '请输入分类名称'; errEl.classList.add('show'); return; }
  const exists = getSongLibCategories().some(c => c.toLowerCase() === val.toLowerCase());
  if (exists) { errEl.textContent = '这个分类已经存在了'; errEl.classList.add('show'); return; }
  errEl.classList.remove('show');
  songLibCategories.push(val);
  persistSongLibCategories();
  closeSongLibCategoryAdd();
  renderSongLibFilterBar();
  fillDatalist('songLibCategoryDatalist', getSongLibCategories());
  showToast(`✅ 已添加分类「${val}」`);
  await syncSongLibCategoriesToRemote();
}
// 重命名分类：预设分类列表 + 所有正在用这个分类的歌曲，一起改名（联动），改完同步到云端
async function renameSongLibCategory(oldCat){
  const val = prompt(`将分类「${oldCat}」重命名为：`, oldCat);
  if (val === null) return;
  const newCat = val.trim();
  if (!newCat) { showToast('分类名称不能为空'); return; }
  if (newCat.toLowerCase() === oldCat.toLowerCase() && newCat === oldCat) return; // 没有变化
  if (newCat.toLowerCase() !== oldCat.toLowerCase() && getSongLibCategories().some(c => c.toLowerCase() === newCat.toLowerCase())) {
    showToast(`分类「${newCat}」已经存在，不能重复`);
    return;
  }
  const idx = songLibCategories.findIndex(c => c.toLowerCase() === oldCat.toLowerCase());
  if (idx !== -1) songLibCategories[idx] = newCat; else songLibCategories.push(newCat);
  persistSongLibCategories();
  let changed = 0;
  songLibrary.forEach(s => { if (s.category && s.category.toLowerCase() === oldCat.toLowerCase()) { s.category = newCat; changed++; } });
  if (changed) persistSongLibrary();
  if (songLibCategoryFilter.toLowerCase() === oldCat.toLowerCase()) songLibCategoryFilter = newCat;
  renderSongLibFilterBar();
  renderSongLibraryGrid();
  fillDatalist('songLibCategoryDatalist', getSongLibCategories());
  showToast(`✅ 已重命名为「${newCat}」${changed ? `，同步更新了 ${changed} 首歌曲` : ''}`);
  await syncSongLibCategoriesToRemote();
  if (changed) await syncSongLibraryToRemote();
}
async function deleteSongLibCategory(cat){
  const usageCount = songLibrary.filter(s => s.category === cat).length;
  const msg = usageCount > 0
    ? `有 ${usageCount} 首歌正在使用「${cat}」这个分类，删除后这些歌曲的分类会一并清空。确定要删除吗？`
    : `确定要删除分类「${cat}」吗？`;
  if (!confirm(msg)) return;
  songLibCategories = songLibCategories.filter(c => c.toLowerCase() !== cat.toLowerCase());
  persistSongLibCategories();
  let changed = 0;
  songLibrary.forEach(s => { if (s.category === cat) { s.category = ''; changed++; } });
  if (changed) persistSongLibrary();
  if (songLibCategoryFilter === cat) songLibCategoryFilter = '';
  renderSongLibFilterBar();
  renderSongLibraryGrid();
  fillDatalist('songLibCategoryDatalist', getSongLibCategories());
  showToast(`✅ 已删除分类「${cat}」${changed ? `，${changed} 首歌曲的分类已清空` : ''}`);
  await syncSongLibCategoriesToRemote();
  if (changed) await syncSongLibraryToRemote();
}
async function addSongLibSongbookPrompt(){
  const val = (prompt('新增诗歌本名称（如：生命圣诗、赞美之泉）：') || '').trim();
  if (!val) return;
  if (getSongLibSongbooks().some(sb => sb.toLowerCase() === val.toLowerCase())) { showToast('这个诗歌本已经存在了'); return; }
  songLibSongbooks.push(val);
  persistSongLibSongbooks();
  renderSongLibFilterBar();
  fillDatalist('songLibSongbookDatalist', getSongLibSongbooks());
  showToast(`✅ 已添加诗歌本「${val}」`);
  await syncSongLibSongbooksToRemote();
}
// 重命名诗歌本：预设列表 + 所有正在用这个诗歌本的歌曲，一起改名（联动），改完同步到云端
async function renameSongLibSongbook(oldSb){
  const val = prompt(`将诗歌本「${oldSb}」重命名为：`, oldSb);
  if (val === null) return;
  const newSb = val.trim();
  if (!newSb) { showToast('诗歌本名称不能为空'); return; }
  if (newSb.toLowerCase() === oldSb.toLowerCase() && newSb === oldSb) return; // 没有变化
  if (newSb.toLowerCase() !== oldSb.toLowerCase() && getSongLibSongbooks().some(sb => sb.toLowerCase() === newSb.toLowerCase())) {
    showToast(`诗歌本「${newSb}」已经存在，不能重复`);
    return;
  }
  const idx = songLibSongbooks.findIndex(sb => sb.toLowerCase() === oldSb.toLowerCase());
  if (idx !== -1) songLibSongbooks[idx] = newSb; else songLibSongbooks.push(newSb);
  persistSongLibSongbooks();
  let changed = 0;
  songLibrary.forEach(s => { if (s.songbook && s.songbook.toLowerCase() === oldSb.toLowerCase()) { s.songbook = newSb; changed++; } });
  if (changed) persistSongLibrary();
  if (songLibSongbookFilter.toLowerCase() === oldSb.toLowerCase()) songLibSongbookFilter = newSb;
  renderSongLibFilterBar();
  renderSongLibraryGrid();
  fillDatalist('songLibSongbookDatalist', getSongLibSongbooks());
  showToast(`✅ 已重命名为「${newSb}」${changed ? `，同步更新了 ${changed} 首歌曲` : ''}`);
  await syncSongLibSongbooksToRemote();
  if (changed) await syncSongLibraryToRemote();
}
async function deleteSongLibSongbook(sb){
  const usageCount = songLibrary.filter(s => s.songbook === sb).length;
  const msg = usageCount > 0
    ? `有 ${usageCount} 首歌正在使用「${sb}」这个诗歌本，删除后这些歌曲的诗歌本会一并清空。确定要删除吗？`
    : `确定要删除诗歌本「${sb}」吗？`;
  if (!confirm(msg)) return;
  songLibSongbooks = songLibSongbooks.filter(x => x.toLowerCase() !== sb.toLowerCase());
  persistSongLibSongbooks();
  let changed = 0;
  songLibrary.forEach(s => { if (s.songbook === sb) { s.songbook = ''; changed++; } });
  if (changed) persistSongLibrary();
  if (songLibSongbookFilter === sb) songLibSongbookFilter = '';
  renderSongLibFilterBar();
  renderSongLibraryGrid();
  fillDatalist('songLibSongbookDatalist', getSongLibSongbooks());
  showToast(`✅ 已删除诗歌本「${sb}」${changed ? `，${changed} 首歌曲的诗歌本已清空` : ''}`);
  await syncSongLibSongbooksToRemote();
  if (changed) await syncSongLibraryToRemote();
}
function setSongLibCategoryFilter(cat){
  songLibCategoryFilter = cat;
  songLibSongbookFilter = ''; // 联动：切换分类后，诗歌本可选项会变，之前选的诗歌本筛选先清空
  renderSongLibFilterBar();
  renderSongLibraryGrid();
}
function setSongLibSongbookFilter(sb){
  songLibSongbookFilter = sb;
  renderSongLibFilterBar();
  renderSongLibraryGrid();
}
function getFilteredSongLibrary(){
  let list = songLibrary.slice();
  if (songLibTab === 'favorite') {
    list = list.filter(s => isSongLibFavorite(s.id));
    list.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
  } else if (songLibTab === 'recent') {
    list = list.filter(s => s.lastPlayedAt);
    list.sort((a,b) => new Date(b.lastPlayedAt) - new Date(a.lastPlayedAt));
  } else {
    list.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
  }
  if (songLibCategoryFilter) list = list.filter(s => s.category === songLibCategoryFilter);
  if (songLibSongbookFilter) list = list.filter(s => s.songbook === songLibSongbookFilter);
  if (!songLibSearchKeyword) return list;
  const kw = songLibSearchKeyword.toLowerCase();
  return list.filter(s =>
    s.title.toLowerCase().includes(kw) ||
    s.category.toLowerCase().includes(kw) ||
    s.band.toLowerCase().includes(kw) ||
    s.songbook.toLowerCase().includes(kw)
  );
}
function renderSongLibraryGrid(){
  const grid = document.getElementById('songLibGrid');
  const countEl = document.getElementById('songLibCount');
  const list = getFilteredSongLibrary();
  const filtered = !!(songLibSearchKeyword || songLibCategoryFilter || songLibSongbookFilter);
  if (songLibTab === 'favorite') {
    countEl.textContent = filtered ? `找到 ${list.length} 首` : `共收藏 ${list.length} 首`;
  } else if (songLibTab === 'recent') {
    countEl.textContent = filtered ? `找到 ${list.length} 首` : `最近使用 ${list.length} 首`;
  } else {
    countEl.textContent = filtered ? `找到 ${list.length} 首` : `共收录 ${songLibrary.length} 首诗歌`;
  }
  if (!list.length) {
    let emptyIcon = filtered ? 'ti-search-off' : 'ti-music-off';
    let emptyMsg = filtered ? '没有找到匹配的诗歌' : '歌单库还是空的，上传诗歌后会自动收录';
    if (!filtered && songLibTab === 'favorite') { emptyIcon = 'ti-heart'; emptyMsg = '还没有收藏任何诗歌，点击♡即可收藏'; }
    if (!filtered && songLibTab === 'recent') { emptyIcon = 'ti-history'; emptyMsg = '还没有播放记录，播放过的诗歌会显示在这里'; }
    grid.innerHTML = `<div class="song-lib-empty"><i class="ti ${emptyIcon}"></i>${emptyMsg}</div>`;
    return;
  }
  grid.innerHTML = list.map((s,i) => {
    const firstSrc = s.keys[0]?.src || '';
    const thumb = firstSrc
      ? `<img src="${firstSrc}" alt="${escapeHtml(s.title)}" loading="lazy" onclick="event.stopPropagation();openLightboxFromLibraryGrid(${i})"><div class="song-lib-zoom-hint" onclick="event.stopPropagation();openLightboxFromLibraryGrid(${i})"><i class="ti ti-maximize"></i></div>`
      : `<i class="ti ti-photo"></i>`;
    const usageCount = findSongUsageWeeks(s.title).length;
    const d = new Date(s.createdAt);
    const dateLabel = isNaN(d) ? '' : `${d.getMonth()+1}/${d.getDate()}收录`;
    const metaParts = [];
    if (usageCount > 0) metaParts.push(`<i class="ti ti-repeat"></i>用过${usageCount}次`);
    if (dateLabel) metaParts.push(dateLabel);
    const meta = metaParts.length
      ? metaParts.join('<span class="ulib-dot"> · </span>')
      : '<span style="color:#ccc">暂无使用记录</span>';
    const badges = [];
    if (s.category) badges.push(`<span class="song-lib-category-badge">${escapeHtml(s.category)}</span>`);
    if (s.keys.length > 1) badges.push(`<span class="song-lib-key-count-badge">${s.keys.length}个调</span>`);
    const sourceParts = [];
    if (s.band) sourceParts.push(`<i class="ti ti-users"></i>${escapeHtml(s.band)}`);
    const sourceLine = sourceParts.length
      ? `<div class="song-lib-card-source">${sourceParts.join('<span class="ulib-dot"> · </span>')}</div>`
      : '';
    const safeTitle=escapeHtml(s.title).replace(/'/g,"\\'");
    const isFav = isSongLibFavorite(s.id);
    return `<div class="song-lib-card" onclick="openSongLibDetail('${s.id}')">
      <div class="song-lib-card-thumb${firstSrc?' has-img':''}">${thumb}</div>
      <div class="song-lib-card-info">
        <div class="song-lib-card-title-row"><div class="song-lib-card-title">${highlightKeyword(s.title, songLibSearchKeyword)}</div>${badges.join('')}</div>
        ${sourceLine}
        <div class="song-lib-card-meta">${meta}</div>
      </div>
      <div class="song-lib-card-actions">
        <button class="song-lib-card-play-btn" onclick="event.stopPropagation();quickPlaySongAudio('${safeTitle}')" title="列表播放"><i class="ti ti-player-play"></i></button>
        <button class="song-lib-card-fav-btn${isFav?' active':''}" onclick="event.stopPropagation();toggleSongLibFavorite('${s.id}')" title="${isFav?'取消收藏':'收藏'}"><i class="ti ${isFav?'ti-heart-filled':'ti-heart'}"></i></button>
      </div>
    </div>`;
  }).join('');
}
// 收藏/取消收藏（网格里的心形按钮、详情页里的心形按钮共用）—— 只存本机 localStorage，不同步云端
function toggleSongLibFavorite(id){
  const s = songLibrary.find(x => x.id === id);
  if (!s) return;
  if (songLibFavoriteIds.has(id)) songLibFavoriteIds.delete(id); else songLibFavoriteIds.add(id);
  persistSongLibFavorites();
  renderSongLibraryGrid();
  if (songLibDetailCurrent && songLibDetailCurrent.id === id) renderSongLibDetailFavBtn();
}
function toggleSongLibFavoriteFromDetail(){
  if (!songLibDetailCurrent) return;
  toggleSongLibFavorite(songLibDetailCurrent.id);
}
function renderSongLibDetailFavBtn(){
  const btn = document.getElementById('songLibDetailFavBtn');
  const s = songLibDetailCurrent;
  if (!btn || !s) return;
  const isFav = isSongLibFavorite(s.id);
  btn.classList.toggle('active', isFav);
  btn.title = isFav ? '取消收藏' : '收藏';
  btn.innerHTML = `<i class="ti ${isFav ? 'ti-heart-filled' : 'ti-heart'}"></i>`;
}
// 记录"最近使用"：每次打开某首歌的音乐播放器都算一次使用
function markSongLibPlayed(title){
  const s = findSongLibEntryByTitle(title);
  if (!s) return;
  s.lastPlayedAt = new Date().toISOString();
  persistSongLibrary();
  syncSongLibraryToRemote();
}
// 点击歌单库网格中的缩略图：以当前筛选结果为列表打开大图查看器（用每首歌的第一个调）
function openLightboxFromLibraryGrid(index){
  const list = getFilteredSongLibrary().map(s => ({ title: s.title, src: s.keys[0]?.src || '' }));
  openLightboxWithList(list, index);
}

// ── Song library: detail (category, 多个调, 歌词下载) ──
let songLibDetailCurrent = null;
let songLibDetailKeyIndex = 0;
function openSongLibDetail(id){
  const s = songLibrary.find(x => x.id === id);
  if (!s) return;
  songLibDetailCurrent = s;
  songLibDetailKeyIndex = 0;
  closeAddKeyPanel();
  cancelLyricsEdit();
  document.getElementById('songLibDetailTitle').textContent = s.title;
  renderSongLibDetailFavBtn();
  document.getElementById('songLibDetailCategory').innerHTML = s.category
    ? `<span class="song-lib-category-badge">${escapeHtml(s.category)}</span>`
    : '';
  songLibSourceEditing = false;
  renderSongLibDetailSource();
  const d = new Date(s.createdAt);
  const dateLabel = isNaN(d) ? '' : `首次收录于 ${d.getFullYear()}/${d.getMonth()+1}/${d.getDate()}`;
  document.getElementById('songLibDetailMeta').textContent = dateLabel;
  renderSongLibDetailKeyChips();
  renderSongLibDetailThumb();
  renderSongLibLyrics();
  renderSongLibLrc();
  const weeks = findSongUsageWeeks(s.title);
  const usageList = document.getElementById('songLibUsageList');
  usageList.innerHTML = weeks.length
    ? weeks.map(key => {
        const wd = new Date(key + 'T00:00:00');
        return `<div class="song-lib-usage-item"><i class="ti ti-calendar-event"></i>${wd.getMonth()+1}月${wd.getDate()}日（周日）</div>`;
      }).join('')
    : `<div class="song-lib-usage-empty">暂无使用记录</div>`;
  const actions = document.getElementById('songLibDetailActions');
  actions.innerHTML = isAdmin
    ? `<button class="btn-cancel" onclick="closeSongLibDetail()">关闭</button>
       <button class="btn-save" style="background:#e74c3c" onclick="deleteSongFromLibrary('${s.id}')">从歌单库删除</button>`
    : `<button class="btn-save" style="flex:1" onclick="closeSongLibDetail()">关闭</button>`;
  document.getElementById('songLibDetailOverlay').classList.add('open');
}
function renderSongLibDetailThumb(){
  const s = songLibDetailCurrent;
  const key = s?.keys[songLibDetailKeyIndex];
  document.getElementById('songLibDetailThumb').innerHTML = key?.src
    ? `<img src="${key.src}" alt="${escapeHtml(s.title)}" style="cursor:zoom-in" onclick="openLightboxFromDetail()">`
    : `<i class="ti ti-photo"></i>`;
  const downloadBtn = document.getElementById('songLibDownloadImgBtn');
  if (downloadBtn) downloadBtn.disabled = !key?.src;
}
function renderSongLibDetailKeyChips(){
  const wrap = document.getElementById('songLibKeyChips');
  const s = songLibDetailCurrent;
  if (!wrap || !s) return;
  const chips = s.keys.map((k, i) => {
    const delBtn = isAdmin && s.keys.length > 0
      ? `<button class="song-lib-key-chip-del" onclick="event.stopPropagation();deleteSongLibKey('${k.id}')" title="删除此调"><i class="ti ti-x"></i></button>`
      : '';
    return `<button class="song-lib-key-chip${i === songLibDetailKeyIndex ? ' active' : ''}" onclick="selectSongLibDetailKey(${i})">
      <i class="ti ti-music"></i>${escapeHtml(getSongLibKeyDisplayLabel(k))}${delBtn}
    </button>`;
  }).join('');
  wrap.innerHTML = chips + `<button class="song-lib-key-add-chip" onclick="openAddKeyPanel()"><i class="ti ti-plus"></i>添加调</button>`;
}
function selectSongLibDetailKey(idx){
  songLibDetailKeyIndex = idx;
  renderSongLibDetailKeyChips();
  renderSongLibDetailThumb();
}
// 点击歌单库详情页中的大图：打开放大查看器（仅这一张图，无翻页）
function openLightboxFromDetail(){
  const s = songLibDetailCurrent;
  const key = s?.keys[songLibDetailKeyIndex];
  if (!key?.src) return;
  const label = getSongLibKeyDisplayLabel(key);
  openLightboxWithList([{ title: `${s.title}${key.label ? '（' + label + '）' : ''}`, src: key.src }], 0);
}
async function downloadCurrentSongLibKeyImage(){
  const s = songLibDetailCurrent;
  const key = s?.keys[songLibDetailKeyIndex];
  if (!key?.src) return;
  const label = key.label ? `-${key.label}` : '';
  const ext = (key.src.split('?')[0].split('.').pop() || 'jpg').slice(0, 4);
  await triggerFileDownload(key.src, `${sanitizeFileName(s.title)}${label}.${/^[a-zA-Z0-9]+$/.test(ext) ? ext : 'jpg'}`);
}
function closeSongLibDetail(e){
  if (e && e.target !== e.currentTarget) return;
  document.getElementById('songLibDetailOverlay').classList.remove('open');
}
async function deleteSongFromLibrary(id){
  const s = songLibrary.find(x => x.id === id);
  if (!s) return;
  if (!confirm(`确定要从歌单库删除《${s.title}》吗？已经排入各周诗歌列表的记录不会受影响。`)) return;
  removeSongFromLibrary(id);
  persistSongLibrary();
  closeSongLibDetail();
  renderSongLibFilterBar();
  renderSongLibraryGrid();
  showToast('已从歌单库删除');
  await syncSongLibraryToRemote();
}

// ── Song library detail: 添加新的调（同一首歌的另一份图片）──
let songLibAddKeyPendingSrc = '';
function openAddKeyPanel(){
  document.getElementById('songLibAddKeyLabelInput').value = '';
  document.getElementById('songLibAddKeyUrl').value = '';
  document.getElementById('songLibAddKeyFileInput').value = '';
  songLibAddKeyPendingSrc = '';
  document.getElementById('songLibAddKeyPreview').classList.remove('show');
  document.getElementById('songLibAddKeyPreview').innerHTML = '';
  document.getElementById('songLibAddKeyError').classList.remove('show');
  document.getElementById('songLibAddKeyPanel').classList.add('show');
}
function closeAddKeyPanel(){
  const panel = document.getElementById('songLibAddKeyPanel');
  if (panel) panel.classList.remove('show');
}
function handleSongLibAddKeyFile(e){
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    songLibAddKeyPendingSrc = ev.target.result;
    const preview = document.getElementById('songLibAddKeyPreview');
    preview.innerHTML = `<img src="${songLibAddKeyPendingSrc}" alt="预览"><span>${escapeHtml(file.name)}</span><button onclick="clearSongLibAddKeyPreview()"><i class="ti ti-x"></i></button>`;
    preview.classList.add('show');
  };
  reader.readAsDataURL(file);
}
function clearSongLibAddKeyPreview(){
  songLibAddKeyPendingSrc = '';
  document.getElementById('songLibAddKeyFileInput').value = '';
  document.getElementById('songLibAddKeyPreview').classList.remove('show');
  document.getElementById('songLibAddKeyPreview').innerHTML = '';
}
async function submitAddSongKey(){
  const s = songLibDetailCurrent;
  if (!s) return;
  const label = document.getElementById('songLibAddKeyLabelInput').value.trim();
  const urlInput = document.getElementById('songLibAddKeyUrl').value.trim();
  const src = songLibAddKeyPendingSrc || urlInput || '';
  const errEl = document.getElementById('songLibAddKeyError');
  if (!src) {
    errEl.classList.add('show');
    return;
  }
  errEl.classList.remove('show');
  const submitBtn = document.getElementById('songLibAddKeySubmitBtn');
  submitBtn.disabled = true;
  submitBtn.textContent = '添加中…';
  try {
    let finalSrc = src;
    if (finalSrc.startsWith('data:') && typeof uploadSongDataUrl === 'function' && initSupabaseClient()) {
      try {
        finalSrc = await uploadSongDataUrl('song-library', finalSrc, Date.now());
      } catch (e) {
        console.error('图片上传到 Storage 失败，保留本地图片', e);
      }
    }
    s.keys.push({ id: genSongLibId(), label, src: finalSrc });
    persistSongLibrary();
    songLibDetailKeyIndex = s.keys.length - 1;
    closeAddKeyPanel();
    renderSongLibDetailKeyChips();
    renderSongLibDetailThumb();
    renderSongLibraryGrid();
    showToast('✅ 已添加新的调');
    await syncSongLibraryToRemote();
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = '添加';
  }
}
async function deleteSongLibKey(keyId){
  const s = songLibDetailCurrent;
  if (!s) return;
  if (!confirm('确定要删除这个调的图片吗？')) return;
  s.keys = s.keys.filter(k => k.id !== keyId);
  if (songLibDetailKeyIndex >= s.keys.length) songLibDetailKeyIndex = Math.max(0, s.keys.length - 1);
  persistSongLibrary();
  renderSongLibDetailKeyChips();
  renderSongLibDetailThumb();
  renderSongLibraryGrid();
  showToast('已删除该调');
  await syncSongLibraryToRemote();
}

// ── Song library detail: 完整歌词（纯文字，无涂鸦标记）──
// ── Song library detail: 来源信息（乐团 / 诗歌本）内联编辑 ──
let songLibSourceEditing = false;
function renderSongLibDetailSource(){
  const s = songLibDetailCurrent;
  const wrap = document.getElementById('songLibDetailSource');
  if (!s || !wrap) return;
  if (songLibSourceEditing) {
    const fillDatalist = (id, values) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = values.map(c => `<option value="${escapeHtml(c)}">`).join('');
    };
    fillDatalist('songLibBandDatalist', getSongLibBands());
    fillDatalist('songLibSongbookDatalist', getSongLibSongbooks());
    wrap.innerHTML = `<div class="song-lib-source-edit-panel show">
      <input type="text" id="songLibSourceEditBand" list="songLibBandDatalist" placeholder="乐团（如：敬拜团、青年团契）" value="${escapeHtml(s.band)}">
      <input type="text" id="songLibSourceEditSongbook" list="songLibSongbookDatalist" placeholder="诗歌本（如：生命圣诗、赞美之泉）" value="${escapeHtml(s.songbook)}">
      <div class="song-lib-source-edit-actions">
        <button class="btn-cancel" onclick="cancelSourceEdit()">取消</button>
        <button class="btn-save" onclick="saveSourceEdit()">保存</button>
      </div>
    </div>`;
    return;
  }
  const parts = [];
  if (s.band) parts.push(`<span><i class="ti ti-users"></i>${escapeHtml(s.band)}</span>`);
  if (s.songbook) parts.push(`<span><i class="ti ti-book-2"></i>${escapeHtml(s.songbook)}</span>`);
  const editBtn = `<button class="song-lib-source-edit-btn" onclick="openSourceEdit()"><i class="ti ti-edit"></i>${parts.length ? '编辑' : '添加乐团/诗歌本'}</button>`;
  wrap.innerHTML = `<div class="song-lib-detail-source-line">${parts.join('')}${editBtn}</div>`;
}
function openSourceEdit(){
  songLibSourceEditing = true;
  renderSongLibDetailSource();
}
function cancelSourceEdit(){
  songLibSourceEditing = false;
  if (songLibDetailCurrent) renderSongLibDetailSource();
}
async function saveSourceEdit(){
  const s = songLibDetailCurrent;
  if (!s) return;
  s.band = (document.getElementById('songLibSourceEditBand')?.value || '').trim();
  s.songbook = (document.getElementById('songLibSourceEditSongbook')?.value || '').trim();
  persistSongLibrary();
  songLibSourceEditing = false;
  renderSongLibDetailSource();
  renderSongLibFilterBar();
  renderSongLibraryGrid();
  showToast('✅ 已保存来源信息');
  await syncSongLibraryToRemote();
}

// ── 音乐播放弹窗：为某首诗歌挑选平台链接在线收听 ─────────
let musicPlayerSongTitle = '';
let musicPlayerActiveId = null;

// ── 全局持久 <audio> 元素：支撑"单曲循环 / 列表播放 / 关闭弹窗后悬浮播放" ──
let globalAudioEl = null;      // 唯一的音频播放实例，跨弹窗/悬浮条复用，移动 DOM 节点不会打断播放
let loadedAudioLinkId = null;  // 当前已加载到 globalAudioEl 里的链接 id
let audioRepeatOne = false;    // 单曲循环
let audioPlaylistMode = false; // 列表循环播放（播完自动接播下一个音频，到末尾回到第一个）
let floatingAudioVisible = false; // 悬浮播放条是否展示中

function ensureGlobalAudioEl() {
  if (globalAudioEl) return globalAudioEl;
  const el = document.createElement('audio');
  el.id = 'globalAudioEl';
  el.style.width = '100%';
  el.preload = 'auto';
  el.addEventListener('ended', onGlobalAudioEnded);
  el.addEventListener('play', () => { updateFloatingAudioPlayState(); renderNowPlayingTransport(); });
  el.addEventListener('pause', () => { updateFloatingAudioPlayState(); renderNowPlayingTransport(); });
  el.addEventListener('timeupdate', () => { updateFloatingAudioProgress(); updateNowPlayingProgress(); });
  document.body.appendChild(el);
  globalAudioEl = el;
  return el;
}
function onGlobalAudioEnded() {
  // 注意：当 loop=true（单曲循环）时浏览器不会触发 ended 事件，因此这里只处理列表播放的场景
  if (!audioPlaylistMode) return;
  const audioLinks = getAudioLinksForTitle(musicPlayerSongTitle);
  const curIdx = audioLinks.findIndex(l => l.id === loadedAudioLinkId);
  if (curIdx !== -1 && curIdx < audioLinks.length - 1) {
    // 当前这首歌还有其他版本没播完，先接着播完这首歌的所有版本
    playAdjacentAudioLink(1);
  } else {
    // 这首歌的音频都播完了，自动切到歌单库列表中的下一首歌
    playNextSongInLibrary();
  }
}
// 按当前筛选/排序顺序（与歌单库网格显示一致）自动播放下一首含有音频链接的歌曲，到末尾会回到第一首循环
function playNextSongInLibrary() {
  const list = getFilteredSongLibrary();
  const curTitle = (musicPlayerSongTitle || '').trim().toLowerCase();
  const curIndex = list.findIndex(s => s.title.trim().toLowerCase() === curTitle);
  const n = list.length;
  if (n > 0 && curIndex !== -1) {
    for (let step = 1; step <= n; step++) {
      const candidate = list[(curIndex + step) % n];
      const audioLinks = getAudioLinksForTitle(candidate.title);
      if (audioLinks.length) { startPlaylistSong(candidate.title, audioLinks[0]); return; }
    }
  }
  // 当前歌曲不在筛选列表里，或找不到其他可播放的歌：从头重新播放当前这首
  const audioLinks = getAudioLinksForTitle(musicPlayerSongTitle);
  if (audioLinks.length) startPlaylistSong(musicPlayerSongTitle, audioLinks[0]);
}
// 与 playNextSongInLibrary 相同的顺序，反向切到歌单库列表中的上一首（用于悬浮播放条的"上一个"按钮）
function playPrevSongInLibrary() {
  const list = getFilteredSongLibrary();
  const curTitle = (musicPlayerSongTitle || '').trim().toLowerCase();
  const curIndex = list.findIndex(s => s.title.trim().toLowerCase() === curTitle);
  const n = list.length;
  if (n > 0 && curIndex !== -1) {
    for (let step = 1; step <= n; step++) {
      const candidate = list[((curIndex - step) % n + n) % n];
      const audioLinks = getAudioLinksForTitle(candidate.title);
      if (audioLinks.length) { startPlaylistSong(candidate.title, audioLinks[0]); return; }
    }
  }
  const audioLinks = getAudioLinksForTitle(musicPlayerSongTitle);
  if (audioLinks.length) startPlaylistSong(musicPlayerSongTitle, audioLinks[0]);
}
// 列表播放模式下切歌的公共逻辑：加载并播放某首歌的指定音频链接
function startPlaylistSong(title, link) {
  musicPlayerSongTitle = title;
  musicPlayerActiveId = link.id;
  markSongLibPlayed(title);
  const audioEl = ensureGlobalAudioEl();
  const safeUrl = getSafeExternalUrl(link.url);
  if (!safeUrl) return;
  audioEl.loop = false;
  audioEl.src = safeUrl;
  loadedAudioLinkId = link.id;
  audioEl.play().catch(() => {});
  renderMusicPlayerBody();
  if (floatingAudioVisible) showFloatingAudioBar();
  syncNowPlayingToCurrentTrack();
}
function toggleAudioRepeatOne() {
  audioRepeatOne = !audioRepeatOne;
  if (audioRepeatOne) audioPlaylistMode = false;
  if (globalAudioEl) globalAudioEl.loop = audioRepeatOne;
  renderMusicPlayerBody();
  if (floatingAudioVisible) showFloatingAudioBar();
}
function toggleAudioPlaylistMode() {
  audioPlaylistMode = !audioPlaylistMode;
  if (audioPlaylistMode) { audioRepeatOne = false; if (globalAudioEl) globalAudioEl.loop = false; }
  renderMusicPlayerBody();
  if (floatingAudioVisible) showFloatingAudioBar();
}
// 悬浮播放条上的"循环播放/列表播放"两个模式按钮，与弹窗内的模式共用同一份状态
function updateFloatingAudioModeButtons() {
  const loopBtn = document.getElementById('floatingAudioLoopBtn');
  const listBtn = document.getElementById('floatingAudioListBtn');
  if (loopBtn) loopBtn.classList.toggle('active', audioRepeatOne);
  if (listBtn) listBtn.classList.toggle('active', audioPlaylistMode);
}
// 在当前诗歌的"音频文件"链接间切换到上一个/下一个，到边界时循环回绕
function playAdjacentAudioLink(dir) {
  const audioLinks = getAudioLinksForTitle(musicPlayerSongTitle);
  if (audioLinks.length < 2) return;
  const curIdx = audioLinks.findIndex(l => l.id === loadedAudioLinkId);
  let nextIdx = (curIdx === -1 ? 0 : curIdx + dir);
  if (nextIdx < 0) nextIdx = audioLinks.length - 1;
  if (nextIdx >= audioLinks.length) nextIdx = 0;
  musicPlayerActiveId = audioLinks[nextIdx].id;
  renderMusicPlayerBody();
  if (floatingAudioVisible) showFloatingAudioBar();
}
function renderAudioToolsHtml() {
  const audioLinks = getAudioLinksForTitle(musicPlayerSongTitle);
  const hasMultiple = audioLinks.length > 1;
  return `<div class="music-player-audio-tools">
    <button class="audio-tool-btn${audioRepeatOne ? ' active' : ''}" onclick="toggleAudioRepeatOne()" title="单曲循环播放"><i class="ti ti-repeat-once"></i>循环播放</button>
    ${hasMultiple ? `<button class="audio-tool-btn${audioPlaylistMode ? ' active' : ''}" onclick="toggleAudioPlaylistMode()" title="列表循环播放"><i class="ti ti-repeat"></i>列表播放</button>
    <button class="audio-tool-btn" onclick="playAdjacentAudioLink(-1)" title="上一个音频"><i class="ti ti-player-skip-back"></i>上一个</button>
    <button class="audio-tool-btn" onclick="playAdjacentAudioLink(1)" title="下一个音频"><i class="ti ti-player-skip-forward"></i>下一个</button>` : ''}
  </div>`;
}

// ── 悬浮播放条：关闭音乐弹窗后，若音频仍在播放则不中断，改为悬浮显示 ──
function showFloatingAudioBar() {
  const bar = document.getElementById('floatingAudioBar');
  if (!bar || !loadedAudioLinkId || !globalAudioEl) return;
  globalAudioEl.style.display = 'none';
  bar.appendChild(globalAudioEl); // 只是移动 DOM 节点，不会打断播放
  document.getElementById('floatingAudioTitle').textContent = musicPlayerSongTitle || '未知诗歌';
  const link = getMusicLinksForTitle(musicPlayerSongTitle).find(l => l.id === loadedAudioLinkId);
  const songEntry = songLibrary.find(s => s.title.trim().toLowerCase() === (musicPlayerSongTitle || '').trim().toLowerCase());
  const sourceLabel = link?.label || '音频播放中';
  document.getElementById('floatingAudioSub').textContent = songEntry?.band ? `${songEntry.band} · ${sourceLabel}` : sourceLabel;
  const playableSongs = getFilteredSongLibrary().filter(s => getAudioLinksForTitle(s.title).length > 0);
  const hasMultiple = playableSongs.length > 1;
  document.getElementById('floatingAudioPrevBtn').style.display = hasMultiple ? '' : 'none';
  document.getElementById('floatingAudioNextBtn').style.display = hasMultiple ? '' : 'none';
  updateFloatingAudioPlayState();
  updateFloatingAudioProgress();
  updateFloatingAudioModeButtons();
  bar.classList.add('show');
  floatingAudioVisible = true;
}
function hideFloatingAudioBar() {
  const bar = document.getElementById('floatingAudioBar');
  if (bar) bar.classList.remove('show');
  floatingAudioVisible = false;
}
function stopFloatingAudio() {
  if (globalAudioEl) globalAudioEl.pause();
  loadedAudioLinkId = null;
  hideFloatingAudioBar();
}
function toggleFloatingAudioPlay() {
  if (!globalAudioEl) return;
  if (globalAudioEl.paused) globalAudioEl.play().catch(() => {}); else globalAudioEl.pause();
}
function updateFloatingAudioPlayState() {
  const btn = document.getElementById('floatingAudioPlayBtn');
  if (!btn) return;
  const playing = globalAudioEl && !globalAudioEl.paused;
  btn.innerHTML = playing ? '<i class="ti ti-player-pause"></i>' : '<i class="ti ti-player-play"></i>';
  const icon = document.getElementById('floatingAudioIcon');
  if (icon) icon.classList.toggle('spin', !!playing);
}
function updateFloatingAudioProgress() {
  const fill = document.getElementById('floatingAudioProgressFill');
  if (!fill) return;
  if (!globalAudioEl || !globalAudioEl.duration) { fill.style.width = '0%'; return; }
  fill.style.width = `${(globalAudioEl.currentTime / globalAudioEl.duration) * 100}%`;
}
function floatingAudioNext() { playNextSongInLibrary(); }
function floatingAudioPrev() { playPrevSongInLibrary(); }
// 点击悬浮条主体：重新打开"正在播放"整屏页面（继续播放，不会重新开始）
function reopenFloatingAudio() {
  const s = findSongLibEntryByTitle(musicPlayerSongTitle);
  if (s) openSongNowPlaying(s.id); else if (musicPlayerSongTitle) openMusicPlayer(musicPlayerSongTitle);
}

// 歌单库网格里点击"列表播放"按钮：不打开弹窗，直接播放并以悬浮条展示，默认开启列表播放模式
function quickPlaySongAudio(title) {
  const audioLinks = getAudioLinksForTitle(title);
  if (!audioLinks.length) {
    // 没有可直接播放的音频文件链接（可能只有 YouTube/外部链接），退回打开音乐弹窗手动选择
    openMusicPlayer(title);
    return;
  }
  markSongLibPlayed(title);
  musicPlayerSongTitle = title;
  musicPlayerActiveId = audioLinks[0].id;
  audioRepeatOne = false;
  audioPlaylistMode = true; // 默认按列表播放
  const audioEl = ensureGlobalAudioEl();
  audioEl.loop = false;
  const safeUrl = getSafeExternalUrl(audioLinks[0].url);
  if (!safeUrl) { showToast('音频链接无效'); return; }
  audioEl.src = safeUrl;
  loadedAudioLinkId = audioLinks[0].id;
  audioEl.play().catch(() => {});
  showFloatingAudioBar();
}
function openMusicPlayer(title) {
  markSongLibPlayed(title);
  // 若悬浮播放条正在播放"同一首诗歌"，重新打开弹窗时保持在当前播放的链接上，不从头重置
  const resuming = floatingAudioVisible && musicPlayerSongTitle === title && loadedAudioLinkId;
  musicPlayerSongTitle = title;
  const links = getMusicLinksForTitle(title);
  if (resuming && links.find(l => l.id === loadedAudioLinkId)) {
    musicPlayerActiveId = loadedAudioLinkId;
  } else {
    musicPlayerActiveId = links[0]?.id || null;
  }
  document.getElementById('musicPlayerTitle').textContent = title;
  closeMusicLinkAddForm();
  hideFloatingAudioBar();
  renderMusicPlayerBody();
  document.getElementById('musicPlayerOverlay').classList.add('open');
}
function closeMusicPlayer(e) {
  if (e && e.target !== e.currentTarget) return;
  document.getElementById('musicPlayerOverlay').classList.remove('open');
  closeMusicLinkAddForm();
  if (loadedAudioLinkId && globalAudioEl) {
    // 音频还在播放：不销毁，转为悬浮显示继续收听
    showFloatingAudioBar();
  } else {
    document.getElementById('musicPlayerStage').innerHTML = '';
  }
}
function renderMusicPlayerBody() {
  const links = getMusicLinksForTitle(musicPlayerSongTitle);
  const listWrap = document.getElementById('musicPlayerLinkList');
  const stage = document.getElementById('musicPlayerStage');
  const addChip = `<button class="music-link-add-chip" onclick="openMusicLinkAddForm()"><i class="ti ti-plus"></i>添加链接</button>`;
  if (!links.length) {
    listWrap.innerHTML = isAdmin ? addChip : '';
    stage.innerHTML = `<div class="music-player-empty"><i class="ti ti-music-off"></i>${isAdmin ? '这首诗歌还没有音乐链接，点击上方"添加链接"' : '这首诗歌暂无音乐链接'}</div>`;
    return;
  }
  if (!links.find(l => l.id === musicPlayerActiveId)) musicPlayerActiveId = links[0].id;
  listWrap.innerHTML = links.map(l => {
    const platform = detectMusicPlatform(l.url);
    const editBtn = isAdmin ? `<button class="music-link-chip-edit" onclick="event.stopPropagation();openMusicLinkEdit('${l.id}')" title="修改说明"><i class="ti ti-edit"></i></button>` : '';
    const delBtn = isAdmin ? `<button class="music-link-chip-del" onclick="event.stopPropagation();deleteMusicLink('${l.id}')" title="删除"><i class="ti ti-x"></i></button>` : '';
    return `<button class="music-link-chip${l.id === musicPlayerActiveId ? ' active' : ''}" onclick="selectMusicLink('${l.id}')">
      <i class="ti ${getMusicPlatformIcon(platform)}"></i><span>${escapeHtml(l.label || getMusicPlatformLabel(platform))}</span>${editBtn}${delBtn}
    </button>`;
  }).join('') + (isAdmin ? addChip : '');
  renderMusicStage();
}
function renderMusicStage() {
  const links = getMusicLinksForTitle(musicPlayerSongTitle);
  const link = links.find(l => l.id === musicPlayerActiveId);
  const stage = document.getElementById('musicPlayerStage');
  if (!link) { stage.innerHTML = ''; return; }
  const platform = detectMusicPlatform(link.url);
  const safeUrl = getSafeExternalUrl(link.url);
  if (platform === 'youtube') {
    const embed = getYoutubeEmbedSrc(link.url);
    stage.innerHTML = embed
      ? `<div class="music-player-embed-wrap"><iframe src="${embed}" title="${escapeHtml(musicPlayerSongTitle)}" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>`
      : `<div class="music-player-empty"><i class="ti ti-alert-circle"></i>无法解析该 YouTube 链接${safeUrl ? `<br><a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">在新标签页打开</a>` : ''}</div>`;
  } else if (platform === 'audio') {
    if (safeUrl) {
      const audioEl = ensureGlobalAudioEl();
      audioEl.controls = true;
      audioEl.style.display = '';
      audioEl.loop = audioRepeatOne;
      stage.innerHTML = '';
      stage.appendChild(audioEl);
      stage.insertAdjacentHTML('beforeend', renderAudioToolsHtml());
      if (loadedAudioLinkId !== link.id) {
        audioEl.src = safeUrl;
        loadedAudioLinkId = link.id;
        audioEl.play().catch(() => {});
      }
    } else {
      loadedAudioLinkId = null;
      stage.innerHTML = `<div class="music-player-empty"><i class="ti ti-alert-circle"></i>音频链接无效</div>`;
    }
  } else {
    stage.innerHTML = `<div class="music-player-empty"><i class="ti ti-external-link"></i>该链接暂不支持内嵌播放${safeUrl ? `<br><a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">在新标签页打开收听</a>` : ''}</div>`;
  }
}
function selectMusicLink(id) {
  musicPlayerActiveId = id;
  renderMusicPlayerBody();
}
function openMusicLinkAddForm() {
  document.getElementById('musicLinkAddLabel').value = '';
  document.getElementById('musicLinkAddUrl').value = '';
  document.getElementById('musicLinkAddError').classList.remove('show');
  document.getElementById('musicLinkAddForm').classList.add('show');
}
function closeMusicLinkAddForm() {
  const panel = document.getElementById('musicLinkAddForm');
  if (panel) panel.classList.remove('show');
}
async function submitMusicLinkAdd() {
  const title = musicPlayerSongTitle;
  if (!title) return;
  const label = document.getElementById('musicLinkAddLabel').value.trim();
  const url = normalizeExternalUrlInput(document.getElementById('musicLinkAddUrl').value.trim());
  const errEl = document.getElementById('musicLinkAddError');
  if (!url) {
    errEl.textContent = '请输入音乐链接';
    errEl.classList.add('show');
    return;
  }
  errEl.classList.remove('show');
  const entry = ensureSongInLibrary(title, '');
  if (!entry) return;
  if (!Array.isArray(entry.music)) entry.music = [];
  const newLink = { id: genSongLibId(), label, url };
  entry.music.push(newLink);
  musicPlayerActiveId = newLink.id;
  persistSongLibrary();
  closeMusicLinkAddForm();
  renderMusicPlayerBody();
  renderSongLibraryGrid();
  showToast('✅ 已添加音乐链接');
  await syncSongLibraryToRemote();
}
async function deleteMusicLink(id) {
  const s = findSongLibEntryByTitle(musicPlayerSongTitle);
  if (!s) return;
  if (!confirm('确定要删除这个音乐链接吗？')) return;
  s.music = (s.music || []).filter(m => m.id !== id);
  persistSongLibrary();
  if (musicPlayerActiveId === id) musicPlayerActiveId = s.music[0]?.id || null;
  if (loadedAudioLinkId === id) {
    if (globalAudioEl) globalAudioEl.pause();
    loadedAudioLinkId = null;
    hideFloatingAudioBar();
  }
  renderMusicPlayerBody();
  renderSongLibraryGrid();
  showToast('已删除音乐链接');
  await syncSongLibraryToRemote();
}
// 修改某个音乐链接的说明文字（不改链接地址本身）
let musicLinkEditingId = null;
function openMusicLinkEdit(id) {
  const s = findSongLibEntryByTitle(musicPlayerSongTitle);
  const link = s?.music?.find(m => m.id === id);
  if (!link) return;
  musicLinkEditingId = id;
  document.getElementById('musicLinkEditLabelInput').value = link.label || '';
  document.getElementById('musicLinkEditOverlay').classList.add('open');
  setTimeout(() => document.getElementById('musicLinkEditLabelInput')?.focus(), 100);
}
function closeMusicLinkEdit(e) {
  if (e && e.target !== e.currentTarget) return;
  document.getElementById('musicLinkEditOverlay').classList.remove('open');
  musicLinkEditingId = null;
}
async function submitMusicLinkEdit() {
  if (!musicLinkEditingId) return;
  const s = findSongLibEntryByTitle(musicPlayerSongTitle);
  const link = s?.music?.find(m => m.id === musicLinkEditingId);
  if (!link) return;
  link.label = document.getElementById('musicLinkEditLabelInput').value.trim();
  persistSongLibrary();
  closeMusicLinkEdit();
  renderMusicPlayerBody();
  if (floatingAudioVisible) showFloatingAudioBar(); // 悬浮条上的说明文字同步刷新
  showToast('✅ 已更新链接说明');
  await syncSongLibraryToRemote();
}

// ══════════════════════════════════════════════════════════
// ── Now Playing：整屏音乐播放界面（歌谱 + 播放控制）───────
// ══════════════════════════════════════════════════════════
let nowPlayingSong = null;   // 当前展示的歌单库记录
let nowPlayingLrcLines = []; // 当前歌曲解析后的动态歌词行 [{time, text}]
let nowPlayingLrcActiveIndex = -1;
let nowPlayingKeyIndex = 0;  // 当前展示的"调"下标
let nowPlayingSeeking = false; // 用户正在拖动进度条时，暂停自动刷新，避免打架

// 从歌单库详情页打开"播放"
function openSongNowPlayingFromDetail() {
  if (songLibDetailCurrent) openSongNowPlaying(songLibDetailCurrent.id);
}
// 从歌单库详情页打开"分享"
function openSongShareFromDetail() {
  if (songLibDetailCurrent) openMusicShare(songLibDetailCurrent.id);
}
function openSongNowPlaying(id) {
  const s = songLibrary.find(x => x.id === id);
  if (!s) return;
  nowPlayingSong = s;
  nowPlayingKeyIndex = (songLibDetailCurrent && songLibDetailCurrent.id === s.id) ? songLibDetailKeyIndex : 0;
  closeAllNowPlayingPanels();
  renderNowPlaying();
  // 若这首歌还没有在播放，且存在可直接播放的音频文件链接，自动开始播放（列表播放模式）
  const audioLinks = getAudioLinksForTitle(s.title);
  const alreadyPlayingThis = musicPlayerSongTitle === s.title && loadedAudioLinkId;
  if (audioLinks.length && !alreadyPlayingThis) {
    quickPlaySongAudio(s.title);
  } else if (audioLinks.length) {
    musicPlayerSongTitle = s.title;
  }
  document.getElementById('songLibDetailOverlay')?.classList.remove('open');
  document.getElementById('nowPlayingOverlay').classList.add('open');
  renderNowPlayingTransport();
}
function closeNowPlaying() {
  document.getElementById('nowPlayingOverlay').classList.remove('open');
  closeAllNowPlayingPanels();
  closeNowPlayingMoreMenu();
  if (loadedAudioLinkId && globalAudioEl) showFloatingAudioBar();
}
// 保持"正在播放"页面与当前实际播放的曲目同步（上一首/下一首/自动切歌时调用）
function syncNowPlayingToCurrentTrack() {
  if (!document.getElementById('nowPlayingOverlay')?.classList.contains('open')) return;
  const entry = findSongLibEntryByTitle(musicPlayerSongTitle);
  if (entry) {
    nowPlayingSong = entry;
    nowPlayingKeyIndex = 0;
    renderNowPlaying();
  }
}
function renderNowPlaying() {
  const s = nowPlayingSong;
  if (!s) return;
  const key = s.keys[nowPlayingKeyIndex] || s.keys[0] || null;
  document.getElementById('npSheetImgWrap').innerHTML = key?.src
    ? `<img src="${key.src}" alt="${escapeHtml(s.title)}" onclick="openLightboxFromNowPlaying()">`
    : `<div class="np-sheet-placeholder"><i class="ti ti-music"></i></div>`;
  document.getElementById('npSongTitle').textContent = s.title;
  document.getElementById('npSongBand').textContent = s.band || s.songbook || '';
  renderNowPlayingFavBtn();
  const tags = [];
  if (s.keys.length > 1) tags.push(`<button class="np-tag-chip" onclick="openTransposePanel()">${s.keys.length}个调</button>`);
  tags.push(`<span class="np-tag-chip static">${escapeHtml(getSongLibKeyDisplayLabel(key || {}))}</span>`);
  tags.push(`<span class="np-tag-chip static">简谱</span>`);
  document.getElementById('npTagsRow').innerHTML = tags.join('');
  const lyricsLines = (s.lyrics || '').split('\n').map(l => l.trim()).filter(Boolean);
  nowPlayingLrcLines = parseLrc(s.lyricsLrc);
  nowPlayingLrcActiveIndex = -1;
  const lrcTexts = nowPlayingLrcLines.map(l => l.text).filter(Boolean);
  const previewSource = lrcTexts.length ? lrcTexts : lyricsLines;
  document.getElementById('npLyricsPreview').innerHTML = previewSource.length
    ? previewSource.slice(0, 2).map(l => `<div>${escapeHtml(l)}</div>`).join('')
    : `<div class="np-lyrics-preview-empty">暂无歌词，点击"歌词"添加</div>`;
  renderNowPlayingLyricsPanel();
  renderNowPlayingTransposePanel();
  renderNowPlayingTransport();
}
function renderNowPlayingFavBtn() {
  const s = nowPlayingSong;
  if (!s) return;
  const isFav = isSongLibFavorite(s.id);
  const btn = document.getElementById('npFavBtn');
  if (btn) { btn.classList.toggle('active', isFav); btn.innerHTML = `<i class="ti ${isFav ? 'ti-heart-filled' : 'ti-heart'}"></i>`; }
  const moreBtn = document.getElementById('npMoreFavBtn');
  if (moreBtn) moreBtn.innerHTML = `<i class="ti ${isFav ? 'ti-heart-filled' : 'ti-heart'}"></i>${isFav ? '取消收藏' : '收藏'}`;
}
function toggleNowPlayingFavorite() {
  if (!nowPlayingSong) return;
  toggleSongLibFavorite(nowPlayingSong.id);
  renderNowPlayingFavBtn();
}
// 点击歌谱大图：放大查看
function openLightboxFromNowPlaying() {
  const s = nowPlayingSong;
  const key = s?.keys[nowPlayingKeyIndex];
  if (!key?.src) return;
  const label = getSongLibKeyDisplayLabel(key);
  openLightboxWithList([{ title: `${s.title}${key.label ? '（' + label + '）' : ''}`, src: key.src }], 0);
}
function downloadCurrentNowPlayingImage() {
  const s = nowPlayingSong;
  const key = s?.keys[nowPlayingKeyIndex];
  if (!key?.src) { showToast('这首诗歌暂无谱子图片'); return; }
  const label = key.label ? `-${key.label}` : '';
  const ext = (key.src.split('?')[0].split('.').pop() || 'jpg').slice(0, 4);
  triggerFileDownload(key.src, `${sanitizeFileName(s.title)}${label}.${/^[a-zA-Z0-9]+$/.test(ext) ? ext : 'jpg'}`);
}

// ── 播放/暂停/进度/模式：直接复用悬浮播放条共用的全局音频状态 ──
function renderNowPlayingTransport() {
  const playBtn = document.getElementById('npPlayBtn');
  if (playBtn) {
    const playing = globalAudioEl && !globalAudioEl.paused && loadedAudioLinkId && musicPlayerSongTitle === nowPlayingSong?.title;
    playBtn.innerHTML = playing ? '<i class="ti ti-player-pause"></i>' : '<i class="ti ti-player-play"></i>';
  }
  const modeBtn = document.getElementById('npModeBtn');
  if (modeBtn) {
    modeBtn.innerHTML = audioRepeatOne ? '<i class="ti ti-repeat-once"></i>' : '<i class="ti ti-repeat"></i>';
    modeBtn.classList.toggle('active', audioRepeatOne || audioPlaylistMode);
    modeBtn.title = audioRepeatOne ? '单曲循环' : (audioPlaylistMode ? '列表循环' : '顺序播放');
  }
  updateNowPlayingProgress();
}
function updateNowPlayingProgress() {
  const slider = document.getElementById('npProgressSlider');
  const curEl = document.getElementById('npCurTime');
  const durEl = document.getElementById('npDurTime');
  if (!slider || nowPlayingSeeking) return;
  const el = globalAudioEl;
  const isCurrentTrack = el && loadedAudioLinkId && musicPlayerSongTitle === nowPlayingSong?.title;
  if (!isCurrentTrack || !el.duration || isNaN(el.duration)) {
    slider.value = 0; if (curEl) curEl.textContent = '00:00'; if (durEl) durEl.textContent = '00:00';
    return;
  }
  slider.value = Math.round((el.currentTime / el.duration) * 1000);
  if (curEl) curEl.textContent = formatPlayTime(el.currentTime);
  if (durEl) durEl.textContent = formatPlayTime(el.duration);
  updateNowPlayingLrcHighlight();
}
function formatPlayTime(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
function onNowPlayingSeekInput(val) {
  nowPlayingSeeking = true;
  const el = document.getElementById('npCurTime');
  if (el && globalAudioEl?.duration) el.textContent = formatPlayTime((val / 1000) * globalAudioEl.duration);
}
function onNowPlayingSeekChange(val) {
  nowPlayingSeeking = false;
  if (globalAudioEl && globalAudioEl.duration && musicPlayerSongTitle === nowPlayingSong?.title) {
    globalAudioEl.currentTime = (val / 1000) * globalAudioEl.duration;
  }
}
function cycleNowPlayingMode() {
  if (!nowPlayingSong) return;
  const audioLinks = getAudioLinksForTitle(nowPlayingSong.title);
  if (!audioRepeatOne && !audioPlaylistMode) toggleAudioRepeatOne();
  else if (audioRepeatOne) { toggleAudioRepeatOne(); if (audioLinks.length > 1 || getFilteredSongLibrary().length > 1) toggleAudioPlaylistMode(); }
  else toggleAudioPlaylistMode();
  renderNowPlayingTransport();
}

// ── 滑出面板：完整歌词 / 变调(切换版本) / 播放列表 —— 三者共用同一套开关逻辑 ──
function closeAllNowPlayingPanels() {
  ['npLyricsPanel', 'npTransposePanel', 'npQueuePanel'].forEach(id => document.getElementById(id)?.classList.remove('show'));
  document.getElementById('npSlidePanelBackdrop')?.classList.remove('show');
}
function toggleNowPlayingLyrics() {
  const panel = document.getElementById('npLyricsPanel');
  if (!panel) return;
  if (panel.classList.contains('show')) { closeAllNowPlayingPanels(); return; }
  closeAllNowPlayingPanels();
  renderNowPlayingLyricsPanel();
  panel.classList.add('show');
  document.getElementById('npSlidePanelBackdrop')?.classList.add('show');
}
function renderNowPlayingLyricsPanel() {
  const s = nowPlayingSong;
  const body = document.getElementById('npLyricsPanelBody');
  if (!s || !body) return;
  if (nowPlayingLrcLines.length) {
    body.innerHTML = `<div class="np-lrc-list" id="npLrcList">` +
      nowPlayingLrcLines.map((l, i) => `<div class="np-lrc-line" onclick="seekNowPlayingToLrcLine(${i})">${escapeHtml(l.text || '♪')}</div>`).join('') +
      `</div>`;
    nowPlayingLrcActiveIndex = -1;
    updateNowPlayingLrcHighlight(true);
    return;
  }
  body.innerHTML = s.lyrics
    ? `<div class="np-lyrics-full">${escapeHtml(s.lyrics)}</div>`
    : `<div class="np-lyrics-preview-empty">这首诗歌还没有录入歌词，可前往歌单库详情页添加</div>`;
}
// 点击某一行动态歌词：跳转播放进度到该行的时间戳
function seekNowPlayingToLrcLine(i) {
  const line = nowPlayingLrcLines[i];
  if (!line || !globalAudioEl || musicPlayerSongTitle !== nowPlayingSong?.title) return;
  globalAudioEl.currentTime = line.time;
  updateNowPlayingProgress();
}
// 根据当前播放进度，高亮对应的动态歌词行，并在歌词面板打开时自动滚动到可见区域；
// 同时把当前行（及下一行）同步到收起状态下的歌词预览区
function updateNowPlayingLrcHighlight(force) {
  if (!nowPlayingLrcLines.length) return;
  const el = globalAudioEl;
  const isCurrentTrack = el && loadedAudioLinkId && musicPlayerSongTitle === nowPlayingSong?.title;
  const t = isCurrentTrack ? el.currentTime : 0;
  let idx = -1;
  for (let i = 0; i < nowPlayingLrcLines.length; i++) {
    if (nowPlayingLrcLines[i].time <= t + 0.05) idx = i; else break;
  }
  if (idx === nowPlayingLrcActiveIndex && !force) return;
  nowPlayingLrcActiveIndex = idx;
  const list = document.getElementById('npLrcList');
  if (list) {
    [...list.children].forEach((child, i) => child.classList.toggle('active', i === idx));
    const activeEl = idx >= 0 ? list.children[idx] : null;
    const panel = document.getElementById('npLyricsPanel');
    if (activeEl && panel && panel.classList.contains('show')) {
      activeEl.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }
  const previewEl = document.getElementById('npLyricsPreview');
  if (previewEl) {
    const cur = idx >= 0 ? nowPlayingLrcLines[idx].text : (nowPlayingLrcLines[0]?.text || '');
    const next = nowPlayingLrcLines[idx + 1]?.text || '';
    previewEl.innerHTML = `<div class="np-lrc-preview-cur">${escapeHtml(cur || '♪')}</div>` +
      (next ? `<div class="np-lrc-preview-next">${escapeHtml(next)}</div>` : '');
  }
}
function openTransposePanel() {
  const panel = document.getElementById('npTransposePanel');
  if (!panel) return;
  closeAllNowPlayingPanels();
  renderNowPlayingTransposePanel();
  panel.classList.add('show');
  document.getElementById('npSlidePanelBackdrop')?.classList.add('show');
}
function closeTransposePanel() {
  document.getElementById('npTransposePanel')?.classList.remove('show');
  document.getElementById('npSlidePanelBackdrop')?.classList.remove('show');
}
function renderNowPlayingTransposePanel() {
  const s = nowPlayingSong;
  const wrap = document.getElementById('npTransposeList');
  if (!s || !wrap) return;
  if (!s.keys.length) { wrap.innerHTML = `<div class="np-lyrics-preview-empty">这首诗歌还没有上传谱子图片</div>`; return; }
  wrap.innerHTML = s.keys.map((k, i) => `
    <button class="np-key-option${i === nowPlayingKeyIndex ? ' active' : ''}" onclick="selectNowPlayingKey(${i})">
      <span><i class="ti ti-music" style="margin-right:6px"></i>${escapeHtml(getSongLibKeyDisplayLabel(k))}</span>
      <i class="ti ti-check check"></i>
    </button>`).join('');
}
function selectNowPlayingKey(idx) {
  nowPlayingKeyIndex = idx;
  renderNowPlaying();
  closeTransposePanel();
}
function openNowPlayingQueue() {
  const panel = document.getElementById('npQueuePanel');
  if (!panel) return;
  closeAllNowPlayingPanels();
  renderNowPlayingQueue();
  panel.classList.add('show');
  document.getElementById('npSlidePanelBackdrop')?.classList.add('show');
}
function closeNowPlayingQueue() {
  document.getElementById('npQueuePanel')?.classList.remove('show');
  document.getElementById('npSlidePanelBackdrop')?.classList.remove('show');
}
function renderNowPlayingQueue() {
  const wrap = document.getElementById('npQueueList');
  if (!wrap) return;
  const list = getFilteredSongLibrary().filter(s => getAudioLinksForTitle(s.title).length > 0);
  if (!list.length) { wrap.innerHTML = `<div class="np-queue-empty">歌单库里暂时没有可直接播放的音频文件</div>`; return; }
  wrap.innerHTML = list.map(s => {
    const active = s.title.trim().toLowerCase() === (musicPlayerSongTitle || '').trim().toLowerCase();
    const safeTitle = escapeHtml(s.title).replace(/'/g, "\\'");
    return `<button class="np-queue-item${active ? ' active' : ''}" onclick="playFromNowPlayingQueue('${safeTitle}')">
      <i class="ti ${active ? 'ti-volume' : 'ti-music'} playing-icon"></i>
      <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(s.title)}</span>
      ${s.band ? `<span style="color:var(--text-4);font-size:11.5px;flex-shrink:0">${escapeHtml(s.band)}</span>` : ''}
    </button>`;
  }).join('');
}
function playFromNowPlayingQueue(title) {
  const s = findSongLibEntryByTitle(title);
  const audioLinks = getAudioLinksForTitle(title);
  if (s && audioLinks.length) {
    startPlaylistSong(title, audioLinks[0]);
    nowPlayingSong = s;
    nowPlayingKeyIndex = 0;
    renderNowPlaying();
  }
  closeNowPlayingQueue();
}

// ── 更多菜单 ──
function toggleNowPlayingMoreMenu() {
  const menu = document.getElementById('npMoreMenu');
  if (!menu) return;
  menu.classList.toggle('show');
}
function closeNowPlayingMoreMenu() {
  document.getElementById('npMoreMenu')?.classList.remove('show');
}

// ── 节拍器：Web Audio 打点，不依赖任何外部音频文件 ──
let metronomeTimer = null;
let metronomeCtx = null;
const METRONOME_BPM = 80;
function toggleMetronome() {
  const btn = document.getElementById('npMetronomeBtn');
  if (metronomeTimer) {
    clearInterval(metronomeTimer);
    metronomeTimer = null;
    btn?.classList.remove('active');
    showToast('节拍器已停止');
    return;
  }
  try {
    metronomeCtx = metronomeCtx || new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) { showToast('当前浏览器不支持节拍器'); return; }
  const tick = () => {
    if (!metronomeCtx) return;
    const osc = metronomeCtx.createOscillator();
    const gain = metronomeCtx.createGain();
    osc.type = 'sine'; osc.frequency.value = 1000;
    gain.gain.setValueAtTime(0.16, metronomeCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, metronomeCtx.currentTime + 0.05);
    osc.connect(gain); gain.connect(metronomeCtx.destination);
    osc.start(); osc.stop(metronomeCtx.currentTime + 0.06);
  };
  tick();
  metronomeTimer = setInterval(tick, Math.round(60000 / METRONOME_BPM));
  btn?.classList.add('active');
  showToast(`节拍器已开启 · ${METRONOME_BPM} BPM`);
}

// ══════════════════════════════════════════════════════════
// ── Share Music：分享卡片 + 二维码 + 分享渠道 ────────────
// ══════════════════════════════════════════════════════════
let musicShareSong = null;
function openMusicShare(id) {
  const s = id ? songLibrary.find(x => x.id === id) : nowPlayingSong;
  if (!s) return;
  musicShareSong = s;
  renderMusicShareCard();
  document.getElementById('musicShareOverlay').classList.add('open');
}
function closeMusicShare() {
  document.getElementById('musicShareOverlay').classList.remove('open');
  restoreShareMeta();
}
function getMusicShareUrl(s) {
  const url = new URL(location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('song', s.id);
  return url.toString();
}
function renderMusicShareCard() {
  const s = musicShareSong;
  if (!s) return;
  const key = s.keys[nowPlayingSong?.id === s.id ? nowPlayingKeyIndex : 0] || s.keys[0] || null;
  document.getElementById('msCardThumb').innerHTML = key?.src
    ? `<img src="${key.src}" alt="${escapeHtml(s.title)}">`
    : `<i class="ti ti-photo"></i>`;
  document.getElementById('msCardTitle').textContent = s.title;
  document.getElementById('msCardBand').textContent = s.band || s.songbook || '诗歌库';
  const tags = [];
  if (s.keys.length) tags.push(`<span><i class="ti ti-music"></i>${s.keys.length}个调</span>`);
  tags.push(`<span><i class="ti ti-layout-grid"></i>简谱</span>`);
  document.getElementById('msCardTags').innerHTML = tags.join('');
  const lyricsLines = (s.lyrics || '').split('\n').map(l => l.trim()).filter(Boolean);
  document.getElementById('msCardQuote').innerHTML = lyricsLines.length
    ? lyricsLines.slice(0, 2).map(l => `<div>${escapeHtml(l)}</div>`).join('')
    : `<div>愿这首诗歌，带给你安慰与力量</div>`;
  const qrCanvas = document.getElementById('msCardQr');
  if (qrCanvas) {
    if (typeof QRCode !== 'undefined') {
      QRCode.toCanvas(qrCanvas, getMusicShareUrl(s), {
        width: 96, margin: 0, color: { dark: '#1a3d33', light: '#ffffff' }
      }, (err) => { if (err) console.error('二维码生成失败：', err); });
    } else {
      // 二维码库没能加载成功（比如 CDN 抽风），别默默什么都不画，
      // 至少在控制台留个线索方便排查，不然看起来像是"卡死"了
      console.error('二维码生成失败：QRCode 库未加载（typeof QRCode === "undefined"）');
    }
  }
  // 动态更新页面标题和 OG 分享信息，这样如果是在微信自带浏览器里，
  // 用户点右上角"⋯"用微信原生的「发送给朋友」/「分享到朋友圈」时，
  // 预览卡片上看到的标题和封面图会是这首歌的，而不是首页的通用标题
  updateShareMeta(`${s.title} · 诗歌库分享`, lyricsLines[0] || '来自诗歌库的分享', key?.src || '');
}
// 记录页面原本的标题/描述，分享面板关闭后恢复回去
let _origPageMeta = null;
function updateShareMeta(title, desc, image) {
  if (!_origPageMeta) {
    _origPageMeta = {
      title: document.title,
      desc: document.getElementById('metaDescTag')?.content || '',
      ogTitle: document.getElementById('metaOgTitleTag')?.content || '',
      ogDesc: document.getElementById('metaOgDescTag')?.content || '',
      ogImage: document.getElementById('metaOgImageTag')?.content || '',
    };
  }
  document.title = title;
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.content = val; };
  set('metaDescTag', desc);
  set('metaOgTitleTag', title);
  set('metaOgDescTag', desc);
  set('metaOgImageTag', image);
}
function restoreShareMeta() {
  if (!_origPageMeta) return;
  document.title = _origPageMeta.title;
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.content = val; };
  set('metaDescTag', _origPageMeta.desc);
  set('metaOgTitleTag', _origPageMeta.ogTitle);
  set('metaOgDescTag', _origPageMeta.ogDesc);
  set('metaOgImageTag', _origPageMeta.ogImage);
  _origPageMeta = null;
}
async function copyMusicShareLink() {
  const s = musicShareSong;
  if (!s) return;
  const url = getMusicShareUrl(s);
  try {
    await navigator.clipboard.writeText(url);
    showToast('✅ 链接已复制');
  } catch (e) {
    showToast(url);
  }
}
// 保存图片：直接下载当前调的谱子图片
function saveMusicShareImage() {
  const s = musicShareSong;
  const key = s?.keys[0];
  if (!key?.src) { showToast('这首诗歌暂无谱子图片'); return; }
  const ext = (key.src.split('?')[0].split('.').pop() || 'jpg').slice(0, 4);
  triggerFileDownload(key.src, `${sanitizeFileName(s.title)}.${/^[a-zA-Z0-9]+$/.test(ext) ? ext : 'jpg'}`);
}
// 保存海报：直接把屏幕上正在显示的分享卡片（#msCard）原样截图导出，
// 不再另外用 canvas 手工重画一遍——这样保证导出的海报跟你屏幕上看到的
// 排版、字号、间距永远一致，以后卡片样式改了也不用同步维护两套代码
async function saveMusicSharePoster() {
  const s = musicShareSong;
  if (!s) return;
  if (typeof html2canvas === 'undefined') {
    showToast('海报生成组件加载失败，请检查网络后重试');
    return;
  }
  showToast('海报生成中…');
  const cardEl = document.getElementById('msCard');
  try {
    // scale 调高一些，保证导出的图片足够清晰（不会因为手机屏幕本身分辨率一般而显得模糊）
    const scale = Math.max(3, (window.devicePixelRatio || 1) * 2);
    const canvas = await html2canvas(cardEl, {
      backgroundColor: '#ffffff',
      scale,
      useCORS: true,
      logging: false,
    });
    const a = document.createElement('a');
    a.download = `${sanitizeFileName(s.title)}-分享海报.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
    showToast('✅ 海报已生成，正在下载');
  } catch (e) {
    console.error('生成海报失败', e);
    showToast('海报生成失败（可能是图片跨域限制），可尝试"保存图片"');
  }
}

// 页面加载时若带有 ?song=<id> 参数，自动打开对应诗歌的播放页（用于分享二维码/链接跳转）
function checkSongShareLinkFromUrl() {
  try {
    const id = new URLSearchParams(location.search).get('song');
    if (!id) return;
    const s = songLibrary.find(x => x.id === id);
    if (s) setTimeout(() => openSongNowPlaying(s.id), 300);
  } catch (e) { /* ignore */ }
}

let songLibLyricsEditing = false;
// 解析 LRC 格式动态歌词：[mm:ss.xx]歌词内容，支持一行多个时间戳
function parseLrc(text) {
  if (!text) return [];
  const timeTag = /\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
  const result = [];
  text.split('\n').forEach(line => {
    const tags = [...line.matchAll(timeTag)];
    if (!tags.length) return;
    const content = line.replace(timeTag, '').trim();
    tags.forEach(m => {
      const min = parseInt(m[1], 10) || 0;
      const sec = parseInt(m[2], 10) || 0;
      const msRaw = m[3] || '0';
      const ms = parseInt(msRaw.padEnd(3, '0').slice(0, 3), 10) || 0;
      result.push({ time: min * 60 + sec + ms / 1000, text: content });
    });
  });
  result.sort((a, b) => a.time - b.time);
  return result;
}
function renderSongLibLyrics(){
  const s = songLibDetailCurrent;
  const actionsEl = document.getElementById('songLibLyricsActions');
  const bodyEl = document.getElementById('songLibLyricsBody');
  if (!s || !actionsEl || !bodyEl) return;
  if (songLibLyricsEditing) {
    actionsEl.innerHTML = '';
    bodyEl.innerHTML = `<div class="song-lib-lyrics-edit">
      <textarea id="songLibLyricsTextarea" placeholder="逐行输入完整歌词…">${escapeHtml(s.lyrics)}</textarea>
      <div class="song-lib-lyrics-edit-actions">
        <button class="btn-cancel" onclick="cancelLyricsEdit()">取消</button>
        <button class="btn-save" onclick="saveLyricsEdit()">保存</button>
      </div>
    </div>`;
    return;
  }
  actionsEl.innerHTML = s.lyrics
    ? `<button class="song-lib-lyrics-link-btn" onclick="downloadCurrentSongLibLyrics()"><i class="ti ti-download"></i>下载歌词</button>
       <button class="song-lib-lyrics-link-btn" onclick="openLyricsEdit()"><i class="ti ti-edit"></i>编辑</button>`
    : `<button class="song-lib-lyrics-link-btn" onclick="openLyricsEdit()"><i class="ti ti-plus"></i>添加歌词</button>`;
  bodyEl.innerHTML = s.lyrics
    ? `<div class="song-lib-lyrics-preview">${escapeHtml(s.lyrics)}</div>`
    : `<div class="song-lib-lyrics-empty">还没有录入纯文字歌词，添加后即可一键下载不带任何涂鸦/标记的完整歌词</div>`;
}
function openLyricsEdit(){
  songLibLyricsEditing = true;
  renderSongLibLyrics();
  const ta = document.getElementById('songLibLyricsTextarea');
  if (ta) ta.focus();
}
function cancelLyricsEdit(){
  songLibLyricsEditing = false;
  if (songLibDetailCurrent) renderSongLibLyrics();
}
async function saveLyricsEdit(){
  const s = songLibDetailCurrent;
  if (!s) return;
  const ta = document.getElementById('songLibLyricsTextarea');
  s.lyrics = (ta?.value || '').trim();
  persistSongLibrary();
  songLibLyricsEditing = false;
  renderSongLibLyrics();
  showToast('✅ 歌词已保存');
  await syncSongLibraryToRemote();
}
function downloadCurrentSongLibLyrics(){
  const s = songLibDetailCurrent;
  if (!s || !s.lyrics) return;
  const content = `${s.title}\n\n${s.lyrics}\n`;
  downloadTextFile(content, `${sanitizeFileName(s.title)}-歌词.txt`);
}

// ── 动态歌词（LRC 时间轴）：管理员在歌单库详情页录入，播放时逐行同步高亮 ──
let songLibLrcEditing = false;
function renderSongLibLrc(){
  const s = songLibDetailCurrent;
  const sectionEl = document.getElementById('songLibLrcSection');
  const actionsEl = document.getElementById('songLibLrcActions');
  const bodyEl = document.getElementById('songLibLrcBody');
  if (!sectionEl || !actionsEl || !bodyEl) return;
  if (!s || !isAdmin) { sectionEl.style.display = 'none'; return; }
  sectionEl.style.display = '';
  if (songLibLrcEditing) {
    actionsEl.innerHTML = '';
    bodyEl.innerHTML = `<div class="song-lib-lyrics-edit">
      <textarea id="songLibLrcTextarea" placeholder="逐行输入 LRC 格式歌词，如：&#10;[00:00.72]吹起复兴的风&#10;[00:04.20]我们的神&#10;[00:07.50]来点燃这地 我们呼求">${escapeHtml(s.lyricsLrc)}</textarea>
      <div class="song-lib-lyrics-edit-actions">
        <button class="btn-cancel" onclick="cancelLrcEdit()">取消</button>
        <button class="btn-save" onclick="saveLrcEdit()">保存</button>
      </div>
    </div>`;
    return;
  }
  const parsed = parseLrc(s.lyricsLrc);
  actionsEl.innerHTML = s.lyricsLrc
    ? `<button class="song-lib-lyrics-link-btn" onclick="openLrcEdit()"><i class="ti ti-edit"></i>编辑</button>
       <button class="song-lib-lyrics-link-btn" style="color:#e74c3c" onclick="clearLrcEdit()"><i class="ti ti-trash"></i>清除</button>`
    : `<button class="song-lib-lyrics-link-btn" onclick="openLrcEdit()"><i class="ti ti-plus"></i>添加</button>`;
  bodyEl.innerHTML = s.lyricsLrc
    ? `<div class="song-lib-lyrics-preview">已设置 ${parsed.length} 行同步歌词，播放时会随进度逐行高亮显示</div>`
    : `<div class="song-lib-lyrics-empty">还没有设置动态歌词。录入 LRC 格式的时间轴歌词后，播放页会随播放进度逐行同步高亮</div>`;
}
function openLrcEdit(){
  if (!isAdmin) return;
  songLibLrcEditing = true;
  renderSongLibLrc();
  const ta = document.getElementById('songLibLrcTextarea');
  if (ta) ta.focus();
}
function cancelLrcEdit(){
  songLibLrcEditing = false;
  if (songLibDetailCurrent) renderSongLibLrc();
}
async function saveLrcEdit(){
  const s = songLibDetailCurrent;
  if (!s || !isAdmin) return;
  const ta = document.getElementById('songLibLrcTextarea');
  const raw = (ta?.value || '').trim();
  if (raw && !parseLrc(raw).length) {
    showToast('⚠️ 未识别到时间戳，格式应为 [分:秒.毫秒]歌词，如 [00:00.72]吹起复兴的风');
    return;
  }
  s.lyricsLrc = raw;
  persistSongLibrary();
  songLibLrcEditing = false;
  renderSongLibLrc();
  showToast('✅ 动态歌词已保存');
  if (nowPlayingSong?.id === s.id) { nowPlayingLrcLines = parseLrc(s.lyricsLrc); nowPlayingLrcActiveIndex = -1; renderNowPlayingLyricsPanel(); }
  await syncSongLibraryToRemote();
}
async function clearLrcEdit(){
  const s = songLibDetailCurrent;
  if (!s || !isAdmin) return;
  s.lyricsLrc = '';
  persistSongLibrary();
  songLibLrcEditing = false;
  renderSongLibLrc();
  showToast('✅ 动态歌词已清除');
  if (nowPlayingSong?.id === s.id) { nowPlayingLrcLines = []; nowPlayingLrcActiveIndex = -1; renderNowPlayingLyricsPanel(); }
  await syncSongLibraryToRemote();
}


// ── Weekly sermon passages ───────────────────────────
function initSermonThemeMarquees(root=document){
  root.querySelectorAll('.sermon-marquee').forEach(el=>{
    const text=el.dataset.text||'';
    if(!text) return;
    el.setAttribute('title', text);
    el.classList.remove('is-overflowing');
    el.style.removeProperty('--marquee-distance');
    el.innerHTML='';
    const plain=document.createElement('span');
    plain.className='sermon-marquee-text';
    plain.textContent=text;
    el.appendChild(plain);
    if(plain.scrollWidth<=el.clientWidth+4) return;
    const first=document.createElement('span');
    first.className='sermon-marquee-text';
    first.textContent=text;
    const gap=document.createElement('span');
    gap.className='sermon-marquee-gap';
    const second=document.createElement('span');
    second.className='sermon-marquee-text';
    second.textContent=text;
    const track=document.createElement('div');
    track.className='sermon-marquee-track';
    track.appendChild(first);
    track.appendChild(gap);
    track.appendChild(second);
    el.innerHTML='';
    el.appendChild(track);
    const distance=first.scrollWidth+gap.getBoundingClientRect().width;
    el.style.setProperty('--marquee-distance', `${distance}px`);
    el.classList.add('is-overflowing');
  });
}
function closeSermonThemeDetail(e){
  if(!e || e.target===document.getElementById('sermonThemeDetailOverlay')){
    document.getElementById('sermonThemeDetailOverlay').classList.remove('open');
  }
}
function handleSermonThemeKeydown(event, key){
  if(event.key==='Enter' || event.key===' '){
    event.preventDefault();
    openSermonThemeDetail(key);
  }
}
function openSermonThemeDetail(key){
  const theme=getSermonThemeForKey(key).trim();
  if(!theme) return;
  const preacher=getSermonForKey(key).trim() || '待补充';
  const items=getSermonPassagesForKey(key);
  const audioUrl=getSafeExternalUrl(getSermonAudioForKey(key).trim());
  const d=new Date(key+'T00:00:00');
  const dateLabel=`${d.getMonth()+1}月${d.getDate()}日（${getDateNavLabel(d)}）`;
  const passageHtml=items.length
    ? `<div class="sermon-theme-detail-block">
        <div class="sermon-theme-detail-label">证道经文</div>
        <div class="sermon-theme-detail-passage-list">
          ${items.map(item=>`<span class="sermon-theme-detail-passage-item"><i class="ti ti-book-2"></i>${escapeHtml(formatSermonPassageRef(item))}</span>`).join('')}
        </div>
      </div>`
    : '';
  const audioHtml=audioUrl
    ? `<div class="sermon-theme-detail-block">
        <div class="sermon-theme-detail-label">讲道音频</div>
        <div class="sermon-theme-detail-value"><a class="sermon-audio-link" href="${escapeHtml(audioUrl)}" target="_blank" rel="noopener noreferrer"><i class="ti ti-headphones"></i>打开讲道音频链接</a></div>
      </div>`
    : '';
  document.getElementById('sermonThemeDetailTitle').textContent='证道详情';
  document.getElementById('sermonThemeDetailDate').textContent=dateLabel;
  document.getElementById('sermonThemeDetailBody').innerHTML=`
    <div class="sermon-theme-detail-block">
      <div class="sermon-theme-detail-label">证道人</div>
      <div class="sermon-theme-detail-value">${escapeHtml(preacher)}</div>
    </div>
    <div class="sermon-theme-detail-block">
      <div class="sermon-theme-detail-label">证道主题</div>
      <div class="sermon-theme-detail-value"><strong>${escapeHtml(theme)}</strong></div>
    </div>
    ${passageHtml}
    ${audioHtml}
  `;
  document.getElementById('sermonThemeDetailOverlay').classList.add('open');
}
function renderSermonPassages(key){
  const sec=document.getElementById('sermonPassageSection');
  if(!sec) return;
  const sermonTitle=getRelativeWeekSectionTitle(selectedSunday,'证道');
  const items=getSermonPassagesForKey(key);
  const theme=getSermonThemeForKey(key).trim();
  const preacher=getSermonForKey(key);
  const passageSummary=items.length
    ? escapeHtml(formatSermonPassageRef(items[0])) + (items.length>1?` 等${items.length}处`:'')
    : '（暂未设置）';
  const compactRows=`<div class="sermon-compact-rows">
      <div class="sermon-compact-row"><span class="sermon-compact-label">讲题</span><span class="sermon-compact-value">${theme?escapeHtml(theme):'（暂未设置）'}</span></div>
      <div class="sermon-compact-row"><span class="sermon-compact-label">经文</span><span class="sermon-compact-value">${passageSummary}</span></div>
      <div class="sermon-compact-row"><span class="sermon-compact-label">证道</span><span class="sermon-compact-value">${escapeHtml(preacher)}</span></div>
    </div>`;
  sec.innerHTML=`
    <div class="sermon-passage-card">
      <div class="section-title-row">
        <div class="sermon-section-head-left">
          <div class="sermon-section-icon"><i class="ti ti-book-2"></i></div>
          <span class="section-ttl">${sermonTitle}</span>
        </div>
      </div>
      ${compactRows}
      <button class="sermon-detail-btn" onclick="openSermonDetail('${key}')"><i class="ti ti-list-details"></i>查看详情</button>
    </div>`;
}
function openSermonDetail(key){
  const sermonPassageTitle=getRelativeWeekSectionTitle(selectedSunday,'证道经文');
  const items=getSermonPassagesForKey(key);
  const theme=getSermonThemeForKey(key).trim();
  const preacher=getSermonForKey(key);
  const audioUrl=getSermonAudioForKey(key).trim();
  const notes=getSermonNotesForKey(key).trim();
  const safeAudioUrl=getSafeExternalUrl(audioUrl);
  const d=new Date(key+'T00:00:00');
  const dateLabel=`${d.getMonth()+1}月${d.getDate()}日（${getDateNavLabel(d)}）`;
  const editBtn=isAdmin?`<button class="sermon-compact-edit-btn" onclick="closeSermonDetail();openSermonPassageEditor('${key}')"><i class="ti ti-edit"></i>编辑</button>`:'';
  const previewHtml=items.length
    ? `<div class="sermon-block-label">证道经文</div>
       <div class="sermon-preview-list" id="sermonDetailPreviewList">
        <div class="bible-loading">正在加载经文...</div>
      </div>`
    : `<div class="sermon-preview-empty"><i class="ti ti-book-off"></i>${sermonPassageTitle}尚未设置</div>`;
  const audioHtml=`<div class="sermon-extra-card">
      <div class="sermon-extra-label">讲道音频链接</div>
      ${safeAudioUrl
        ? `<a class="sermon-audio-link" href="${escapeHtml(safeAudioUrl)}" target="_blank" rel="noopener noreferrer"><i class="ti ti-headphones"></i>讲道音频链接</a>`
        : `<div class="sermon-extra-empty">${audioUrl ? '音频链接格式无效，请重新设置' : '暂未添加讲道音频链接'}</div>`}
    </div>`;
  const noteHtml=`<div class="sermon-extra-card">
      <div class="sermon-extra-label">讲道笔记</div>
      <textarea class="sermon-note-editor" id="sermonNotesEditor" placeholder="写下本周讲道笔记，内容只会保存在当前浏览器缓存中" oninput="queueSermonNotesSave('${key}')" onblur="flushSermonNotesSave('${key}')">${escapeHtml(notes)}</textarea>
      <div class="sermon-note-footer">
        <span class="sermon-note-hint">无需登录，自动保存到当前设备浏览器缓存</span>
        <span class="sermon-note-saved${notes.trim() ? ' show' : ''}" id="sermonNotesSaved">${notes.trim() ? '已保存到本地缓存' : ''}</span>
      </div>
    </div>`;
  document.getElementById('sermonDetailTitle').textContent='证道详情';
  document.getElementById('sermonDetailDate').textContent=dateLabel;
  document.getElementById('sermonDetailBody').innerHTML=`
    ${editBtn}
    <div class="sermon-theme-detail-block">
      <div class="sermon-theme-detail-label">证道人</div>
      <div class="sermon-theme-detail-value">${escapeHtml((preacher||'').trim()||'待定')}</div>
    </div>
    <div class="sermon-theme-detail-block">
      <div class="sermon-theme-detail-label">证道主题</div>
      <div class="sermon-theme-detail-value"><strong>${escapeHtml(theme||'暂未设置')}</strong></div>
    </div>
    ${previewHtml}
    ${audioHtml}
    ${noteHtml}
  `;
  document.getElementById('sermonDetailOverlay').classList.add('open');
  if(items.length) hydrateSermonPassagePreview(key, items);
}
function closeSermonDetail(e){
  if(!e || e.target===document.getElementById('sermonDetailOverlay')){
    document.getElementById('sermonDetailOverlay').classList.remove('open');
  }
}
async function hydrateSermonPassagePreview(key, items){
  const container=document.getElementById('sermonDetailPreviewList');
  if(!container) return;
  try{
    await loadBibleFile(currentBibleVersion);
    const index=bibleIndexCache[currentBibleVersion]||{};
    if(!document.getElementById('sermonDetailPreviewList')) return;
    container.innerHTML=items.map(item=>{
      const ref=formatSermonPassageRef(item);
      const verses=(index[`${item.bookAbbr.toUpperCase()}_${item.chapter}`]||[])
        .filter(v=>v.verse>=(Number(item.verseStart)||1)&&v.verse<=(Number(item.verseEnd)||Number(item.verseStart)||1));
      const preview=verses.length
        ? verses.map(v=>`<span style="color:var(--primary);font-weight:600;margin-right:4px">${v.verse}</span>${escapeHtml(v.text)}`).join(' ')
        : '未找到经文内容';
      return `<div class="sermon-preview-item" id="sermonPreviewItem-${key}-${item.bookAbbr}-${item.chapter}-${item.verseStart}-${item.verseEnd}" onclick="toggleSermonPreviewItem(this)">
        <div class="sermon-preview-head">
          <div class="sermon-preview-ref">${ref}</div>
          <div class="sermon-preview-tip">点击展开<i class="ti ti-chevron-down"></i></div>
        </div>
        <div class="sermon-preview-text-wrap">
          <div class="sermon-preview-text">${preview}</div>
          <div class="sermon-preview-actions">
            <button class="sermon-preview-link" onclick="event.stopPropagation();jumpToBibleLocation('${item.bookAbbr}',${item.chapter})"><i class="ti ti-arrow-right"></i>跳转圣经</button>
          </div>
        </div>
      </div>`;
    }).join('');
  }catch(err){
    if(document.getElementById('sermonDetailPreviewList')){
      if(isBibleSourceUnavailable(currentBibleVersion)){
        container.innerHTML='<div class="sermon-preview-empty"><i class="ti ti-book-off"></i>当前目录未放入圣经文本文件，暂时无法显示经文预览</div>';
      }else{
        console.error(err);
        container.innerHTML='<div class="sermon-preview-empty"><i class="ti ti-alert-circle"></i>经文预览加载失败</div>';
      }
    }
  }
}
function toggleSermonPreviewItem(el){
  if(!el) return;
  el.classList.toggle('open');
}
function openSermonPassageEditor(key){
  if(!isAdmin) return;
  sermonPassageEditKey=key;
  sermonPassageDraft=JSON.parse(JSON.stringify(getSermonPassagesForKey(key)));
  sermonThemeDraft=getSermonThemeForKey(key);
  sermonAudioDraft=getSermonAudioForKey(key);
  const d=new Date(key+'T00:00:00');
  document.getElementById('sermonPassageSub').textContent=`${d.getMonth()+1}月${d.getDate()}日（${getDateNavLabel(d)}）`;
  document.getElementById('sermonThemeInput').value=sermonThemeDraft;
  document.getElementById('sermonAudioInput').value=sermonAudioDraft;
  renderSermonPassageDraftList();
  setSermonDraftTestament(currentTestament||'ot');
  document.getElementById('sermonPassageOverlay').classList.add('open');
}
function closeSermonPassageEditor(e){
  if(!e || e.target===document.getElementById('sermonPassageOverlay')){
    document.getElementById('sermonPassageOverlay').classList.remove('open');
  }
}
function renderSermonPassageDraftList(){
  const list=document.getElementById('sermonPassageList');
  if(!list) return;
  if(!sermonPassageDraft.length){
    list.innerHTML='<div style="color:#bbb;font-size:13px;text-align:center;padding:8px 0">尚未添加证道经文</div>';
    return;
  }
  list.innerHTML=sermonPassageDraft.map((item,idx)=>`
    <div class="sermon-editor-row">
      <div class="sermon-editor-icon"><i class="ti ti-book-2"></i></div>
      <div class="sermon-editor-main">
        <div class="sermon-editor-name">${formatSermonPassageRef(item)}</div>
        <div class="sermon-editor-sub">支持一周添加多段经文，保存后将显示在本周页面</div>
      </div>
      <button class="remove-song-btn" onclick="removeSermonPassageDraft(${idx})"><i class="ti ti-trash"></i></button>
    </div>`).join('');
}
function removeSermonPassageDraft(idx){
  sermonPassageDraft.splice(idx,1);
  renderSermonPassageDraftList();
}
function setSermonDraftTestament(testament){
  sermonDraftTestament=testament;
  document.getElementById('sermonTestamentBtnOT').classList.toggle('active',testament==='ot');
  document.getElementById('sermonTestamentBtnNT').classList.toggle('active',testament==='nt');
  const bookSel=document.getElementById('sermonDraftBook');
  if(!bookSel) return;
  const books=testament==='nt'?BIBLE_BOOKS.slice(NT_START_INDEX):BIBLE_BOOKS.slice(0,NT_START_INDEX);
  bookSel.innerHTML=books.map(b=>`<option value="${b.abbr}">${b.name}</option>`).join('');
  bookSel.value=books[0]?.abbr||'gen';
  updateSermonDraftChapterOptions();
}
function updateSermonDraftChapterOptions(preferredChapter){
  const book=getBibleBookByAbbr(document.getElementById('sermonDraftBook')?.value)||BIBLE_BOOKS[0];
  const chapterSel=document.getElementById('sermonDraftChapter');
  if(!chapterSel) return;
  const current=preferredChapter||parseInt(chapterSel.value,10)||1;
  chapterSel.innerHTML=Array.from({length:book.chapters},(_,i)=>`<option value="${i+1}">第${i+1}章</option>`).join('');
  chapterSel.value=String(Math.min(current,book.chapters));
  updateSermonDraftVerseOptions();
}
async function updateSermonDraftVerseOptions(preferredStart, preferredEnd){
  const bookAbbr=document.getElementById('sermonDraftBook')?.value||'gen';
  const chapter=Number(document.getElementById('sermonDraftChapter')?.value||1);
  const startSel=document.getElementById('sermonDraftVerseStart');
  const endSel=document.getElementById('sermonDraftVerseEnd');
  if(!startSel||!endSel) return;
  let verseCount=1;
  try{
    await loadBibleFile(currentBibleVersion);
    const index=bibleIndexCache[currentBibleVersion]||{};
    const verses=index[`${bookAbbr.toUpperCase()}_${chapter}`]||[];
    verseCount=Math.max(verses.length,1);
  }catch(e){}
  const options=Array.from({length:verseCount},(_,i)=>`<option value="${i+1}">${i+1}节</option>`).join('');
  startSel.innerHTML=options;
  const start=Math.min(Number(preferredStart)||Number(startSel.value)||1,verseCount);
  startSel.value=String(start);
  startSel.dataset.totalVerses = String(verseCount);
  updateSermonDraftEndVerseOptions(preferredEnd);
}
function updateSermonDraftEndVerseOptions(preferredEnd){
  const startSel=document.getElementById('sermonDraftVerseStart');
  const endSel=document.getElementById('sermonDraftVerseEnd');
  if(!startSel||!endSel) return;
  const start=Number(startSel.value)||1;
  const verseCount=Math.max(Number(startSel.dataset.totalVerses)||start, start);
  const currentEnd=Number(preferredEnd)||Number(endSel.value)||start;
  endSel.innerHTML=Array.from({length:verseCount-start+1},(_,i)=>`<option value="${start+i}">${start+i}节</option>`).join('');
  const end=Math.max(start,Math.min(currentEnd,verseCount));
  endSel.value=String(end);
}
function syncSermonDraftVerseRange(){
  updateSermonDraftEndVerseOptions();
}
function addSermonPassageDraft(){
  const bookAbbr=document.getElementById('sermonDraftBook')?.value;
  const chapter=Number(document.getElementById('sermonDraftChapter')?.value||1);
  const verseStart=Number(document.getElementById('sermonDraftVerseStart')?.value||1);
  const verseEnd=Math.max(verseStart,Number(document.getElementById('sermonDraftVerseEnd')?.value||verseStart));
  if(!bookAbbr){ showToast('请先选择书卷'); return; }
  sermonPassageDraft.push({ bookAbbr, chapter, verseStart, verseEnd });
  renderSermonPassageDraftList();
  showToast('已添加证道经文');
}
function saveSermonPassages(){
  if(!sermonPassageEditKey) return;
  sermonThemeDraft=document.getElementById('sermonThemeInput')?.value.trim()||'';
  sermonAudioDraft=normalizeExternalUrlInput(document.getElementById('sermonAudioInput')?.value.trim()||'');
  if(sermonPassageDraft.length) sermonPassagesByDate[sermonPassageEditKey]=JSON.parse(JSON.stringify(sermonPassageDraft));
  else delete sermonPassagesByDate[sermonPassageEditKey];
  if(sermonThemeDraft) sermonThemesByDate[sermonPassageEditKey]=sermonThemeDraft;
  else delete sermonThemesByDate[sermonPassageEditKey];
  if(sermonAudioDraft) sermonAudioByDate[sermonPassageEditKey]=sermonAudioDraft;
  else delete sermonAudioByDate[sermonPassageEditKey];
  persistSermonPassages();
  persistSermonThemes();
  persistSermonAudio();
  closeSermonPassageEditor();
  render();
  showToast('✅ 证道内容已保存');
}
function jumpToBibleLocation(bookAbbr, chapter){
  openBiblePage();
  const targetTestament = isNewTestamentBook(bookAbbr) ? 'nt' : 'ot';
  if(targetTestament !== currentTestament) setTestamentFilter(targetTestament, true);
  const bookSel = document.getElementById('bibleBookSelect');
  if (bookSel) { bookSel.value = bookAbbr; updateBibleChapterOptions(chapter); }
  loadBibleChapter();
}
// ── Bible standalone page (entry: floating button) ────
function openBiblePage(){
  document.getElementById('biblePageOverlay').classList.add('open');
}
function closeBiblePage(){
  document.getElementById('biblePageOverlay').classList.remove('open');
}

// ── Render shifts (list or card view) ────────────────
// ── 本周暂未排班 ──────────────────────────────────────
function hasScheduledPeople(k){ return (scheduleData[k]||[]).some(s=>s.persons && s.persons.length); }
function emptyWeekDateLabel(k){ const d=weekEditorDate(k); return `${d.getMonth()+1}月${d.getDate()}日`; }
function renderEmptyWeek(key,list){
  const dates=Object.keys(scheduleData).filter(hasScheduledPeople).sort();
  const prev=dates.filter(k=>k<key).pop();
  const next=dates.find(k=>k>key);
  const title=`${getRelativeWeekSectionTitle(weekEditorDate(key),'')}暂未排班`;
  let body;
  if(isAdmin){
    body=`<p>可以直接排班${prev?'，或沿用上次名单再修改':''}</p>
      <button type="button" class="ew-btn" onclick="startScheduling()">开始排班</button>
      ${prev?`<button type="button" class="ew-btn ghost" onclick="copyPreviousSchedule('${key}','${prev}')">复制上次排班（${emptyWeekDateLabel(prev)}）</button>`:''}`;
  }else if(next){
    const lead=(scheduleData[next].find(s=>s.role==='主领')||{}).persons||[];
    body=`<p>下一次已排班</p>
      <div class="ew-next"><b>${emptyWeekDateLabel(next)}</b>${lead.length?`<span>主领 ${escapeHtml(lead.join('、'))}</span>`:''}</div>
      <button type="button" class="ew-btn" onclick="selectedSunday=weekEditorDate('${next}');render()">查看这一天</button>`;
  }else{
    body=`<p>安排好后会显示在这里</p>
      <div class="ew-verse">你们要休息，要知道我是神。<small>— 诗篇 46:10</small></div>`;
  }
  list.innerHTML=`<div class="ew-card"><i class="ti ti-calendar-off" aria-hidden="true"></i><h3>${title}</h3>${body}</div>`;
}
async function copyPreviousSchedule(key,from){
  if(!isAdmin || hasScheduledPeople(key)) return;
  if(!confirm(`把 ${emptyWeekDateLabel(from)} 的排班复制到 ${emptyWeekDateLabel(key)}？`)) return;
  // 只复制岗位和人员，请假标记不带过来
  scheduleData[key]=scheduleData[from].map(s=>({role:s.role,name:s.name,persons:[...(s.persons||[])],leavePersons:[]}));
  render();
  if(!initSupabaseClient()) return;
  try{
    await syncRemoteField('schedule_data', scheduleData);
    showToast('☁️ 排班已复制并同步到云端');
  }catch(e){
    console.error('同步排班失败', e);
    showToast('排班已复制到本地，但云端同步失败');
  }
}
function renderShifts(key){
  const shifts=scheduleData[key]||[];
  const list=document.getElementById('shiftList'); list.innerHTML='';
  if(!shifts.length){ renderEmptyWeek(key,list); return; }

  if(viewMode==='card'){
    const wrap=document.createElement('div'); wrap.className='card-view-list';
    shifts.forEach(s=>{
      const col=roleColors[s.role]||{bg:'#f0f0ee',text:'#444',badgeBg:'#888',badgeText:'#fff',icon:'ti-user'};
      const ec=isAdmin?' editable':'';
      const leaveSet=new Set(Array.isArray(s.leavePersons)?s.leavePersons:[]);
      const chips=s.persons.map(p=>{
        const onLeave=leaveSet.has(p);
        return `<span class="cvi-chip${onLeave?' cvi-chip-leave':''}">${escapeHtml(p)}${onLeave?'<i class="ti ti-calendar-off cvi-chip-leave-icon" title="已请假"></i>':''}</span>`;
      }).join('');
      const item=document.createElement('div');
      // 有自定义背景图：图片铺满 + 深色遮罩 + 白字（保证任何图片上文字都看得清）；
      // 图片下面垫一层分类主色，图片加载失败时也是清晰的深色卡片。没有图片则保持原来的颜色。
      const bgImg=getRoleBgImage(s.role);
      item.className=`card-view-item${ec}${bgImg?' has-bg-img':''}`;
      item.style.cssText=bgImg
        ? `background:linear-gradient(rgba(0,0,0,0.34),rgba(0,0,0,0.42)),${cssUrl(bgImg)} center/cover no-repeat,${col.badgeBg};color:#fff`
        : `background:${col.bg};color:${col.text}`;
      if(isAdmin) item.setAttribute('onclick',`openEditDrawer('${s.role}','${key}')`);
      item.innerHTML=`
        <button class="cvi-edit-btn" onclick="event.stopPropagation();openEditDrawer('${s.role}','${key}')"><i class="ti ti-user-edit"></i> 编辑</button>
        <div class="cvi-header">
          <div class="cvi-icon"><i class="ti ${col.icon}" style="color:${bgImg?'#fff':col.text}"></i></div>
          <span class="cvi-role">${s.role}</span>
        </div>
        <div class="cvi-chips">${chips}</div>`;
      wrap.appendChild(item);
    });
    list.appendChild(wrap);
  } else {
    list.appendChild(buildScheduleListCard(key,shifts));
  }
}
const LIST_ROLE_COLORS={'主领':'#ee7b2d','伴唱':'#4287e0','键盘':'#de5078','吉他':'#d89614','贝斯':'#4c9a4a','鼓':'#7d6bd6','教歌':'#1f9aa5'};
function buildScheduleListCard(key,shifts){
  const d=new Date(key+'T00:00:00');
  const total=new Set(shifts.flatMap(s=>s.persons)).size;
  const card=document.createElement('div'); card.className='sl-card'+(headerCollapsed?'':' open');
  const rows=shifts.map(s=>{
    const col=roleColors[s.role]||{icon:'ti-user'};
    const leaveSet=new Set(Array.isArray(s.leavePersons)?s.leavePersons:[]);
    const names=s.persons.map(p=>leaveSet.has(p)
      ?`<span class="sl-leave"><s>${escapeHtml(p)}</s><em>请假</em></span>`
      :`<span>${escapeHtml(p)}</span>`).join('<i class="sl-dot">·</i>');
    const edit=isAdmin?`title="点击修改" onclick="openEditDrawer('${s.role}','${key}')"`:'';
    return `<div class="sl-row${isAdmin?' editable':''}" style="--sl-color:${LIST_ROLE_COLORS[s.role]||'#888'};--sl-soft:${LIST_ROLE_COLORS[s.role]||'#888888'}22" ${edit}>
      <span class="sl-icon"><i class="ti ${col.icon}"></i></span>
      <span class="sl-role">${escapeHtml(s.role)}</span>
      <span class="sl-num">${s.persons.length}人</span>
      <div class="sl-names">${names}</div>
    </div>`;
  }).join('');
  card.innerHTML=`
    <button type="button" class="sl-head" onclick="openMonthOverview()" title="查看本月所有排班">
      <span class="sl-date">敬拜赞美<span class="sl-day">（${d.getMonth()+1}月${d.getDate()}日）</span></span>
      <span class="sl-total">共 ${total} 人<i class="ti ti-chevron-right"></i></span>
    </button>${rows}`;
  return card;
}
function render(){
  const d=selectedSunday, year=d.getFullYear(), month=d.getMonth();
  const sundays=getAllScheduleDatesOfMonth(year,month);
  const now=new Date();
  const zhWeek=['主日','周一','周二','周三','周四','周五','周六'];
  document.getElementById('hdrDay').textContent=`${now.getMonth()+1}月${now.getDate()}日`;
  const wt=document.getElementById('hdrWeekdayTag'); if(wt) wt.textContent = zhWeek[now.getDay()];
  const todayLabelEl=document.getElementById('hdrTodayLabel');
if(todayLabelEl){
  todayLabelEl.textContent = '今天';
}
  document.getElementById('hdrInfo').innerHTML=getSundayCountdownHtml();
  applyHeaderCardStyle();
  document.getElementById('hdrMini').textContent='敬拜排班表';
  const wl=document.getElementById('todayBtn');
  if(wl) wl.textContent=getRelativeWeekLabel(new Date(d));
  const lbl=document.getElementById('cardDateLabel');
  if(lbl) lbl.innerHTML=`${month+1}月${d.getDate()}日&nbsp;<span>${getDateNavLabel(d)}</span>`;
  const scheduleLabel=document.getElementById('scheduleSectionLabel');
  if(scheduleLabel) scheduleLabel.textContent=getRelativeWeekSectionTitle(d,'排班');
  const thisWeek=getCurrentWeekSunday(), thisKey=thisWeek?toKey(thisWeek):'';
  document.getElementById('hcbTitle').textContent=`${year}年${month+1}月`;
  document.getElementById('hcbBack').hidden = toKey(d)===thisKey;
  document.getElementById('hcbAdd').hidden = !isAdmin;
  // 日期导航条：本月所有主日 + 本月所有特别聚会日期，按日期先后排列
  const nav=document.getElementById('sundayNav'); nav.innerHTML='';
  sundays.forEach(s=>{
    const a=s.toDateString()===d.toDateString();
    const isCustom=s.getDay()!==0;
    const p=document.createElement('div');
    const filled=(scheduleData[toKey(s)]||[]).some(x=>x.persons && x.persons.length);
    p.className='sunday-pill'+(a?' active':'')+(isCustom?' custom-date':'')+(!a&&toKey(s)===thisKey?' this-week':'');
    const delBtn=(isCustom&&isAdmin)?`<button class="s-del-btn" onclick="event.stopPropagation();removeCustomEventDate('${toKey(s)}')" title="删除这个日期"><i class="ti ti-x"></i></button>`:'';
    p.innerHTML=`<span class="s-num">${s.getDate()}</span><span class="s-label">${getDateNavLabel(s)}</span>${headerCollapsed ? `<span class="hcb-dot ${filled?'ok':'no'}" title="${filled?'已排班':'未排班'}"></span>` : (a?'<span class="s-dot"></span>':'')}${delBtn}`;
    p.onclick=()=>{selectedSunday=s;render();};
    nav.appendChild(p);
  });
  // 展开状态沿用源码样式：管理员在日期条末尾添加特别日期
  if(isAdmin && !headerCollapsed){
    const addBtn=document.createElement('button');
    addBtn.className='sunday-pill-add';
    addBtn.title='添加特别聚会日期';
    addBtn.innerHTML='<i class="ti ti-plus"></i>';
    addBtn.onclick=(e)=>{ e.stopPropagation(); addCustomEventDate(); };
    nav.appendChild(addBtn);
  }
  // 日期多到放不下时，让选中的日期保持可见
  const on=nav.querySelector('.sunday-pill.active');
  if(on) nav.scrollLeft=on.offsetLeft-nav.offsetLeft-(nav.clientWidth-on.offsetWidth)/2;
  const key=toKey(d);
  const tbDate=document.getElementById('topbarDate');
  applyTopbarLogo();
  if(tbDate) tbDate.textContent=`${now.getMonth()+1}月${now.getDate()}日 ${zhWeek[now.getDay()]}`;
  renderMyEntry();
  renderNotice(key);
  renderSermonPassages(key);
  updateBackToTodayFab();

  // Inject bible card into #bibleSection once
  const bibleSec=document.getElementById('bibleSection');
  if(bibleSec && !bibleSec.hasChildNodes()){
    bibleSec.innerHTML=`
      <div class="bible-search-card" id="bibleCard">
        <div class="bible-body">
          <div class="bible-progress-row" id="bibleProgressRow"></div>

          <div class="bible-selectors">
            <div class="bible-version-row">
              <select class="bible-select" id="bibleVersionSelect" onchange="onBibleVersionChange()"></select>
            </div>
            <div class="testament-toggle">
              <button class="testament-btn active" id="testamentBtnOT" onclick="setTestamentFilter('ot')">旧约</button>
              <button class="testament-btn" id="testamentBtnNT" onclick="setTestamentFilter('nt')">新约</button>
            </div>
            <div class="bible-book-chapter-row">
              <select class="bible-select" id="bibleBookSelect" onchange="updateBibleChapterOptions()"></select>
              <select class="bible-select bible-chapter-select" id="bibleChapterSelect" onchange="loadBibleChapter()"></select>
            </div>
          </div>

          <div class="bible-toolbar">
            <div class="bible-nav-group">
              <button class="bible-nav-btn" id="bibleChapPrev" onclick="stepBibleChapter(-1)" title="上一章"><i class="ti ti-chevron-left"></i></button>
              <span class="bible-nav-label" id="bibleNavLabel"></span>
              <button class="bible-nav-btn" id="bibleChapNext" onclick="stepBibleChapter(1)" title="下一章"><i class="ti ti-chevron-right"></i></button>
            </div>
            <div class="bible-tool-row">
              <button class="bible-search-btn" onclick="loadBibleChapter()"><i class="ti ti-book"></i>读取本章</button>
            </div>
            <div class="bible-tool-group">
              <div class="tool-icons-left">
                <button class="bible-tool-btn" id="bibleFontBtn" onclick="toggleFontPopover(event)" title="字体大小"><i class="ti ti-text-size"></i></button>
                <button class="bible-tool-btn" onclick="openBibleFullscreen()" title="全屏阅读"><i class="ti ti-maximize"></i></button>
              </div>
              <button class="bible-tool-btn bookmarks-entry-btn" onclick="openBookmarks()" title="经文收藏"><i class="ti ti-star"></i>收藏</button>
            </div>
          </div>

          <div class="bible-result-list" id="bibleResultList"></div>
          <div class="bible-source-link" id="bibleSourceLink"></div>
        </div>
      </div>`;
    initBibleSelectors();
  }

  renderSongs(key);
  renderShifts(key);
  renderDesktopPanels(key);
  updateAdminUI();
}

// ── Search ────────────────────────────────────────────
function openSearchModal(){
  document.getElementById('searchInput').value='';
  document.getElementById('searchClear').classList.remove('visible');
  document.getElementById('searchResultPanel').classList.remove('visible');
  const hint=document.getElementById('searchModalHint');
  if(hint) hint.classList.remove('hidden');
  document.getElementById('searchOverlay').classList.add('open');
  setTimeout(()=>document.getElementById('searchInput').focus(), 260);
}
function closeSearchModal(e){
  if(e && e.target!==e.currentTarget) return;
  document.getElementById('searchOverlay').classList.remove('open');
}
function onSearch(){
  const q=document.getElementById('searchInput').value.trim();
  const panel=document.getElementById('searchResultPanel');
  const hint=document.getElementById('searchModalHint');
  document.getElementById('searchClear').classList.toggle('visible',q.length>0);
  if(!q){ panel.classList.remove('visible'); if(hint) hint.classList.remove('hidden'); return; }
  if(hint) hint.classList.add('hidden');
  panel.classList.add('visible');
  renderSearchResults(q);
}
function clearSearch(){ document.getElementById('searchInput').value=''; onSearch(); document.getElementById('searchInput').focus(); }
function renderSearchResults(q){
  const list=document.getElementById('searchResultList'), title=document.getElementById('searchResultTitle');
  const d=selectedSunday, prefix=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-`;
  const results=[];
  Object.entries(scheduleData).forEach(([key,shifts])=>{
    if(!key.startsWith(prefix)) return;
    shifts.forEach(s=>{ if(s.persons.some(p=>p.includes(q))){ const[,m,dd]=key.split('-'); results.push({key,dateLabel:`${parseInt(m)}月${parseInt(dd)}日（周日）`,role:s.role,shiftName:s.name,team:s.persons.join(' / ')}); }});
  });
  const ms=`${d.getFullYear()}年${d.getMonth()+1}月`;
  title.innerHTML=results.length?`<strong>${q}</strong> 在 ${ms} 共 <strong>${results.length}</strong> 条排班`:`${ms} 未找到 <strong>${q}</strong>`;
  if(!results.length){ list.innerHTML=`<div class="result-empty"><i class="ti ti-mood-empty"></i>本月暂无该人员的排班</div>`; return; }
  const grouped={};
  results.forEach(r=>{ if(!grouped[r.key]) grouped[r.key]={label:r.dateLabel,items:[]}; grouped[r.key].items.push(r); });
  list.innerHTML=Object.entries(grouped).map(([,g])=>`
    <div class="result-date-group"><div class="result-date-label">${g.label}</div>
    ${g.items.map(r=>{ const c=roleColors[r.role]||{badgeBg:'#888',badgeText:'#fff',icon:'ti-user'}; return `<div class="result-item"><div class="result-role-badge" style="background:${c.badgeBg}"><i class="ti ${c.icon}" style="color:${c.badgeText}"></i><span style="color:${c.badgeText}">${r.role}</span></div><div class="result-info"><div class="result-name">${r.shiftName}</div><div class="result-team">${r.team}</div></div></div>`; }).join('')}
    </div>`).join('');
}

// ── Admin edit ────────────────────────────────────────
const DEFAULT_ALL_PEOPLE={
  '主领':['根英','佳欣','丽娜','张荣','嘉乐','美美','雨婷','林上恩','慧慧'],
  '伴唱':['曼茹','建蝉','张荣','小小','加恩','嘉乐','婷婷','Irene','安娜','雨婷','富雄','根英'],
  '键盘':['慧慧','雨婷','孙望','叶合均','美美','玲晓'],
  '吉他':['佳欣','嘉乐','智博','周周'],
  '贝斯':['诗诗','Isaac'],
  '鼓':['周阳','Isaac','Irene'],
  '教歌':['张荣','美美','慧慧','根英'],
};
Object.keys(DEFAULT_ALL_PEOPLE).forEach(k=>{ DEFAULT_ALL_PEOPLE[k]=[...new Set(DEFAULT_ALL_PEOPLE[k])]; });
const ROLES=['主领','伴唱','键盘','吉他','贝斯','鼓','教歌'];
let editMode=null,editKey=null,editRole=null,editSelections={},customPeople={};

function uniqPeople(list){
  const seen = new Set(), next = [];
  (Array.isArray(list) ? list : []).forEach(item => {
    const name = String(item || '').trim();
    if(!name || seen.has(name)) return;
    seen.add(name);
    next.push(name);
  });
  return next;
}
function createEmptyPeopleByRole(){
  const next = {};
  ROLES.forEach(role => { next[role] = []; });
  return next;
}
// Tracks people explicitly deleted by admin — persisted inside rotationConfig
function ensureRemovedPeople(){
  if(!rotationConfig.removedPeople || typeof rotationConfig.removedPeople !== 'object')
    rotationConfig.removedPeople = {};
  ROLES.forEach(r => { if(!Array.isArray(rotationConfig.removedPeople[r])) rotationConfig.removedPeople[r] = []; });
  return rotationConfig.removedPeople;
}
function isPersonRemoved(role, name){
  return (ensureRemovedPeople()[role] || []).includes(name);
}
function markPersonRemoved(role, name){
  const removed = ensureRemovedPeople();
  if(!removed[role].includes(name)) removed[role].push(name);
}
function unmarkPersonRemoved(role, name){
  const removed = ensureRemovedPeople();
  removed[role] = removed[role].filter(n => n !== name);
}

function normalizePeopleByRole(raw){
  const next = createEmptyPeopleByRole();
  if(raw && typeof raw === 'object'){
    Object.entries(raw).forEach(([role, people]) => {
      if(!ROLES.includes(role) || !Array.isArray(people)) return;
      next[role] = uniqPeople(people);
    });
  }
  return next;
}
// Seed DEFAULT_ALL_PEOPLE into peopleByRole only when the library is completely empty
// (first-time init). Called once at bootstrap.
function seedDefaultPeopleIfEmpty(){
  const lib = ensureRotationPeopleLibrary();
  const removed = ensureRemovedPeople();
  const isEmpty = ROLES.every(r => !(lib[r] || []).length);
  if(isEmpty){
    ROLES.forEach(role => {
      lib[role] = uniqPeople((DEFAULT_ALL_PEOPLE[role] || []).filter(n => !(removed[role]||[]).includes(n)));
    });
  }
}
function ensureRotationPeopleLibrary(){
  rotationConfig.peopleByRole = normalizePeopleByRole(rotationConfig.peopleByRole);
  return rotationConfig.peopleByRole;
}
function getPersistedRolePeople(role){
  return ensureRotationPeopleLibrary()[role] || [];
}
function collectScheduledRolePeople(role){
  const removed = ensureRemovedPeople()[role] || [];
  const names = [];
  Object.values(scheduleData || {}).forEach(rows => {
    (Array.isArray(rows) ? rows : []).forEach(row => {
      if(row?.role === role && Array.isArray(row.persons))
        names.push(...row.persons.filter(n => !removed.includes(n)));
    });
  });
  return uniqPeople(names);
}
function getRolePeople(role, extras=[]){
  const removed = ensureRemovedPeople()[role] || [];
  return uniqPeople([
    ...getPersistedRolePeople(role),
    ...collectScheduledRolePeople(role),
    ...(Array.isArray(extras) ? extras : []),
  ]).filter(n => !removed.includes(n));
}
function addRolePeopleToLibrary(role, names){
  const incoming = Array.isArray(names) ? names : [names];
  const lib = ensureRotationPeopleLibrary();
  const before = lib[role] || [];
  const after = uniqPeople([...before, ...incoming]);
  const changed = before.length !== after.length || before.some((name, idx) => name !== after[idx]);
  lib[role] = after;
  return changed;
}
function removeRolePersonFromLibrary(role, name){
  const lib = ensureRotationPeopleLibrary();
  const before = lib[role] || [];
  const after = before.filter(item => item !== name);
  const changed = before.length !== after.length;
  lib[role] = after;
  markPersonRemoved(role, name);  // blacklist so they don't reappear from scheduleData
  return changed;
}
function addRolePersonBackToLibrary(role, name){
  // When re-adding a previously removed person, clear blacklist entry
  unmarkPersonRemoved(role, name);
  addRolePeopleToLibrary(role, [name]);
}function decodeInlineValue(val){
  try { return decodeURIComponent(val); } catch(e) { return val; }
}
function togglePersonByCode(roleCode,nameCode){
  togglePerson(decodeInlineValue(roleCode), decodeInlineValue(nameCode));
}
function removePersonByCode(roleCode,nameCode){
  removePerson(decodeInlineValue(roleCode), decodeInlineValue(nameCode));
}

// ── 排班编辑页（全屏） ─────────────────────────────────
let weekEditor={ tab:'all', keyword:'', roleFilter:'', manage:false, snapshot:'', pickerYear:0, pickerMonth:0 };
const PINYIN_LIB_URL='https://cdn.jsdelivr.net/npm/pinyin-pro@3.29.5/dist/index.js';

function weekEditorDate(key=editKey){ return new Date(key+'T00:00:00'); }
function weekEditorRoles(){ return editMode==='edit'?[editRole]:ROLES; }
function loadEditSelections(){
  editSelections={}; customPeople={};
  const rows=scheduleData[editKey]||[];
  weekEditorRoles().forEach(r=>{ const f=rows.find(s=>s.role===r); editSelections[r]=new Set(f?f.persons:[]); customPeople[r]=[]; });
  weekEditor.snapshot=serializeEditSelections();
}
function serializeEditSelections(){
  return JSON.stringify(weekEditorRoles().map(r=>[...(editSelections[r]||[])].sort()));
}
function isWeekEditorDirty(){ return serializeEditSelections()!==weekEditor.snapshot; }
// ── 编辑排班：按月表格（默认）/ 按周（原样式） ──
let editorView='week', gridMonth={y:0,m:0}, gridPick=null;
function setEditorView(view){
  editorView=view; gridPick=null; resetSwap();
  const page=document.querySelector('#editOverlay .we-page'); if(!page) return;
  page.classList.toggle('month', view==='month');
  page.querySelectorAll('#weMode button').forEach(b=>{ const on=b.dataset.view===view; b.classList.toggle('active',on); b.setAttribute('aria-selected',on); });
  document.getElementById('gridPicker').hidden=true;
  if(view==='month'){ const d=weekEditorDate(editKey); gridMonth={y:d.getFullYear(), m:d.getMonth()}; renderGrid(); }
}
function switchEditorView(view){
  if(view===editorView) return;
  if(view==='month'){
    if(isWeekEditorDirty() && !confirm('本周有还没保存的改动。放弃改动并切换到按月？')) return;
    loadEditSelections(); renderEditDrawer(); setEditorView('month'); return;
  }
  const keys=gridDates();
  openGridWeek(keys.includes(editKey)?editKey:keys[0]||editKey);
}
function openGridWeek(key){ showWeekEditor('add', key, null); }
function gridDates(){ return getAllScheduleDatesOfMonth(gridMonth.y, gridMonth.m).map(toKey); }
function gridShift(key, role){ return (scheduleData[key]||[]).find(s=>s.role===role); }
// 连续服侍：和按周页同一套规则（STREAK_LIMIT 周起提醒，按主日前后数，可跨月）
function gridRun(name, key){
  const base=weekEditorDate(key);
  if(base.getDay()!==0) return {before:[], after:[]};
  const walk=step=>{
    const list=[];
    for(let i=1;i<=52;i++){
      const d=new Date(base); d.setDate(d.getDate()+i*step*7);
      const map=weekServeMap(toKey(d));
      if(!Object.prototype.hasOwnProperty.call(map,name)) break;
      list.push({key:toKey(d), roles:map[name]});
    }
    return step<0?list.reverse():list;
  };
  return {before:walk(-1), after:walk(1)};
}
function gridStreaks(keys){
  const runs=[], seen=new Set();
  keys.forEach(key=>{
    Object.entries(weekServeMap(key)).forEach(([name,roles])=>{
      if(seen.has(name+'|'+key)) return;
      const {before,after}=gridRun(name,key), weeks=[...before,{key,roles},...after];
      weeks.forEach(w=>seen.add(name+'|'+w.key));
      if(weeks.length>=STREAK_LIMIT) runs.push({name, weeks});
    });
  });
  return runs.sort((x,y)=>y.weeks.length-x.weeks.length);
}
let gridStreakOpen=false;
// 连续服侍提醒：默认只占一行，点开后每人一行
function streakHeadHtml(names, open){
  return `<button type="button" class="streak-head" data-more="1" aria-expanded="${open}"><i class="ti ti-alert-triangle"></i><b>${names.length} 人连续服侍</b><span>${open?'':escapeHtml(names.join('、'))}</span><i class="ti ti-chevron-${open?'up':'down'}"></i></button>`;
}
function gridStreakHtml(runs, keys){
  if(!runs.length) return '';
  const names=[...new Set(runs.map(r=>r.name))];
  const rows=!gridStreakOpen ? '' : runs.map(r=>{
    const chips=r.weeks.map(w=>{
      const d=weekEditorDate(w.key), inMonth=keys.includes(w.key);
      const text=`${inMonth?'':`${d.getMonth()+1}月`}${d.getDate()}日`;
      const tip=escapeHtml(w.roles.join('、'));
      const ri=ROLES.indexOf(w.roles[0]);
      return inMonth&&ri>=0 ? `<button type="button" data-key="${w.key}" data-role="${ri}" title="${tip}" aria-label="${text} ${tip}">${text}</button>` : `<em title="${tip}">${text}</em>`;
    }).join('');
    return `<div class="streak-row"><b>${escapeHtml(r.name)}</b><span>${r.weeks.length} 周</span><div class="streak-path">${chips}</div></div>`;
  }).join('');
  return `<div class="wg-streak" role="status">${streakHeadHtml(names, gridStreakOpen)}${rows}</div>`;
}
function gridTableHtml(editable, sorting){
  const keys=gridDates();
  const cols=`56px repeat(${keys.length}, minmax(52px, 1fr))`;
  const runs=editable ? gridStreaks(keys) : []; // 连续服侍提醒只给管理员
  const hot=new Set(runs.flatMap(r=>r.weeks.map(w=>r.name+'|'+w.key)));
  const head=keys.map(k=>{ const d=weekEditorDate(k);
    return `<button type="button" class="wg-cell wg-head" data-week="${k}" aria-label="按周编辑${d.getMonth()+1}月${d.getDate()}日"><b>${d.getDate()}</b><span>${d.getDay()===0?'主日':escapeHtml(getDateNavLabel(d))}</span></button>`; }).join('');
  const rows=ROLES.map((role,ri)=>`<div class="wg-cell wg-role"><i class="ti ${roleColors[role].icon}" style="background:${MONTH_ROLE_COLORS[role]||'#5C6577'}"></i>${escapeHtml(role)}</div>`+
    keys.map(k=>{ const s=gridShift(k,role), leave=s?.leavePersons||[];
      const names=(s?.persons||[]).map(p=>leave.includes(p)?`<s>${escapeHtml(p)}</s>`:`<span${hot.has(p+'|'+k)?' class="hot"':''}>${escapeHtml(p)}</span>`).join('');
      return `<button type="button" class="wg-cell${names?'':' empty'}" data-key="${k}" data-role="${ri}">${names||(editable?'<i class="ti ti-plus"></i>':'—')}</button>`; }).join('')).join('');
  const foot='<div class="wg-cell wg-foot">已排</div>'+keys.map(k=>{ const n=ROLES.filter(r=>gridShift(k,r)?.persons?.length).length;
    return `<div class="wg-cell wg-foot${n===ROLES.length?' full':''}">${n}/${ROLES.length}</div>`; }).join('');
  const swap=sorting ? '<div class="wg-cell wg-foot">对调</div>'+keys.map((k,i)=>`<div class="wg-cell wg-swap">
      <button type="button" data-swap="-1" data-idx="${i}" ${i===0?'disabled':''} aria-label="与前一周对调"><i class="ti ti-arrow-left"></i></button>
      <button type="button" data-swap="1" data-idx="${i}" ${i===keys.length-1?'disabled':''} aria-label="与后一周对调"><i class="ti ti-arrow-right"></i></button></div>`).join('') : '';
  return `${gridStreakHtml(runs, keys)}
    <div class="wg-scroll"><div class="wg" style="grid-template-columns:${cols}"><div class="wg-cell wg-head">岗位</div>${head}${swap}${rows}${foot}</div></div>
    <p class="wg-tip">${editable?'点格子选人，自动保存；点日期进入按周编辑':'点日期查看当周排班'}</p>`;
}
function renderGrid(){
  if(!document.getElementById('editOverlay').classList.contains('open') && editorView!=='month') return;
  document.getElementById('weMonth').innerHTML=`
    <div class="wg-month">
      <button type="button" data-shift="-1" aria-label="上个月"><i class="ti ti-chevron-left"></i></button>
      <b>${gridMonth.y}年${gridMonth.m+1}月</b>
      <button type="button" data-shift="1" aria-label="下个月"><i class="ti ti-chevron-right"></i></button>
    </div>
    <button type="button" data-swaptoggle="1" class="swap-card${meSwap?' on':''}">
      <span class="swap-card-ic" aria-hidden="true"><i class="ti ti-arrows-exchange"></i></span>
      <span class="swap-card-text"><b>${meSwap?'退出交换':'交换排班'}</b><small>${meSwap?'回到点日期进入按周编辑':'整天或单个岗位，可撤销'}</small></span>
      <i class="ti ti-chevron-right" aria-hidden="true"></i>
    </button>${gridTableHtml(true,false)}`;
  decorateSwap();
}
// 月排班页：同一张表格，管理员可编辑，其他人只读
function onMonthGridClick(e){
  const t=e.target.closest('button'); if(!t) return;
  if(t.dataset.week && !meSwap){ meOpenDate(t.dataset.week); return; }
  if(t.dataset.swapmode){ meSwap={mode:t.dataset.swapmode, a:null, b:null}; renderMonthlyEditor(); return; }
  if(meSwap){ pickSwap(t); return; }
  if(!isAdmin) return;
  if(t.dataset.more){ gridStreakOpen=!gridStreakOpen; renderMonthlyEditor(); return; }
  if(t.dataset.swap){ meSwapWeek(Number(t.dataset.idx), Number(t.dataset.swap)); return; }
  if(t.dataset.key){ gridMonth={y:meYear, m:meMonth}; openGridPicker(t.dataset.key, ROLES[Number(t.dataset.role)]); }
}
function onGridClick(e){
  const t=e.target.closest('button'); if(!t) return;
  if(t.dataset.swaptoggle){ toggleMonthSwap(); return; }
  if(t.dataset.swapmode){ meSwap={mode:t.dataset.swapmode, a:null, b:null}; renderGrid(); return; }
  if(t.dataset.more){ gridStreakOpen=!gridStreakOpen; renderGrid(); return; }
  if(t.dataset.shift){ const d=new Date(gridMonth.y, gridMonth.m+Number(t.dataset.shift), 1); gridMonth={y:d.getFullYear(), m:d.getMonth()}; renderGrid(); return; }
  if(meSwap && !t.dataset.shift){ pickSwap(t); return; }
  if(t.dataset.week){ openGridWeek(t.dataset.week); return; }
  if(t.dataset.key) openGridPicker(t.dataset.key, ROLES[Number(t.dataset.role)]);
}
function openGridPicker(key, role){
  if(!isAdmin) return;
  gridPick={key, role, selected:new Set(gridShift(key,role)?.persons||[])};
  renderGridPicker();
}
function renderGridPicker(){
  const {key,role,selected}=gridPick, keys=gridDates(), d=weekEditorDate(key);
  const times=name=>keys.filter(k=>(scheduleData[k]||[]).some(s=>s.persons?.includes(name))).length;
  const names=[...new Set([...getRolePeople(role,[...selected]), ...selected])];
  const chips=names.map(n=>{
    const other=(scheduleData[key]||[]).filter(s=>s.role!==role && s.persons?.includes(n)).map(s=>s.role);
    const run=gridRun(n,key), total=run.before.length+run.after.length+1;
    const streak=total>=STREAK_LIMIT ? `<em>${selected.has(n)?'':'选上将'}连${total}周</em>` : '';
    return `<button type="button" class="gp-chip${selected.has(n)?' on':''}" data-name="${escapeHtml(n)}" aria-pressed="${selected.has(n)}">${escapeHtml(n)}<small>${other.length?'当天已排'+escapeHtml(other.join('、')):'本月'+times(n)+'次'}</small>${streak}</button>`;
  }).join('');
  const el=document.getElementById('gridPicker'); el.hidden=false;
  el.innerHTML=`<div class="gp-sheet" role="dialog" aria-label="选择${escapeHtml(role)}">
    <div class="gp-head"><div><b>${escapeHtml(role)}</b><span>${d.getMonth()+1}月${d.getDate()}日 · 已选 ${selected.size} 人</span></div>
      <button type="button" data-act="close" aria-label="关闭"><i class="ti ti-x"></i></button></div>
    <div class="gp-chips">${chips||'<p>还没有人员，请在下面添加</p>'}</div>
    <div class="gp-add"><input id="gpInput" placeholder="添加新名字" autocomplete="off" onkeydown="if(event.key==='Enter')addGridName()"><button type="button" data-act="add">添加</button></div>
    <div class="gp-actions"><button type="button" data-act="clear">清空</button>
      <button type="button" class="primary" data-act="done">${keys.indexOf(key)<keys.length-1?'完成，下一格 <i class="ti ti-arrow-right"></i>':'完成'}</button></div>
  </div>`;
}
function addGridName(){
  const name=document.getElementById('gpInput').value.trim(); if(!name) return;
  gridPick.selected.add(name); addRolePeopleToLibrary(gridPick.role,[name]); renderGridPicker();
}
function closeGridPicker(){ gridPick=null; document.getElementById('gridPicker').hidden=true; }
function onPickerClick(e){
  e.stopPropagation();
  if(!gridPick) return;
  if(e.target.id==='gridPicker') return closeGridPicker();
  const t=e.target.closest('button'); if(!t) return;
  if(t.dataset.name!==undefined){
    const set=gridPick.selected, n=t.dataset.name, top=document.querySelector('.gp-chips').scrollTop;
    set.has(n)?set.delete(n):set.add(n); renderGridPicker(); document.querySelector('.gp-chips').scrollTop=top; return;
  }
  const act=t.dataset.act;
  if(act==='close') closeGridPicker();
  if(act==='add') addGridName();
  if(act==='clear'){ gridPick.selected.clear(); renderGridPicker(); }
  if(act==='done'){
    const {key,role,selected}=gridPick, keys=gridDates(), next=keys[keys.indexOf(key)+1];
    const finishedMonth=saveGridCell(key, role, [...selected]);
    if(!finishedMonth && next) openGridPicker(next, role); else closeGridPicker();
  }
}
function saveGridCell(key, role, persons){
  const old=gridShift(key,role);
  if(JSON.stringify(old?.persons||[])===JSON.stringify(persons)) return false;
  const d=weekEditorDate(key), year=d.getFullYear(), month=d.getMonth(), wasComplete=isMonthComplete(year,month);
  let list=scheduleData[key]||[];
  addRolePeopleToLibrary(role, persons);
  if(!persons.length) list=list.filter(s=>s.role!==role);
  else if(old){ old.persons=persons; old.name=persons.join('/'); old.leavePersons=(old.leavePersons||[]).filter(p=>persons.includes(p)); }
  else list.push({role, name:persons.join('/'), persons, leavePersons:[]});
  list.sort((x,y)=>ROLES.indexOf(x.role)-ROLES.indexOf(y.role));
  if(list.length) scheduleData[key]=list; else delete scheduleData[key];
  if(key===editKey && document.getElementById('editOverlay').classList.contains('open')){ loadEditSelections(); renderEditDrawer(); }
  render(); renderGrid();
  if(isMonthPageOpen()) renderMonthlyEditor();
  const synced=syncGridSchedule();
  const done=d.getDay()===0 && !wasComplete && isMonthComplete(year,month);
  if(done) openAfterSave({type:'month', key, year, month, synced});
  return done;
}
// 连续点格子时按顺序上传，后一次一定带着最新数据
let gridSyncChain=Promise.resolve(true);
function syncGridSchedule(){
  gridSyncChain=gridSyncChain.then(async()=>{
    if(!initSupabaseClient()) return false;
    try{
      await upsertRemoteAppState({schedule_data:deepClone(scheduleData), rotation_config:normalizeRotationConfig(rotationConfig)});
      return true;
    }catch(e){ console.error('同步排班失败', e); showToast('排班已保存到本地，但云端同步失败'); return false; }
  });
  return gridSyncChain;
}

function showWeekEditor(mode,key,role){
  editMode=mode; editKey=key; editRole=role;
  // 单个岗位用原来的弹窗，按周排班用全屏页面；两者共用同一个人员列表容器
  const single=mode==='edit';
  setEditorView('week');
  document.getElementById('editOverlay').classList.toggle('single',single);
  document.getElementById(single?'roleDrawerSlot':'weekRolesSlot').appendChild(document.getElementById('editRoleSections'));
  Object.assign(weekEditor,{tab:'all',keyword:'',roleFilter:'',manage:false});
  loadEditSelections();
  document.getElementById('weekSearch').value='';
  closeWeekPanels();
  renderEditDrawer();
  document.getElementById('editOverlay').classList.add('open');
  if(single){ document.getElementById('roleDrawer').scrollTop=0; return; }
  if(!history.state?.weekEditor) history.pushState({weekEditor:true},'');
  document.getElementById('weekEditorBody').scrollTop=0;
  loadPinyinLib();
}
function openAddDrawer(){ if(!isAdmin)return; showWeekEditor('add',toKey(selectedSunday),null); setEditorView('month'); }
function openEditDrawer(role,key){ if(!isAdmin)return; showWeekEditor('edit',key,role); }
function closeEdit(){
  resetSwap();
  closeWeekPanels();
  document.getElementById('editOverlay').classList.remove('open');
  if(isMonthPageOpen()) renderMonthlyEditor();
  if(history.state?.weekEditor) history.back(); // 去掉打开编辑页时加入的历史记录
}
// 手机返回键 / 侧滑返回：先关弹窗，再从编辑页退回上一级页面，不直接离开网站
window.addEventListener('popstate',()=>{
  if(editMode==='edit' || !document.getElementById('editOverlay').classList.contains('open')) return;
  if(history.state?.weekEditor) return; // 只是关掉了上层弹窗，仍停在编辑页
  const stay=()=>history.pushState({weekEditor:true},'');
  if(gridPick){ closeGridPicker(); stay(); return; }
  if(document.getElementById('weekPanel').classList.contains('open')){ closeWeekPanels(); stay(); return; }
  if(isWeekEditorDirty() && !confirm('排班有改动还没保存，确定要离开吗？')){ stay(); return; }
  closeEdit();
});
function cancelWeekEditor(){
  if(isWeekEditorDirty() && !confirm('排班有改动还没保存，确定要离开吗？')) return;
  closeEdit();
}
function loadPinyinLib(){
  if(window.pinyinPro || document.getElementById('pinyinLib')) return;
  const s=document.createElement('script');
  s.id='pinyinLib'; s.src=PINYIN_LIB_URL;
  s.onload=()=>{ if(weekEditor.keyword) renderEditDrawer(); };
  s.onerror=()=>s.remove(); // 加载失败时仍可按姓名搜索，下次打开再试
  document.head.appendChild(s);
}
function matchPersonKeyword(name){
  const kw=weekEditor.keyword.trim().toLowerCase().replace(/\s+/g,'');
  if(!kw) return true;
  // 用别名（如全名）搜索也能找到
  return [name, ...Object.keys(PERSON_ALIASES).filter(a=>PERSON_ALIASES[a]===name)]
    .some(n=>n.toLowerCase().includes(kw) || !!(window.pinyinPro && window.pinyinPro.match(n,kw)));
}

// ── 连续排班提醒：连续 3 个主日（同岗位或不同岗位）都有服侍时提示排班人员 ──
const STREAK_LIMIT=3;
// 某个主日服侍的人 → 岗位列表（已请假的不算）
function weekServeMap(key){
  const map={};
  (scheduleData[key]||[]).forEach(s=>(s.persons||[]).forEach(n=>{
    if(Array.isArray(s.leavePersons) && s.leavePersons.includes(n)) return;
    (map[n]||(map[n]=[])).push(s.role);
  }));
  return map;
}
// 当前编辑主日前后相邻的主日排班；返回函数：name → {before:[...], after:[...]}（紧挨着的连续服侍周）
function makeStreakLookup(){
  const base=weekEditorDate();
  if(base.getDay()!==0) return ()=>({before:[],after:[]});
  const cache={};
  const week=offset=>cache[offset]||(cache[offset]=(()=>{
    const d=new Date(base); d.setDate(d.getDate()+offset*7);
    return {date:d, map:weekServeMap(toKey(d))};
  })());
  const walk=(name,step)=>{
    const list=[];
    for(let i=1;i<=52;i++){
      const w=week(i*step);
      if(!Object.prototype.hasOwnProperty.call(w.map,name)) break;
      list.push({date:w.date, roles:w.map[name]});
    }
    return step<0?list.reverse():list;
  };
  return name=>({before:walk(name,-1), after:walk(name,1)});
}
function selectedRolesOf(name){ return ROLES.filter(r=>editSelections[r]?.has(name)); }
function streakTagHtml(name,selected,lookup){
  const {before,after}=lookup(name), total=before.length+after.length+1;
  if(total<STREAK_LIMIT) return '';
  if(selected) return `<span class="we-streak-tag">连${total}周</span>`;
  // 还没选：本岗位提示此人已经连续服侍了几周；本周已在别的岗位选了他，则显示连续总周数
  const text=selectedRolesOf(name).length?`连${total}周`:`已连${total-1}周`;
  return `<span class="we-streak-tag soft">${text}</span>`;
}
function renderStreakBar(lookup){
  const bar=document.getElementById('weekStreak');
  const names=uniqPeople(ROLES.flatMap(r=>[...(editSelections[r]||[])]));
  const list=names.map(name=>{
    const {before,after}=lookup(name);
    return {name, before, after, total:before.length+after.length+1};
  }).filter(x=>x.total>=STREAK_LIMIT).sort((a,b)=>b.total-a.total);
  bar.hidden=!list.length;
  if(!list.length){ bar.innerHTML=''; return; }
  const base=weekEditorDate();
  const step=(d,roles,now)=>`<em class="${now?'now':''}" title="${escapeHtml(roles.join('、'))}">${d.getMonth()===base.getMonth()?'':`${d.getMonth()+1}月`}${d.getDate()}日</em>`;
  const open=!!weekEditor.streakOpen;
  const rows=!open ? '' : list.map(x=>{
    let weeks=[...x.before.map(w=>step(w.date,w.roles)), step(base,selectedRolesOf(x.name),true), ...x.after.map(w=>step(w.date,w.roles))];
    if(weeks.length>4){ // 连得太长时只显示当前周附近几周
      const from=Math.max(0,Math.min(x.before.length-2,weeks.length-4));
      weeks=weeks.slice(from,from+4);
    }
    return `<div class="streak-row"><b>${escapeHtml(x.name)}</b><span>${x.total} 周</span><div class="streak-path">${weeks.join('')}</div><button type="button" class="streak-unpick" data-unpick="${escapeHtml(x.name)}" aria-label="本周移除 ${escapeHtml(x.name)}">移除</button></div>`;
  }).join('');
  bar.innerHTML=streakHeadHtml(list.map(x=>x.name), open)+rows;
}
function onStreakClick(e){
  const btn=e.target.closest('button'); if(!btn) return;
  if(btn.hasAttribute('data-more')) weekEditor.streakOpen=!weekEditor.streakOpen;
  else {
    const name=btn.dataset.unpick;
    selectedRolesOf(name).forEach(r=>editSelections[r].delete(name)); // 只取消本周勾选，不删名单
    showToast(`已取消本周的 ${name}，点「保存」生效`);
  }
  renderEditDrawer();
}

// ── 服侍统计：次数按「已排班的主日」计算，已请假的不算 ──
let statsRange='recent';
const STATS_RECENT_WEEKS=8;
function hasServing(key){ return (scheduleData[key]||[]).some(s=>s.persons?.length); }
// 截止日期之前（inclusive 时含当天）最近 8 个已排班的主日
function recentScheduledSundays(endKey, inclusive){
  return Object.keys(scheduleData)
    .filter(k=>(inclusive?k<=endKey:k<endKey) && new Date(k+'T00:00:00').getDay()===0 && hasServing(k))
    .sort().slice(-STATS_RECENT_WEEKS);
}
// name → { n: 服侍周数, gap: 距最近一次隔了几个统计周（没服侍过为 99） }
function countServing(keys){
  const map={};
  keys.forEach((key,i)=>Object.keys(weekServeMap(key)).forEach(name=>{
    const x=map[name]||(map[name]={n:0,gap:99});
    x.n++; x.gap=keys.length-1-i;
  }));
  return map;
}
function statsKeys(){
  const target=new Date();
  if(statsRange==='recent'){
    const today=new Date(); today.setDate(today.getDate()+(7-today.getDay())%7); // 本周主日
    return recentScheduledSundays(toKey(today), true);
  }
  const y=target.getFullYear(), m=target.getMonth();
  const first=statsRange==='month'?m:m-m%3, last=statsRange==='month'?m:first+2;
  const keys=[];
  for(let i=first;i<=last;i++) getAllScheduleDatesOfMonth(y,i).map(toKey).forEach(k=>{ if(hasServing(k)) keys.push(k); });
  return keys;
}
function renderStats(){
  const keys=statsKeys(), counts=countServing(keys), weeks=keys.length;
  const names=uniqPeople([...ROLES.flatMap(r=>getRolePeople(r)), ...Object.keys(counts)]);
  const list=names.map(name=>({name, n:counts[name]?.n||0}))
    .sort((a,b)=>b.n-a.n || a.name.localeCompare(b.name,'zh'));
  const kind=n=>(n>=3 && n/weeks>=0.75)?'hi':(n/weeks<=0.125?'lo':'ok');
  document.querySelectorAll('#statsOverlay [data-range]').forEach(b=>b.classList.toggle('active',b.dataset.range===statsRange));
  const body=document.getElementById('statsList');
  if(!weeks || !list.length){
    document.getElementById('statsPeriod').textContent='';
    body.innerHTML='<div class="we-empty">这段时间还没有排班数据</div>';
    return;
  }
  const label=k=>{ const d=new Date(k+'T00:00:00'); return `${d.getMonth()+1}月${d.getDate()}日`; };
  document.getElementById('statsPeriod').textContent=`${label(keys[0])} – ${label(keys[weeks-1])} · 共 ${weeks} 次聚会`;
  const avg=list.reduce((sum,x)=>sum+x.n,0)/list.length;
  const hi=list.filter(x=>kind(x.n)==='hi').length, lo=list.filter(x=>kind(x.n)==='lo').length;
  body.innerHTML=`<div class="st-kpi"><div><b>${avg.toFixed(1)}</b>人均次数</div><div class="hi"><b>${hi}</b>排得偏多</div><div class="lo"><b>${lo}</b>排得偏少</div></div>
    <div class="st-card">${list.map(x=>`<div class="st-row ${kind(x.n)}">
      <span class="st-av">${escapeHtml([...x.name][0])}</span><span class="st-name">${escapeHtml(x.name)}</span>
      <span class="st-bar"><i style="width:${x.n/weeks*100}%"></i><u style="left:${avg/weeks*100}%"></u></span><b>${x.n}</b></div>`).join('')}
      <div class="st-note">竖线是人均次数 · 橙色偏多，蓝色偏少</div></div>`;
}
function setStatsRange(range){ statsRange=range; renderStats(); }
function isStatsOpen(){ return document.getElementById('statsOverlay').classList.contains('open'); }
// 点「新增排班 / 开始排班」：开启时先看服侍统计，否则直接进排班页
function startScheduling(){
  if(!isAdmin) return;
  if(settings.statsBeforeSchedule===false) return openAddDrawer();
  statsRange='recent';
  document.getElementById('statsSkip').checked=false;
  renderStats();
  document.getElementById('statsOverlay').classList.add('open');
  document.querySelector('#statsOverlay .st-body').scrollTop=0;
  if(!history.state?.statsPage) history.pushState({statsPage:true},'');
}
function hideStats(){ document.getElementById('statsOverlay').classList.remove('open'); }
function closeStats(){ hideStats(); if(history.state?.statsPage) history.back(); }
function goSchedulingFromStats(){
  hideStats();
  // 用排班页的历史记录替换统计页的，返回键直接回首页
  if(history.state?.statsPage) history.replaceState({weekEditor:true},'');
  openAddDrawer();
}
function setStatsBeforeSchedule(on){ settings.statsBeforeSchedule=on; saveSettings(); }
window.addEventListener('popstate',()=>{ if(isStatsOpen() && !history.state?.statsPage) hideStats(); });
function toggleServedSort(){ settings.sortByServed=!settings.sortByServed; saveSettings(); closeWeekPanels(); renderEditDrawer(); }

// 单个岗位修改弹窗（保持原样）
function renderRoleDrawer(){
  const d=weekEditorDate(), role=editRole;
  document.getElementById('roleDrawerTitle').textContent=`修改「${role}」安排`;
  document.getElementById('roleDrawerSub').textContent=`${d.getMonth()+1}月${d.getDate()}日（${getDateNavLabel(d)}）`;
  const col=roleColors[role]||{badgeBg:'#888',badgeText:'#fff',icon:'ti-user'};
  const sel=editSelections[role]||new Set();
  const chips=getRolePeople(role, customPeople[role]||[]).map(p=>{
    const roleCode=encodeURIComponent(role), nameCode=encodeURIComponent(p);
    return `<button class="person-chip ${sel.has(p)?'selected':''} custom-chip" data-name="${escapeHtml(p)}" onclick="togglePersonByCode('${roleCode}','${nameCode}')">
      <i class="ti ti-check chip-check"></i>${escapeHtml(p)}<span class="chip-remove" onclick="event.stopPropagation();removePersonByCode('${roleCode}','${nameCode}')">×</span></button>`;
  }).join('');
  document.getElementById('editRoleSections').innerHTML=`<div class="role-section">
    <div class="role-section-head"><div class="role-section-badge" style="background:${col.badgeBg}"><i class="ti ${col.icon}" style="color:${col.badgeText}"></i><span style="color:${col.badgeText}">${role}</span></div></div>
    <div class="people-grid" id="grid-${role}">${chips}</div>
    <div class="add-person-row">
      <input class="add-person-input" id="inp-${role}" placeholder="手动输入人名" onkeydown="if(event.key==='Enter')addCustomPerson('${role}')">
      <button class="add-person-btn" onclick="addCustomPerson('${role}')">添加</button>
    </div></div>`;
}
function renderEditDrawer(){
  if(editMode==='edit') return renderRoleDrawer();
  applyWeekBannerStyle();
  const d=weekEditorDate(), roles=weekEditorRoles();
  const hasSaved=!!scheduleData[editKey]?.length;
  const zhDay=['日','一','二','三','四','五','六'][d.getDay()];
  document.getElementById('editDrawerTitle').textContent=editMode==='edit'?`修改「${editRole}」安排`:(hasSaved?'编辑排班':'新增排班');
  document.getElementById('weekEditorDateText').textContent=`${d.getMonth()+1}月${d.getDate()}日（${d.getDay()===0?'主日':getDateNavLabel(d)}）`;
  document.getElementById('editDrawerSub').textContent=`星期${zhDay} · ${d.getFullYear()}年`;

  const allNames=new Set(), selectedNames=new Set();
  roles.forEach(role=>{
    getRolePeople(role, customPeople[role]||[]).forEach(n=>allNames.add(n));
    (editSelections[role]||[]).forEach(n=>selectedNames.add(n));
  });
  selectedNames.forEach(n=>allNames.add(n));
  document.getElementById('weekAllCount').textContent=allNames.size;
  document.getElementById('weekSelectedCount').textContent=selectedNames.size;
  document.querySelectorAll('#editOverlay .we-tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===weekEditor.tab));
  document.getElementById('weekFilterText').textContent=weekEditor.manage?'管理中':(weekEditor.roleFilter||(settings.sortByServed?'少排优先':'筛选'));
  document.getElementById('weekFilterBtn').classList.toggle('active',weekEditor.manage||!!weekEditor.roleFilter||!!settings.sortByServed);
  document.getElementById('weekFilterBtn').style.display='';

  const body=document.getElementById('weekEditorBody'), scrollTop=body.scrollTop;
  const c=document.getElementById('editRoleSections'); c.innerHTML='';
  const streakOf=makeStreakLookup();
  renderStreakBar(streakOf);
  // 「少排的优先」：按本次日期之前最近 8 次主日排班统计（不含正在编辑的这次，勾选时顺序不会跳动）
  const served=settings.sortByServed ? countServing(recentScheduledSundays(editKey,false)) : null;
  const onlySelected=weekEditor.tab==='selected', searching=!!weekEditor.keyword.trim();
  roles.forEach(role=>{
    if(weekEditor.roleFilter && weekEditor.roleFilter!==role && editMode!=='edit') return;
    const col=roleColors[role]||{badgeBg:'#888',badgeText:'#fff',icon:'ti-user'};
    const sel=editSelections[role]||new Set();
    const all=uniqPeople([...getRolePeople(role, customPeople[role]||[]), ...sel]);
    const shown=all.filter(p=>(!onlySelected||sel.has(p)) && matchPersonKeyword(p));
    if(served) shown.sort((a,b)=>(served[a]?.n||0)-(served[b]?.n||0) || (served[b]?.gap??99)-(served[a]?.gap??99));
    if((onlySelected||searching) && !shown.length) return;
    const allOn=shown.length>0 && shown.every(p=>sel.has(p));
    const sec=document.createElement('div'); sec.className='role-section';
    sec.dataset.role=role;
    sec.style.setProperty('--role-color',col.badgeBg);
    const chips=shown.map(p=>`<div class="we-chip-wrap">
        <button type="button" class="person-chip ${sel.has(p)?'selected':''}" data-name="${escapeHtml(p)}" aria-pressed="${sel.has(p)}">
          <i class="ti ti-check chip-check"></i><span class="we-chip-name">${escapeHtml(p)}</span>${served?`<small class="we-served">${served[p]?`${served[p].n} 次`:'很久没排'}</small>`:''}</button>
        ${weekEditor.manage?'':streakTagHtml(p,sel.has(p),streakOf)}
        ${weekEditor.manage?`<button type="button" class="we-chip-del" data-del="${escapeHtml(p)}" aria-label="删除 ${escapeHtml(p)}">×</button>`:''}
      </div>`).join('');
    const addBtn=onlySelected?'':`<button type="button" class="we-add-chip" data-add><i class="ti ti-plus"></i>增加</button>`;
    sec.innerHTML=`
      <div class="role-section-head">
        <div class="role-section-badge"><i class="ti ${col.icon}"></i><span>${role}</span></div>
        <div class="we-count">${sel.size} / ${all.length} 人已选</div>
        <button type="button" class="we-select-all ${allOn?'all-on':''}" data-all ${shown.length?'':'disabled'}>${allOn?'取消全选':'全选'}</button>
      </div>
      <div class="people-grid">${chips}${addBtn}</div>`;
    c.appendChild(sec);
  });
  if(!c.children.length){
    c.innerHTML=`<div class="we-empty">${searching?'没有找到匹配的人员':'还没有选择任何人员'}</div>`;
  }
  body.scrollTop=scrollTop;
}

function onWeekRolesClick(e){
  const btn=e.target.closest('button'); if(!btn) return;
  const role=btn.closest('.role-section')?.dataset.role; if(!role) return;
  if(btn.dataset.name!==undefined) togglePerson(role,btn.dataset.name);
  else if(btn.dataset.del!==undefined) removePerson(role,btn.dataset.del);
  else if(btn.hasAttribute('data-add')) openAddPersonDialog(role);
  else if(btn.hasAttribute('data-all')) toggleSelectAll(role);
}
function setWeekTab(tab){ weekEditor.tab=tab; renderEditDrawer(); }
function onWeekSearch(value){ weekEditor.keyword=value; renderEditDrawer(); }
function toggleSelectAll(role){
  const sel=editSelections[role]||(editSelections[role]=new Set());
  const names=[...document.querySelectorAll(`#editRoleSections .role-section[data-role="${role}"] [data-name]`)].map(b=>b.dataset.name);
  if(!names.length) return;
  if(names.every(n=>sel.has(n))) names.forEach(n=>sel.delete(n));
  else {
    const conflicts=names.filter(n=>!sel.has(n) && findPersonConflictRole(role,n));
    names.forEach(n=>sel.add(n));
    if(conflicts.length) showToast(`⚠️ ${conflicts.length} 人本周已在其他岗位，请确认`, 3500);
  }
  renderEditDrawer();
}

// 弹出面板：增加人名 / 筛选 / 选日期
function openWeekPanel(html){
  const p=document.getElementById('weekPanel');
  p.innerHTML=`<div class="we-dialog" role="dialog" aria-modal="true">${html}</div>`;
  p.classList.add('open');
}
function closeWeekPanels(){
  const p=document.getElementById('weekPanel');
  p.classList.remove('open'); p.innerHTML='';
}
function openAddPersonDialog(role){
  openWeekPanel(`
    <div class="we-dialog-title">增加「${role}」人员</div>
    <input class="we-dialog-input" id="inp-${role}" placeholder="请输入人名" maxlength="20" autocomplete="off"
      onkeydown="if(event.key==='Enter'&&!event.isComposing)addCustomPerson('${role}')">
    <div class="we-dialog-actions">
      <button type="button" class="btn-cancel" onclick="closeWeekPanels()">取消</button>
      <button type="button" class="btn-save" onclick="addCustomPerson('${role}')">添加</button>
    </div>`);
  document.getElementById(`inp-${role}`).focus();
}
function openWeekFilter(){
  const item=(label,active,action)=>`<button type="button" class="we-option ${active?'active':''}" onclick="${action}">${label}</button>`;
  const roles=editMode==='edit'?'':
    item('全部岗位',!weekEditor.roleFilter,"setWeekRoleFilter('')")+
    ROLES.map(r=>item(r,weekEditor.roleFilter===r,`setWeekRoleFilter('${r}')`)).join('');
  openWeekPanel(`
    <div class="we-dialog-title">筛选</div>
    <div class="we-options">${roles}</div>
    ${editMode==='edit'?'':`<button type="button" class="we-option we-sort-opt ${settings.sortByServed?'active':''}" aria-pressed="${!!settings.sortByServed}" onclick="toggleServedSort()">${settings.sortByServed?'✓ ':''}少排的优先（显示近 8 次服侍次数）</button>`}
    ${item(weekEditor.manage?'完成名单管理':'管理名单（删除人员）',weekEditor.manage,'toggleWeekManage()')}
    <div class="we-dialog-actions"><button type="button" class="btn-cancel" onclick="closeWeekPanels()">关闭</button></div>`);
}
function setWeekRoleFilter(role){ weekEditor.roleFilter=role; closeWeekPanels(); renderEditDrawer(); document.getElementById('weekEditorBody').scrollTop=0; }
function toggleWeekManage(){ weekEditor.manage=!weekEditor.manage; weekEditor.tab='all'; closeWeekPanels(); renderEditDrawer(); }
function openWeekDatePicker(){
  const d=weekEditorDate();
  weekEditor.pickerYear=d.getFullYear(); weekEditor.pickerMonth=d.getMonth();
  renderWeekDatePicker();
}
function shiftWeekPickerMonth(step){
  const n=new Date(weekEditor.pickerYear,weekEditor.pickerMonth+step,1);
  weekEditor.pickerYear=n.getFullYear(); weekEditor.pickerMonth=n.getMonth();
  renderWeekDatePicker();
}
function renderWeekDatePicker(){
  const {pickerYear:y,pickerMonth:m}=weekEditor;
  const dates=getAllScheduleDatesOfMonth(y,m).map(d=>{
    const k=toKey(d);
    return `<button type="button" class="we-option ${k===editKey?'active':''}" onclick="switchWeekEditorDate('${k}')">${d.getMonth()+1}月${d.getDate()}日 ${getDateNavLabel(d)}${scheduleData[k]?.length?' ·已排':''}</button>`;
  }).join('');
  openWeekPanel(`
    <div class="we-month-row">
      <button type="button" onclick="shiftWeekPickerMonth(-1)" aria-label="上个月"><i class="ti ti-chevron-left"></i></button>
      <span>${y}年${m+1}月</span>
      <button type="button" onclick="shiftWeekPickerMonth(1)" aria-label="下个月"><i class="ti ti-chevron-right"></i></button>
    </div>
    <div class="we-options">${dates}</div>
    <div class="we-dialog-actions"><button type="button" class="btn-cancel" onclick="closeWeekPanels()">关闭</button></div>`);
}
function switchWeekEditorDate(key){
  if(key!==editKey){
    if(isWeekEditorDirty() && !confirm('当前日期的改动还没保存，确定切换日期吗？')) return;
    editKey=key; loadEditSelections();
  }
  closeWeekPanels(); renderEditDrawer();
}
function copyLastWeek(){
  // 上周 = 当前日期之前最近的一个主日（主日排班即往前 7 天）
  const d=weekEditorDate();
  d.setDate(d.getDate()-(d.getDay()||7));
  const rows=scheduleData[toKey(d)]||[];
  const removed=ensureRemovedPeople();
  const source=weekEditorRoles().map(role=>{
    const row=rows.find(s=>s.role===role);
    return [role, row?row.persons.filter(n=>!removed[role].includes(n)):[]];
  }).filter(([,persons])=>persons.length);
  const label=`${d.getMonth()+1}月${d.getDate()}日`;
  if(!source.length){ showToast(`上周（${label}）没有可复制的排班`); return; }
  if(source.some(([role])=>editSelections[role]?.size) && !confirm(`用 ${label} 的排班覆盖当前已选人员？`)) return;
  source.forEach(([role,persons])=>{ editSelections[role]=new Set(persons); });
  renderEditDrawer();
  showToast(`已复制 ${label} 的排班，点「保存」生效`);
}
function findPersonConflictRole(role,name){
  if(role==='教歌') return null;
  // 1) 检查本次编辑会话中其他岗位（新增排班时可能同时编辑多个岗位）
  for(const r in editSelections){
    if(r===role || r==='教歌') continue;
    if(editSelections[r] && editSelections[r].has(name)) return r;
  }
  // 2) 检查该主日已保存但本次未在编辑范围内的其他岗位（单岗位修改场景）
  const existing=scheduleData[editKey]||[];
  for(const item of existing){
    if(item.role===role || item.role==='教歌') continue;
    if(editMode==='edit' && item.role===editRole) continue; // 已被上面的 editSelections 覆盖
    if(item.persons && item.persons.includes(name)) return item.role;
  }
  return null;
}
function togglePerson(role,name){
  if(!editSelections[role]) editSelections[role]=new Set();
  const sel=editSelections[role];
  if(sel.has(name)){
    sel.delete(name);
  } else {
    sel.add(name);
    const conflictRole=findPersonConflictRole(role,name);
    if(conflictRole) showToast(`⚠️ ${name} 本周已在「${conflictRole}」岗位，请确认是否重复安排`, 3500);
  }
  if(editMode!=='edit') return renderEditDrawer();
  document.querySelectorAll(`#grid-${role} .person-chip`).forEach(btn=>btn.classList.toggle('selected',sel.has(btn.dataset.name)));
}
function addCustomPerson(role){
  const inp=document.getElementById(`inp-${role}`);
  const name=canonName(inp.value); if(!name) return;
  if(!customPeople[role]) customPeople[role]=[];
  unmarkPersonRemoved(role, name);  // allow re-adding previously deleted people
  addRolePeopleToLibrary(role, name);
  if(!customPeople[role].includes(name)) customPeople[role].push(name);
  if(!editSelections[role]) editSelections[role]=new Set();
  editSelections[role].add(name);
  const conflictRole=findPersonConflictRole(role,name);
  if(conflictRole) showToast(`⚠️ ${name} 本周已在「${conflictRole}」岗位，请确认是否重复安排`, 3500);
  closeWeekPanels(); renderEditDrawer();
}
function removePerson(role,name){
  if(!confirm(`确定要从「${role}」名单中删除「${name}」吗？\n\n删除后该人员将不再出现在排班选择列表中。`)) return false;
  const idx=(customPeople[role]||[]).indexOf(name);
  if(idx>-1) customPeople[role].splice(idx,1);
  removeRolePersonFromLibrary(role, name);
  if(editSelections[role]) editSelections[role].delete(name);
  renderEditDrawer();
}
function saveEdit(){
  const key=editKey;
  if(!scheduleData[key]) scheduleData[key]=[];
  const roles=editMode==='edit'?[editRole]:ROLES;
  roles.forEach(role=>{
    const persons=[...(editSelections[role]||[])];
    addRolePeopleToLibrary(role, persons);
    if(!persons.length){ scheduleData[key]=scheduleData[key].filter(s=>s.role!==role); return; }
    const ex=scheduleData[key].find(s=>s.role===role);
    if(ex){ex.persons=persons;ex.name=persons.join('/');}
    else scheduleData[key].push({role,name:persons.join('/'),persons,leavePersons:[]});
  });
  scheduleData[key].sort((a,b)=>ROLES.indexOf(a.role)-ROLES.indexOf(b.role));
  if(!scheduleData[key].length) delete scheduleData[key];
  if(!document.getElementById('monthlyEditorOverlay').classList.contains('open')) selectedSunday=weekEditorDate(key);
  closeEdit(); render();
}

// ── Export ────────────────────────────────────────────
// 共用的表格绘制逻辑：给定要导出的主日 key 数组、标题、副标题、文件名，画到 canvas 上并下载。
// doExport（本周/本月）和 doExportCustom（自定义日期范围+自定义标题）都复用这一份代码，
// 避免以后改样式要改两处。
function renderExportTable(keys, titleStr, subStr, filename){
  const dpr=window.devicePixelRatio||1;
  const padX=10, padY=8;
  const cols=keys.length;
  const totalCols=cols+1;
  const minColW=110;
  const W=Math.max(760, padX*2+totalCols*minColW);
  const cw=(W-padX*2)/totalCols;
  const rowH=74, hdrH=96, dateRowH=56;
  const roles=ROLES.filter(r=>keys.some(k=>(scheduleData[k]||[]).find(s=>s.role===r)));
  const H=hdrH+dateRowH+(roles.length*rowH)+padY*2+20;
  const roleIcons={ '主领':'🎤','伴唱':'🎵','键盘':'🎹','吉他':'🎸','贝斯':'🎻','鼓':'🥁','教歌':'📖' };

  const canvas=document.getElementById('exportCanvas');
  canvas.width=W*dpr; canvas.height=H*dpr;
  canvas.style.width=W+'px'; canvas.style.height=H+'px';
  const ctx=canvas.getContext('2d'); ctx.scale(dpr,dpr);

  // background
  ctx.fillStyle='#f2f2f0'; ctx.fillRect(0,0,W,H);
  // title bar - use actual hex color (CSS vars don't work in canvas)
  const canvasPrimary = settings ? settings.primaryColor : '#1D9E75';
  rr(ctx,0,0,W,hdrH,0,canvasPrimary);
  ctx.fillStyle='#fff'; ctx.font='bold 28px PingFang SC,sans-serif'; ctx.textAlign='center';
  ctx.fillText(titleStr,W/2,44);
  ctx.font='17px PingFang SC,sans-serif'; ctx.fillStyle='rgba(255,255,255,0.75)';
  ctx.fillText(subStr,W/2,70);

  // table header
  ctx.fillStyle='#fff'; ctx.fillRect(padX,hdrH,W-padX*2,dateRowH);
  ctx.fillStyle='#555'; ctx.font='bold 20px PingFang SC,sans-serif'; ctx.textAlign='center';
  ctx.fillText('类别',padX+cw/2,hdrH+35);
  keys.forEach((k,i)=>{
    const[,m,dd]=k.split('-');
    const dObj=new Date(k+'T00:00:00');
    const isSunday=dObj.getDay()===0;
    const cx=padX+cw*(i+1)+cw/2;
    ctx.fillStyle=settings ? settings.primaryColor : '#1D9E75'; ctx.font='bold 20px PingFang SC,sans-serif';
    ctx.fillText(`${parseInt(dd)}/${parseInt(m)}`, cx, isSunday?hdrH+35:hdrH+27);
    // 非主日（特别聚会日期）在日期下面加一行小标签，导出图片上能一眼看出这是什么聚会
    if(!isSunday){
      ctx.fillStyle='#888'; ctx.font='12px PingFang SC,sans-serif';
      ctx.fillText(getDateNavLabel(dObj), cx, hdrH+47);
    }
  });

  // divider
  ctx.strokeStyle='rgba(0,0,0,0.08)'; ctx.lineWidth=1;
  ctx.beginPath(); ctx.moveTo(padX,hdrH+dateRowH); ctx.lineTo(W-padX,hdrH+dateRowH); ctx.stroke();

  // rows
  roles.forEach((role,ri)=>{
    const y=hdrH+dateRowH+ri*rowH;
    const bg=ri%2===0?'#ffffff':'#f9f9f7';
    ctx.fillStyle=bg; ctx.fillRect(padX,y,W-padX*2,rowH);
    const col=roleColors[role]||{badgeBg:'#888',badgeText:'#fff'};
    const badgeX=padX+6, badgeW=cw-20, badgeY=y+8, badgeH=rowH-16;
    rr(ctx,badgeX,badgeY,badgeW,badgeH,8,col.badgeBg);
    // icon on top, role text below - stacked vertically, centered as a group
    const icon=roleIcons[role]||'';
    const iconFont='20px PingFang SC,sans-serif';
    const textFont='bold 16px PingFang SC,sans-serif';
    const bcx=badgeX+badgeW/2, bcy=badgeY+badgeH/2;
    ctx.textAlign='center'; ctx.textBaseline='middle';
    if(icon){
      ctx.font=iconFont; ctx.fillStyle=col.badgeText; ctx.fillText(icon,bcx,bcy-11);
      ctx.font=textFont; ctx.fillText(role,bcx,bcy+11);
    } else {
      ctx.font=textFont; ctx.fillStyle=col.badgeText; ctx.fillText(role,bcx,bcy);
    }
    ctx.textBaseline='alphabetic'; ctx.textAlign='center';
    keys.forEach((k,i)=>{
      const shift=(scheduleData[k]||[]).find(s=>s.role===role);
      const cx=padX+cw*(i+1), cy=y;
      ctx.fillStyle='#333'; ctx.font='19px PingFang SC,sans-serif'; ctx.textAlign='center';
      if(shift){
        const names=shift.persons;
        if(names.length===1){ ctx.fillText(names[0],cx+cw/2,cy+rowH/2+7); }
        else{
          const line1=names.slice(0,Math.ceil(names.length/2)).join('/');
          const line2=names.slice(Math.ceil(names.length/2)).join('/');
          ctx.fillStyle='#444'; ctx.font='17px PingFang SC,sans-serif';
          ctx.fillText(line1,cx+cw/2,cy+rowH/2-6);
          ctx.fillText(line2,cx+cw/2,cy+rowH/2+18);
        }
      } else { ctx.fillStyle='#ccc'; ctx.fillText('—',cx+cw/2,cy+rowH/2+7); }
    });
    // row divider
    ctx.strokeStyle='rgba(0,0,0,0.05)'; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(padX,y+rowH); ctx.lineTo(W-padX,y+rowH); ctx.stroke();
    // col dividers
    for(let i=1;i<=keys.length;i++){
      const x=padX+cw*i;
      ctx.beginPath(); ctx.moveTo(x,hdrH); ctx.lineTo(x,y+rowH); ctx.stroke();
    }
  });

  // outer border
  ctx.strokeStyle='rgba(0,0,0,0.1)'; ctx.lineWidth=1.5;
  ctx.strokeRect(padX,hdrH,W-padX*2,dateRowH+roles.length*rowH);

  const url=canvas.toDataURL('image/png');
  const a=document.createElement('a');
  a.download=filename; a.href=url; a.click();
  return url;
}

function doExport(mode){
  document.getElementById('exportChoiceOverlay').classList.remove('open');
  const d=selectedSunday, year=d.getFullYear(), month=d.getMonth();
  // 本月全部：主日 + 当月所有特别聚会日期都算进去，只要那天有排班数据
  const allDates=getAllScheduleDatesOfMonth(year,month);
  const keys=mode==='week'?[toKey(d)]:allDates.map(s=>toKey(s)).filter(k=>scheduleData[k]);

  if(!keys.length){ alert('这段时间还没有排班数据，无法导出'); return; }

  const titleStr=`${year}年${ZH_MONTHS[month]}月份敬拜排班表`;
  const subStr=mode==='week'?`${month+1}月${d.getDate()}日（${getDateNavLabel(d)}）`:`本月全部 ${keys.length} 场排班`;
  const fname=mode==='week'?`排班_${month+1}月${d.getDate()}日.png`:`排班_${year}年${month+1}月全部.png`;
  renderExportTable(keys, titleStr, subStr, fname);
}

// ── 自定义导出：选日期范围 + 自定义标题 ─────────────────
function openCustomExport(){
  document.getElementById('exportChoiceOverlay').classList.remove('open');
  // 默认把日期范围设成当前选中周日所在的月份，标题留空（导出时会给个默认值）
  const d=selectedSunday, year=d.getFullYear(), month=d.getMonth();
  const first=new Date(year,month,1), last=new Date(year,month+1,0);
  const toInputDate=x=>`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`;
  document.getElementById('customExportStart').value=toInputDate(first);
  document.getElementById('customExportEnd').value=toInputDate(last);
  document.getElementById('customExportTitle').value='';
  document.getElementById('customExportOverlay').classList.add('open');
}

function doExportCustom(){
  const startVal=document.getElementById('customExportStart').value;
  const endVal=document.getElementById('customExportEnd').value;
  const customTitle=document.getElementById('customExportTitle').value.trim();

  if(!startVal||!endVal){ alert('请选择开始和结束日期'); return; }
  const start=new Date(startVal+'T00:00:00');
  const end=new Date(endVal+'T00:00:00');
  if(start>end){ alert('开始日期不能晚于结束日期'); return; }

  // 收集范围内、且已经有排班数据的所有日期 —— 逐天扫描，
  // 这样主日和管理员额外添加的"特别聚会日期"都能被导出，不会漏掉特别聚会
  const keys=[];
  const cur=new Date(start);
  while(cur<=end){
    const k=toKey(cur);
    if(scheduleData[k]) keys.push(k);
    cur.setDate(cur.getDate()+1);
  }

  if(!keys.length){ alert('所选日期范围内没有找到已排班的日期，无法导出'); return; }

  const titleStr=customTitle || '敬拜排班表';
  const fmtShort=k=>{ const[,m,dd]=k.split('-'); return `${parseInt(m)}/${parseInt(dd)}`; };
  const subStr=keys.length===1?`${fmtShort(keys[0])}（${getDateNavLabel(new Date(keys[0]+'T00:00:00'))}）`:`${fmtShort(keys[0])} - ${fmtShort(keys[keys.length-1])}，共 ${keys.length} 场排班`;
  const safeTitle=(customTitle||'排班').replace(/[\\/:*?"<>|]/g,'_');
  const fname=`${safeTitle}.png`;

  document.getElementById('customExportOverlay').classList.remove('open');
  renderExportTable(keys, titleStr, subStr, fname);
}

function doExportPerson(name, year=selectedSunday.getFullYear(), month=selectedSunday.getMonth()){
  if(!name) return;
  const results=getPersonDuties(name,year,month).map(x=>{
    const shift=(scheduleData[toKey(x.date)]||[]).find(s=>s.role===x.role);
    return {
      date:`${x.date.getMonth()+1}月${x.date.getDate()}日`,
      role:x.role,
      shiftName:(x.date.getDay()===0?'主日崇拜':'特别聚会')+(x.leave?'（已请假）':''),
      persons:shift?shift.persons:[name],
    };
  });

  const dpr=window.devicePixelRatio||1;
  const W=600, padX=24, padY=20;
  const hdrH=88, rowH=60, emptyH=88;
  const H=hdrH+(results.length?results.length*rowH+padY:emptyH)+padY+16;

  const canvas=document.getElementById('exportCanvas');
  canvas.width=W*dpr; canvas.height=H*dpr;
  canvas.style.width=W+'px'; canvas.style.height=H+'px';
  const ctx=canvas.getContext('2d'); ctx.scale(dpr,dpr);

  const primary=settings ? settings.primaryColor : '#1D9E75';

  // background
  ctx.fillStyle='#f2f2f0'; ctx.fillRect(0,0,W,H);

  // title bar
  rr(ctx,0,0,W,hdrH,0,primary);
  ctx.fillStyle='#fff'; ctx.font='bold 20px PingFang SC,sans-serif'; ctx.textAlign='center';
  ctx.fillText(`${name} — ${year}年${ZH_MONTHS[month]}月排班明细`,W/2,38);
  ctx.font='15px PingFang SC,sans-serif'; ctx.fillStyle='rgba(255,255,255,0.78)';
  const subStr=results.length?`本月共 ${results.length} 条排班`:'本月暂无排班记录';
  ctx.fillText(subStr,W/2,66);

  if(!results.length){
    ctx.fillStyle='#ccc'; ctx.font='16px PingFang SC,sans-serif'; ctx.textAlign='center';
    ctx.fillText('本月暂无该人员的排班',W/2,hdrH+emptyH/2+10);
  } else {
    results.forEach((r,i)=>{
      const y=hdrH+i*rowH+padY/2;
      const bg=i%2===0?'#ffffff':'#f9f9f7';
      rr(ctx,padX,y,W-padX*2,rowH-6,10,bg);

      // role badge
      const col=roleColors[r.role]||{badgeBg:'#888',badgeText:'#fff'};
      rr(ctx,padX+10,y+7,50,rowH-20,8,col.badgeBg);
      ctx.fillStyle=col.badgeText; ctx.font='bold 13px PingFang SC,sans-serif'; ctx.textAlign='center';
      ctx.fillText(r.role,padX+10+25,y+(rowH-20)/2+7+5);

      // date
      ctx.fillStyle=primary; ctx.font='bold 15px PingFang SC,sans-serif'; ctx.textAlign='left';
      ctx.fillText(r.date,padX+72,y+20);

      // shift name
      ctx.fillStyle='#333'; ctx.font='14px PingFang SC,sans-serif';
      ctx.fillText(r.shiftName,padX+72,y+40);

      // persons (highlight matched name)
      const personsStr=r.persons.join(' / ');
      ctx.fillStyle='#888'; ctx.font='14px PingFang SC,sans-serif'; ctx.textAlign='right';
      ctx.fillText(personsStr,W-padX-10,y+rowH/2+7);
    });
  }

  const a=document.createElement('a');
  a.download=`${name}_${year}年${month+1}月排班明细.png`;
  a.href=canvas.toDataURL('image/png'); a.click();
}

function rr(ctx,x,y,w,h,r,fill){
  ctx.beginPath(); ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y); ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r); ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y);
  ctx.closePath(); ctx.fillStyle=fill; ctx.fill();
}
// 只构建圆角矩形路径（不填充），用于 ctx.clip()
function roundRectPath(ctx,x,y,w,h,r){
  ctx.beginPath(); ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y); ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r); ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y);
  ctx.closePath();
}

// ── Init ──────────────────────────────────────────────
function getCurrentWeekSunday(){
  const now=new Date();
  const s=getSundaysOfMonth(now.getFullYear(),now.getMonth());
  let t=s.find(x=>x.toDateString()===now.toDateString());
  if(!t){
    const f=s.filter(x=>x>=now);
    if(f.length){
      t=f[0];
    } else {
      // 本月的主日都已过完（包括最后一个周末），自动跳到下个月第一个主日
      let ny=now.getFullYear(), nm=now.getMonth()+1;
      if(nm>11){ nm=0; ny++; }
      const ns=getSundaysOfMonth(ny,nm);
      t=ns.length?ns[0]:s[s.length-1];
    }
  }
  return t;
}
// 首页日期卡片上的主日倒计时（返回 HTML：天数用绿色大号数字突出）
function getSundayCountdownHtml(){
  const cur=getCurrentWeekSunday();
  if(!cur) return '主日';
  const today=new Date(); today.setHours(0,0,0,0);
  const sunday=new Date(cur); sunday.setHours(0,0,0,0);
  const days=Math.round((sunday-today)/(24*60*60*1000));
  if(days<=0) return '今天就是主日';
  if(days===1) return '明天就是主日';
  return `距离主日还有 <span class="countdown-num">${days}</span> 天`;
}
function getRelativeWeekPrefix(d){
  const cur=getCurrentWeekSunday();
  if(!d || !cur) return '本周';
  const target=new Date(d);
  const diffDays=Math.round((target.setHours(0,0,0,0)-new Date(cur).setHours(0,0,0,0))/(24*60*60*1000));
  const diffWeeks=Math.round(diffDays/7);
  if(diffWeeks===0) return '本周';
  if(diffWeeks===1) return '下周';
  if(diffWeeks===-1) return '上周';
  if(diffWeeks===2) return '下下周';
  if(diffWeeks===-2) return '上上周';
  return `${target.getMonth()+1}月${target.getDate()}日`;
}
function getRelativeWeekSectionTitle(d,suffix='排班'){
  return `${getRelativeWeekPrefix(d)}${suffix}`;
}
function getRelativeWeekLabel(d){
  return getRelativeWeekSectionTitle(d,'排班');
}
function goToday(){
  selectedSunday=getCurrentWeekSunday(); updateAdminUI(); render();
}
function updateBackToTodayFab(){
  const fab=document.getElementById('backToTodayFab');
  const btn=document.getElementById('todayBtn');
  if(!selectedSunday) return;
  const cur=getCurrentWeekSunday();
  const isCurrentWeek = cur && selectedSunday.toDateString()===cur.toDateString();
  if(fab) fab.classList.toggle('show', !isCurrentWeek);
  if(btn) btn.textContent = getRelativeWeekLabel(new Date(selectedSunday));
}
// ── Month overview (view all Sundays' shifts at once) ──
// ── Monthly Schedule Editor ───────────────────────────
let meYear = null, meMonth = null;

let meSorting = false;
function isMonthPageOpen(){ return document.getElementById('monthlyEditorOverlay').classList.contains('open'); }
// 首页图标、桌面端入口、管理员都进同一个全屏月排班页；游客只能查看
function openMonthOverview(){ openMonthlyEditor(); }
function openMonthlyEditor(){
  const d = selectedSunday || new Date();
  meYear = d.getFullYear();
  meMonth = d.getMonth();
  meSorting = false;
  meSwap = null;
  renderMonthlyEditor();
  document.getElementById('monthlyEditorOverlay').classList.add('open');
  if(!history.state?.monthPage) history.pushState({monthPage:true},'');
}
function hideMonthPage(){
  closeGridPicker();
  document.getElementById('monthlyEditorOverlay').classList.remove('open');
  render();
}
function closeMonthlyEditor(){
  hideMonthPage();
  if(history.state?.monthPage) history.back();
}
window.addEventListener('popstate',()=>{
  // 从按周排班页返回时状态仍是 monthPage / weekEditor，月排班页保持打开
  if(isMonthPageOpen() && !history.state?.monthPage && !history.state?.weekEditor){
    if(gridPick){ closeGridPicker(); history.pushState({monthPage:true},''); return; } // 返回键先关选人面板
    hideMonthPage();
  }
});
function pickMonthPage(value){
  if(!value) return;
  const [y,m]=value.split('-').map(Number);
  meYear=y; meMonth=m-1; renderMonthlyEditor();
}
function toggleMonthSort(){ meSorting=!meSorting; renderMonthlyEditor(); }
function meOpenDate(key){
  if(isAdmin){ meOpenAddForDate(key); return; }
  selectedSunday=new Date(key+'T00:00:00');
  closeMonthlyEditor();
}

function shiftMonthlyEditor(delta){
  const d = new Date(meYear, meMonth + delta, 1);
  meYear = d.getFullYear();
  meMonth = d.getMonth();
  renderMonthlyEditor();
}

const MONTH_ROLE_COLORS={'主领':'#EE8A3C','伴唱':'#4A8FE7','键盘':'#DE5478','吉他':'#D9A21B','贝斯':'#5C9E3F','鼓':'#7B6FD6','教歌':'#2A9DA8'};
function renderMonthlyEditor(){
  document.getElementById('monthlyEditorTitle').textContent = `${meYear}年${meMonth+1}月`;
  document.getElementById('monthPageInput').value = `${meYear}-${String(meMonth+1).padStart(2,'0')}`;
  document.getElementById('monthlyEditorCopyBar').style.display = isAdmin ? 'flex' : 'none';
  document.getElementById('meSortBtn').classList.toggle('active', meSorting);
  gridMonth={y:meYear, m:meMonth};
  document.getElementById('monthlyEditorBody').innerHTML = gridDates().length
    ? gridTableHtml(isAdmin, isAdmin && meSorting)
    : '<div class="me-empty"><i class="ti ti-calendar-off"></i>该月没有排班日期</div>';
  decorateSwap();
}

async function meSwapWeek(idx, direction){
  if(!isAdmin) return;
  const sundays = getAllScheduleDatesOfMonth(meYear, meMonth);
  const otherIdx = idx + direction;
  if(otherIdx < 0 || otherIdx >= sundays.length) return;
  const keyA = toKey(sundays[idx]);
  const keyB = toKey(sundays[otherIdx]);
  const dataA = scheduleData[keyA];
  const dataB = scheduleData[keyB];
  if(dataB !== undefined) scheduleData[keyA] = dataB; else delete scheduleData[keyA];
  if(dataA !== undefined) scheduleData[keyB] = dataA; else delete scheduleData[keyB];
  renderMonthlyEditor();
  const label = `${sundays[idx].getMonth()+1}月${sundays[idx].getDate()}日 与 ${sundays[otherIdx].getMonth()+1}月${sundays[otherIdx].getDate()}日`;
  if(typeof initSupabaseClient === 'function' && initSupabaseClient() && typeof syncRemoteField === 'function'){
    try {
      await syncRemoteField('schedule_data', scheduleData);
      showToast(`☁️ 已对调 ${label} 的排班并同步到云端`);
    } catch(e){
      console.error('同步排班顺序失败', e);
      showToast('排班顺序已对调，但云端同步失败');
    }
  } else {
    showToast(`已对调 ${label} 的排班`);
  }
  // keep main view in sync if the swapped week is currently displayed
  if(typeof render === 'function') render();
}

function meOpenAddForDate(key){
  if(!isAdmin) return;
  showWeekEditor('add', key, null);
}

function meCopyFromLastMonth(){
  if(!isAdmin) return;
  const prevD = new Date(meYear, meMonth - 1, 1);
  const prevY = prevD.getFullYear(), prevM = prevD.getMonth();
  const prevSundays = getSundaysOfMonth(prevY, prevM);
  const curSundays = getSundaysOfMonth(meYear, meMonth);
  if(!prevSundays.length){ alert('上月没有主日可复制'); return; }
  if(!curSundays.length){ alert('本月没有主日'); return; }
  const hasData = curSundays.some(s => scheduleData[toKey(s)]?.length);
  if(hasData && !confirm(`本月已有部分排班数据，复制上月排班会覆盖相同主日的角色。确定继续？`)) return;
  // Copy each week's data in order, wrapping if unequal counts
  curSundays.forEach((s, i) => {
    const srcKey = toKey(prevSundays[i % prevSundays.length]);
    const dstKey = toKey(s);
    const src = scheduleData[srcKey];
    if(src && src.length){
      scheduleData[dstKey] = src.map(sh => ({...sh, persons:[...sh.persons], leavePersons:[]}));
    }
  });
  renderMonthlyEditor();
  // Trigger remote sync if available
  if(typeof syncRemoteField === 'function'){
    try { syncRemoteField('schedule_data', scheduleData); } catch(e){}
  }
}

function meClearMonth(){
  if(!isAdmin) return;
  const sundays = getAllScheduleDatesOfMonth(meYear, meMonth);
  const count = sundays.filter(s => scheduleData[toKey(s)]?.length).length;
  if(!count){ alert('本月暂无排班数据'); return; }
  if(!confirm(`确定要清空${meYear}年${ZH_MONTHS[meMonth]}月的所有排班数据（共 ${count} 天，含特别聚会）？此操作不可撤销。`)) return;
  sundays.forEach(s => delete scheduleData[toKey(s)]);
  renderMonthlyEditor();
  if(typeof syncRemoteField === 'function'){
    try { syncRemoteField('schedule_data', scheduleData); } catch(e){}
  }
}

// ── Roster management ────────────────────────────────
function openRoster(){
  renderRosterChips('leader');
  renderRosterChips('prayer');
  document.getElementById('leaderBase').value = rotationConfig.leader.base;
  document.getElementById('prayerBase').value = rotationConfig.prayer.base;
  // Default to currently selected month
  const d = selectedSunday || new Date();
  const monthVal = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
  document.getElementById('sermonMonthInput').value = monthVal;
  renderSermonMonthUI();
  initServiceStatsUI();
  document.getElementById('rosterOverlay').classList.add('open');
}
function closeRoster(e){
  if(!e || e.target===document.getElementById('rosterOverlay'))
    document.getElementById('rosterOverlay').classList.remove('open');
  render();
}

// ── Service (serving) count statistics ────────────────
function initServiceStatsUI(){
  const roleSel = document.getElementById('svcStatRole');
  if(roleSel && roleSel.options.length <= 1){
    ROLES.forEach(r => {
      const opt = document.createElement('option');
      opt.value = r; opt.textContent = r;
      roleSel.appendChild(opt);
    });
  }
  const d = selectedSunday || new Date();
  const curMonth = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
  const startEl = document.getElementById('svcStatStart');
  const endEl = document.getElementById('svcStatEnd');
  if(startEl && !startEl.value){
    const startD = new Date(d.getFullYear(), d.getMonth() - 5, 1);
    startEl.value = `${startD.getFullYear()}-${String(startD.getMonth()+1).padStart(2,'0')}`;
  }
  if(endEl && !endEl.value) endEl.value = curMonth;
  renderServiceStats();
}

// 计算某段月份区间内，每人每岗位被排班（服侍）的次数
// startMonth/endMonth 格式为 "YYYY-MM"（闭区间，含首尾月）
function computeServiceStats(startMonth, endMonth, roleFilter){
  const result = {}; // name -> { total, byRole: {role:count} }
  if(!startMonth || !endMonth) return result;
  const [sy, sm] = startMonth.split('-').map(Number);
  const [ey, em] = endMonth.split('-').map(Number);
  const startKey = `${sy}-${String(sm).padStart(2,'0')}`;
  const endKey = `${ey}-${String(em).padStart(2,'0')}`;
  Object.keys(scheduleData).forEach(dateKey => {
    const ym = dateKey.slice(0, 7); // "YYYY-MM"
    if(ym < startKey || ym > endKey) return;
    const rows = scheduleData[dateKey] || [];
    rows.forEach(row => {
      if(roleFilter && row.role !== roleFilter) return;
      const persons = Array.isArray(row.persons) && row.persons.length
        ? row.persons
        : (row.name ? row.name.split('/').map(s=>s.trim()).filter(Boolean) : []);
      const onLeave = new Set(row.leavePersons || []);
      persons.forEach(name => {
        if(!name || onLeave.has(name)) return; // 请假的不计入服侍次数
        if(!result[name]) result[name] = { total: 0, byRole: {} };
        result[name].total += 1;
        result[name].byRole[row.role] = (result[name].byRole[row.role] || 0) + 1;
      });
    });
  });
  return result;
}

function renderServiceStats(){
  const startMonth = document.getElementById('svcStatStart')?.value;
  const endMonth = document.getElementById('svcStatEnd')?.value;
  const roleFilter = document.getElementById('svcStatRole')?.value || '';
  const listEl = document.getElementById('svcStatList');
  const summaryEl = document.getElementById('svcStatSummary');
  if(!listEl || !summaryEl) return;
  if(!startMonth || !endMonth){
    listEl.innerHTML = '';
    summaryEl.textContent = '请选择起止月份';
    return;
  }
  if(startMonth > endMonth){
    listEl.innerHTML = '';
    summaryEl.textContent = '起始月份不能晚于结束月份';
    return;
  }
  const stats = computeServiceStats(startMonth, endMonth, roleFilter);
  const entries = Object.entries(stats).sort((a,b) => b[1].total - a[1].total);
  const [sy, sm] = startMonth.split('-');
  const [ey, em] = endMonth.split('-');
  summaryEl.textContent = `统计区间：${sy}年${Number(sm)}月 至 ${ey}年${Number(em)}月${roleFilter ? '　岗位：'+roleFilter : ''}　共 ${entries.length} 人`;
  if(!entries.length){
    listEl.innerHTML = '<div style="text-align:center;color:#ccc;font-size:12px;padding:10px 0">该区间内暂无排班数据</div>';
    return;
  }
  listEl.innerHTML = entries.map(([name, info], idx) => {
    const detail = Object.entries(info.byRole).map(([r,c]) => `${r} ${c}次`).join('　');
    return `<div class="svc-stat-row">
      <div class="svc-stat-rank">${idx+1}</div>
      <div class="svc-stat-name">${name}</div>
      <div class="svc-stat-detail">${detail}</div>
      <div class="svc-stat-count">${info.total} 次</div>
    </div>`;
  }).join('');
}

function renderRosterChips(type){
  const cfg = rotationConfig[type];
  const containerId = type==='leader' ? 'leaderChips' : 'prayerChips';
  const container = document.getElementById(containerId);
  container.innerHTML = cfg.list.map((name,i) =>
    `<div style="display:flex;align-items:center;gap:4px;background:#f5f5f2;border-radius:20px;padding:5px 8px 5px 12px;font-size:13px;color:#444">
      <span ondblclick="startEditRosterPerson('${type}',${i})">${escapeHtml(name)}</span>
      <button onclick="startEditRosterPerson('${type}',${i})" title="修改姓名" style="background:none;border:none;cursor:pointer;color:#999;font-size:12px;padding:0 2px;line-height:1;display:flex"><i class="ti ti-pencil"></i></button>
      <button onclick="removeRosterPerson('${type}',${i})" style="background:none;border:none;cursor:pointer;color:#bbb;font-size:13px;padding:0 2px;line-height:1">×</button>
    </div>`
  ).join('');
  renderRotationWeeks(type);
}

function startEditRosterPerson(type, idx){
  const cfg = rotationConfig[type];
  const containerId = type==='leader' ? 'leaderChips' : 'prayerChips';
  const container = document.getElementById(containerId);
  const chip = container.children[idx];
  if(!chip) return;
  const oldName = cfg.list[idx];
  const inputId = `rosterEditInput-${type}-${idx}`;
  chip.innerHTML = `<input type="text" value="${escapeHtml(oldName)}" id="${inputId}"
    style="border:1px solid var(--primary);border-radius:14px;padding:4px 10px;font-size:13px;width:84px;outline:none"
    onkeydown="if(event.key==='Enter'){this.blur();}else if(event.key==='Escape'){this.dataset.cancel='1';this.blur();}"
    onblur="confirmEditRosterPerson('${type}',${idx})">`;
  const inp = document.getElementById(inputId);
  inp.focus(); inp.select();
}

function confirmEditRosterPerson(type, idx){
  const inputId = `rosterEditInput-${type}-${idx}`;
  const inp = document.getElementById(inputId);
  if(!inp){ renderRosterChips(type); return; }
  const cfg = rotationConfig[type];
  const newName = inp.dataset.cancel ? cfg.list[idx] : inp.value.trim();
  if(newName && newName !== cfg.list[idx]) cfg.list[idx] = newName;
  renderRosterChips(type);
}

function addRosterPerson(type){
  const inputId = type==='leader' ? 'leaderInput' : 'prayerInput';
  const inp = document.getElementById(inputId);
  const name = inp.value.trim();
  if(!name) return;
  rotationConfig[type].list.push(name);
  inp.value = '';
  renderRosterChips(type);
}

function removeRosterPerson(type, idx){
  rotationConfig[type].list.splice(idx, 1);
  renderRosterChips(type);
}

function saveRosterBase(type, val){
  if(val) rotationConfig[type].base = val;
  renderRotationWeeks(type);
}

function renderSermonMonthUI(){
  const val = document.getElementById('sermonMonthInput').value; // 'YYYY-MM'
  const container = document.getElementById('sermonMonthList');
  if(!val){ container.innerHTML = '<div style="color:#bbb;font-size:13px;text-align:center;padding:8px 0">请先选择月份</div>'; return; }
  const [y, m] = val.split('-').map(Number);
  const sundays = getAllScheduleDatesOfMonth(y, m - 1);
  if(!sundays.length){ container.innerHTML = '<div style="color:#bbb;font-size:13px;text-align:center;padding:8px 0">该月无周日</div>'; return; }
  container.innerHTML = sundays.map(s => {
    const key = toKey(s);
    const current = sermonByDate[key] || '';
    const label = `${m}月${s.getDate()}日（${getDateWeekdayText(s)}）`;
    return `<div style="display:flex;align-items:center;gap:8px;background:#f8f8f6;border-radius:12px;padding:10px 12px">
      <span style="font-size:12px;font-weight:500;color:#888;min-width:100px;max-width:45%;flex-shrink:0">${label}</span>
      <input value="${current}" placeholder="证道人姓名"
        id="sermon-inp-${key}"
        style="flex:1;padding:6px 10px;border:1.5px solid rgba(0,0,0,0.1);border-radius:20px;font-size:13px;outline:none;font-family:inherit"
        onfocus="this.style.borderColor='#185FA5'"
        onblur="this.style.borderColor='rgba(0,0,0,0.1)'"
        onkeydown="if(event.key==='Enter'){saveSermonDate('${key}',this.value);this.blur();}">
      <button onclick="saveSermonDate('${key}',document.getElementById('sermon-inp-${key}').value)"
        style="background:#185FA5;color:#fff;border:none;border-radius:20px;padding:6px 12px;font-size:12px;font-weight:500;cursor:pointer;font-family:inherit;white-space:nowrap">
        保存
      </button>
    </div>`;
  }).join('');
}

function saveSermonDate(key, name){
  const val = name.trim();
  if(val) sermonByDate[key] = val;
  else delete sermonByDate[key];
  // visual feedback
  const inp = document.getElementById(`sermon-inp-${key}`);
  if(inp){
    inp.style.borderColor = 'var(--primary)';
    setTimeout(() => inp.style.borderColor = 'rgba(0,0,0,0.1)', 1000);
  }
  if(selectedSunday && toKey(selectedSunday)===key) renderSermonPassages(key);
}

loadBibleFile(currentBibleVersion)
  .catch(()=>{});

// ── Settings ──────────────────────────────────────────
// Preset color swatches
const COLOR_PRESETS = [
  { color: '#1D9E75', name: '翡翠绿（默认）' },
  { color: '#2563EB', name: '天空蓝' },
  { color: '#7C3AED', name: '紫罗兰' },
  { color: '#DC2626', name: '珊瑚红' },
  { color: '#D97706', name: '琥珀橙' },
  { color: '#DB2777', name: '玫瑰粉' },
  { color: '#0891B2', name: '深海蓝' },
  { color: '#065F46', name: '森林绿' },
];

// Sections config: id of DOM element, label, icon, iconBg, iconColor
const SECTIONS_CONFIG = [
  { key: 'notice',   label: '通知',       icon: 'ti-bell',        iconBg: '#FFF7DB', iconColor: '#7a5500', domId: 'noticeSection' },
  { key: 'topCards', label: '诗歌与证道', icon: 'ti-layout-grid', iconBg: '#EEF2FF', iconColor: '#3B5BDB', domId: 'topCardsRow'   },
  { key: 'schedule', label: '排班',       icon: 'ti-calendar',    iconBg: '#E6FCF5', iconColor: '#1D9E75', domId: 'mainScheduleInner' },
];

// ── Persistent settings state ─────────────────────────
let settings = {
  primaryColor: '#1D9E75',
  a11yMode: false,
  sectionOrder: ['notice', 'topCards', 'schedule'],
  sectionVisible: { notice: true, topCards: false, schedule: true },
  homeHiddenDefault: true,
  noticeDefaultOn: true,
  watchNames: [],
};

function loadSettings() {
  try {
    const saved = localStorage.getItem('churchAppSettings');
    if (saved) {
      const parsed = JSON.parse(saved);
      settings = Object.assign(settings, parsed);
      // 旧版保存过的设置：升级后先默认隐藏一次通知、诗歌与证道（之后仍可在「设置」里打开）
      if (!parsed.homeHiddenDefault) {
        settings.sectionVisible = { ...settings.sectionVisible, notice: false, topCards: false };
      }
      // 本周服侍板块改为默认显示：旧设置升级时打开一次，之后仍可在「设置」里关闭
      if (!parsed.noticeDefaultOn) {
        settings.sectionVisible = { ...settings.sectionVisible, notice: true };
      }
      // ensure all keys present
      SECTIONS_CONFIG.forEach(s => {
        if (settings.sectionVisible[s.key] === undefined) settings.sectionVisible[s.key] = true;
      });
      if (!settings.sectionOrder || settings.sectionOrder.length !== SECTIONS_CONFIG.length) {
        settings.sectionOrder = SECTIONS_CONFIG.map(s => s.key);
      }
    }
  } catch(e) {}
}

function saveSettings() {
  try { localStorage.setItem('churchAppSettings', JSON.stringify(settings)); } catch(e) {}
}

function applySettingsToDOM() {
  // Apply primary color
  setPrimaryColor(settings.primaryColor, false);
  // Apply a11y
  document.body.classList.toggle('a11y-mode', settings.a11yMode);
  // Apply section order & visibility
  applySectionOrderAndVisibility();
}

// ── Primary color ─────────────────────────────────────
function hexToRgb(hex) {
  const r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
  return { r, g, b };
}
function darkenHex(hex, amount=0.15) {
  let { r, g, b } = hexToRgb(hex);
  r = Math.max(0, Math.floor(r*(1-amount)));
  g = Math.max(0, Math.floor(g*(1-amount)));
  b = Math.max(0, Math.floor(b*(1-amount)));
  return '#' + [r,g,b].map(x=>x.toString(16).padStart(2,'0')).join('');
}
function lightenHex(hex, alpha=0.12) {
  const { r, g, b } = hexToRgb(hex);
  // return as rgba
  return `rgba(${r},${g},${b},${alpha})`;
}
function lightenHexSolid(hex, mix=0.88) {
  const { r, g, b } = hexToRgb(hex);
  const R = Math.round(r*(1-mix) + 255*mix);
  const G = Math.round(g*(1-mix) + 255*mix);
  const B = Math.round(b*(1-mix) + 255*mix);
  return '#' + [R,G,B].map(x=>x.toString(16).padStart(2,'0')).join('');
}

function setPrimaryColor(hex, save=true) {
  const root = document.documentElement;
  root.style.setProperty('--primary', hex);
  root.style.setProperty('--primary-dark', darkenHex(hex, 0.12));
  root.style.setProperty('--primary-light', lightenHexSolid(hex, 0.88));
  root.style.setProperty('--primary-mid', lightenHexSolid(hex, 0.78));
  if (save) {
    settings.primaryColor = hex;
    saveSettings();
  }
}

function applyCustomColor(val) {
  setPrimaryColor(val);
  // deselect presets
  document.querySelectorAll('.color-preset').forEach(el => el.classList.remove('active'));
}

// ── Settings modal open/close ─────────────────────────
function openSettings() {
  renderColorPresets();
  renderSectionOrderList();
  renderNameTags();
  updateNotifStatus();
  // sync a11y toggle
  document.getElementById('a11yToggle').checked = settings.a11yMode;
  // sync color picker
  document.getElementById('customColorPicker').value = settings.primaryColor;
  // 诗歌库存储配置：仅管理员可见
  const songLibSec = document.getElementById('songLibStorageSection');
  if (songLibSec) {
    songLibSec.style.display = isAdmin ? '' : 'none';
    if (isAdmin) fillSongLibStorageSettingsInputs();
  }
  // 批量导入邮箱提醒：仅管理员可见
  const bulkReminderSec = document.getElementById('bulkReminderSection');
  if (bulkReminderSec) {
    bulkReminderSec.style.display = isAdmin ? '' : 'none';
    if (isAdmin) loadReminderSubscribersList();
  }
  // 教会主页（church.html）logo / 横幅设置：仅管理员可见
  const churchSiteSec = document.getElementById('churchSiteSection');
  if (churchSiteSec) {
    churchSiteSec.style.display = isAdmin ? '' : 'none';
    if (isAdmin) {
      const logoPrev = document.getElementById('churchLogoPreview');
      const bannerPrev = document.getElementById('churchBannerPreview');
      if (logoPrev) logoPrev.src = churchSite.logoUrl || '';
      if (bannerPrev) bannerPrev.src = churchSite.bannerUrl || '';
      if (logoPrev) logoPrev.style.display = churchSite.logoUrl ? '' : 'none';
      if (bannerPrev) bannerPrev.style.display = churchSite.bannerUrl ? '' : 'none';
    }
  }
  // 首页日期卡片背景图设置：仅管理员可见
  const headerBgSec = document.getElementById('headerBgSection');
  if (headerBgSec) {
    headerBgSec.style.display = isAdmin ? '' : 'none';
    if (isAdmin) renderHeaderBgSettings();
  }
  // 新年贺卡与加载经文：仅管理员可见
  const nySec = document.getElementById('newYearSection');
  if (nySec) {
    nySec.style.display = isAdmin ? '' : 'none';
    if (isAdmin) renderNewYearSettings();
  }
  // 全局通知弹窗设置：仅管理员可见
  const gnSec = document.getElementById('globalNoticeSection');
  if (gnSec) {
    gnSec.style.display = isAdmin ? '' : 'none';
    if (isAdmin) fillGlobalNoticeSettingsInputs();
  }
  // 新增排班悬浮按钮开关：仅管理员可见，默认开启
  const myToggle = document.getElementById('myEntryToggle');
  if (myToggle) myToggle.checked = settings.myEntry !== false;
  const sfSec = document.getElementById('scheduleFabSection');
  if (sfSec) {
    sfSec.style.display = isAdmin ? '' : 'none';
    document.getElementById('scheduleFabToggle').checked = settings.scheduleFab !== false;
    document.getElementById('statsBeforeToggle').checked = settings.statsBeforeSchedule !== false;
  }
  // 排班分类卡片背景图设置：仅管理员可见
  const roleBgSec = document.getElementById('roleBgSection');
  if (roleBgSec) {
    roleBgSec.style.display = isAdmin ? '' : 'none';
    if (isAdmin) renderRoleBgSettings();
  }
  document.getElementById('settingsOverlay').classList.add('open');
}

function closeSettings(e) {
  if (!e || e.target === document.getElementById('settingsOverlay'))
    document.getElementById('settingsOverlay').classList.remove('open');
}

// ── Color presets render ──────────────────────────────
function renderColorPresets() {
  const wrap = document.getElementById('colorPresets');
  wrap.innerHTML = COLOR_PRESETS.map(p => {
    const isActive = p.color.toLowerCase() === settings.primaryColor.toLowerCase();
    return `<div class="color-preset ${isActive?'active':''}" style="background:${p.color}" title="${p.name}" onclick="selectPresetColor('${p.color}')">
      <i class="ti ti-check"></i>
    </div>`;
  }).join('');
}

function selectPresetColor(hex) {
  setPrimaryColor(hex);
  document.getElementById('customColorPicker').value = hex;
  renderColorPresets();
}

// ── Accessibility mode ────────────────────────────────
function toggleA11yMode(enabled) {
  settings.a11yMode = enabled;
  document.body.classList.toggle('a11y-mode', enabled);
  saveSettings();
}

// ── Section order & visibility ────────────────────────
function renderSectionOrderList() {
  const container = document.getElementById('sectionOrderList');
  container.innerHTML = settings.sectionOrder.map((key, idx) => {
    const cfg = SECTIONS_CONFIG.find(s => s.key === key);
    if (!cfg) return '';
    const visible = settings.sectionVisible[key];
    const isFirst = idx === 0;
    const isLast = idx === settings.sectionOrder.length - 1;
    return `<div class="section-order-row" id="sord-${key}">
      <div class="section-order-icon" style="background:${cfg.iconBg}">
        <i class="ti ${cfg.icon}" style="color:${cfg.iconColor}"></i>
      </div>
      <span class="section-order-label">${cfg.label}</span>
      <div class="section-order-arrows">
        <button class="section-order-btn" onclick="moveSectionUp('${key}')" ${isFirst?'disabled':''} title="上移"><i class="ti ti-chevron-up"></i></button>
        <button class="section-order-btn" onclick="moveSectionDown('${key}')" ${isLast?'disabled':''} title="下移"><i class="ti ti-chevron-down"></i></button>
      </div>
      <label class="toggle-switch">
        <input type="checkbox" ${visible?'checked':''} onchange="toggleSectionVisible('${key}',this.checked)">
        <div class="toggle-track"></div>
        <div class="toggle-thumb"></div>
      </label>
    </div>`;
  }).join('');
}

function moveSectionUp(key) {
  const idx = settings.sectionOrder.indexOf(key);
  if (idx <= 0) return;
  [settings.sectionOrder[idx-1], settings.sectionOrder[idx]] = [settings.sectionOrder[idx], settings.sectionOrder[idx-1]];
  saveSettings();
  applySectionOrderAndVisibility();
  renderSectionOrderList();
}

function moveSectionDown(key) {
  const idx = settings.sectionOrder.indexOf(key);
  if (idx >= settings.sectionOrder.length - 1) return;
  [settings.sectionOrder[idx+1], settings.sectionOrder[idx]] = [settings.sectionOrder[idx], settings.sectionOrder[idx+1]];
  saveSettings();
  applySectionOrderAndVisibility();
  renderSectionOrderList();
}

function toggleSectionVisible(key, visible) {
  settings.sectionVisible[key] = visible;
  saveSettings();
  applySectionOrderAndVisibility();
}


// ── Desktop layout helpers ───────────────────────────
const DESKTOP_BREAKPOINT = 1180;
function isDesktopLayout() {
  return window.innerWidth >= DESKTOP_BREAKPOINT;
}
function pickDesktopSunday(year, month, day) {
  selectedSunday = new Date(year, month, day);
  render();
}
function renderDesktopPanels(key) {
  renderDesktopWeekCard(key);
  renderDesktopMonthCard(selectedSunday || new Date());
  renderDesktopProfileCard();
  updateDesktopClock();
}
function renderDesktopWeekCard(key) {
  const el = document.getElementById('desktopWeeklyCard');
  if (!el || !selectedSunday) return;
  const info = getNoticeForKey(key);
  const date = selectedSunday;
  const items = [
    { label: '主领', value: info.leader, bg: '#FAECE7', color: '#993C1D', icon: 'ti-microphone-2' },
    { label: '证道', value: info.sermon, bg: '#EAF2FF', color: '#185FA5', icon: 'ti-book' },
    { label: '祷告', value: info.prayer, bg: '#ECF9E8', color: '#3B6D11', icon: 'ti-pray' },
  ];
  el.innerHTML = `
    <div class="desktop-side-card desktop-week-card">
      <div class="desktop-brand-row">
        <div class="desktop-brand-mark"><i class="ti ti-cross"></i></div>
        <div>
          <div class="desktop-brand-title">敬拜排班表</div>
          <div class="desktop-brand-sub">保留移动端风格的桌面版</div>
        </div>
      </div>
      <div class="desktop-card-kicker">Weekly Service</div>
      <div class="desktop-card-title">${date.getMonth()+1}月${date.getDate()}日</div>
      <div class="desktop-card-sub">当前查看周日排班，桌面端按三栏信息面板重新组织。</div>
      <div class="desktop-week-items">
        ${items.map(item => `
          <div class="desktop-week-item">
            <div class="desktop-week-item-icon" style="background:${item.bg};color:${item.color}">
              <i class="ti ${item.icon}"></i>
            </div>
            <div>
              <div class="desktop-week-item-label">${item.label}</div>
              <div class="desktop-week-item-value">${escapeHtml(item.value || '待定')}</div>
            </div>
          </div>
        `).join('')}
      </div>
      <button class="desktop-side-link" onclick="openMonthOverview()">查看本月全部排班</button>
    </div>`;
}
function renderDesktopMonthCard(date) {
  const el = document.getElementById('desktopMonthCard');
  if (!el || !date) return;
  const year = date.getFullYear();
  const month = date.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const lastDate = new Date(year, month + 1, 0).getDate();
  const sundaySet = new Set(getAllScheduleDatesOfMonth(year, month).map(d => d.getDate()));
  const weekdayLabels = ['日', '一', '二', '三', '四', '五', '六'];
  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push('<span class="desktop-mini-day placeholder">·</span>');
  for (let day = 1; day <= lastDate; day++) {
    const isSunday = sundaySet.has(day);
    const isActive = day === date.getDate();
    const cls = ['desktop-mini-day'];
    if (isSunday) cls.push('is-sunday');
    if (isActive) cls.push('active');
    const attrs = isSunday ? `onclick="pickDesktopSunday(${year}, ${month}, ${day})" title="切换到 ${month+1}月${day}日"` : '';
    cells.push(`<button class="${cls.join(' ')}" ${attrs}>${day}</button>`);
  }
  el.innerHTML = `
    <div class="desktop-side-card">
      <div class="desktop-calendar-head">
        <div>
          <div class="desktop-calendar-title">${year} 年 ${month + 1} 月</div>
          <div class="desktop-calendar-sub">带圆点的日期为主日或特别聚会</div>
        </div>
        <button class="view-toggle-btn" onclick="openMonthPicker()" title="选择月份"><i class="ti ti-calendar-month"></i></button>
      </div>
      <div class="desktop-mini-grid">
        ${weekdayLabels.map(label => `<span class="desktop-mini-weekday">${label}</span>`).join('')}
        ${cells.join('')}
      </div>
    </div>`;
}
function renderDesktopProfileCard() {
  const el = document.getElementById('desktopProfileCard');
  if (!el || !selectedSunday) return;
  const label = isAdmin ? '管理员模式' : '访客模式';
  const sub = isAdmin ? '可以新增和修改排班' : '当前仅浏览排班内容';
  const avatar = isAdmin ? '管' : '访';
  const weekLabel = getRelativeWeekLabel(selectedSunday);
  el.innerHTML = `
    <div class="desktop-side-card desktop-profile-card">
      <div class="desktop-profile-top">
        <div>
          <div class="desktop-profile-name">桌面工作台</div>
          <div class="desktop-profile-sub">${selectedSunday.getMonth()+1}月${selectedSunday.getDate()}日 · ${escapeHtml(weekLabel)}</div>
        </div>
        <div class="desktop-profile-avatar">${avatar}</div>
      </div>
      <div class="desktop-status-badge"><i class="ti ti-shield-check"></i>${label}</div>
      <div class="desktop-card-sub">${sub}</div>
      <div class="desktop-clock-wrap">
        <div class="desktop-clock" id="desktopClock">--:--</div>
        <div class="desktop-clock-sub" id="desktopClockSub">巴西时间</div>
      </div>
      <div class="desktop-quick-actions">
        <button class="desktop-quick-btn" onclick="openSettings()"><i class="ti ti-settings"></i>设置</button>
        <button class="desktop-quick-btn" onclick="goToday()"><i class="ti ti-calendar-event"></i>本周</button>
        <button class="desktop-quick-btn" onclick="openMonthOverview()"><i class="ti ti-layout-grid"></i>月总览</button>
        <button class="desktop-quick-btn" onclick="openBookmarks()"><i class="ti ti-star"></i>收藏</button>
      </div>
    </div>`;
}
function updateDesktopClock() {
  const clock = document.getElementById('desktopClock');
  const sub = document.getElementById('desktopClockSub');
  if (!clock || !sub) return;
  const now = new Date();
  const week = ['星期日','星期一','星期二','星期三','星期四','星期五','星期六'];
  clock.textContent = now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  sub.textContent = `${week[now.getDay()]} · 巴西当地时间`;
}
function syncResponsiveLayout() {
  document.body.classList.toggle('desktop-mode', isDesktopLayout());
}
window.addEventListener('resize', () => {
  syncResponsiveLayout();
  applySectionOrderAndVisibility();
  syncTopbarSpacer();
});
setInterval(updateDesktopClock, 1000);

// ── Fixed top bar: shadow-on-scroll + spacer height sync ──
function syncTopbarSpacer() {
  const bar = document.getElementById('appTopbar');
  const spacer = document.querySelector('.app-topbar-spacer');
  if (bar && spacer) spacer.style.height = bar.offsetHeight + 'px';
}
function onAppScroll() {
  const bar = document.getElementById('appTopbar');
  if (!bar) return;
  bar.classList.toggle('scrolled', window.scrollY > 4);
}
window.addEventListener('scroll', onAppScroll, { passive: true });
window.addEventListener('load', syncTopbarSpacer);

// 收起状态下把「服侍三人」和「敬拜赞美」拼成一张卡片；展开状态保持原样
function updateMergedWeekCard() {
  const main = document.getElementById('mainSchedule');
  if (!main) return;
  const shown = (settings.sectionOrder || []).filter(k => settings.sectionVisible[k]);
  const i = shown.indexOf('notice');
  main.classList.toggle('merge-week',
    headerCollapsed && !isDesktopLayout() && i >= 0 && shown[i + 1] === 'schedule');
}

function applySectionOrderAndVisibility() {
  const container = document.getElementById('mainSchedule');
  if (!container) return;
  updateMergedWeekCard();
  const noticeEl = document.getElementById('noticeSection');
  const topCardsEl = document.getElementById('topCardsRow');
  const scheduleEl = document.getElementById('mainScheduleInner');
  const leftRail = document.getElementById('desktopLeftRail');
  const rightRail = document.getElementById('desktopRightRail');
  const bannerEl = document.getElementById('nameReminderBanner');
  const ordered = {
    notice: noticeEl,
    topCards: topCardsEl,
    schedule: scheduleEl,
  };

  if (isDesktopLayout()) {
    container.style.display = 'grid';
    container.style.flexDirection = '';
    if (leftRail) leftRail.style.display = 'block';
    if (rightRail) rightRail.style.display = 'block';
    Object.entries(ordered).forEach(([key, el]) => {
      if (!el) return;
      el.style.order = '';
      el.style.display = settings.sectionVisible[key] ? '' : 'none';
    });
    if (bannerEl) bannerEl.style.order = '';
    return;
  }

  container.style.display = 'flex';
  container.style.flexDirection = 'column';
  if (leftRail) leftRail.style.display = 'none';
  if (rightRail) rightRail.style.display = 'none';
  settings.sectionOrder.forEach((key, idx) => {
    const el = ordered[key];
    if (!el) return;
    el.style.display = settings.sectionVisible[key] ? '' : 'none';
    el.style.order = idx;
  });
  if (bannerEl) bannerEl.style.order = '';
  placeScheduleActions();
}

// ── Leave requests (self-service) ─────────────────────
const LS_LEAVE_REQUESTS = 'churchLeaveRequests';
let leaveRequests = []; // { id, key, role, name, reason, status, createdAt }
let leaveDraftKey = null, leaveDraftRole = null, leaveDraftName = null;
let leaveListFilter = 'pending';

function loadLeaveRequests() {
  try {
    const raw = localStorage.getItem(LS_LEAVE_REQUESTS);
    leaveRequests = raw ? JSON.parse(raw) : [];
  } catch (e) { leaveRequests = []; }
}
function persistLeaveRequests() {
  try { localStorage.setItem(LS_LEAVE_REQUESTS, JSON.stringify(leaveRequests)); } catch (e) {}
}
function normalizeLeaveRequests(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.map(item => ({
    id: item?.id || (Date.now() + '_' + Math.random().toString(36).slice(2, 8)),
    key: item?.key || '',
    role: item?.role || '',
    name: canonName(item?.name),
    reason: item?.reason || '',
    status: ['pending', 'approved', 'declined'].includes(item?.status) ? item.status : 'pending',
    createdAt: item?.createdAt || new Date().toISOString(),
  })).filter(item => item.key && item.role && item.name);
}
async function syncLeaveRequestsToRemote(successMsg) {
  if (!initSupabaseClient()) return false;
  try {
    await syncRemoteField('leave_requests', leaveRequests);
    if (successMsg) showToast(successMsg);
    return true;
  } catch (e) {
    console.error('同步请假申请失败', e);
    if (isMissingRemoteColumnError(e, 'leave_requests')) {
      showToast('后端缺少 leave_requests 字段，请先执行修复 SQL');
    } else {
      showToast('已保存到本地，但云端同步失败');
    }
    return false;
  }
}
function pendingLeaveCount() {
  return leaveRequests.filter(r => r.status === 'pending').length;
}

// ── Email reminder subscribers (每周三/五/六/日 提醒本周祷告/证道/服侍) ──
const LS_REMINDER_EMAIL = 'churchReminderEmail'; // 仅历史遗留：旧版本自助订阅用过，保留常量避免报错，现已不再写入
let reminderSubscribers = []; // { email, name, token, addedAt }—— 现在完全由管理员统一添加，不再和"关注人名"联动

// 每条订阅记录的专属 token，用于生成"修改绑定信息"的链接（?manage=token）。
// 只在新建 / 编辑保存时生成一次，normalize 时不会重新生成——否则每次从云端
// 拉取数据都会换一个新 token，之前发出去的修改链接就全部失效了。
function genSubscriberToken() {
  return 'sub' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

// 数据结构：每条订阅记录只有一个 name（管理员添加时指定的人名），不再是
// watchNames 数组，也不再跟"人名排班提醒"（settings.watchNames）联动。
// 匹配规则：本周排班（主领/证道/祷告/服侍）里出现了这个 name，就发提醒；
// 没出现就不发。name 留空的（极少数老数据）视为"通用订阅"，始终发送。
function normalizeReminderSubscribers(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  return raw.map(item => ({
    email: String(item?.email || '').trim().toLowerCase(),
    name: canonName(item?.name || (Array.isArray(item?.watchNames) ? item.watchNames[0] : '') || ''),
    token: String(item?.token || '').trim(),
    addedAt: item?.addedAt || new Date().toISOString(),
  })).filter(item => {
    if (!item.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.email)) return false;
    if (seen.has(item.email)) return false;
    seen.add(item.email);
    return true;
  });
}
async function fetchReminderSubscribersFromRemote() {
  if (!initSupabaseClient()) return reminderSubscribers;
  const { data, error } = await supabaseClient
    .from(SUPABASE_CONFIG.table)
    .select('reminder_subscribers')
    .eq('id', SUPABASE_CONFIG.rowId)
    .maybeSingle();
  if (error) throw error;
  reminderSubscribers = normalizeReminderSubscribers(data?.reminder_subscribers);
  return reminderSubscribers;
}

// ── 批量导入邮箱提醒（管理员统一添加，唯一的添加入口）──────────
// 解析一行输入，支持"姓名 邮箱" / "姓名,邮箱" / "邮箱 姓名" / "邮箱,姓名"，
// 中英文逗号、空格、顿号都认。一行里找到一个合法邮箱，剩下的部分当作姓名。
// 姓名是必填的——没有姓名就没法判断"本周排班里有没有这个人"，这条记录会被跳过。
function parseBulkReminderLine(line) {
  const trimmed = String(line || '').trim();
  if (!trimmed) return null;
  const parts = trimmed.split(/[,，、\s]+/).filter(Boolean);
  if (!parts.length) return null;
  const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const email = parts.find(p => emailRe.test(p));
  if (!email) return null;
  const name = parts.filter(p => p !== email).join(' ').trim();
  if (!name) return null;
  return { email: email.trim().toLowerCase(), name };
}

// ── 已导入邮箱列表展示 + 按条发送 ─────────────────────
// 拼出"修改绑定信息"的专属链接：当前页面地址 + ?manage=token。
function buildManageLink(token) {
  return `${location.origin}${location.pathname}?manage=${encodeURIComponent(token)}`;
}

// 从远端重新拉一次订阅名单并刷新列表显示（打开设置页/点"刷新"按钮时调用）
async function loadReminderSubscribersList() {
  try {
    await fetchReminderSubscribersFromRemote();
    renderReminderSubscribersListUI();
  } catch (e) {
    console.error('加载订阅列表失败', e);
    showToast('加载订阅列表失败，请检查网络后重试');
  }
}

// 把当前内存里的 reminderSubscribers 渲染成列表，每条带一个"发送"按钮
function renderReminderSubscribersListUI() {
  const wrap = document.getElementById('reminderSubscribersListWrap');
  const countEl = document.getElementById('reminderSubscriberCount');
  if (!wrap) return;
  if (countEl) countEl.textContent = reminderSubscribers.length;
  if (!reminderSubscribers.length) {
    wrap.innerHTML = '<div style="font-size:12px;color:#bbb;padding:8px 0">暂无已导入的邮箱</div>';
    return;
  }
  wrap.innerHTML = reminderSubscribers.map(s => `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;background:#fff;border:1px solid #eee;border-radius:8px">
      <div style="min-width:0;flex:1;overflow:hidden">
        <div style="font-size:13px;font-weight:600;color:#1a1a1a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(s.name || '（未填姓名）')}</div>
        <div style="font-size:12px;color:#999;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(s.email)}</div>
      </div>
      <div style="flex:none;display:flex;gap:6px">
        <button class="name-add-btn" style="padding:5px 10px;font-size:12px" data-token="${escapeHtml(s.token)}" onclick="sendSingleWelcomeEmail(this.dataset.token, this)">发送</button>
        <button class="name-add-btn" style="padding:5px 10px;font-size:12px;background:#3B5BDB" data-token="${escapeHtml(s.token)}" onclick="sendScheduleOnlyEmail(this.dataset.token, this)">发排班</button>
      </div>
    </div>
  `).join('');
}

// 按条发送：给这一个订阅者发一封邮件（跟批量发送用同一个 Edge Function，
// 只是走单个模式，不带 mode:"batchAll"）。
// type 为空：发"订阅成功"确认邮件（原来的"发送"按钮）；
// type 为 "scheduleOnly"：只发"本周是否有排班"+"本月排班明细"，不含订阅/
// 欢迎文案（"发排班"按钮）。失败会自动重试一次，不需要手动再点一次。
async function sendSingleReminderEmail(token, btnEl, type) {
  const sub = reminderSubscribers.find(s => s.token === token);
  if (!sub) { showToast('没有找到这条订阅记录，请先点"刷新"'); return; }
  if (!isSupabaseEnabled()) { showToast('未配置 Supabase，无法发送'); return; }
  const originalText = btnEl ? btnEl.textContent : '';
  if (btnEl) { btnEl.disabled = true; btnEl.textContent = '发送中…'; }
  const manageUrl = sub.token ? buildManageLink(sub.token) : '';
  const doSend = async () => {
    const resp = await fetch(`${SUPABASE_CONFIG.url}/functions/v1/send-welcome-email`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SUPABASE_CONFIG.anonKey}`,
        'apikey': SUPABASE_CONFIG.anonKey,
      },
      body: JSON.stringify({ email: sub.email, name: sub.name || '', manageUrl, type: type || undefined }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data?.error || `HTTP ${resp.status}`);
    return data;
  };
  try {
    await doSend();
    showToast(`✅ 已发送给 ${sub.email}`);
  } catch (e) {
    // 第一次失败：先提示"发送失败"，然后自动重试一次，不需要用户手动再点一次
    console.error('发送提醒邮件失败，准备自动重试', e);
    showToast(`⚠️ 发送失败：${sub.email}，正在自动重试…`);
    if (btnEl) btnEl.textContent = '重试中…';
    try {
      await doSend();
      showToast(`✅ 重试成功，已发送给 ${sub.email}`);
    } catch (e2) {
      console.error('自动重试后仍然发送失败', e2);
      showToast(`❌ 发送失败：${sub.email}（已自动重试一次），请检查 Edge Function 是否已部署`);
    }
  } finally {
    if (btnEl) { btnEl.disabled = false; btnEl.textContent = originalText; }
  }
}
function sendSingleWelcomeEmail(token, btnEl) {
  return sendSingleReminderEmail(token, btnEl, '');
}
function sendScheduleOnlyEmail(token, btnEl) {
  return sendSingleReminderEmail(token, btnEl, 'scheduleOnly');
}

async function bulkImportReminderSubscribers() {
  const input = document.getElementById('bulkReminderInput');
  const errEl = document.getElementById('bulkReminderError');
  const listEl = document.getElementById('bulkReminderList');
  const raw = input?.value || '';
  const lines = raw.split('\n');
  const parsed = [];
  const invalidLines = [];
  lines.forEach(line => {
    if (!line.trim()) return;
    const item = parseBulkReminderLine(line);
    if (item) parsed.push(item);
    else invalidLines.push(line.trim());
  });
  if (errEl) errEl.classList.remove('show');
  if (!parsed.length) {
    if (errEl) { errEl.textContent = '没有解析到有效的记录，请检查格式（每行：姓名 邮箱，姓名必填）'; errEl.classList.add('show'); }
    return;
  }
  try {
    await fetchReminderSubscribersFromRemote();
    let added = 0, updated = 0;
    parsed.forEach(({ email, name }) => {
      const existing = reminderSubscribers.find(s => s.email === email);
      if (existing) {
        existing.name = name;
        if (!existing.token) existing.token = genSubscriberToken();
        updated++;
      } else {
        reminderSubscribers.push({
          email,
          name,
          token: genSubscriberToken(),
          addedAt: new Date().toISOString(),
        });
        added++;
      }
    });
    await syncRemoteField('reminder_subscribers', reminderSubscribers);
    if (input) input.value = '';
    showToast(`✅ 导入完成：新增 ${added} 个，更新 ${updated} 个${invalidLines.length ? `，${invalidLines.length} 行未能识别` : ''}`);
    if (listEl) listEl.textContent = invalidLines.length ? `未能识别的行（姓名或邮箱缺失）：${invalidLines.join(' ／ ')}` : '';
    renderReminderSubscribersListUI();
  } catch (e) {
    console.error('批量导入邮箱提醒失败', e);
    if (isMissingRemoteColumnError(e, 'reminder_subscribers')) {
      showToast('后端缺少 reminder_subscribers 字段，请先执行修复 SQL');
    } else {
      showToast('批量导入失败，请检查网络后重试');
    }
  }
}

// 调一次批量发送请求。onlyEmails 传了就只给这几个邮箱发（自动重试用），
// 不传就是发给全部订阅者。type 为空发"订阅成功"邮件；type 为 "scheduleOnly"
// 发"仅排班提醒"邮件。
async function requestBatchReminderEmails(type, onlyEmails) {
  const reqBody = { mode: 'batchAll', siteUrl: `${location.origin}${location.pathname}` };
  if (type) reqBody.type = type;
  if (Array.isArray(onlyEmails) && onlyEmails.length) reqBody.onlyEmails = onlyEmails;
  const resp = await fetch(`${SUPABASE_CONFIG.url}/functions/v1/send-welcome-email`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${SUPABASE_CONFIG.anonKey}`,
      'apikey': SUPABASE_CONFIG.anonKey,
    },
    body: JSON.stringify(reqBody),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(data?.error || `HTTP ${resp.status}`);
  return data;
}

// 手动触发一次批量发送，发给当前订阅列表里的所有邮箱（不只是刚导入的）。
// 实际发信在 Edge Function 里按顺序完成（跟 weekly-reminder 一样，避免个人邮箱
// SMTP 并发被限流），这里只是发一个"批量模式"的请求。
// 如果有发送失败的邮箱，会自动只对失败的那几个重试一次，不需要把全部人再发一遍。
async function triggerBatchReminderEmails(type, confirmText, doneLabel, failLogLabel) {
  if (!isSupabaseEnabled()) { showToast('未配置 Supabase，无法发送'); return; }
  if (!confirm(confirmText)) return;
  const listEl = document.getElementById('bulkReminderList');
  showToast('⏳ 正在批量发送，请稍候…');
  try {
    const first = await requestBatchReminderEmails(type);
    let totalSent = first.sent || 0;
    let finalFailed = Array.isArray(first.failed) ? first.failed : [];

    if (finalFailed.length) {
      showToast(`⚠️ ${finalFailed.length} 个发送失败，正在自动重试…`);
      try {
        const retryEmails = finalFailed.map(f => f.email);
        const retry = await requestBatchReminderEmails(type, retryEmails);
        totalSent += retry.sent || 0;
        finalFailed = Array.isArray(retry.failed) ? retry.failed : [];
      } catch (retryErr) {
        // 重试这次请求本身失败了（比如网络问题），保留第一次的失败列表不变
        console.error('批量重试请求失败', retryErr);
      }
    }

    showToast(`✅ ${doneLabel}完成：成功 ${totalSent} 个${finalFailed.length ? `，失败 ${finalFailed.length} 个（已自动重试）` : ''}`);
    if (listEl) {
      listEl.textContent = finalFailed.length ? `发送失败：${finalFailed.map(f => f.email).join(' ／ ')}` : '';
    }
    loadReminderSubscribersList();
  } catch (e) {
    console.error(failLogLabel, e);
    showToast('批量发送失败，请检查 Edge Function 是否已部署');
  }
}
function triggerBatchWelcomeEmails() {
  return triggerBatchReminderEmails('', '确认要给当前订阅列表里的所有邮箱都发一遍"订阅成功"提醒吗？', '批量发送', '批量发送订阅成功提醒失败');
}
function triggerBatchScheduleEmails() {
  return triggerBatchReminderEmails('scheduleOnly', '确认要给当前订阅列表里的所有邮箱都发一遍"排班提醒"吗？', '批量发送', '批量发送排班提醒失败');
}

// ── 通过专属链接修改邮箱绑定信息 ──────────────────────
// 打开 “xxx?manage=token” 这样的链接时，弹窗展示这条订阅记录的邮箱/姓名，
// 可以直接修改或取消订阅，不需要登录。
let manageSubCurrent = null; // { email, name, token, addedAt }

async function checkManageLinkFromUrl() {
  let token = '';
  try {
    token = new URLSearchParams(location.search).get('manage') || '';
  } catch (e) { return; }
  if (!token) return;
  try {
    await fetchReminderSubscribersFromRemote();
    const sub = reminderSubscribers.find(s => s.token === token);
    if (!sub) { showToast('没有找到对应的订阅信息，链接可能已失效'); return; }
    openManageSubModal(sub);
  } catch (e) {
    console.error('读取订阅信息失败', e);
    showToast('读取订阅信息失败，请检查网络后重试');
  }
}

function openManageSubModal(sub) {
  manageSubCurrent = {
    email: sub.email,
    name: sub.name || '',
    token: sub.token,
    addedAt: sub.addedAt,
  };
  const emailInput = document.getElementById('manageSubEmailInput');
  const nameInput = document.getElementById('manageSubNameInput');
  if (emailInput) emailInput.value = manageSubCurrent.email;
  if (nameInput) nameInput.value = manageSubCurrent.name;
  const errEl = document.getElementById('manageSubError');
  if (errEl) errEl.classList.remove('show');
  document.getElementById('manageSubOverlay').classList.add('open');
}
function closeManageSubModal(e) {
  if (!e || e.target === document.getElementById('manageSubOverlay')) {
    document.getElementById('manageSubOverlay').classList.remove('open');
  }
}
async function saveManageSubModal() {
  if (!manageSubCurrent) return;
  const emailInput = document.getElementById('manageSubEmailInput');
  const nameInput = document.getElementById('manageSubNameInput');
  const errEl = document.getElementById('manageSubError');
  const newEmail = (emailInput?.value || '').trim().toLowerCase();
  if (!newEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
    if (errEl) { errEl.textContent = '请输入有效的邮箱地址'; errEl.classList.add('show'); }
    return;
  }
  if (errEl) errEl.classList.remove('show');
  try {
    await fetchReminderSubscribersFromRemote();
    const nextRecord = {
      email: newEmail,
      name: (nameInput?.value || '').trim(),
      token: manageSubCurrent.token,
      addedAt: manageSubCurrent.addedAt || new Date().toISOString(),
    };
    // 用 token 定位这条记录（邮箱可能改了，不能再按旧邮箱找）；
    // 如果改成了另一个已存在的邮箱，去掉那条旧记录，避免同一个邮箱出现两条
    reminderSubscribers = reminderSubscribers.filter(s => s.token !== manageSubCurrent.token && s.email !== newEmail);
    reminderSubscribers.push(nextRecord);
    await syncRemoteField('reminder_subscribers', reminderSubscribers);
    manageSubCurrent = nextRecord;
    showToast('✅ 已保存修改');
    closeManageSubModal();
  } catch (e) {
    console.error('保存订阅信息失败', e);
    showToast('保存失败，请检查网络后重试');
  }
}
async function unsubscribeFromManageModal() {
  if (!manageSubCurrent) return;
  if (!confirm('确定要取消这个邮箱的提醒订阅吗？')) return;
  try {
    await fetchReminderSubscribersFromRemote();
    reminderSubscribers = reminderSubscribers.filter(s => s.token !== manageSubCurrent.token);
    await syncRemoteField('reminder_subscribers', reminderSubscribers);
    showToast('已取消邮箱提醒订阅');
    closeManageSubModal();
  } catch (e) {
    console.error('取消订阅失败', e);
    showToast('取消订阅失败，请检查网络后重试');
  }
}

const LS_SUNDAY_REMINDER = 'churchSundayReminderShown';
function checkSundayReminder(){
  const today=new Date();
  if(today.getDay()!==0) return;
  const todayKey=`${today.getFullYear()}-${today.getMonth()+1}-${today.getDate()}`;
  try{
    if(localStorage.getItem(LS_SUNDAY_REMINDER)===todayKey) return;
    localStorage.setItem(LS_SUNDAY_REMINDER, todayKey);
  }catch(e){}
  const overlay=document.getElementById('sundayReminderOverlay');
  if(overlay) overlay.classList.add('open');
}
function closeSundayReminder(e){
  if(!e || e.target===document.getElementById('sundayReminderOverlay')){
    document.getElementById('sundayReminderOverlay').classList.remove('open');
  }
}
const LS_SATURDAY_REMINDER = 'churchSaturdayReminderShown';
function checkSaturdayReminder(){
  const today=new Date();
  if(today.getDay()!==6) return;
  const todayKey=`${today.getFullYear()}-${today.getMonth()+1}-${today.getDate()}`;
  try{
    if(localStorage.getItem(LS_SATURDAY_REMINDER)===todayKey) return;
    localStorage.setItem(LS_SATURDAY_REMINDER, todayKey);
  }catch(e){}
  const overlay=document.getElementById('saturdayReminderOverlay');
  if(overlay) overlay.classList.add('open');
}
function closeSaturdayReminder(e){
  if(!e || e.target===document.getElementById('saturdayReminderOverlay')){
    document.getElementById('saturdayReminderOverlay').classList.remove('open');
  }
}
function updateLeaveBadge() {
  // Leave entry now lives in Settings (guests) / the admin dropdown menu (admins) instead of
  // its own top-bar button, so this only needs to keep the admin menu badge in sync.
  const menuBtn = document.getElementById('adminMenuBtn');
  const menuBtnDot = document.getElementById('adminMenuBadgeDot');
  const menuItemBadge = document.getElementById('leaveMenuBadge');
  if (!isAdmin) return;
  const n = pendingLeaveCount();
  const label = n > 99 ? '99+' : String(n);
  if (menuBtn) { menuBtn.title = n > 0 ? `管理（请假 ${n} 条待处理）` : '管理'; menuBtn.setAttribute('aria-label', menuBtn.title); }
  if (menuBtnDot) { menuBtnDot.textContent = label; menuBtnDot.classList.toggle('show', n > 0); }
  if (menuItemBadge) { menuItemBadge.textContent = label; menuItemBadge.classList.toggle('show', n > 0); }
}

// Entry button routes to the right modal depending on role
function openLeaveEntry() {
  if (isAdmin) { openLeaveList(); return; }
  leaveDraftKey = toKey(selectedSunday || getCurrentWeekSunday());
  leaveDraftRole = null; leaveDraftName = null;
  document.getElementById('leaveFormBox').style.display = '';
  document.getElementById('leaveSuccessBox').classList.remove('show');
  document.getElementById('leaveReasonInput').value = '';
  document.getElementById('leaveFormError').classList.remove('show');
  document.getElementById('leaveDateInput').value = leaveDraftKey;
  renderLeaveShiftPickGrid();
  document.getElementById('leaveOverlay').classList.add('open');
}
function closeLeaveEntry(e) {
  if (e && e.target !== e.currentTarget) return;
  document.getElementById('leaveOverlay').classList.remove('open');
}
function onLeaveDateChange() {
  const val = document.getElementById('leaveDateInput').value;
  if (!val) return;
  leaveDraftKey = val; leaveDraftRole = null; leaveDraftName = null;
  document.getElementById('leaveNameField').style.display = 'none';
  renderLeaveShiftPickGrid();
}
function renderLeaveShiftPickGrid() {
  const grid = document.getElementById('leaveShiftPickGrid');
  const shifts = scheduleData[leaveDraftKey] || [];
  if (!shifts.length) {
    grid.innerHTML = `<div class="leave-shift-pick-empty"><i class="ti ti-calendar-off" style="font-size:24px;display:block;margin-bottom:6px;color:#ddd"></i>该主日暂无排班</div>`;
    document.getElementById('leaveNameField').style.display = 'none';
    return;
  }
  grid.innerHTML = shifts.map(s => {
    const col = roleColors[s.role] || { bg: '#f0f0ee', text: '#444', badgeBg: '#888', badgeText: '#fff', icon: 'ti-user' };
    const sel = leaveDraftRole === s.role ? ' selected' : '';
    return `<div class="leave-shift-pick-item${sel}" onclick="pickLeaveShift('${s.role}')">
      <div class="leave-shift-pick-badge" style="background:${col.badgeBg}"><i class="ti ${col.icon}" style="color:${col.badgeText}"></i></div>
      <div><div class="leave-shift-pick-role">${s.role}</div><div class="leave-shift-pick-names">${escapeHtml(s.persons.join(' / '))}</div></div>
    </div>`;
  }).join('');
  if (leaveDraftRole) renderLeaveNameChips();
}
function pickLeaveShift(role) {
  leaveDraftRole = role; leaveDraftName = null;
  renderLeaveShiftPickGrid();
  renderLeaveNameChips();
}
function renderLeaveNameChips() {
  const field = document.getElementById('leaveNameField');
  const wrap = document.getElementById('leaveNameChipGrid');
  const shift = (scheduleData[leaveDraftKey] || []).find(s => s.role === leaveDraftRole);
  if (!shift) { field.style.display = 'none'; return; }
  field.style.display = '';
  wrap.innerHTML = shift.persons.map((p, idx) => {
    const sel = leaveDraftName === p ? ' selected' : '';
    return `<div class="leave-name-chip${sel}" data-idx="${idx}" onclick="pickLeaveNameByIdx(this)">${escapeHtml(p)}</div>`;
  }).join('');
}
function pickLeaveNameByIdx(el) {
  const idx = Number(el.getAttribute('data-idx'));
  const shift = (scheduleData[leaveDraftKey] || []).find(s => s.role === leaveDraftRole);
  if (!shift || !shift.persons[idx]) return;
  leaveDraftName = shift.persons[idx];
  renderLeaveNameChips();
}
function sendLeaveRequestNotification(item) {
  if (!isAdmin) return; // 只提醒当前设备上的管理员，避免提交者收到"自己发给自己"的通知
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const dateStr = formatLeaveDateLabel(item.key);
  new Notification('📋 收到新的请假申请', {
    body: `${item.name}（${item.role}）申请 ${dateStr} 请假${item.reason ? '：' + item.reason : ''}`,
    tag: 'leave-request-' + item.id,
  });
}
async function submitLeaveRequest() {
  const errEl = document.getElementById('leaveFormError');
  if (!leaveDraftKey || !leaveDraftRole || !leaveDraftName) {
    errEl.classList.add('show');
    return;
  }
  errEl.classList.remove('show');
  const reason = document.getElementById('leaveReasonInput').value.trim();
  const item = {
    id: Date.now() + '_' + Math.random().toString(36).slice(2, 8),
    key: leaveDraftKey,
    role: leaveDraftRole,
    name: leaveDraftName,
    reason,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  leaveRequests.unshift(item);
  persistLeaveRequests();
  updateLeaveBadge();
  document.getElementById('leaveFormBox').style.display = 'none';
  document.getElementById('leaveSuccessBox').classList.add('show');
  sendLeaveRequestNotification(item);
  await syncLeaveRequestsToRemote();
}

// ── Leave requests (admin review) ─────────────────────
function openLeaveList() {
  setLeaveListFilter('pending');
  const hint = document.getElementById('leaveNotifHint');
  if (hint) {
    const canPrompt = ('Notification' in window) && Notification.permission === 'default';
    hint.classList.toggle('show', canPrompt);
  }
  document.getElementById('leaveListOverlay').classList.add('open');
}
function closeLeaveList(e) {
  if (e && e.target !== e.currentTarget) return;
  document.getElementById('leaveListOverlay').classList.remove('open');
}
function setLeaveListFilter(filter) {
  leaveListFilter = filter;
  ['pending', 'approved', 'all'].forEach(f => {
    const btn = document.getElementById('leaveFilter' + f.charAt(0).toUpperCase() + f.slice(1));
    if (btn) btn.classList.toggle('active', f === filter);
  });
  renderLeaveList();
}
function formatLeaveDateLabel(key) {
  if (!key) return '';
  const [, m, dd] = key.split('-');
  return `${parseInt(m)}月${parseInt(dd)}日（周日）`;
}
function formatLeaveCreatedAt(iso) {
  try {
    const d = new Date(iso);
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} 提交`;
  } catch (e) { return ''; }
}
function renderLeaveList() {
  const body = document.getElementById('leaveListBody');
  let items = leaveRequests.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  if (leaveListFilter === 'pending') items = items.filter(r => r.status === 'pending');
  else if (leaveListFilter === 'approved') items = items.filter(r => r.status === 'approved');
  if (!items.length) {
    body.innerHTML = `<div class="leave-list-empty"><i class="ti ti-mood-empty"></i>暂无${leaveListFilter === 'pending' ? '待处理的' : ''}请假申请</div>`;
    return;
  }
  const statusLabel = { pending: '待处理', approved: '已批准', declined: '已拒绝' };
  body.innerHTML = items.map(r => {
    const col = roleColors[r.role] || { badgeBg: '#888', badgeText: '#fff', icon: 'ti-user' };
    const actions = r.status === 'pending'
      ? `<div class="leave-list-actions">
           <button class="leave-list-btn approve" onclick="approveLeaveRequest('${r.id}')"><i class="ti ti-check"></i>批准</button>
           <button class="leave-list-btn decline" onclick="declineLeaveRequest('${r.id}')">拒绝</button>
           <button class="leave-list-btn goto" onclick="gotoLeaveShift('${r.id}')">前往排班</button>
         </div>`
      : r.status === 'approved'
      ? `<div class="leave-list-actions">
           <button class="leave-list-btn goto" onclick="gotoLeaveShift('${r.id}')">前往排班</button>
           <button class="leave-list-btn" onclick="unmarkLeaveRequest('${r.id}')">撤销标签</button>
         </div>`
      : `<div class="leave-list-actions">
           <button class="leave-list-btn goto" onclick="gotoLeaveShift('${r.id}')">查看排班</button>
         </div>`;
    return `<div class="leave-list-item ${r.status}">
      <div class="leave-list-head">
        <span class="leave-list-who">${escapeHtml(r.name)}</span>
        <span class="leave-list-status ${r.status}">${statusLabel[r.status]}</span>
      </div>
      <div class="leave-list-meta">
        <span class="leave-list-role-badge" style="background:${col.badgeBg};color:${col.badgeText}"><i class="ti ${col.icon}"></i>${r.role}</span>
        <span class="leave-list-date">${formatLeaveDateLabel(r.key)}</span>
      </div>
      ${r.reason ? `<div class="leave-list-reason">${escapeHtml(r.reason)}</div>` : ''}
      <div class="leave-list-when">${formatLeaveCreatedAt(r.createdAt)}</div>
      ${actions}
    </div>`;
  }).join('');
}
async function syncScheduleStateWithRemote(successMsg) {
  if (!initSupabaseClient()) return false;
  try {
    await upsertRemoteAppState({
      schedule_data: normalizeScheduleData(scheduleData),
    });
    if (successMsg) showToast(successMsg);
    return true;
  } catch (e) {
    console.error('同步排班失败', e);
    showToast('请假标注已保存到本地，但云端同步失败');
    return false;
  }
}
function markShiftPersonOnLeave(key, role, name) {
  const rows = scheduleData[key];
  if (!Array.isArray(rows)) return false;
  const shift = rows.find(s => s.role === role);
  if (!shift) return false;
  if (!shift.persons.includes(name)) return false; // 该人已不在此岗位，无需标记
  const cur = Array.isArray(shift.leavePersons) ? shift.leavePersons : [];
  if (!cur.includes(name)) shift.leavePersons = uniqPeople([...cur, name]);
  return true;
}
function clearShiftLeaveTag(key, role, name) {
  const rows = scheduleData[key];
  if (!Array.isArray(rows)) return;
  const shift = rows.find(s => s.role === role);
  if (!shift || !Array.isArray(shift.leavePersons)) return;
  shift.leavePersons = shift.leavePersons.filter(n => n !== name);
}
async function approveLeaveRequest(id) {
  const r = leaveRequests.find(x => x.id === id);
  if (!r) return;
  r.status = 'approved';
  persistLeaveRequests();
  const marked = markShiftPersonOnLeave(r.key, r.role, r.name);
  updateLeaveBadge();
  renderLeaveList();
  render();
  showToast(marked
    ? `✅ 已批准 ${r.name} 的请假申请，排班卡片已标注，请尽快安排替补`
    : `✅ 已批准 ${r.name} 的请假申请`);
  await syncLeaveRequestsToRemote();
  if (marked) await syncScheduleStateWithRemote('☁️ 请假标注已同步到云端');
}
async function unmarkLeaveRequest(id) {
  const r = leaveRequests.find(x => x.id === id);
  if (!r) return;
  clearShiftLeaveTag(r.key, r.role, r.name);
  render();
  renderLeaveList();
  showToast(`已撤销 ${r.name} 在排班卡片上的请假标签`);
  await syncScheduleStateWithRemote();
}
async function declineLeaveRequest(id) {
  const r = leaveRequests.find(x => x.id === id);
  if (!r) return;
  r.status = 'declined';
  persistLeaveRequests();
  updateLeaveBadge();
  renderLeaveList();
  await syncLeaveRequestsToRemote();
}
function gotoLeaveShift(id) {
  const r = leaveRequests.find(x => x.id === id);
  if (!r) return;
  closeLeaveList();
  const d = new Date(r.key + 'T00:00:00');
  if (!isNaN(d)) { selectedSunday = d; render(); }
  if (isAdmin) {
    setTimeout(() => openEditDrawer(r.role, r.key), 150);
  }
}

// ── Watch names ───────────────────────────────────────
function renderNameTags() {
  const wrap = document.getElementById('nameTagsList');
  if (!settings.watchNames.length) {
    wrap.innerHTML = '<span style="font-size:13px;color:#bbb">暂未添加关注人名</span>';
    return;
  }
  wrap.innerHTML = settings.watchNames.map((name, i) =>
    `<div class="name-tag">${name}<button class="name-tag-remove" onclick="removeWatchName(${i})"><i class="ti ti-x"></i></button></div>`
  ).join('');
}

function addWatchName() {
  const inp = document.getElementById('nameAddInput');
  const name = inp.value.trim();
  if (!name) return;
  if (!settings.watchNames.includes(name)) {
    settings.watchNames.push(name);
    saveSettings();
  }
  inp.value = '';
  renderNameTags();
}

function removeWatchName(idx) {
  settings.watchNames.splice(idx, 1);
  saveSettings();
  renderNameTags();
}

// ── Name reminder banner ──────────────────────────────
function checkNameReminder(key) {
  const banner = document.getElementById('nameReminderBanner');
  const rowsEl = document.getElementById('nameReminderRows');
  if (!settings.watchNames.length) { banner.classList.remove('visible'); return; }

  const shifts = scheduleData[key] || [];
  const matches = [];
  settings.watchNames.forEach(name => {
    shifts.forEach(s => {
      if (s.persons.some(p => p.includes(name) || name.includes(p))) {
        matches.push({ name, role: s.role, persons: s.persons.join(' / ') });
      }
    });
  });

  if (!matches.length) { banner.classList.remove('visible'); return; }

  rowsEl.innerHTML = matches.map(m =>
    `<div class="nrb-row"><strong>${m.name}</strong> · ${m.role}<span>${m.persons}</span></div>`
  ).join('');
  banner.classList.add('visible');

  // Browser push notification
  sendPushNotification(matches, key);
}

// ── Browser push notification ─────────────────────────
function updateNotifStatus() {
  const el = document.getElementById('notifStatus');
  if (!('Notification' in window)) {
    el.textContent = '不支持'; el.className = 'notif-status denied'; return;
  }
  const p = Notification.permission;
  if (p === 'granted') { el.textContent = '已授权'; el.className = 'notif-status granted'; }
  else if (p === 'denied') { el.textContent = '已拒绝'; el.className = 'notif-status denied'; }
  else { el.textContent = '未授权'; el.className = 'notif-status'; }
}

function requestNotifPermission() {
  if (!('Notification' in window)) { alert('您的浏览器不支持推送通知'); return; }
  if (Notification.permission === 'denied') { alert('通知权限已被拒绝，请在浏览器设置中手动开启'); return; }
  Notification.requestPermission().then(p => {
    updateNotifStatus();
    if (p === 'granted') {
      new Notification('🎉 通知已开启', { body: '当本周排班包含关注人名时将自动提醒', icon: '' });
    }
  });
}

let lastNotifKey = null;
function sendPushNotification(matches, key) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  if (lastNotifKey === key) return; // only once per date key
  lastNotifKey = key;
  const names = [...new Set(matches.map(m => m.name))].join('、');
  const roles = matches.map(m => `${m.name}（${m.role}）`).join(' · ');
  const d = new Date(key + 'T00:00:00');
  const dateStr = `${d.getMonth()+1}月${d.getDate()}日`;
  new Notification(`📅 ${dateStr} 有你的排班`, {
    body: roles,
    tag: 'schedule-reminder-' + key,
  });
}

// ── Init: wrap inner schedule + build desktop center column ──
(function wrapScheduleInner() {
  const main = document.getElementById('mainSchedule');
  if (!main) return;

  // Step 1: wrap the "schedule head + main-card" (the leftover, un-IDed children) into #mainScheduleInner
  let inner = document.getElementById('mainScheduleInner');
  if (!inner) {
    const noticeEl = document.getElementById('noticeSection');
    inner = document.createElement('div');
    inner.id = 'mainScheduleInner';
    const children = Array.from(main.children);
    const sectionIds = new Set(['desktopLeftRail','desktopRightRail','noticeSection','topCardsRow','nameReminderBanner','myEntry']);
    children.forEach(child => {
      if (!sectionIds.has(child.id)) {
        inner.appendChild(child);
      }
    });
    if (noticeEl) main.insertBefore(inner, noticeEl);
    else main.appendChild(inner);
  }

  // Step 2: build #desktopCenterColumn — a single grid cell (column 2, row 1) that
  // holds notice/banner/sermon/bible/song/schedule stacked via normal block flow,
  // so the desktop 3-column grid never produces an oversized empty row.
  let centerCol = document.getElementById('desktopCenterColumn');
  if (!centerCol) {
    centerCol = document.createElement('div');
    centerCol.id = 'desktopCenterColumn';
    main.insertBefore(centerCol, document.getElementById('desktopLeftRail').nextSibling);
  }
  const centerOrder = ['nameReminderBanner', 'myEntry', 'topCardsRow', 'mainScheduleInner'];
  centerOrder.forEach(id => {
    const el = document.getElementById(id);
    if (el) centerCol.appendChild(el);
  });
})();

// ── Override render to include name reminder check ────
const _origRender = render;
// Patch render to also run checkNameReminder
const _patchedRender = function() {
  _origRender();
  const key = toKey(selectedSunday);
  checkNameReminder(key);
  applySectionOrderAndVisibility();
};
// Replace render globally
window.render = _patchedRender;

// ── Bible Bookmarks ───────────────────────────────────
const LS_BOOKMARKS = 'churchBibleBookmarks';

let bibleBookmarks = {}; // key: `${abbr}_${chapter}_${verse}` → { bookAbbr, bookName, chapter, verse, text }

function loadBibleBookmarks() {
  try {
    const raw = localStorage.getItem(LS_BOOKMARKS);
    bibleBookmarks = raw ? JSON.parse(raw) : {};
  } catch(e) { bibleBookmarks = {}; }
}

function saveBibleBookmarks() {
  try { localStorage.setItem(LS_BOOKMARKS, JSON.stringify(bibleBookmarks)); } catch(e) {}
}

function toggleVerseBookmark(bookAbbr, bookName, chapter, verse, text, btn) {
  const key = `${bookAbbr}_${chapter}_${verse}`;
  if (bibleBookmarks[key]) {
    delete bibleBookmarks[key];
    btn.classList.remove('bookmarked');
    btn.innerHTML = '<i class="ti ti-star"></i>';
    showToast('已取消收藏');
  } else {
    bibleBookmarks[key] = { bookAbbr, bookName, chapter, verse, text, savedAt: Date.now() };
    btn.classList.add('bookmarked');
    btn.innerHTML = '<i class="ti ti-star-filled"></i>';
    showToast('⭐ 已收藏该经节');
  }
  saveBibleBookmarks();
}

function openBookmarks() {
  renderBookmarksList();
  document.getElementById('bookmarksOverlay').classList.add('open');
}

function closeBookmarks(e) {
  if (!e || e.target === document.getElementById('bookmarksOverlay'))
    document.getElementById('bookmarksOverlay').classList.remove('open');
}

function renderBookmarksList() {
  const container = document.getElementById('bookmarksList');
  const items = Object.entries(bibleBookmarks)
    .sort((a, b) => (b[1].savedAt || 0) - (a[1].savedAt || 0));
  if (!items.length) {
    container.innerHTML = `<div class="bookmarks-empty"><i class="ti ti-star-off"></i>暂无收藏经节<br><span style="font-size:12px">阅读圣经时点击经节旁的 ⭐ 即可收藏</span></div>`;
    return;
  }
  container.innerHTML = items.map(([key, bm]) => `
    <div class="bookmark-item" id="bmi-${key}">
      <div class="bookmark-ref" style="cursor:pointer" onclick="jumpToBookmark('${bm.bookAbbr}',${bm.chapter})">
        <i class="ti ti-star-filled"></i>
        ${escapeHtml(bm.bookName)} ${bm.chapter}:${bm.verse}
        <span style="font-size:11px;color:#aaa;font-weight:400;margin-left:4px">（点击跳转）</span>
      </div>
      <div class="bookmark-text">${escapeHtml(bm.text)}</div>
      <textarea class="bookmark-note" placeholder="写下你的笔记或感想…"
        oninput="saveBookmarkNote('${key}',this.value)"
        onblur="saveBookmarkNote('${key}',this.value)"
      >${escapeHtml(bm.note || '')}</textarea>
      <div class="bookmark-note-saved" id="bns-${key}">✓ 笔记已保存</div>
      <button class="bookmark-remove-btn" title="删除收藏"
        onclick="removeBookmark('${key}')">
        <i class="ti ti-x"></i>
      </button>
    </div>`).join('');
}

function removeBookmark(key) {
  delete bibleBookmarks[key];
  saveBibleBookmarks();
  renderBookmarksList();
  // update bookmark button state in current view
  const btn = document.querySelector(`.verse-bookmark-btn[onclick*="${key}"]`);
  if (btn) { btn.classList.remove('bookmarked'); btn.innerHTML = '<i class="ti ti-star"></i>'; }
}

function saveBookmarkNote(key, text) {
  if (!bibleBookmarks[key]) return;
  bibleBookmarks[key].note = text;
  saveBibleBookmarks();
  // show saved indicator
  const ind = document.getElementById('bns-' + key);
  if (!ind) return;
  ind.classList.add('show');
  clearTimeout(ind._t);
  ind._t = setTimeout(() => ind.classList.remove('show'), 1800);
}

function jumpToBookmark(bookAbbr, chapter) {
  document.getElementById('bookmarksOverlay').classList.remove('open');
  jumpToBibleLocation(bookAbbr, chapter);
}

// ── Last-read chapter persistence (separate OT / NT) ──
const LS_LAST_READ_OT = 'churchBibleLastReadOT';
const LS_LAST_READ_NT = 'churchBibleLastReadNT';

function saveLastRead(bookAbbr, chapter) {
  const testamentKey = isNewTestamentBook(bookAbbr) ? LS_LAST_READ_NT : LS_LAST_READ_OT;
  try {
    localStorage.setItem(testamentKey, JSON.stringify({ bookAbbr, chapter, ts: Date.now() }));
  } catch(e) {}
  renderBibleProgress();
}

function getLastRead(testament) {
  const lsKey = testament === 'nt' ? LS_LAST_READ_NT : LS_LAST_READ_OT;
  try {
    const raw = localStorage.getItem(lsKey);
    return raw ? JSON.parse(raw) : null;
  } catch(e) { return null; }
}

function restoreLastRead() {
  // Restore whichever testament was read most recently; default OT if neither exists
  const ot = getLastRead('ot');
  const nt = getLastRead('nt');
  let target = null;
  if (ot && nt) target = (nt.ts || 0) > (ot.ts || 0) ? nt : ot;
  else target = nt || ot;
  if (!target) { renderBibleProgress(); return; }
  const targetTestament = isNewTestamentBook(target.bookAbbr) ? 'nt' : 'ot';
  if(targetTestament !== currentTestament) setTestamentFilter(targetTestament, true);
  const bookSel = document.getElementById('bibleBookSelect');
  if (bookSel && target.bookAbbr) {
    bookSel.value = target.bookAbbr;
    updateBibleChapterOptions(target.chapter);
  }
  renderBibleProgress();
}

function renderBibleProgress() {
  const row = document.getElementById('bibleProgressRow');
  if (!row) return;
  const ot = getLastRead('ot');
  const nt = getLastRead('nt');
  row.innerHTML = [
    renderProgressCard('ot', '旧约读到', ot, '#FAECE7', '#993C1D', 'ti-bookmarks'),
    renderProgressCard('nt', '新约读到', nt, '#B5D4F4', '#185FA5', 'ti-bookmarks'),
  ].join('');
}

function renderProgressCard(testament, label, data, bg, fg, icon) {
  if (!data) {
    return `<div class="bible-progress-card empty">
      <div class="bible-progress-icon" style="background:${bg}"><i class="ti ${icon}" style="color:${fg}"></i></div>
      <div class="bible-progress-text">
        <div class="bible-progress-label">${label}</div>
        <div class="bible-progress-value">尚未阅读</div>
      </div>
    </div>`;
  }
  const book = BIBLE_BOOKS.find(b => b.abbr === data.bookAbbr);
  const bookName = book ? book.name : data.bookAbbr;
  return `<div class="bible-progress-card" onclick="jumpToLastRead('${testament}')">
    <div class="bible-progress-icon" style="background:${bg}"><i class="ti ${icon}" style="color:${fg}"></i></div>
    <div class="bible-progress-text">
      <div class="bible-progress-label">${label}</div>
      <div class="bible-progress-value">${escapeHtml(bookName)} 第${data.chapter}章</div>
    </div>
  </div>`;
}

function jumpToLastRead(testament) {
  const data = getLastRead(testament);
  if (!data) return;
  bibleCollapsed = false;
  const card = document.getElementById('bibleCard');
  if (card) card.classList.remove('collapsed');
  if(testament !== currentTestament) setTestamentFilter(testament, true);
  const bookSel = document.getElementById('bibleBookSelect');
  if (bookSel) {
    bookSel.value = data.bookAbbr;
    updateBibleChapterOptions(data.chapter);
  }
  loadBibleChapter();
}

// ── Clear cache helpers ───────────────────────────────
function showToast(msg, duration=2000) {
  let toast = document.getElementById('appToast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'appToast';
    toast.style.cssText = `position:fixed;bottom:80px;left:50%;transform:translateX(-50%);
      background:rgba(0,0,0,0.75);color:#fff;padding:9px 20px;border-radius:20px;
      font-size:13px;z-index:9999;pointer-events:none;transition:opacity 0.3s;white-space:nowrap;`;
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.style.opacity = '1';
  toast.style.bottom = floatingAudioVisible ? '150px' : '80px';
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => { toast.style.opacity = '0'; }, duration);
}

function confirmClearBookmarks() {
  if (!Object.keys(bibleBookmarks).length) { showToast('暂无收藏记录'); return; }
  if (!confirm('确定清除所有经文收藏？此操作不可恢复。')) return;
  bibleBookmarks = {};
  saveBibleBookmarks();
  // refresh star buttons
  document.querySelectorAll('.verse-bookmark-btn.bookmarked').forEach(btn => {
    btn.classList.remove('bookmarked'); btn.innerHTML = '<i class="ti ti-star"></i>';
  });
  showToast('✅ 收藏已清除');
}

function confirmClearLastRead() {
  try {
    localStorage.removeItem(LS_LAST_READ_OT);
    localStorage.removeItem(LS_LAST_READ_NT);
  } catch(e) {}
  renderBibleProgress();
  showToast('✅ 阅读记录已清除');
}

function confirmClearAllCache() {
  if (!confirm('确定清除全部缓存并恢复默认设置？所有个人设置、收藏、阅读记录都将被清空。')) return;
  try {
    localStorage.removeItem('churchAppSettings');
    localStorage.removeItem(LS_BOOKMARKS);
    localStorage.removeItem(LS_SERMON_PASSAGES);
    localStorage.removeItem(LS_SERMON_THEMES);
    localStorage.removeItem(LS_SERMON_AUDIO);
    localStorage.removeItem(LS_SERMON_NOTES);
    localStorage.removeItem(LS_SERMON_COLLAPSED);
    localStorage.removeItem(LS_LAST_READ_OT);
    localStorage.removeItem(LS_LAST_READ_NT);
  } catch(e) {}
  showToast('✅ 缓存已清除，即将刷新…');
  setTimeout(() => location.reload(), 1500);
}

// ── Supabase integration ──────────────────────────────
// 使用说明：
// 1. 把下面两个值换成你自己的 Supabase 项目配置
// 2. 在 Supabase 建表：church_app_state
// 3. 建公开存储桶：song-images
// 4. 如需管理员登录，请在 Supabase Auth 中创建管理员账号
const SUPABASE_CONFIG = {
  url: 'https://citorcvisrfqkflwortx.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNpdG9yY3Zpc3JmcWtmbHdvcnR4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4OTk4NjQsImV4cCI6MjA5NzQ3NTg2NH0.I1G-oO1T3wfWJ5GcmYejT6Y0x2wAJ0xXRQsIcPVPjos',
  table: 'church_app_state',
  rowId: 1,
  songBucket: 'song-images',
  visitsTable: 'site_visits',
  loginLogsTable: 'login_logs',
};

let supabaseClient = null;

function isSupabaseEnabled() {
  return !!(SUPABASE_CONFIG.url && SUPABASE_CONFIG.anonKey && window.supabase);
}

function initSupabaseClient() {
  if (!isSupabaseEnabled()) return false;
  if (!supabaseClient) {
    supabaseClient = window.supabase.createClient(
      SUPABASE_CONFIG.url,
      SUPABASE_CONFIG.anonKey
    );
  }
  return true;
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function normalizeRotationConfig(raw) {
  const next = raw && typeof raw === 'object' ? deepClone(raw) : {};
  const removedRaw = next?.removedPeople || {};
  const removedNorm = {};
  ROLES.forEach(r => { removedNorm[r] = Array.isArray(removedRaw[r]) ? removedRaw[r] : []; });
  return {
    leader: {
      base: next?.leader?.base || '',
      list: Array.isArray(next?.leader?.list) ? next.leader.list : [],
      overrides: { ...(next?.leader?.overrides || {}) },
    },
    prayer: {
      base: next?.prayer?.base || '',
      list: Array.isArray(next?.prayer?.list) ? next.prayer.list : [],
      overrides: { ...(next?.prayer?.overrides || {}) },
    },
    peopleByRole: normalizePeopleByRole(next?.peopleByRole || next?.people_by_role),
    removedPeople: removedNorm,
  };
}

function normalizeScheduleData(raw) {
  const next = {};
  const source = raw && typeof raw === 'object' ? raw : {};
  Object.entries(source).forEach(([key, rows]) => {
    if (!Array.isArray(rows)) return;
    next[key] = rows.map(row => {
      const persons = Array.isArray(row?.persons)
        ? row.persons.filter(Boolean)
        : (typeof row?.name === 'string' ? row.name.split('/').map(s => s.trim()).filter(Boolean) : []);
      const leavePersons = Array.isArray(row?.leavePersons) ? row.leavePersons.filter(Boolean) : [];
      return {
        role: row?.role || '',
        name: persons.join('/'),
        persons,
        leavePersons,
      };
    }).filter(row => row.role);
    next[key].sort((a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role));
  });
  return next;
}

function normalizeSongData(raw) {
  const next = {};
  const source = raw && typeof raw === 'object' ? raw : {};
  Object.entries(source).forEach(([key, rows]) => {
    next[key] = Array.isArray(rows)
      ? rows.map(item => ({
          title: item?.title || '',
          src: item?.src || item?.image_url || '',
        })).filter(item => item.title || item.src)
      : [];
  });
  return next;
}

function normalizeSimpleMap(raw) {
  return raw && typeof raw === 'object' ? deepClone(raw) : {};
}
function getSermonRemotePayload() {
  return {
    sermon_passages_by_date: deepClone(sermonPassagesByDate),
    sermon_themes_by_date: deepClone(sermonThemesByDate),
    sermon_audio_by_date: deepClone(sermonAudioByDate),
  };
}
function getSupabaseErrorMessage(error) {
  if (!error) return '';
  if (typeof error === 'string') return error;
  return String(error.message || error.details || error.hint || error.code || '');
}
function isMissingRemoteColumnError(error, columnName) {
  const msg = getSupabaseErrorMessage(error).toLowerCase();
  return !!(msg && columnName && msg.includes(String(columnName).toLowerCase()));
}

function getSharedAppStateSnapshot() {
  return {
    rotation_config: normalizeRotationConfig(rotationConfig),
    sermon_by_date: normalizeSimpleMap(sermonByDate),
    song_data: normalizeSongData(songData),
    schedule_data: normalizeScheduleData(scheduleData),
    sermon_passages_by_date: normalizeSimpleMap(sermonPassagesByDate),
    sermon_themes_by_date: normalizeSimpleMap(sermonThemesByDate),
    sermon_audio_by_date: normalizeSimpleMap(sermonAudioByDate),
    leave_requests: normalizeLeaveRequests(leaveRequests),
    song_library: normalizeSongLibrary(songLibrary),
    reminder_subscribers: normalizeReminderSubscribers(reminderSubscribers),
    song_lib_storage_config: normalizeSongLibSbConfig(songLibSupabaseConfig),
    song_lib_categories: normalizeSongLibCategoryList(songLibCategories),
    song_lib_songbooks: normalizeSongLibSongbookList(songLibSongbooks),
    custom_event_dates: normalizeSimpleMap(customEventDates),
    church_site: normalizeSimpleMap(churchSite),
  };
}

function applyRemoteAppState(row) {
  rotationConfig = normalizeRotationConfig(row?.rotation_config || rotationConfig);
  sermonByDate = normalizeSimpleMap(row?.sermon_by_date || sermonByDate);
  songData = normalizeSongData(row?.song_data || songData);
  scheduleData = normalizeScheduleData(row?.schedule_data || scheduleData);
  applyPersonAliases();
  sermonPassagesByDate = normalizeSimpleMap(row?.sermon_passages_by_date || sermonPassagesByDate);
  sermonThemesByDate = normalizeSimpleMap(row?.sermon_themes_by_date || sermonThemesByDate);
  sermonAudioByDate = normalizeSimpleMap(row?.sermon_audio_by_date || sermonAudioByDate);
  // 云端有这个字段就以云端为准；没有（字段缺失/为空）或本机有未同步成功的改动时，保留本机数据，避免刚添加的特别聚会被冲掉
  if (row && row.custom_event_dates && typeof row.custom_event_dates === 'object' && !isCustomEventDatesPending()) {
    const remoteEvents = normalizeSimpleMap(row.custom_event_dates);
    if (Object.keys(remoteEvents).length || !Object.keys(customEventDates).length) customEventDates = remoteEvents;
  }
  persistCustomEventDatesLocal();
  churchSite = { logoUrl: '', bannerUrl: '', roleBgImages: {}, headerBgUrl: '', headerTextTone: 'dark', ...normalizeSimpleMap(row?.church_site || churchSite) };
  if (!churchSite.roleBgImages || typeof churchSite.roleBgImages !== 'object') churchSite.roleBgImages = {};
  if (row && row.leave_requests !== undefined) {
    leaveRequests = normalizeLeaveRequests(row.leave_requests);
    persistLeaveRequests();
  }
  if (row && row.song_library !== undefined) {
    songLibrary = normalizeSongLibrary(row.song_library);
    persistSongLibrary();
  }
  if (row && row.reminder_subscribers !== undefined) {
    reminderSubscribers = normalizeReminderSubscribers(row.reminder_subscribers);
  }
  if (row && row.song_lib_storage_config !== undefined) {
    songLibSupabaseConfig = normalizeSongLibSbConfig(row.song_lib_storage_config);
    songLibSupabaseClient = null;
    persistSongLibSupabaseConfig();
  }
  if (row && row.song_lib_categories !== undefined) {
    songLibCategories = normalizeSongLibCategoryList(row.song_lib_categories);
    persistSongLibCategories();
  }
  if (row && row.song_lib_songbooks !== undefined) {
    songLibSongbooks = normalizeSongLibSongbookList(row.song_lib_songbooks);
    persistSongLibSongbooks();
  }
  if (row && row.global_notice !== undefined) {
    globalNotice = normalizeGlobalNotice(row.global_notice);
  }
  updateLeaveBadge();
}

async function upsertRemoteAppState(partial) {
  if (!initSupabaseClient()) return false;
  const payload = Object.assign({
    id: SUPABASE_CONFIG.rowId,
    updated_at: new Date().toISOString(),
  }, partial);
  const { error } = await supabaseClient
    .from(SUPABASE_CONFIG.table)
    .upsert(payload, { onConflict: 'id' });
  if (error) throw error;
  const cachedRow = readRemoteCache();
  if (cachedRow) writeRemoteCache({ ...cachedRow, ...payload });
  return true;
}

async function loadRemoteAppState() {
  if (!initSupabaseClient()) return false;
  const { data, error } = await supabaseClient
    .from(SUPABASE_CONFIG.table)
    .select('*')
    .eq('id', SUPABASE_CONFIG.rowId)
    .maybeSingle();

  if (error) throw error;

  if (!data) {
    // First run: seed peopleByRole with DEFAULT_ALL_PEOPLE before writing to cloud
    seedDefaultPeopleIfEmpty();
    await upsertRemoteAppState(getSharedAppStateSnapshot());
    return true;
  }

  writeRemoteCache(data);
  applyRemoteAppState(data);

  // If cloud peopleByRole is empty/missing (e.g. old schema), seed defaults and push up
  seedDefaultPeopleIfEmpty();
  const lib = rotationConfig.peopleByRole;
  const wasEmpty = ROLES.every(r => !(lib[r] || []).length);
  if (wasEmpty) {
    await syncRemoteField('rotation_config', rotationConfig);
  }

  return true;
}

async function syncRemoteField(fieldName, value) {
  if (!initSupabaseClient()) return false;
  const payload = {};
  payload[fieldName] = deepClone(value);
  await upsertRemoteAppState(payload);
  return true;
}

async function syncAuthState() {
  if (!initSupabaseClient()) {
    isAdmin = false;
    updateAdminUI();
    return;
  }
  const { data, error } = await supabaseClient.auth.getSession();
  if (error) throw error;
  isAdmin = !!data?.session;
  updateAdminUI();
}

// ── Visitor tracking & login logs ─────────────────────
const LS_VISITOR_ID = 'churchAppVisitorId';
function getVisitorId() {
  try {
    let id = localStorage.getItem(LS_VISITOR_ID);
    if (!id) {
      id = 'v_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
      localStorage.setItem(LS_VISITOR_ID, id);
    }
    return id;
  } catch (e) { return 'unknown'; }
}

// 获取访客公网 IP（第三方免费接口，失败时静默返回空字符串，不影响主流程）
async function getPublicIp() {
  try {
    const res = await fetch('https://api.ipify.org?format=json');
    if (!res.ok) return '';
    const data = await res.json();
    return data.ip || '';
  } catch (e) {
    return '';
  }
}

// 记录一次访问（每次打开/刷新页面调用一次），静默失败，不影响主流程
async function recordVisit() {
  if (!initSupabaseClient()) return;
  try {
    const ip = await getPublicIp();
    await supabaseClient.from(SUPABASE_CONFIG.visitsTable).insert({
      path: location.pathname || '/',
      referrer: document.referrer || '',
      user_agent: navigator.userAgent || '',
      visitor_id: getVisitorId(),
      ip_address: ip || null,
    });
  } catch (e) {
    console.error('访客记录写入失败', e);
  }
}

// 记录一次登录尝试（成功或失败），静默失败，不影响登录流程本身
async function recordLoginAttempt(email, success) {
  if (!initSupabaseClient()) return;
  try {
    await supabaseClient.from(SUPABASE_CONFIG.loginLogsTable).insert({
      email: email || '',
      success: !!success,
      user_agent: navigator.userAgent || '',
    });
  } catch (e) {
    console.error('登录记录写入失败', e);
  }
}

// 删除所有 IP 地址未知（null）的访客记录，包含加 ip_address 字段之前留下的旧数据
async function deleteUnknownVisits() {
  if (!initSupabaseClient()) return;
  if (!confirm('确定要删除所有 IP 地址未知的访客记录吗？此操作不可撤销。')) return;
  const btn = document.getElementById('deleteUnknownVisitsBtn');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="ti ti-loader-2"></i><span>删除中…</span>'; }
  try {
    const { error, count } = await supabaseClient
      .from(SUPABASE_CONFIG.visitsTable)
      .delete({ count: 'exact' })
      .is('ip_address', null);
    if (error) throw error;
    showToast(`已删除 ${count ?? 0} 条 IP 未知的访客记录`);
    await refreshAdminData();
  } catch (e) {
    console.error('删除 IP 未知访客记录失败', e);
    showToast('删除失败，请稍后重试');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="ti ti-trash"></i><span>删除 IP 未知的访客记录</span>'; }
  }
}

let adminDataTab = 'visits';
let adminDataLoaded = false;

function openAdminData() {
  document.getElementById('adminDataOverlay').classList.add('open');
  adminDataTab = 'visits';
  switchAdminDataTab('visits');
  refreshAdminData();
}
function closeAdminData(e) {
  if (!e || e.target === document.getElementById('adminDataOverlay'))
    document.getElementById('adminDataOverlay').classList.remove('open');
}
function switchAdminDataTab(tab) {
  adminDataTab = tab;
  document.getElementById('adminDataTabVisits').classList.toggle('active', tab === 'visits');
  document.getElementById('adminDataTabLogins').classList.toggle('active', tab === 'logins');
  document.getElementById('adminDataVisitsPane').style.display = tab === 'visits' ? 'flex' : 'none';
  document.getElementById('adminDataLoginsPane').style.display = tab === 'logins' ? 'flex' : 'none';
  const delBtn = document.getElementById('deleteUnknownVisitsBtn');
  if (delBtn) delBtn.style.display = tab === 'visits' ? 'flex' : 'none';
}

async function refreshAdminData() {
  const loadingEl = document.getElementById('adminDataLoading');
  const summaryEl = document.getElementById('adminDataSummary');
  const visitsPane = document.getElementById('adminDataVisitsPane');
  const loginsPane = document.getElementById('adminDataLoginsPane');
  if (!initSupabaseClient()) {
    loadingEl.textContent = '云端未配置，无法读取访客与登录记录';
    return;
  }
  loadingEl.style.display = 'block';
  loadingEl.textContent = '加载中…';
  visitsPane.innerHTML = '';
  loginsPane.innerHTML = '';
  try {
    const [visitsRes, loginsRes, totalRes, todayRes] = await Promise.all([
      supabaseClient.from(SUPABASE_CONFIG.visitsTable).select('*').order('created_at', { ascending: false }).limit(200),
      supabaseClient.from(SUPABASE_CONFIG.loginLogsTable).select('*').order('created_at', { ascending: false }).limit(200),
      supabaseClient.from(SUPABASE_CONFIG.visitsTable).select('*', { count: 'exact', head: true }),
      supabaseClient.from(SUPABASE_CONFIG.visitsTable).select('*', { count: 'exact', head: true }).gte('created_at', new Date(new Date().setHours(0,0,0,0)).toISOString()),
    ]);
    if (visitsRes.error) throw visitsRes.error;
    if (loginsRes.error) throw loginsRes.error;

    const visits = visitsRes.data || [];
    const logins = loginsRes.data || [];

    // 优先按设备（visitor_id）去重：同一部手机/浏览器换了不同 IP（比如切换 WiFi/流量）
    // 也会被合并成一条，只展示最近一次访问；只有没有 visitor_id 的旧数据才退回用 IP 分组。
    const visitCountByKey = {};
    const ipsByKey = {};
    visits.forEach(v => {
      const key = v.visitor_id || v.ip_address || 'unknown';
      visitCountByKey[key] = (visitCountByKey[key] || 0) + 1;
      if (v.ip_address) {
        if (!ipsByKey[key]) ipsByKey[key] = new Set();
        ipsByKey[key].add(v.ip_address);
      }
    });
    const seenKeys = new Set();
    const dedupedVisits = [];
    visits.forEach(v => {
      const key = v.visitor_id || v.ip_address || 'unknown';
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      dedupedVisits.push(v);
    });
    const uniqueVisitors = dedupedVisits.length;

    summaryEl.innerHTML = `
      <span>累计访问：<b>${totalRes.count ?? visits.length}</b> 次</span>
      <span>今日访问：<b>${todayRes.count ?? '-'}</b> 次</span>
      <span>近期独立访客（按设备）：<b>${uniqueVisitors}</b> 人</span>
      <span>登录记录：<b>${logins.length}</b> 条</span>
    `;

    visitsPane.innerHTML = dedupedVisits.length ? dedupedVisits.map(v => {
      const key = v.visitor_id || v.ip_address || 'unknown';
      const count = visitCountByKey[key];
      const ipSet = ipsByKey[key];
      const ipChangedNote = ipSet && ipSet.size > 1 ? ` · 换过 ${ipSet.size} 个 IP` : '';
      return `
      <div class="log-row">
        <div class="log-row-top">
          <span class="log-row-main">${v.ip_address ? escapeHtml(v.ip_address) : 'IP 未知'}</span>
          <span class="log-row-time">${formatLogTime(v.created_at)}</span>
        </div>
        <div class="log-row-sub">最近访问页面：${v.path || '/'}${count > 1 ? ` · 共访问 ${count} 次` : ''}${ipChangedNote}</div>
        <div class="log-row-sub">来源：${v.referrer ? v.referrer : '直接访问'}</div>
        <div class="log-row-sub">${v.user_agent || ''}</div>
      </div>
    `;
    }).join('') : '<div style="text-align:center;color:#ccc;font-size:12px;padding:20px 0">暂无访客记录</div>';

    loginsPane.innerHTML = logins.length ? logins.map(l => `
      <div class="log-row">
        <div class="log-row-top">
          <span class="log-row-main">${l.email || '(未知账号)'}</span>
          <span class="log-row-tag ${l.success ? 'ok' : 'fail'}">${l.success ? '登录成功' : '登录失败'}</span>
        </div>
        <div class="log-row-sub">${formatLogTime(l.created_at)}</div>
        <div class="log-row-sub">${l.user_agent || ''}</div>
      </div>
    `).join('') : '<div style="text-align:center;color:#ccc;font-size:12px;padding:20px 0">暂无登录记录</div>';

    loadingEl.style.display = 'none';
  } catch (e) {
    console.error('读取访客/登录记录失败', e);
    loadingEl.textContent = '读取失败，请确认已在 Supabase 中建好 site_visits / login_logs 表并配置好权限';
  }
}

function formatLogTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

async function dataUrlToBlob(dataUrl) {
  const res = await fetch(dataUrl);
  return await res.blob();
}

// ── 教会主页（church.html）logo / 横幅图片上传 ────────────
// 复用现成的 song-images 存储桶（跟诗歌谱子图片共用同一个已经配置好公开访问的桶），
// 只是单独放在 site/ 这个子目录下，不需要额外去 Supabase 后台新建桶。
async function uploadChurchSiteImage(file, kind) {
  if (!initSupabaseClient()) throw new Error('尚未连接 Supabase，无法上传');
  const mime = file.type || 'image/png';
  const rawExt = (mime.split('/')[1] || file.name.split('.').pop() || 'png').toLowerCase();
  const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
  const filePath = `site/${kind}_${Date.now()}.${ext}`;
  const { error } = await supabaseClient.storage
    .from(SUPABASE_CONFIG.songBucket)
    .upload(filePath, file, { contentType: mime, upsert: true });
  if (error) throw error;
  const { data } = supabaseClient.storage
    .from(SUPABASE_CONFIG.songBucket)
    .getPublicUrl(filePath);
  return data.publicUrl;
}

async function handleChurchLogoSelect(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const preview = document.getElementById('churchLogoPreview');
  try {
    if (preview) preview.style.opacity = '0.4';
    const url = await uploadChurchSiteImage(file, 'logo');
    churchSite.logoUrl = url;
    await syncRemoteField('church_site', churchSite);
    applyTopbarLogo();
    if (preview) { preview.src = url; preview.style.opacity = '1'; }
    showToast('✅ Logo 已更新');
  } catch (e) {
    if (preview) preview.style.opacity = '1';
    showToast('上传失败：' + (e?.message || '请重试'));
  } finally {
    input.value = '';
  }
}

async function handleChurchBannerSelect(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const preview = document.getElementById('churchBannerPreview');
  try {
    if (preview) preview.style.opacity = '0.4';
    const url = await uploadChurchSiteImage(file, 'banner');
    churchSite.bannerUrl = url;
    await syncRemoteField('church_site', churchSite);
    if (preview) { preview.src = url; preview.style.opacity = '1'; }
    showToast('✅ 欢迎横幅背景图已更新');
  } catch (e) {
    if (preview) preview.style.opacity = '1';
    showToast('上传失败：' + (e?.message || '请重试'));
  } finally {
    input.value = '';
  }
}

// ── 首页顶部日期卡片背景图（管理员在"设置"里上传） ──────────────────────────
// 图片存到 song-images 桶的 site/ 子目录，URL、文字色调、标语都记在 churchSite 里，随 church_site 字段同步到云端。
async function saveChurchSiteField(patch, rollbackKeys) {
  const before = {};
  rollbackKeys.forEach(k => { before[k] = churchSite[k]; });
  Object.assign(churchSite, patch);
  try {
    await syncRemoteField('church_site', churchSite);
  } catch (e) {
    // 同步失败：还原，避免本地看着改了、别人却看不到
    rollbackKeys.forEach(k => { if (before[k] === undefined) delete churchSite[k]; else churchSite[k] = before[k]; });
    throw e;
  }
}

function renderHeaderBgSettings() {
  const url = getHeaderBgImage();
  const tone = getHeaderTextTone();
  const preview = document.getElementById('headerBgPreview');
  if (preview) {
    preview.className = 'header-bg-preview' + (url ? ' has-img' : '') + (tone === 'light' ? ' tone-light' : '');
    preview.style.backgroundImage = url ? cssUrl(url) : '';
    preview.innerHTML = url ? '<span>9月21日</span>' : '<span class="header-bg-preview-empty">未设置 · 使用默认样式</span>';
  }
  const btns = document.getElementById('headerBgBtns');
  if (btns) {
    btns.innerHTML = `
      <label class="btn-cancel role-bg-btn"><i class="ti ti-upload"></i>${url ? '更换背景图' : '上传背景图'}
        <input type="file" accept="image/*" style="display:none" onchange="handleHeaderBgSelect(this)">
      </label>
      ${url ? '<button type="button" class="btn-cancel role-bg-btn" onclick="clearHeaderBg()"><i class="ti ti-refresh"></i>恢复默认</button>' : ''}`;
  }
  document.querySelectorAll('#headerToneSeg button').forEach(b => b.classList.toggle('active', b.dataset.tone === tone));
  const input = document.getElementById('headerSloganInput');
  if (input && document.activeElement !== input) {
    input.value = typeof churchSite.headerSlogan === 'string' ? churchSite.headerSlogan : DEFAULT_HEADER_SLOGAN;
  }
}

async function handleHeaderBgSelect(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  if (file.type && !file.type.startsWith('image/')) { showToast('请选择图片文件'); input.value = ''; return; }
  const preview = document.getElementById('headerBgPreview');
  try {
    if (preview) preview.style.opacity = '0.4';
    // 桌面端卡片很宽，这里比分类卡片多留一些分辨率（最宽 1600px）
    const blob = await compressImageForCard(file, '#E7F7EF', 1600, 0.85);
    const url = await uploadChurchSiteImage(blob, 'headerbg');
    await saveChurchSiteField({ headerBgUrl: url }, ['headerBgUrl']);
    renderHeaderBgSettings();
    render();
    showToast('✅ 日期卡片背景已更新');
  } catch (e) {
    showToast('上传失败：' + (e?.message || '请重试'));
  } finally {
    if (preview) preview.style.opacity = '1';
    input.value = '';
  }
}

async function clearHeaderBg() {
  if (!getHeaderBgImage()) return;
  try {
    await saveChurchSiteField({ headerBgUrl: '' }, ['headerBgUrl']);
    renderHeaderBgSettings();
    render();
    showToast('已恢复日期卡片默认样式');
  } catch (e) {
    showToast('操作失败：' + (e?.message || '请重试'));
  }
}

async function setHeaderTextTone(tone) {
  const next = tone === 'light' ? 'light' : 'dark';
  if (getHeaderTextTone() === next) return;
  try {
    await saveChurchSiteField({ headerTextTone: next }, ['headerTextTone']);
    renderHeaderBgSettings();
    render();
  } catch (e) {
    renderHeaderBgSettings();
    showToast('操作失败：' + (e?.message || '请重试'));
  }
}

async function saveHeaderSlogan(value) {
  const text = String(value || '').trim();
  try {
    await saveChurchSiteField({ headerSlogan: text }, ['headerSlogan']);
    render();
    showToast(text ? '✅ 标语已保存' : '已隐藏标语');
  } catch (e) {
    renderHeaderBgSettings();
    showToast('操作失败：' + (e?.message || '请重试'));
  }
}

// ── 排班分类卡片背景图（管理员在"设置"里为主领/伴唱/键盘…各自上传） ──────────
// 图片存到 song-images 桶的 site/ 子目录（跟 logo、横幅同一处），URL 记在 churchSite.roleBgImages[分类名] 里，
// 跟着 church_site 字段同步到云端，所有人打开排班页都能看到；没上传的分类保持原来的颜色。

// 上传前先压缩：手机原图动辄 3~8MB，卡片最宽也就一屏宽，缩到 1000px 宽、JPEG 82% 足够清晰，加载也快。
// 透明背景会垫上该分类的主色；读取/压缩失败时直接用原图，不挡住上传。
function compressImageForCard(file, fillColor, maxW = 1000, quality = 0.82) {
  return new Promise(resolve => {
    if (!file.type || file.type === 'image/gif' || file.type === 'image/svg+xml') { resolve(file); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxW / (img.naturalWidth || maxW));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = fillColor || '#888';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob(blob => {
          URL.revokeObjectURL(url);
          // 压缩后更小、或已经缩小过尺寸就用压缩结果，否则（小图、压缩反而变大）保留原文件
          resolve(blob && (scale < 1 || blob.size < file.size) ? blob : file);
        }, 'image/jpeg', quality);
      } catch (e) { URL.revokeObjectURL(url); resolve(file); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
    img.src = url;
  });
}

function renderRoleBgSettings() {
  const wrap = document.getElementById('roleBgList');
  if (!wrap) return;
  wrap.innerHTML = ROLES.map(role => {
    const col = roleColors[role] || { bg: '#f0f0ee', text: '#444', badgeBg: '#888', badgeText: '#fff', icon: 'ti-user' };
    const img = getRoleBgImage(role);
    const code = encodeURIComponent(role);
    const thumbStyle = img
      ? `background:linear-gradient(rgba(0,0,0,0.34),rgba(0,0,0,0.42)),${cssUrl(img)} center/cover no-repeat,${col.badgeBg};color:#fff`
      : `background:${col.bg};color:${col.text}`;
    return `<div class="role-bg-row">
      <div class="role-bg-thumb" id="roleBgThumb-${code}" style="${escapeHtml(thumbStyle)}">
        <i class="ti ${col.icon}"></i><span>${escapeHtml(role)}</span>
      </div>
      <div class="role-bg-actions">
        <div class="role-bg-state">${img ? '已设置背景图' : '默认颜色'}</div>
        <div class="role-bg-btns">
          <label class="btn-cancel role-bg-btn">
            <i class="ti ti-upload"></i>${img ? '更换' : '上传'}
            <input type="file" accept="image/*" style="display:none" onchange="handleRoleBgSelect('${code}', this)">
          </label>
          ${img ? `<button type="button" class="btn-cancel role-bg-btn" onclick="clearRoleBg('${code}')"><i class="ti ti-refresh"></i>恢复默认</button>` : ''}
        </div>
      </div>
    </div>`;
  }).join('');
}

async function handleRoleBgSelect(roleCode, input) {
  const role = decodeURIComponent(roleCode);
  const file = input.files && input.files[0];
  if (!file) return;
  if (file.type && !file.type.startsWith('image/')) {
    showToast('请选择图片文件');
    input.value = '';
    return;
  }
  const thumb = document.getElementById('roleBgThumb-' + roleCode);
  const prev = getRoleBgImage(role);
  try {
    if (thumb) thumb.style.opacity = '0.4';
    const col = roleColors[role];
    const blob = await compressImageForCard(file, col && col.badgeBg);
    const idx = ROLES.indexOf(role);
    const url = await uploadChurchSiteImage(blob, `rolebg_${idx >= 0 ? idx : 'x'}`);
    churchSite.roleBgImages = { ...(churchSite.roleBgImages || {}), [role]: url };
    await syncRemoteField('church_site', churchSite);
    renderRoleBgSettings();
    render();
    showToast(`✅ 「${role}」卡片背景已更新`);
  } catch (e) {
    // 上传或同步失败：还原成上传前的状态，避免本地看着改了、别人却看不到
    const map = { ...(churchSite.roleBgImages || {}) };
    if (prev) map[role] = prev; else delete map[role];
    churchSite.roleBgImages = map;
    if (thumb) thumb.style.opacity = '1';
    showToast('上传失败：' + (e?.message || '请重试'));
  } finally {
    input.value = '';
  }
}

async function clearRoleBg(roleCode) {
  const role = decodeURIComponent(roleCode);
  const prev = getRoleBgImage(role);
  if (!prev) return;
  const map = { ...(churchSite.roleBgImages || {}) };
  delete map[role];
  churchSite.roleBgImages = map;
  try {
    await syncRemoteField('church_site', churchSite);
    renderRoleBgSettings();
    render();
    showToast(`已恢复「${role}」卡片默认颜色`);
  } catch (e) {
    churchSite.roleBgImages = { ...map, [role]: prev };
    showToast('操作失败：' + (e?.message || '请重试'));
  }
}

async function uploadSongDataUrl(serviceDate, dataUrl, index) {
  if (!initSupabaseClient()) return dataUrl;
  const blob = await dataUrlToBlob(dataUrl);
  const mime = blob.type || 'image/png';
  const rawExt = mime.split('/')[1] || 'png';
  const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
  const filePath = `${serviceDate}/${Date.now()}_${index}.${ext}`;
  const { error } = await supabaseClient.storage
    .from(SUPABASE_CONFIG.songBucket)
    .upload(filePath, blob, {
      contentType: mime,
      upsert: true,
    });
  if (error) throw error;
  const { data } = supabaseClient.storage
    .from(SUPABASE_CONFIG.songBucket)
    .getPublicUrl(filePath);
  return data.publicUrl;
}

async function normalizeSongsForRemote(serviceDate, songs) {
  const next = [];
  for (let i = 0; i < songs.length; i++) {
    const item = songs[i];
    let src = item?.src || '';
    if (src.startsWith('data:')) {
      src = await uploadSongDataUrl(serviceDate, src, i);
    }
    next.push({
      title: item?.title || '',
      src,
    });
  }
  return next;
}

const _localDoLogin = doLogin;
doLogin = async function() {
  if (!initSupabaseClient()) return _localDoLogin();
  const email = document.getElementById('loginUser').value.trim();
  const password = document.getElementById('loginPass').value;
  const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
  if (error) {
    recordLoginAttempt(email, false);
    document.getElementById('loginError').classList.add('show');
    document.getElementById('loginPass').value = '';
    document.getElementById('loginPass').focus();
    return;
  }
  recordLoginAttempt(email, true);
  isAdmin = true;
  document.getElementById('loginOverlay').classList.remove('open');
  updateAdminUI();
  render();
};

const _localLogout = logout;
logout = async function() {
  if (!initSupabaseClient()) return _localLogout();
  await supabaseClient.auth.signOut();
  isAdmin = false;
  updateAdminUI();
  render();
};

// ── 保存排班后的下一步：周保存 → 继续排下周 / 保存图片；整月排完 → 批量发提醒 ──
let afterSave=null;
function isMonthComplete(y,m){ return getSundaysOfMonth(y,m).every(d=>hasServing(toKey(d))); }
function openAfterSave(state){
  afterSave=Object.assign({},state);
  setTimeout(pushAfterSaveState,400); // 等编辑页自己的后退完成后再占一条历史记录
  renderAfterSave();
  document.getElementById('afterSaveOverlay').classList.add('open');
  if(afterSave.type==='month') loadAfterSaveRecipients(afterSave);
}
function pushAfterSaveState(){
  if(afterSave && !history.state?.afterSave) history.pushState({...(history.state||{}), weekEditor:false, afterSave:true},'');
  if(afterSave) afterSavePushed=true;
}
function hideAfterSave(){
  afterSave=null;
  afterSavePushed=false;
  document.getElementById('afterSaveOverlay').classList.remove('open');
}
function closeAfterSave(){
  if(!afterSave || afterSave.sending) return;
  hideAfterSave();
  if(history.state?.afterSave) history.back();
}
// 返回键只关弹窗，不退出网站；发送中不允许关
let afterSavePushed=false;
window.addEventListener('popstate',()=>{
  if(!afterSave || history.state?.afterSave || !afterSavePushed) return;
  afterSavePushed=false;
  if(afterSave.sending) pushAfterSaveState(), afterSavePushed=true;
  else hideAfterSave();
});
function afterSaveNextSunday(){ const d=weekEditorDate(afterSave.key); d.setDate(d.getDate()+7-d.getDay()); return d; }
function afterSaveDateText(d){ return `${d.getMonth()+1}月${d.getDate()}日（${getDateNavLabel(d)}）`; }
async function loadAfterSaveRecipients(state){
  try{ await fetchReminderSubscribersFromRemote(); }
  catch(e){ console.error('读取邮箱名单失败',e); state.loadError=true; }
  // 本月有服侍的人（含主理/证道/祷告；已请假的不算）及次数
  const counts=new Map();
  getAllScheduleDatesOfMonth(state.year,state.month).forEach(d=>{
    const key=toKey(d); if(!hasServing(key)) return;
    const n=getNoticeForKey(key);
    new Set([...Object.keys(weekServeMap(key)), ...[n.leader,n.sermon,n.prayer].map(canonName)])
      .forEach(name=>{ if(name && name!=='（待上传）') counts.set(name,(counts.get(name)||0)+1); });
  });
  const people=[...counts].map(([name,n])=>({name,n,emails:reminderSubscribers.filter(s=>canonName(s.name)===name).map(s=>s.email)}))
    .sort((a,b)=>b.n-a.n);
  state.withMail=people.filter(p=>p.emails.length);
  state.noMail=people.filter(p=>!p.emails.length);
  state.loaded=true;
  if(afterSave===state) renderAfterSave();
}
function renderAfterSave(){
  const box=document.getElementById('afterSaveBox'), s=afterSave;
  if(!s) return;
  const date=weekEditorDate(s.key);
  if(s.preview){
    box.innerHTML=`<h3>排班图片</h3><p>已尝试下载；微信里请长按图片保存</p>
      <img class="as-img" src="${s.preview}" alt="排班图片">
      <button type="button" class="as-btn soft" data-act="backFromPreview">返回</button>`;
    return;
  }
  if(s.type==='week'){
    const next=afterSaveNextSunday();
    box.innerHTML=`<div class="as-ok"><i class="ti ti-check"></i></div><h3>本周排班已保存</h3><p>${escapeHtml(afterSaveDateText(date))}</p>
      <button type="button" class="as-next" data-act="next"><span><small>下一周</small><b>${escapeHtml(afterSaveDateText(next))}</b><small>${hasServing(toKey(next))?'已排班':'还没有排班'}</small></span><i class="ti ti-chevron-right"></i></button>
      <button type="button" class="as-btn primary" data-act="next"><i class="ti ti-calendar-plus"></i>继续排下周</button>
      <div class="as-two">
        <button type="button" class="as-btn soft" data-act="image"><i class="ti ti-photo-down"></i>保存图片</button>
        <button type="button" class="as-btn soft" data-act="close"><i class="ti ti-clock"></i>暂不排班</button>
      </div>`;
    return;
  }
  const monthText=`${s.month+1}月`;
  let list;
  if(!s.loaded) list='<div class="as-more">正在读取邮箱名单…</div>';
  else if(s.loadError) list='<div class="as-warn"><i class="ti ti-alert-circle"></i>邮箱名单读取失败，请检查网络后重试</div>';
  else {
    const shown=s.expanded?s.withMail:s.withMail.slice(0,5);
    list=shown.map(p=>`<div class="as-person"><i class="ti ti-circle-check-filled"></i><b>${escapeHtml(p.name)}</b><small>${p.n} 次</small></div>`).join('')
      +(s.withMail.length>5?`<button type="button" class="as-more" data-act="expand">${s.expanded?'收起':`还有 ${s.withMail.length-5} 人`}</button>`:'')
      +(s.withMail.length?'':'<div class="as-more">本月服侍的人都还没有登记邮箱</div>')
      +(s.noMail.length?`<div class="as-warn"><i class="ti ti-alert-circle"></i><span>${s.noMail.length} 人没有登记邮箱，需另行通知：${s.noMail.map(p=>escapeHtml(p.name)).join('、')}</span></div>`:'');
  }
  const notThisMonth=!isCurrentCalendarMonth(s);
  const count=s.loaded&&!s.loadError?s.withMail.length:0;
  const sendText=s.sending?'发送中…':s.result?s.result:s.loadError?'重新读取名单':`一键发送（${count} 人）`;
  const disabled=s.sending||s.done||!s.loaded||(!s.loadError&&!count);
  box.innerHTML=`<button type="button" class="as-x" data-act="close" aria-label="关闭"><i class="ti ti-x"></i></button>
    <div class="as-ok mail"><i class="ti ti-mail-forward"></i></div><h3>批量发送排班提醒？</h3><p>${monthText}排班已排完</p>
    <div class="as-list">${list}</div>
    ${notThisMonth?`<div class="as-note">邮件内容由云端生成，提前排班时发出的可能仍是本月排班。建议先在邮箱名单里给自己「发排班」确认一次。</div>`:''}
    <button type="button" class="as-btn primary" data-act="send" ${disabled?'disabled':''}><i class="ti ti-send"></i>${escapeHtml(sendText)}</button>
    <button type="button" class="as-btn soft" data-act="image" ${s.sending?'disabled':''}><i class="ti ti-photo-down"></i>${s.done?'保存本月图片':'暂不发送，保存图片'}</button>`;
}
function isCurrentCalendarMonth(s){ const t=new Date(); return s.year===t.getFullYear() && s.month===t.getMonth(); }
function saveAfterSaveImage(){
  const s=afterSave, d=weekEditorDate(s.key), y=d.getFullYear(), m=d.getMonth();
  const week=s.type==='week';
  const keys=week?[s.key]:getAllScheduleDatesOfMonth(y,m).map(toKey).filter(hasServing);
  s.preview=renderExportTable(keys, `${y}年${ZH_MONTHS[m]}月份敬拜排班表`,
    week?afterSaveDateText(d):`本月全部 ${keys.length} 场排班`,
    week?`排班_${m+1}月${d.getDate()}日.png`:`排班_${y}年${m+1}月全部.png`);
  renderAfterSave();
}
async function sendAfterSaveReminders(){
  const s=afterSave;
  if(s.loadError){ s.loadError=false; s.loaded=false; renderAfterSave(); return loadAfterSaveRecipients(s); }
  if(s.sending||s.done) return;
  if(!isSupabaseEnabled()){ showToast('未配置 Supabase，无法发送'); return; }
  if(!isCurrentCalendarMonth(s) && !confirm(`现在排的是 ${s.month+1} 月，邮件里可能仍是本月排班。确定发送吗？`)) return;
  const emails=[...new Set(s.withMail.flatMap(p=>p.emails))];
  s.sending=true; renderAfterSave();
  try{
    if(!(await s.synced)) throw new Error('排班还没有同步到云端');
    const first=await requestBatchReminderEmails('scheduleOnly', emails);
    let sent=first.sent||0, failed=Array.isArray(first.failed)?first.failed:[];
    if(failed.length){ // 只对失败的邮箱重试一次
      try{
        const again=await requestBatchReminderEmails('scheduleOnly', failed.map(f=>f.email));
        sent+=again.sent||0; failed=Array.isArray(again.failed)?again.failed:[];
      }catch(e){ console.error('重试发送失败',e); }
    }
    s.done=true;
    s.result=failed.length?`已发 ${sent} 封，失败 ${failed.length} 封`:`已发送 ${sent} 封`;
    showToast(failed.length?`⚠️ 发送失败：${failed.map(f=>f.email).join('、')}`:`✅ 已发送 ${sent} 封排班提醒`, 4000);
  }catch(e){
    console.error('批量发送排班提醒失败',e);
    showToast(`❌ 发送失败：${e.message||'请检查网络后重试'}`, 4000);
  }
  s.sending=false;
  if(afterSave===s) renderAfterSave();
}
function onAfterSaveClick(e){
  const act=e.target.closest('[data-act]')?.dataset.act;
  if(!act||!afterSave) return;
  if(act==='close') closeAfterSave();
  else if(act==='next'){
    const next=afterSaveNextSunday();
    hideAfterSave();
    // 用编辑页的历史记录替换弹窗的，避免异步后退把刚打开的编辑页关掉
    if(history.state?.afterSave) history.replaceState({weekEditor:true},'');
    selectedSunday=next; render(); showWeekEditor('add',toKey(next),null);
  }
  else if(act==='image') saveAfterSaveImage();
  else if(act==='backFromPreview'){ afterSave.preview=''; renderAfterSave(); }
  else if(act==='expand'){ afterSave.expanded=!afterSave.expanded; renderAfterSave(); }
  else if(act==='send') sendAfterSaveReminders();
}

const _localSaveEdit = saveEdit;
saveEdit = async function() {
  const mode=editMode, key=editKey, date=weekEditorDate(key);
  const year=date.getFullYear(), month=date.getMonth();
  const wasComplete=isMonthComplete(year,month);
  _localSaveEdit();
  let synced;
  const syncResult=new Promise(resolve=>synced=resolve);
  // 只有按周排班页弹「下一步」；单个岗位的修改弹窗不弹
  if(mode==='add' && hasServing(key)){
    const monthDone=date.getDay()===0 && !wasComplete && isMonthComplete(year,month);
    openAfterSave({type:monthDone?'month':'week', key, year, month, synced:syncResult});
  }
  // Refresh monthly editor view if it's open
  if(document.getElementById('monthlyEditorOverlay').classList.contains('open'))
    renderMonthlyEditor();
  if (!initSupabaseClient()) { synced(false); return; }
  try {
    await upsertRemoteAppState({
      schedule_data: deepClone(scheduleData),
      rotation_config: normalizeRotationConfig(rotationConfig),
    });
    synced(true);
    showToast('☁️ 排班与人员库已同步到云端');
  } catch (e) {
    synced(false);
    console.error('同步排班失败', e);
    showToast('排班已保存到本地，但云端同步失败');
  }
};

const _localSaveSermonDate = saveSermonDate;
saveSermonDate = async function(key, name) {
  _localSaveSermonDate(key, name);
  if (!initSupabaseClient()) return;
  try {
    await syncRemoteField('sermon_by_date', sermonByDate);
    showToast('☁️ 证道人已同步到云端');
  } catch (e) {
    console.error('同步证道人失败', e);
    showToast('证道人已保存到本地，但云端同步失败');
  }
};

const _localSaveSermonPassages = saveSermonPassages;
saveSermonPassages = async function() {
  _localSaveSermonPassages();
  if (!initSupabaseClient()) return;
  try {
    await upsertRemoteAppState(getSermonRemotePayload());
    showToast('☁️ 经文主题与音频已同步到云端');
  } catch (e) {
    console.error('同步证道内容失败', e);
    if (isMissingRemoteColumnError(e, 'sermon_audio_by_date')) {
      showToast('后端缺少 sermon_audio_by_date 字段，请执行修复 SQL');
    } else {
      showToast('经文主题与音频已保存到本地，但云端同步失败');
    }
  }
};

const _localAddRosterPerson = addRosterPerson;
addRosterPerson = async function(type) {
  _localAddRosterPerson(type);
  if (!initSupabaseClient()) return;
  try {
    await syncRemoteField('rotation_config', rotationConfig);
  } catch (e) {
    console.error('同步名单失败', e);
    showToast('名单已改动，但云端同步失败');
  }
};

const _localAddCustomPerson = addCustomPerson;
addCustomPerson = async function(role) {
  const input = document.getElementById(`inp-${role}`);
  const name = input ? input.value.trim() : '';
  _localAddCustomPerson(role);
  if (!name || !initSupabaseClient()) return;
  try {
    await syncRemoteField('rotation_config', rotationConfig);
    showToast('☁️ 人员已加入云端名单');
  } catch (e) {
    console.error('同步排班人员库失败', e);
    showToast('人员已加入当前排班，但云端名单同步失败');
  }
};

const _localRemovePerson = removePerson;
removePerson = async function(role, name) {
  if (_localRemovePerson(role, name) === false) return;
  if (!initSupabaseClient()) return;
  try {
    await syncRemoteField('rotation_config', rotationConfig);
    showToast(`☁️ 已从「${role}」名单移除 ${name}`);
  } catch (e) {
    console.error('移除排班人员库失败', e);
    showToast('人员显示已更新，但云端名单同步失败');
  }
};

const _localRemoveRosterPerson = removeRosterPerson;
removeRosterPerson = async function(type, idx) {
  _localRemoveRosterPerson(type, idx);
  if (!initSupabaseClient()) return;
  try {
    await syncRemoteField('rotation_config', rotationConfig);
  } catch (e) {
    console.error('同步名单失败', e);
    showToast('名单已改动，但云端同步失败');
  }
};

const _localConfirmEditRosterPerson = confirmEditRosterPerson;
confirmEditRosterPerson = async function(type, idx) {
  const cfg = rotationConfig[type];
  const before = cfg ? cfg.list[idx] : undefined;
  _localConfirmEditRosterPerson(type, idx);
  const after = cfg ? cfg.list[idx] : undefined;
  if (before === after || !initSupabaseClient()) return;
  try {
    await syncRemoteField('rotation_config', rotationConfig);
    showToast(`☁️ 已将「${before}」改为「${after}」并同步到云端`);
  } catch (e) {
    console.error('同步名单失败', e);
    showToast('姓名已修改，但云端同步失败');
  }
};

const _localSaveRosterBase = saveRosterBase;
saveRosterBase = async function(type, val) {
  _localSaveRosterBase(type, val);
  if (!initSupabaseClient()) return;
  try {
    await syncRemoteField('rotation_config', rotationConfig);
    showToast('☁️ 轮值起始日期已同步到云端');
  } catch (e) {
    console.error('同步起始日期失败', e);
    showToast('起始日期已保存到本地，但云端同步失败');
  }
};

const _localSaveUploadedSongs = saveUploadedSongs;
saveUploadedSongs = async function() {
  if (!initSupabaseClient()) return _localSaveUploadedSongs();
  try {
    const serviceDate = uploadEditKey;
    const beforeTitles = (uploadDraft || []).map(s => ({ title: s.title, oldSrc: s.src || '' }));
    songData[serviceDate] = await normalizeSongsForRemote(serviceDate, uploadDraft);
    // 本地 data: 图片经 normalizeSongsForRemote 上传后会拿到真实 URL，
    // 这里把歌单库里同名条目对应"调"的 src 也同步更新为真实 URL，避免库内长期存着巨大的 base64
    songData[serviceDate].forEach((s, i) => {
      const oldSrc = beforeTitles[i]?.oldSrc || '';
      const wasLocal = oldSrc.startsWith('data:');
      if (wasLocal && s.src && !s.src.startsWith('data:')) {
        const libEntry = songLibrary.find(l => l.title === s.title);
        const matchKey = libEntry?.keys.find(k => k.src === oldSrc);
        if (matchKey) matchKey.src = s.src;
      }
      ensureSongInLibrary(s.title, s.src);
    });
    persistSongLibrary();
    document.getElementById('uploadSongOverlay').classList.remove('open');
    await syncRemoteField('song_data', songData);
    await syncSongLibraryToRemote();
    render();
    showToast('☁️ 诗歌已同步到云端');
  } catch (e) {
    console.error('同步诗歌失败', e);
    showToast('诗歌云端同步失败，请检查存储桶配置');
  }
};

// ── Boot ─────────────────────────────────────────────
// ── 缓存秒开：先显示上次的云端数据，再在后台更新 ──
const LS_REMOTE_CACHE='ws_remote_cache';
function readRemoteCache(){
  try{ return JSON.parse(localStorage.getItem(LS_REMOTE_CACHE)); }catch(e){ return null; }
}
function writeRemoteCache(row){
  const copy={...row};
  delete copy.reminder_subscribers;   // 邮箱名单不存到手机里
  try{ localStorage.setItem(LS_REMOTE_CACHE, JSON.stringify(copy)); }
  catch(e){ try{ localStorage.removeItem(LS_REMOTE_CACHE); }catch(_){} }
}
function showSyncPill(text, ms){
  let el=document.getElementById('syncPill');
  if(!el){ el=document.createElement('div'); el.id='syncPill'; el.setAttribute('role','status'); document.body.appendChild(el); }
  el.style.top=(document.getElementById('appTopbar').offsetHeight+6)+'px';
  el.textContent=text; el.classList.add('show');
  clearTimeout(el._t);
  if(ms) el._t=setTimeout(()=>el.classList.remove('show'), ms);
}
function hideSyncPill(){ document.getElementById('syncPill')?.classList.remove('show'); }

async function bootstrapApp() {
  loadBibleBookmarks();
  loadSermonPassages();
  loadSermonThemes();
  loadSermonAudio();
  loadSermonNotes();
  loadSermonCollapsed();
  loadCustomEventDatesLocal();
  loadLeaveRequests();
  loadSongLibrary();
  loadSongLibFavorites();
  loadSongLibCategories();
  loadSongLibSongbooks();
  loadSongLibSupabaseConfig();
  loadSettings();
  applyPersonAliases();
  applySettingsToDOM();
  syncResponsiveLayout();

  let cachedKey = null;
  if (initSupabaseClient()) {
    const cached = readRemoteCache();
    if (cached) {
      try {
        applyRemoteAppState(cached);
        goToday();
        syncTopbarSpacer();
        cachedKey = toKey(selectedSunday);
        hideAppLoader();
        showSyncPill('正在更新…');
      } catch (e) { console.error('读取缓存失败', e); }
    }
    try {
      await loadRemoteAppState();
      hideSyncPill();
      await syncAuthState();
      await flushPendingCustomEventDates();
      await checkManageLinkFromUrl();
    } catch (e) {
      console.error('Supabase 初始化失败，已回退到本地模式', e);
      if (cachedKey) showSyncPill('暂时无法更新，显示的是上次内容', 6000);
    }
    recordVisit();
  } else {
    updateAdminUI();
  }

  // 更新期间如果已经切到别的日期，就留在那一天
  if (cachedKey && toKey(selectedSunday) !== cachedKey) render(); else goToday();
  syncTopbarSpacer();
  checkSundayReminder();
  checkSaturdayReminder();
  checkSongShareLinkFromUrl();
  maybeShowGlobalNotice(); // 管理员的全局通知层级更高，会先显示，关闭后看到本周通知
  applyNewYearBanner();
  applyLoaderVerseSetting();
  scheduleNewYearPopup();
}

setTimeout(hideAppLoader, 12000); // 网络卡住时不让骨架屏一直停留
bootstrapApp().finally(hideAppLoader);

// ── 在排班区域左右滑动，切换上一个 / 下一个日期 ──
function stepScheduleDate(step){
  const cur=toKey(selectedSunday), y=selectedSunday.getFullYear(), m=selectedSunday.getMonth();
  const keys=[-1,0,1].flatMap(o=>{
    const d=new Date(y,m+o,1);
    return getAllScheduleDatesOfMonth(d.getFullYear(),d.getMonth()).map(x=>x instanceof Date?toKey(x):String(x));
  }).sort();
  const next=step>0 ? keys.find(k=>k>cur) : keys.filter(k=>k<cur).pop();
  if(!next) return;
  selectedSunday=weekEditorDate(next);
  render();
  if(matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  ['noticeSection','shiftList'].forEach(id=>document.getElementById(id)?.animate(
    [{transform:`translateX(${step*36}px)`,opacity:.2},{transform:'none',opacity:1}],
    {duration:260,easing:'cubic-bezier(.3,.6,.3,1)'}));
}
(function(){
  let start=null;
  document.addEventListener('touchstart', e=>{
    start=null;
    const t=e.touches[0];
    if(e.touches.length!==1 || !e.target.closest('#noticeSection, #shiftList')) return;
    if(t.clientX<24 || t.clientX>innerWidth-24) return;   // 屏幕边缘留给浏览器返回手势
    start={x:t.clientX, y:t.clientY, at:Date.now()};
  }, {passive:true});
  document.addEventListener('touchend', e=>{
    if(!start) return;
    const dx=e.changedTouches[0].clientX-start.x, dy=e.changedTouches[0].clientY-start.y;
    const quick=Date.now()-start.at<700;
    start=null;
    if(quick && Math.abs(dx)>60 && Math.abs(dx)>Math.abs(dy)*1.6) stepScheduleDate(dx<0?1:-1);
  }, {passive:true});
})();

// ── 月排班：整天 / 单岗位交换，带撤销 ─────────────────
let meSwap=null;      // {mode:'day'|'role', a:{key,role}, b:{key,role}}
let meUndo=null;
function swapCtx(){
  const inEditor=document.getElementById('editOverlay').classList.contains('open') && editorView==='month';
  return { inEditor,
    overlay:document.getElementById(inEditor?'editOverlay':'monthlyEditorOverlay'),
    body:document.getElementById(inEditor?'weMonth':'monthlyEditorBody') };
}
function refreshSwap(){ if(swapCtx().inEditor) renderGrid(); else renderMonthlyEditor(); }
function resetSwap(){
  meSwap=null;
  document.getElementById('swapSheet')?.remove();
  ['editOverlay','monthlyEditorOverlay'].forEach(id=>document.getElementById(id)?.classList.remove('swapping'));
}
const swapDateLabel=k=>{ const d=weekEditorDate(k); return `${d.getMonth()+1}月${d.getDate()}日`; };
function toggleMonthSwap(){
  if(!isAdmin) return;
  meSwap=meSwap?null:{mode:'day',a:null,b:null};
  refreshSwap();
  if(meSwap) swapCtx().body.querySelector('.swap-seg')?.scrollIntoView({behavior:'smooth',block:'nearest'});
}
function pickSwap(t){
  let pick=null;
  if(meSwap.mode==='day'){
    const key=t.dataset.week||t.dataset.key;
    if(key) pick={key};
  }else if(t.dataset.key){
    pick={key:t.dataset.key, role:ROLES[Number(t.dataset.role)]};
  }else if(t.dataset.week){ showToast('单个岗位交换：请点表格里的格子'); return; }
  if(!pick) return;
  const same=x=>x && x.key===pick.key && x.role===pick.role;
  if(same(meSwap.a)){ meSwap.a=meSwap.b; meSwap.b=null; }        // 再点一次取消选择
  else if(same(meSwap.b)) meSwap.b=null;
  else if(!meSwap.a) meSwap.a=pick;
  else if(pick.role!==meSwap.a.role){ showToast(`请点同一行（${meSwap.a.role}）的另一个日期`); return; }
  else meSwap.b=pick;
  refreshSwap();
}
// 只换名单；请假是针对某一天的，留在原日期
function swappedDays(a,b){
  const copy=k=>deepClone(scheduleData[k]||[]);
  const dayA=copy(a.key), dayB=copy(b.key);
  const onLeave=day=>new Set(day.flatMap(s=>s.leavePersons||[]));
  const leaveA=onLeave(dayA), leaveB=onLeave(dayB);
  const roles=meSwap.mode==='day' ? [...new Set([...dayA,...dayB].map(s=>s.role))] : [a.role];
  const put=(day,role,persons,leave)=>{
    const i=day.findIndex(s=>s.role===role);
    if(!persons.length){ if(i>=0) day.splice(i,1); return; }
    const item={role,name:persons.join('/'),persons:[...persons],leavePersons:persons.filter(p=>leave.has(p))};
    if(i>=0) day[i]={...day[i],...item}; else day.push(item);
  };
  const conflicts=[];
  roles.forEach(role=>{
    const pa=dayA.find(s=>s.role===role)?.persons||[], pb=dayB.find(s=>s.role===role)?.persons||[];
    put(dayA,role,pb,leaveA); put(dayB,role,pa,leaveB);
    pb.filter(p=>leaveA.has(p)).forEach(p=>conflicts.push(`${p} 在 ${swapDateLabel(a.key)} 已请假`));
    pa.filter(p=>leaveB.has(p)).forEach(p=>conflicts.push(`${p} 在 ${swapDateLabel(b.key)} 已请假`));
  });
  [dayA,dayB].forEach(d=>d.sort((x,y)=>ROLES.indexOf(x.role)-ROLES.indexOf(y.role)));
  return {dayA,dayB,roles,conflicts:[...new Set(conflicts)]};
}
function setDay(key,day){ if(day && day.length) scheduleData[key]=day; else delete scheduleData[key]; }
function swapWarnings(a,b,r){
  const oldA=scheduleData[a.key], oldB=scheduleData[b.key];
  setDay(a.key,r.dayA); setDay(b.key,r.dayB);       // 临时套用，算连续服侍
  const runs=gridStreaks([a.key,b.key]).map(x=>`${x.name} 将连续服侍 ${x.weeks.length} 周`);
  setDay(a.key,oldA); setDay(b.key,oldB);
  return [...r.conflicts,...runs];
}
function decorateSwap(){
  document.getElementById('swapSheet')?.remove();
  const {body,overlay,inEditor}=swapCtx();
  if(!inEditor) document.getElementById('meSortBtn')?.classList.toggle('active', !!meSwap);
  overlay.classList.toggle('swapping', !!(meSwap&&meSwap.a&&meSwap.b));
  if(!meSwap || !isAdmin) return;
  const {mode,a,b}=meSwap;
  const hint=!a ? (mode==='day'?'点第一个日期':'点第一个格子')
    : !b ? (mode==='day'?`已选 ${swapDateLabel(a.key)}，再点另一个日期（可翻到其他月份）`:`已选 ${swapDateLabel(a.key)} ${a.role}，再点同一行的另一个日期`)
    : '核对下面内容，点「确认交换」才会换';
  const anchor=body.querySelector('.swap-card');   // 编辑排班页：放在交换卡下面
  (anchor||body).insertAdjacentHTML(anchor?'afterend':'afterbegin',`<div class="swap-seg">${[['day','整天交换'],['role','只换某个岗位']]
    .map(([m,t])=>`<button type="button" data-swapmode="${m}" class="${mode===m?'active':''}">${t}</button>`).join('')}</div>
    <p class="swap-hint" role="status">${escapeHtml(hint)}</p>`);
  [[a,'swap-a'],[b,'swap-b']].forEach(([p,cls])=>{
    if(!p) return;
    body.querySelectorAll(mode==='day'
      ? `[data-week="${p.key}"],[data-key="${p.key}"]`
      : `[data-key="${p.key}"][data-role="${ROLES.indexOf(p.role)}"]`).forEach(el=>el.classList.add(cls));
  });
  if(!a||!b) return;
  const r=swappedDays(a,b), warns=swapWarnings(a,b,r);
  const names=(k,role)=>(gridShift(k,role)?.persons||[]).join('、')||'空';
  const side=(p,other,cls)=>`<div class="${cls}"><b>${swapDateLabel(p.key)}</b><small>${escapeHtml(mode==='day'
    ? `换成 ${swapDateLabel(other.key)} 的名单` : `${names(p.key,p.role)} → ${names(other.key,p.role)}`)}</small></div>`;
  const sheet=document.createElement('div');
  sheet.id='swapSheet';
  sheet.innerHTML=`<h3>${mode==='day'?'整天交换':'交换 · '+escapeHtml(a.role)}</h3>
    <div class="swap-pair">${side(a,b,'swap-a')}<span aria-hidden="true">⇄</span>${side(b,a,'swap-b')}</div>
    ${warns.length?`<div class="swap-warn">${warns.map(w=>`<div>⚠ ${escapeHtml(w)}</div>`).join('')}</div>`:''}
    <div class="swap-actions"><button type="button" onclick="cancelSwap()">取消</button><button type="button" class="primary" onclick="confirmSwap()">确认交换</button></div>`;
  overlay.appendChild(sheet);
}
function cancelSwap(){ meSwap={mode:meSwap.mode,a:null,b:null}; refreshSwap(); }
async function syncSwap(okText){
  refreshSwap(); render();
  if(!initSupabaseClient()){ showToast(okText); return; }
  try{ await syncRemoteField('schedule_data', scheduleData); showToast('☁️ '+okText+'，已同步到云端'); }
  catch(e){ console.error('同步交换失败', e); showToast(okText+'，但云端同步失败'); }
}
async function confirmSwap(){
  const {mode,a,b}=meSwap||{};
  if(!isAdmin||!a||!b) return;
  const r=swappedDays(a,b);
  const before=[deepClone(scheduleData[a.key]||[]),deepClone(scheduleData[b.key]||[])];
  setDay(a.key,r.dayA); setDay(b.key,r.dayB);
  meUndo={keys:[a.key,b.key], before, after:JSON.stringify([scheduleData[a.key]||[],scheduleData[b.key]||[]])};
  meSwap=null;
  const label=`${swapDateLabel(a.key)} ⇄ ${swapDateLabel(b.key)}${mode==='role'?' '+a.role:''}`;
  showUndoBar(`已交换 ${label}`);
  await syncSwap(`已交换 ${label}`);
}
function showUndoBar(text){
  document.getElementById('swapUndo')?.remove();
  const bar=document.createElement('div');
  bar.id='swapUndo'; bar.setAttribute('role','status');
  bar.innerHTML=`<span>${escapeHtml(text)}</span><button type="button" onclick="undoSwap()">撤销</button>`;
  document.body.appendChild(bar);
  bar._t=setTimeout(()=>bar.remove(), 10000);
}
async function undoSwap(){
  document.getElementById('swapUndo')?.remove();
  const u=meUndo; meUndo=null;
  if(!u||!isAdmin) return;
  const now=JSON.stringify(u.keys.map(k=>scheduleData[k]||[]));
  if(now!==u.after){ showToast('这两天之后又改过了，不能自动撤销'); return; }
  u.keys.forEach((k,i)=>setDay(k,u.before[i]));
  await syncSwap('已撤销交换');
}

// ── 日期条两端渐隐：按滚动位置决定哪一边出现 ──
(function(){
  const nav = document.getElementById('sundayNav');
  if (!nav) return;
  const update = () => {
    nav.classList.toggle('fade-l', nav.scrollLeft > 2);
    nav.classList.toggle('fade-r', nav.scrollLeft < nav.scrollWidth - nav.clientWidth - 2);
  };
  nav.addEventListener('scroll', update, {passive:true});
  // 换月重绘、屏幕宽度变化、展开收起后重新判断
  new MutationObserver(() => requestAnimationFrame(update)).observe(nav, {childList:true});
  if (window.ResizeObserver) new ResizeObserver(update).observe(nav);
  update();
})();

// ── 新年贺卡（弹窗＋首页横幅）与加载经文开关 ─────────────────────────────
// churchSite.newYear = { enabled, start, end }，时间存为 ISO（含时区），各地的人在同一时刻开始和结束
// churchSite.loaderVerse === false 表示关闭加载经文；没设置过则照常显示
const LS_NEW_YEAR_SHOWN = 'ws_newyear_popup_shown';
const LS_LOADER_VERSE = 'ws_loader_verse';

function isNewYearActive(now = Date.now()) {
  const c = churchSite && churchSite.newYear;
  if (!c || !c.enabled) return false;
  return now >= Date.parse(c.start) && now < Date.parse(c.end);
}
function applyNewYearBanner() {
  const banner = document.getElementById('nyBanner');
  if (banner) banner.hidden = !isNewYearActive();
  syncNewYearStack();
}
function openNewYearPopup() {
  const el = document.getElementById('nyOverlay');
  if (el) el.hidden = false;
}
function closeNewYearPopup() {
  const el = document.getElementById('nyOverlay');
  if (el) el.hidden = true;
}
// 每台设备每天自动弹一次
function maybeShowNewYearPopup() {
  if (!isNewYearActive()) return;
  const today = new Date().toDateString();
  try {
    if (localStorage.getItem(LS_NEW_YEAR_SHOWN) === today) return;
    localStorage.setItem(LS_NEW_YEAR_SHOWN, today);
  } catch (e) {}
  openNewYearPopup();
}
// 开着加载经文时，等经文卡片收起后再弹，避免两层叠在一起
function scheduleNewYearPopup() {
  const verseOn = document.getElementById('appVerseCard')?.style.display !== 'none';
  const wait = verseOn ? Math.max(0, APP_VERSE_MIN_MS - (Date.now() - appLoaderStartedAt)) + 300 : APP_LOADER_MIN_MS;
  setTimeout(maybeShowNewYearPopup, wait);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) applyNewYearBanner(); });

function applyLoaderVerseSetting() {
  const on = !churchSite || churchSite.loaderVerse !== false;
  try { localStorage.setItem(LS_LOADER_VERSE, on ? '1' : '0'); } catch (e) {}
  // 本次加载还没结束就发现已关闭：立即收起
  if (!on) document.getElementById('appVerseCard')?.classList.add('hidden');
}

// ISO 时间 → datetime-local 输入框需要的本地时间格式
function toLocalInputValue(iso) {
  const t = Date.parse(iso);
  if (isNaN(t)) return '';
  return new Date(t - new Date(t).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
function renderNewYearStatus() {
  const el = document.getElementById('nyStatus');
  if (!el) return;
  const c = churchSite.newYear;
  let text = '未开启';
  if (c && c.enabled) {
    if (isNewYearActive()) text = '正在显示';
    else text = Date.now() < Date.parse(c.start) ? '已开启，还没到开启时间' : '已过关闭时间';
  }
  el.textContent = '当前状态：' + text;
}
function renderNewYearSettings() {
  const c = churchSite.newYear || {};
  // 默认建议：2026-12-31 00:00 到 2027-01-15 00:00（管理员本地时间），保存后才生效
  document.getElementById('nyEnabled').checked = !!c.enabled;
  document.getElementById('nyStart').value = toLocalInputValue(c.start) || '2026-12-31T00:00';
  document.getElementById('nyEnd').value = toLocalInputValue(c.end) || '2027-01-15T00:00';
  document.getElementById('loaderVerseToggle').checked = churchSite.loaderVerse !== false;
  renderNewYearStatus();
}
async function saveNewYearSettings() {
  const enabled = document.getElementById('nyEnabled').checked;
  const start = new Date(document.getElementById('nyStart').value);
  const end = new Date(document.getElementById('nyEnd').value);
  if (isNaN(start) || isNaN(end)) { showToast('请填写开启和关闭时间'); return; }
  if (end <= start) { showToast('关闭时间要晚于开启时间'); return; }
  try {
    await saveChurchSiteField({ newYear: { enabled, start: start.toISOString(), end: end.toISOString() } }, ['newYear']);
    applyNewYearBanner();
    renderNewYearStatus();
    showToast('✅ 新年贺卡设置已保存');
  } catch (e) {
    showToast('保存失败：' + (e?.message || '请重试'));
  }
}
async function setLoaderVerseEnabled(on) {
  try {
    await saveChurchSiteField({ loaderVerse: !!on }, ['loaderVerse']);
    applyLoaderVerseSetting();
    showToast(on ? '已开启加载经文' : '已关闭加载经文');
  } catch (e) {
    document.getElementById('loaderVerseToggle').checked = !on;
    showToast('操作失败：' + (e?.message || '请重试'));
  }
}

// ── 新年横幅的随机祝福经文（和合本）：每次打开页面换一节 ──
const NY_BLESSINGS = [
  ['愿耶和华赐福给你，保护你。', '民数记 6:24'],
  ['愿耶和华向你仰脸，赐你平安。', '民数记 6:26'],
  ['你以恩典为年岁的冠冕。', '诗篇 65:11'],
  ['你出你入，耶和华要保护你，从今时直到永远。', '诗篇 121:8'],
  ['我向你们所怀的意念是赐平安的意念。', '耶利米书 29:11'],
  ['每早晨，这都是新的；你的诚实极其广大！', '耶利米哀歌 3:23'],
  ['看哪，我要做一件新事。', '以赛亚书 43:19'],
  ['若有人在基督里，他就是新造的人。', '哥林多后书 5:17'],
];
(function () {
  const [text, ref] = NY_BLESSINGS[Math.floor(Math.random() * NY_BLESSINGS.length)];
  document.getElementById('nyVerse').textContent = text;
  document.getElementById('nyVerseRef').textContent = '— ' + ref;
})();

// ── 新年卡叠在日期卡上：停 3 秒向左滑开，向右滑可叫回来 ──
var nyStackTimer;          // 用 var：启动读取数据时就会用到，早于本段代码执行
function nyStackParts(){
  return [document.getElementById('nyStack'), document.getElementById('nyBanner'), document.getElementById('headerCard')];
}
function showNewYearOnTop(on){
  const [stack,banner]=nyStackParts();
  if(stack.classList.contains('gone')===!on) return;
  const before=getComputedStyle(banner);
  const from={transform:before.transform, zIndex:before.zIndex};
  banner.getAnimations().forEach(x=>x.cancel());
  stack.classList.toggle('gone', !on);
  banner.setAttribute('aria-label', on?'查看新年贺卡':'把新年贺卡翻到前面');
  if(matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const after=getComputedStyle(banner), to={transform:after.transform, zIndex:after.zIndex};
  const side='translateX(-92%) rotate(-7deg)';   // 先抽到左边，再插到后面（或前面）
  banner.animate([from,{transform:side,zIndex:from.zIndex,offset:.48},{transform:side,zIndex:to.zIndex,offset:.52},to],
    {duration:650, easing:'ease-in-out'});
}
function stopNewYearAuto(){ clearTimeout(nyStackTimer); nyStackTimer=null; }
// 等骨架屏收起、弹窗关掉以后才开始计时
function startNewYearAuto(){
  stopNewYearAuto();
  nyStackTimer=setTimeout(function tick(){
    const busy=document.body.classList.contains('app-loading') || document.getElementById('nyOverlay')?.hidden===false || document.hidden;
    if(busy){ nyStackTimer=setTimeout(()=>{ startNewYearAuto(); }, 500); return; }
    showNewYearOnTop(false);
  }, 3000);
}
function syncNewYearStack(){
  const [stack,banner,card]=nyStackParts();
  if(!stack||!banner||!card) return;
  const on=!banner.hidden;
  if(on===stack.classList.contains('on')) return;
  stack.classList.toggle('on', on);
  if(!on){ stopNewYearAuto(); stack.classList.remove('gone'); return; }
  banner.style.margin=getComputedStyle(card).margin;   // 和日期卡对齐
  showNewYearOnTop(true);
  startNewYearAuto();
}
(function(){
  const stack=document.getElementById('nyStack');
  if(!stack) return;
  let start=null;
  stack.addEventListener('touchstart', e=>{
    start=null;
    if(!stack.classList.contains('on')) return;
    if(e.touches.length!==1 || e.target.closest('.week-nav-wrap, .week-nav')) return;   // 日期排自己要左右滑
    start={x:e.touches[0].clientX, y:e.touches[0].clientY};
  }, {passive:true});
  stack.addEventListener('touchend', e=>{
    if(!start) return;
    const dx=e.changedTouches[0].clientX-start.x, dy=e.changedTouches[0].clientY-start.y;
    start=null;
    if(Math.abs(dx)<50 || Math.abs(dx)<Math.abs(dy)*1.5) return;
    stopNewYearAuto();                               // 自己滑过就不再自动切换
    showNewYearOnTop(dx>0);
  }, {passive:true});
  // 点后面露出的那条边：先翻到前面，不直接开弹窗
  stack.addEventListener('click', e=>{
    if(!stack.classList.contains('on') || !stack.classList.contains('gone') || !e.target.closest('#nyBanner')) return;
    e.stopPropagation(); e.preventDefault();
    stopNewYearAuto();
    showNewYearOnTop(true);
  }, true);
  syncNewYearStack();
})();

// ── 本月轮值：可单独替换某一周，后面照原顺序轮 ──
function renderRotationWeeks(type){
  const cfg = rotationConfig[type];
  const chips = document.getElementById(type+'Chips');
  if(!chips) return;
  let box = document.getElementById(type+'Weeks');
  if(!box){
    box = document.createElement('div'); box.id = type+'Weeks';
    box.style.cssText = 'margin-top:12px;display:flex;flex-direction:column;gap:6px';
    chips.parentElement.appendChild(box);
  }
  if(!cfg.base || !cfg.list.length){ box.innerHTML = ''; return; }
  const d = selectedSunday || new Date();
  box.innerHTML = `<div style="font-size:12px;color:#888">${d.getMonth()+1}月轮值（换人只改当周，之后照常轮）</div>` +
    getSundaysOfMonth(d.getFullYear(), d.getMonth()).map(day => {
      const key = toKey(day), auto = getRotationDefault(cfg, key), now = cfg.overrides?.[key];
      const names = [...new Set([...cfg.list, ...(now ? [now] : [])])].filter(n => n !== auto);
      const opt = (v, text) => `<option value="${escapeHtml(v)}"${v === (now || '') ? ' selected' : ''}>${escapeHtml(text)}</option>`;
      return `<label style="display:flex;align-items:center;gap:8px;font-size:13px;color:#555">
        <span style="width:56px">${day.getMonth()+1}/${day.getDate()}</span>
        <select onchange="setRotationOverride('${type}','${key}',this.value)" style="flex:1;padding:7px 10px;border-radius:10px;font-family:inherit;font-size:13px;background:${now ? '#FFF4E5' : '#fff'};border:1.5px solid ${now ? '#E8A33D' : 'rgba(0,0,0,.1)'}">
          ${opt('', auto + '（轮到）')}${names.map(n => opt(n, '换成 ' + n)).join('')}<option value="__other">其他人…</option>
        </select></label>`;
    }).join('');
}

async function setRotationOverride(type, key, value){
  const cfg = rotationConfig[type];
  if(value === '__other') value = (prompt('这一周换成谁？') || '').trim() || (cfg.overrides?.[key] || '');
  cfg.overrides = cfg.overrides || {};
  if(value && canonName(value) !== getRotationDefault(cfg, key)) cfg.overrides[key] = canonName(value);
  else delete cfg.overrides[key];
  renderRotationWeeks(type);
  render();
  if(!initSupabaseClient()) return;
  try { await syncRemoteField('rotation_config', rotationConfig); showToast('☁️ 轮值已同步到云端'); }
  catch(e){ console.error('同步轮值失败', e); showToast('已改动，但云端同步失败'); }
}
