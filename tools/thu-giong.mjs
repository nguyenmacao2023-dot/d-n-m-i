// Thu sẵn các câu trong js/data/giong-san.js bằng giọng của Sen: (cd api/giong && npm ci && node _tai.mjs) rồi node tools/thu-giong.mjs
import { writeFileSync } from 'node:fs';
import { RECORDED } from '../js/data/giong-san.js';
import { load } from '../api/giong/_may.mjs';
import { toWords } from '../api/giong/_chu.mjs';

const { say } = await load();
for (const [text, name] of Object.entries(RECORDED)) writeFileSync(new URL(`../assets/giong/${name}.mp3`, import.meta.url), await say(toWords(text)));
