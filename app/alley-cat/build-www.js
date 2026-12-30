// 웹 게임을 앱 안에 통째로 담는다: 인터넷 없이 켜지고, 바깥 주소는 하나도 부르지 않는다
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '../..'), G = path.join(R, 'games/alley-cat-3d'), W = path.join(__dirname, 'www');
fs.rmSync(W, { recursive: true, force: true }); fs.mkdirSync(W);
const put = (from, to = path.basename(from)) => fs.copyFileSync(path.join(R, from), path.join(W, to));
for (const f of fs.readdirSync(G)) if (f.endsWith('.js') && f !== 'main.js') put('games/alley-cat-3d/' + f);
for (const f of ['games/alley-cat/art.js', 'kua-3d/three.min.js', 'assets/fonts/Galmuri11.woff2', 'assets/fonts/Galmuri11-Bold.woff2', 'assets/fonts/LICENSE-OFL.md', 'assets/sounds/cat-meow.mp3', 'assets/sounds/cat-purr.mp3']) put(f);
fs.writeFileSync(path.join(W, 'main.js'), fs.readFileSync(path.join(G, 'main.js'), 'utf8').replaceAll('../../assets/sounds/', ''));
let h = fs.readFileSync(path.join(G, 'index.html'), 'utf8').replaceAll('../../assets/fonts/', '').replace('../../kua-3d/', '').replace('../alley-cat/', '').replace(/<link rel="icon".*\n/, '').replace(/<a href="..\/..\/shelter[^<]*<\/a>/, '<a href="privacy.html">개인정보</a>');
fs.writeFileSync(path.join(W, 'index.html'), h);
fs.writeFileSync(path.join(W, 'privacy.html'), fs.readFileSync(path.join(G, 'privacy.html'), 'utf8').replaceAll('../../assets/fonts/', '').replace(/<link rel="icon".*\n/, ''));
const bad = fs.readdirSync(W).filter(f => /\.(html|js)$/.test(f)).filter(f => /\.\.\//.test(fs.readFileSync(path.join(W, f), 'utf8').replace(/base64,[^'"]+/g, '')) && f !== 'three.min.js');
if (bad.length) { console.error('앱 밖을 가리키는 파일:', bad); process.exit(1); }
console.log('www 준비 끝:', fs.readdirSync(W).length + '개 파일');
