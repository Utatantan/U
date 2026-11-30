import { availableCategories, categoryLabel, filterPosts, validatePosts } from './content.js';
import { renderArticle, escapeHTML as escape } from './article-view.js';

const $ = selector => document.querySelector(selector);
let posts = [];
let category = null, selectedTags = new Set(), month = '', query = '', limit = 5;
let toastTimer;
let loaded = false;

function closeTools() { if ($('#tools-dialog').open) $('#tools-dialog').close(); }

function notify(message) {
  clearTimeout(toastTimer);
  $('#toast').textContent = message;
  $('#toast').hidden = false;
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 4500);
}

function tagButton(value, selected = false) {
  return `<button class="tag${selected ? ' selected' : ''}" data-tag="${escape(value)}" aria-pressed="${selected}">${escape(value)}</button>`;
}

function renderNavigation() {
  $('#categories').innerHTML = `<button class="category-button${category===null?' selected':''}" data-all-categories aria-pressed="${category===null}"><span>すべての記事</span><span class="count">${posts.length}</span></button>` + availableCategories(posts).map(([key, label]) => `<button class="category-button${category === key ? ' selected' : ''}" data-category="${escape(key)}" aria-pressed="${category === key}"><span>${escape(label)}</span><span class="count">${posts.filter(post => post.category === key).length}</span></button>`).join('');
  const tags = new Map();
  for (const post of posts) for (const value of post.tags) tags.set(value, (tags.get(value) || 0) + 1);
  const sortedTags = [...tags.keys()].sort((a,b) => tags.get(b) - tags.get(a) || a.localeCompare(b, 'ja'));
  $('#tags').innerHTML = sortedTags.map(value => tagButton(value, selectedTags.has(value))).join('') || '<span class="field-hint">タグはまだありません</span>';
  const months = new Map();
  posts.forEach(post => { const value = post.date.slice(0,7); months.set(value, (months.get(value) || 0) + 1); });
  $('#archives').innerHTML = [...months.keys()].sort().reverse().map(value => `<button class="archive-button${month === value ? ' selected' : ''}" data-month="${value}" aria-pressed="${month === value}">${Number(value.slice(0,4))}年${Number(value.slice(5))}月<span>${months.get(value)}</span></button>`).join('');
}

function render() {
  const focusedTag = document.activeElement?.dataset.tag;
  const focusedCategory = document.activeElement?.dataset.category;
  renderNavigation();
  const filtered = filterPosts(posts,{category,tags:selectedTags,month,query,sort:$('#sort').value});
  const labels = [category === null ? 'すべての記事' : categoryLabel(category)];
  labels.push(...[...selectedTags].map(tag=>`#${tag}`));
  if (month) labels.push(`${month.slice(0,4)}年${Number(month.slice(5))}月`);
  if (query) labels.push('検索結果');
  $('#list-title').textContent = labels.join(' · ');
  $('#result-count').textContent = `${filtered.length} 記事`;
  $('#menu-result').textContent = `${filtered.length}件の記事`;
  $('#list-context').hidden = category === null && !selectedTags.size && !month && !query;
  $('#clear-filters').hidden = category === null && !selectedTags.size && !month && !query;
  $('#post-list').innerHTML = filtered.length ? filtered.slice(0,limit).map(post => {
    const href = `#post/${encodeURIComponent(post.id)}`;
    return `<article class="post-card${post.category==='tanka'?' tanka':''}"><div class="post-meta"><time datetime="${post.date}">${post.date.replaceAll('-','.')}</time></div><h3><a class="post-link" href="${href}">${escape(post.title)}</a></h3><div class="post-content">${renderArticle(post,true)}</div></article>`;
  }).join('') : '<div class="empty-state"><h3>まだ、ここにはことばがありません。</h3><p>ほかのタグやことばで探してみてください。</p><button id="empty-reset">すべての記事を見る</button></div>';
  const oldMore = $('#load-more');
  if (oldMore) oldMore.remove();
  if (filtered.length > limit) {
    const button = document.createElement('button');
    button.id = 'load-more'; button.className = 'secondary load-more';
    button.textContent = 'もう少し読む';
    button.addEventListener('click', () => { limit += 5; render(); });
    $('#post-list').after(button);
  }
  $('#end-note').hidden = !filtered.length || filtered.length > limit;
  if ($('#tools-dialog').open) {
    if (focusedTag!==undefined) [...$('#tags').querySelectorAll('[data-tag]')].find(button=>button.dataset.tag===focusedTag)?.focus({preventScroll:true});
    else if (focusedCategory!==undefined) [...$('#categories').querySelectorAll('[data-category]')].find(button=>button.dataset.category===focusedCategory)?.focus({preventScroll:true});
  }
}

function clearFilters() {
  category = null; selectedTags.clear(); month = ''; query = ''; limit = 5;
  $('#search').value = '';
  render();
}

function showReader(id) {
  const post = posts.find(item => item.id === id);
  if (!post) { notify('この記事は見つかりませんでした。'); return; }
  closeTools();
  $('#reader-content').innerHTML = `<div class="post-meta"><time datetime="${post.date}">${post.date.replaceAll('-','.')}</time></div><h2 class="reader-title" id="reader-title">${escape(post.title)}</h2><div class="reader-body${post.category==='tanka'?' tanka':''}">${renderArticle(post)}</div><details class="reader-info"><summary>記事の情報</summary><span class="category-label">${escape(categoryLabel(post.category))}</span><div class="post-tags">${post.tags.map(value => tagButton(value,selectedTags.has(value))).join('')}</div></details><div class="reader-actions"><button id="copy-link">リンクをコピー</button></div>`;
  if (!$('#reader-dialog').open) $('#reader-dialog').showModal();
  $('#reader-dialog').scrollTop = 0;
}

function handleHash() {
  if (!loaded) return;
  if (location.hash.startsWith('#post/')) {
    try { showReader(decodeURIComponent(location.hash.slice(6))); }
    catch { notify('記事のURLが正しくありません。'); }
  } else if ($('#reader-dialog').open) $('#reader-dialog').close();
}

document.addEventListener('click', async event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.hasAttribute('data-close')) { button.closest('dialog').close(); return; }
  if (button.hasAttribute('data-all-categories')) { category = null; limit = 5; render(); }
  if (button.hasAttribute('data-category')) { category = button.dataset.category; limit = 5; render(); }
  if (button.hasAttribute('data-tag')) {
    const value=button.dataset.tag;
    if(selectedTags.has(value))selectedTags.delete(value);else selectedTags.add(value);
    limit = 5;
    if ($('#reader-dialog').open) $('#reader-dialog').close();
    render();
    if (window.innerWidth <= 760) $('#list-title').scrollIntoView({block:'start'});
  }
  if (button.hasAttribute('data-month')) { month = month === button.dataset.month ? '' : button.dataset.month; limit = 5; render(); }
  if (button.id === 'empty-reset') clearFilters();
  if (button.id === 'copy-link') {
    try { await navigator.clipboard.writeText(location.href); notify('記事のリンクをコピーしました。'); }
    catch { notify('コピーできませんでした。アドレス欄からURLをコピーしてください。'); }
  }
});

$('#search').addEventListener('input', event => { query = event.target.value.trim(); limit = 5; render(); });
$('#sort').addEventListener('change', () => { limit = 5; render(); });
$('#clear-filters').addEventListener('click', clearFilters);
$('#home-button').addEventListener('click', () => { clearFilters(); closeTools(); history.replaceState(null,'',location.pathname + location.search); window.scrollTo({top:0}); });
$('.brand').addEventListener('click', () => { if (loaded) clearFilters(); });
$('#about-button').addEventListener('click', () => { closeTools(); $('#about-dialog').showModal(); });
$('#menu-button').addEventListener('click', () => $('#tools-dialog').showModal());
$('#reset-view').addEventListener('click', clearFilters);
window.addEventListener('hashchange', handleHash);
$('#reader-dialog').addEventListener('close', () => {
  if (location.hash.startsWith('#post/')) history.replaceState(null,'',location.pathname + location.search);
});
document.querySelectorAll('dialog').forEach(dialog => dialog.addEventListener('click', event => {
  const rect = dialog.getBoundingClientRect();
  if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close();
}));

async function load() {
  try {
    const response = await fetch(new URL('./posts/index.json', import.meta.url), { cache: 'no-cache' });
    if (!response.ok) throw new Error('index');
    const paths = await response.json();
    if (!Array.isArray(paths) || paths.some(path => !/^[a-zA-Z0-9_-]+\.json$/.test(path))) throw new Error('index');
    posts = validatePosts(await Promise.all(paths.map(async path => {
      const result = await fetch(new URL(`./posts/${path}`, import.meta.url), { cache: 'no-cache' });
      if (!result.ok) throw new Error(path);
      return result.json();
    })));
    loaded = true; render(); handleHash();
  } catch {
    $('#post-list').innerHTML = '<div class="empty-state"><h3>ノートを開けませんでした。</h3><p>ローカルサーバーまたはGitHub Pagesで開き、再読み込みしてください。</p><button id="retry-load">もう一度読み込む</button></div>';
    $('#retry-load').addEventListener('click', load);
    $('#end-note').hidden = true;
  }
}

$('#copyright-year').textContent = new Date().getFullYear();
load();
