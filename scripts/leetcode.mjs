import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

import { createRequire } from 'node:module';
const sharp = createRequire(import.meta.url)('sharp');
const username = 'shubhamkumarhrt1';
const query = `query Profile($user: String!) {
  allQuestionsCount { difficulty count }
  matchedUser(username: $user) {
    submitStatsGlobal {
      acSubmissionNum { difficulty count }
      totalSubmissionNum { difficulty count }
    }
    userCalendar { submissionCalendar streak totalActiveDays }
    badges { displayName icon creationDate }
  }
}`;
const response = await fetch('https://leetcode.com/graphql/', {
  method: 'POST', signal: AbortSignal.timeout(30000),
  headers: { 'Content-Type': 'application/json', Referer: `https://leetcode.com/u/${username}/` },
  body: JSON.stringify({ query, variables: { user: username } })
});
assert(response.ok, 'LeetCode HTTP ' + response.status);
const { data, errors } = await response.json();
assert(!errors && data?.matchedUser, JSON.stringify(errors));
const { submitStatsGlobal: stats, userCalendar: calendar, badges } = data.matchedUser;
const count = (list, level) => list.find(row => row.difficulty === level).count;
const solved = level => count(stats.acSubmissionNum, level);
const total = level => count(data.allQuestionsCount, level);
const attempting = count(stats.totalSubmissionNum, 'All') - solved('All');
const days = JSON.parse(calendar.submissionCalendar);
const submissions = Object.values(days).reduce((sum, n) => sum + n, 0);
assert(solved('All') > 0 && attempting >= 0 && Number.isInteger(submissions));
assert(Object.keys(days).length === calendar.totalActiveDays);
badges.sort((a,b) => b.creationDate.localeCompare(a.creationDate));
console.log({ solved: solved('All'), attempting, submissions, days: calendar.totalActiveDays, streak: calendar.streak, badges: badges.length });

const escape = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
let svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1000" height="476" viewBox="0 0 1000 476" font-family="Arial, sans-serif">
<title>LeetCode activity for ${username}</title>\n`;
function box(x,y,w,h,r,fill) {
  svg += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>\n`;
}
const white = '#f5f5f5', muted = '#b5b5b8';
function text(x,y,value,size,color=white,anchor='start',weight=400) {
  svg += `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="${anchor}" font-weight="${weight}">${escape(value)}</text>\n`;
}
box(0,0,492,210,14,'#252525');
box(508,0,492,210,14,'#252525');
box(0,226,1000,250,14,'#252525');

const colors = ['#19c5ba','#ffb800','#ff5057'];
let angle = 135;
for (const [i, level] of ['Easy','Medium','Hard'].entries()) {
  const span = 258 * total(level) / total('All');
  for (const fraction of [1, solved(level)/total(level)]) {
    const length = span * fraction;
    svg += `<circle cx="168" cy="116" r="88" fill="none" stroke="${colors[i]}" stroke-width="6" opacity="${fraction===1 ? .22 : 1}" stroke-dasharray="${length * Math.PI * 88 / 180} 554" transform="rotate(${angle} 168 116)"/>\n`;
  }
  angle += span + 6;
  box(322,15+i*62,148,55,8,'#333');
  text(396,37+i*62,level,16,colors[i],'middle',600);
  text(396,59+i*62,solved(level)+' / '+total(level),17,white,'middle',600);
}
text(168,104,solved('All'),40,white,'middle',700);
text(168,130,'of '+total('All')+' solved',17,white,'middle');
text(168,183,attempting+' attempting',16,muted,'middle');

text(532,34,'Badges',18,muted);
text(532,73,badges.length,32);
for (const [i,badge] of badges.slice(0,4).entries()) {
  const url = new URL(badge.icon,'https://leetcode.com');
  assert(url.protocol === 'https:' && ['leetcode.com','assets.leetcode.com'].includes(url.hostname));
  const res = await fetch(url,{signal:AbortSignal.timeout(20000),redirect:'error'});
  assert(res.ok && res.headers.get('content-type').startsWith('image/png'));
  const icon = await sharp(Buffer.from(await res.arrayBuffer())).resize(168,168,{fit:'contain',background:'#00000000'}).png().toBuffer();
  const image = icon.toString('base64');
  svg += `<image x="${607+i*92}" y="36" width="84" height="84" xlink:href="data:image/png;base64,${image}"><title>${escape(badge.displayName)}</title></image>\n`;
}
text(532,151,'Most recent badge',16,muted);
text(532,181,badges[0]?.displayName ?? 'No badges yet',21,white,'start',600);
text(24,266,submissions+' submissions in the past year',23,white,'start',600);
text(24,300,'Active days   '+calendar.totalActiveDays+'       /       Longest streak   '+calendar.streak+' days',17,muted);

// LeetCode keys are UTC midnight timestamps in seconds.
const now = new Date();
const end = Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()) / 1000;
const start = end - 364*86400;
const offset = new Date(start*1000).getUTCDay();
const greens = ['#393939','#105c2d','#148635','#27b54e','#82df92'];
let lastLabel = -100;
for (let i=0; i<365; i++) {
  const day = start+i*86400, date = new Date(day*1000);
  const x = 24+18*Math.floor((offset+i)/7);
  const n = days[day] || 0;
  box(x,322+17*((offset+i)%7),14,14,3,greens[n>=6?4:n>=3?3:n>=2?2:n?1:0]);
  if (date.getUTCDate()===1 && x-lastLabel>45 && x<965) {
    text(x,462,date.toLocaleString('en-US',{month:'short',timeZone:'UTC'}),15,muted);
    lastLabel=x;
  }
}
assert(!svg.replace(/base64,[A-Za-z0-9+/=]+/g, '').includes('NaN'));
await writeFile('assets/leetcode.svg', svg+'</svg>\n');
