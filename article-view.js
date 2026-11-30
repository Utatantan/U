import { articleBlocks } from './content.js';
export const escapeHTML = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export function renderArticle(post, preview = false, imageBase = '') {
  return articleBlocks(post).map(block => {
    if (block.type === 'text') {
      const text = block.text.trim();
      const excerpt = preview && post.category !== 'tanka' ? text.split(/\n\s*\n/)[0] : text;
      return preview ? `<p class="excerpt">${escapeHTML(excerpt)}</p>` : `<div class="body-text">${escapeHTML(text)}</div>`;
    }
    const photo = block.photo;
    const caption = photo.caption ?? photo.alt ?? '';
    const img = `<img src="${escapeHTML(photo.src.startsWith('data:') ? photo.src : imageBase + photo.src)}" alt="${escapeHTML(photo.alt || caption || `${post.title}の写真`)}" ${preview ? 'loading="lazy"' : ''} decoding="async">`;
    const captionHTML = caption ? `<figcaption class="photo-caption">${escapeHTML(caption)}</figcaption>` : '';
    return preview
      ? `<figure class="post-figure"><a class="post-photo" href="#post/${encodeURIComponent(post.id)}" aria-label="${escapeHTML(post.title)}の写真と記事を見る">${img}</a>${captionHTML}</figure>`
      : `<figure>${img}${captionHTML}</figure>`;
  }).join('');
}

