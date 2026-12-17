// Package a built Padcall for release:
//   npm run build && npm run package
// Writes release/padcall-v<version>.tar.gz (the field server, runnable with
// only Node.js), release/padcall-cardmaker-v<version>.tar.gz (the static card
// maker) and release/SHA256SUMS.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const version = pkg.version;
const build = process.env.PADCALL_BUILD_NUMBER ?? 'dev';
const commit = (process.env.GITHUB_SHA ?? execFileSync('git', ['rev-parse', 'HEAD']).toString()).trim();

for (const required of ['build/handler.js', 'dist/cardmaker/index.html']) {
	if (!existsSync(required)) {
		console.error(`Missing ${required}. Run "npm run build" first.`);
		process.exit(1);
	}
}

const out = 'release';
const name = `padcall-v${version}`;
const stage = join(out, name);
rmSync(out, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });

cpSync('build', join(stage, 'build'), { recursive: true });
cpSync('deploy', join(stage, 'deploy'), { recursive: true });
for (const file of ['server.js', 'LICENSE', 'README.md', 'CHANGELOG.md']) cpSync(file, join(stage, file));

writeFileSync(
	join(stage, 'package.json'),
	JSON.stringify(
		{
			name: 'padcall',
			version,
			description: pkg.description,
			license: pkg.license,
			private: true,
			type: 'module',
			engines: pkg.engines,
			scripts: { start: 'node server.js' }
		},
		null,
		'\t'
	) + '\n'
);
writeFileSync(
	join(stage, 'BUILD_INFO.json'),
	JSON.stringify({ name: 'padcall', version, build, commit, builtAt: new Date().toISOString() }, null, '\t') + '\n'
);

const serverTar = `${name}.tar.gz`;
const makerTar = `padcall-cardmaker-v${version}.tar.gz`;
execFileSync('tar', ['-czf', join(out, serverTar), '-C', out, name]);
execFileSync('tar', ['-czf', join(out, makerTar), '-C', 'dist', 'cardmaker']);
rmSync(stage, { recursive: true, force: true });

const sums = [serverTar, makerTar]
	.map(
		(f) =>
			`${createHash('sha256')
				.update(readFileSync(join(out, f)))
				.digest('hex')}  ${f}`
	)
	.join('\n');
writeFileSync(join(out, 'SHA256SUMS'), sums + '\n');
console.log(sums);
