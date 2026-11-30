export const CATEGORIES = {
  diary: '日記', books: '読書日記', thoughts: 'つぶやき', tanka: '短歌',
};

export function categoryKey(value) {
  const label = value.trim().normalize('NFC');
  return Object.entries(CATEGORIES).find(([,name]) => name === label)?.[0] ?? label;
}

export function categoryLabel(value) {
  return Object.hasOwn(CATEGORIES,value) ? CATEGORIES[value] : value;
}

export function availableCategories(posts) {
  const keys = [...new Set(posts.map(post => categoryKey(post.category)))];
  return [...Object.entries(CATEGORIES), ...keys.filter(key => !Object.hasOwn(CATEGORIES,key))
    .sort((a,b) => a.localeCompare(b,'ja')).map(key => [key,key])];
}

export function filterPosts(posts,{category=null,tags=[],month='',query='',sort='newest'}={}) {
  const keywords=query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return posts.filter(post => (category === null || post.category === category)
    && [...tags].every(tag => post.tags.includes(tag)) && (!month || post.date.startsWith(month))
    && keywords.every(word => [post.title,post.body,...post.tags,categoryLabel(post.category)].join(' ').toLocaleLowerCase().includes(word)))
    .sort((a,b) => (sort==='oldest'?1:-1)*a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

export function isPhoto(photo) {
  if (!photo || typeof photo.src !== 'string'
    || (photo.slot !== undefined && (!Number.isInteger(photo.slot) || photo.slot < 1 || photo.slot > 6))
    || (photo.caption !== undefined && (typeof photo.caption !== 'string' || photo.caption.length > 300))
    || (photo.alt !== undefined && (typeof photo.alt !== 'string' || photo.alt.length > 300))) return false;
  if (/^(?:\.\/)?images\/[a-zA-Z0-9_-]+\.(?:jpe?g|png|webp)$/.test(photo.src)) return true;
  if (photo.src.length > 1_100_000 || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(photo.src)) return false;
  try {
    const [header, encoded] = photo.src.split(',');
    const bytes = atob(encoded);
    if (header.includes('jpeg')) return bytes.startsWith('\xff\xd8\xff');
    if (header.includes('png')) return bytes.startsWith('\x89PNG\r\n\x1a\n');
    return bytes.startsWith('RIFF') && bytes.slice(8,12) === 'WEBP';
  } catch { return false; }
}

export function isPost(post) {
  return post && typeof post.id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(post.id)
    && typeof post.category === 'string' && post.category.trim().length > 0 && post.category.length <= 40
    && !/[\u0000-\u001f\u007f]/.test(post.category)
    && typeof post.title === 'string' && post.title.trim().length > 0 && post.title.length <= 100
    && typeof post.body === 'string' && post.body.trim().length > 0 && post.body.length <= 30000
    && typeof post.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(post.date)
    && !Number.isNaN(Date.parse(post.date)) && new Date(post.date).toISOString().slice(0, 10) === post.date
    && Array.isArray(post.tags) && post.tags.length <= 30
    && post.tags.every(tag => typeof tag === 'string' && tag.trim().length > 0 && tag.length <= 50)
    && (post.photos === undefined || (Array.isArray(post.photos) && post.photos.length <= 6 && post.photos.every(isPhoto)
      && (post.photos.every(photo => photo.slot === undefined)
        || (post.photos.every(photo => photo.slot !== undefined) && new Set(post.photos.map(photo => photo.slot)).size === post.photos.length))));
}

export function validatePosts(posts) {
  if (!Array.isArray(posts) || posts.length > 2000 || !posts.every(isPost)
      || new Set(posts.map(post => post.id)).size !== posts.length) {
    throw new Error('記事データの形式が正しくありません。日付・本文・タグ・ID・写真を確認してください。');
  }
  return posts.map(({id, category, title, body, date, tags, photos}) => ({id, category:categoryKey(category), title, body, date, tags: [...new Set(tags)], ...(photos ? {photos: photos.map(({src,alt,caption,slot}) => ({src,alt:alt || '',caption:caption ?? alt ?? '',...(slot !== undefined ? {slot} : {})}))} : {})}));
}

export const photoMarker = slot => `［写真${slot}］`;

// Old articles keep their photos before the text. Positioned photos follow the markers.
export function articleBlocks(post) {
  const photos = post.photos || [];
  if (photos.every(photo => photo.slot === undefined)) {
    return [...photos.map(photo => ({type:'photo',photo})), {type:'text',text:post.body}];
  }
  const blocks = [], bySlot = new Map(photos.map(photo => [photo.slot,photo]));
  let cursor = 0;
  for (const match of post.body.matchAll(/［写真([1-6])］/g)) {
    const photo = bySlot.get(Number(match[1]));
    if (!photo) continue;
    if (match.index > cursor) blocks.push({type:'text',text:post.body.slice(cursor,match.index)});
    blocks.push({type:'photo',photo});
    cursor = match.index + match[0].length;
  }
  if (cursor < post.body.length) blocks.push({type:'text',text:post.body.slice(cursor)});
  return blocks.filter(block => block.type === 'photo' || block.text.trim());
}

export function removePhoto(body, slot, position = body.length) {
  const marker = photoMarker(slot);
  const cursor = Math.max(0,Math.min(body.length,position));
  let adjusted = cursor, cleaned = '', offset = 0, index;
  while ((index = body.indexOf(marker,offset)) !== -1) {
    let start = index, end = index + marker.length;
    const blankBefore = body.slice(Math.max(0,index-2),index) === '\n\n';
    const blankAfter = body.slice(end,end+2) === '\n\n';
    if (blankAfter && (blankBefore || index === 0)) end += 2;
    else if (blankBefore && end === body.length) start = Math.max(offset,index-2);
    cleaned += body.slice(offset,start);
    if (start < cursor) adjusted -= Math.min(end-start,cursor-start);
    offset = end;
  }
  cleaned += body.slice(offset);
  return {body:cleaned,caret:adjusted};
}

export function positionPhoto(body, slot, position) {
  const marker = photoMarker(slot);
  const {body:cleaned,caret:adjusted} = removePhoto(body,slot,position);
  const before = cleaned.slice(0,adjusted), after = cleaned.slice(adjusted);
  const leading = before && !before.endsWith('\n\n') ? (before.endsWith('\n') ? '\n' : '\n\n') : '';
  const trailing = after && !after.startsWith('\n\n') ? (after.startsWith('\n') ? '\n' : '\n\n') : '';
  const insertion = leading + marker + trailing;
  return {body:before + insertion + after,caret:before.length + insertion.length};
}
