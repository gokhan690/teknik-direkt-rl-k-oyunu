// Oyun paketini Git dışı klasöre JSON olarak döker (eşleştirme ve reyting girdisi). Windows uyumlu (ortam değişkeni burada kurulur).
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { veriKlasoru } from './ortak.mjs';

const hedef = join(veriKlasoru(), 'oyun-paketi.json');
const r = spawnSync('npx', ['vitest', 'run', 'tests/apifootball/paketDok.test.ts'], { stdio: 'inherit', shell: true, env: { ...process.env, API_PAKET_DOK: hedef } });
if (r.status === 0) console.log(`Oyun paketi dökümü: ${hedef}`);
process.exit(r.status ?? 1);
