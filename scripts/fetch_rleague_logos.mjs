const res = await fetch('https://rliga.join.hockey/participants/teams');
const html = await res.text();
console.log('Status:', res.status, 'len:', html.length);

// Find team logos and names
const teamImgs = [...html.matchAll(/<img[^>]+src=["'](https:\/\/st\.joinsport\.io\/team\/[^"']+)["'][^>]*>/gi)];
console.log('Team imgs found:', teamImgs.length);
for (const m of teamImgs.slice(0, 30)) {
  const alt = m[0].match(/alt=["']([^"']+)["']/i)?.[1] || '';
  console.log(`  "${alt}" -> ${m[1]}`);
}
const pageLinks = [...html.matchAll(/href=["']([^"']*participants\/teams[^"']*)["']/gi)].map(m => m[1]);
console.log('Pagination:', [...new Set(pageLinks)]);
