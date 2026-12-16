import { spawnSync } from 'node:child_process';
import { Buffer } from 'node:buffer';
import { strict as assert } from 'node:assert';

const secretRules = [
  ['GitHub token', /(?:gh[pousr]_[A-Za-z0-9]{25,}|github_pat_[A-Za-z0-9_]{30,})/],
  ['Supabase secret key', /sb_secret_[A-Za-z0-9_-]{15,}/],
  ['OpenAI-like API key', /sk-(?:proj-)?[A-Za-z0-9_-]{24,}/],
  ['AWS access key', /(?:AKIA|ASIA)[A-Z0-9]{16}/],
  ['Private key', /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/],
  ['Slack token', /xox[baprs]-[A-Za-z0-9-]{15,}/],
  ['Private resource link (review required)', /https?:\/\/(?:docs\.google\.com\/(?:document|spreadsheets|presentation|forms)\/(?:u\/\d+\/)?d\/|drive\.google\.com\/(?:file\/d\/|drive\/(?:u\/\d+\/)?folders\/)|(?:www\.)?notion\.so\/|app\.notion\.com\/p\/|chatgpt\.com\/(?:c|share)\/)[^\s"'<>]+/i],
];
const deniedDir = /(?:^|\/)(?:private-data|personal-data|production-exports|database-backups|local-backups)(?:\/|$)/i;
const deniedFile = /(?:^|\/)(?:credentials\.json|service-account[^/]*\.json)$|\.(?:pem|key|p12|pfx|sqlite3?|db|dump|log)$/i;
function pathFinding(path) {
  const base = path.split('/').at(-1);
  if (/^\.env(?:\.|$)/i.test(base) && !['.env.example', '.env.template'].includes(base)) return 'Local environment file';
  if (deniedDir.test(path) || deniedFile.test(path)) return 'Private data or credential file';
  return null;
}
function textFindings(text) {
  const results = secretRules.filter(([, regex]) => regex.test(text)).map(([name]) => name);
  for (const match of text.matchAll(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g)) {
    try {
      const payload = JSON.parse(Buffer.from(match[0].split('.')[1], 'base64url').toString('utf8'));
      if (payload.role === 'service_role') { results.push('Privileged JWT'); break; }
    } catch { /* Not a decodable token. */ }
  }
  return [...new Set(results)];
}
function git(args) {
  const result = spawnSync('git', args, { maxBuffer: 32 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error('Git inspection failed: ' + args[0]);
  return result.stdout;
}
function selfTest() {
  assert.equal(pathFinding('src/.env.local'), 'Local environment file');
  assert.equal(pathFinding('.env.example'), null);
  assert.ok(pathFinding('database-backups/sample.csv'));
  assert.ok(pathFinding('some/service-account-test.json'));
  assert.equal(pathFinding('src/app.ts'), null);
  assert.ok(textFindings('github_' + 'pat_' + 'X'.repeat(40)).includes('GitHub token'));
  assert.ok(textFindings('sb_' + 'secret_' + 'X'.repeat(20)).includes('Supabase secret key'));
  assert.ok(textFindings('https://' + 'drive.google.com/file/d/' + 'EXAMPLE').length);
  const jwt = Buffer.from(JSON.stringify({role:'service_role'})).toString('base64url');
  assert.ok(textFindings('eyJhbGciOiJub25lIn0.' + jwt + '.fake').includes('Privileged JWT'));
  assert.deepEqual(textFindings('SUPABASE_PUBLISHABLE_KEY=example'), []);
  console.log('Privacy scanner self-test passed.');
}
const mode = process.argv[2] || '--all';
if (mode === '--self-test') {
  selfTest();
} else {
  try {
    if (!['--all', '--staged'].includes(mode)) throw new Error('Use --all, --staged or --self-test.');
    const paths = [...new Set(git(mode === '--staged'
      ? ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z']
      : ['ls-files', '-z']).toString('utf8').split('\0').filter(Boolean))];
    let findings = 0, binaries = 0, scanned = 0;
    for (const path of paths) {
      const label = pathFinding(path);
      // Do not print file names or matching values; filenames may themselves be sensitive.
      if (label) { console.error('File #' + (scanned + 1) + ': ' + label); findings++; scanned++; continue; }
      const bytes = git(['show', ':' + path]);
      scanned++;
      if (bytes.includes(0)) { binaries++; continue; }
      for (const reason of textFindings(bytes.toString('utf8'))) {
        console.error('File #' + scanned + ': ' + reason);
        findings++;
      }
    }
    console.log('Scanned ' + scanned + ' index files; ' + binaries + ' binary files require separate review; ' + findings + ' findings.');
    if (findings) process.exitCode = 1;
  } catch {
    console.error('Privacy scan could not complete. Do not publish until inspection succeeds.');
    process.exitCode = 2;
  }
}
