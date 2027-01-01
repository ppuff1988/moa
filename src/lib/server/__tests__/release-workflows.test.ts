import {
	chmodSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

function readWorkflow(name: string): string {
	const path = resolve(process.cwd(), '.github/workflows', name);
	return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

function runDevcontainerCheck(nodeVersion: string, engineRange: string): string {
	const tempDir = mkdtempSync(join(tmpdir(), 'moa-devcontainer-check-'));
	const binDir = join(tempDir, 'bin');
	const nodeCommand = `#!/bin/sh
case "$1" in
	--version) printf '%s\\n' "$MOCK_NODE_VERSION" ;;
	-p) printf '%s\\n' "$MOCK_NODE_ENGINE" ;;
esac
`;
	const commands: Record<string, string> = {
		node: nodeCommand,
		npm: '#!/bin/sh\nprintf "12.0.1\\n"\n',
		git: '#!/bin/sh\nprintf "git version 2.50.0\\n"\n',
		psql: '#!/bin/sh\nprintf "psql 16.0\\n"\n',
		docker: '#!/bin/sh\nprintf "Docker version 28.0.0\\n"\n',
		zsh: '#!/bin/sh\nprintf "zsh 5.9\\n"\n'
	};

	try {
		mkdirSync(binDir, { recursive: true });
		for (const [name, command] of Object.entries(commands)) {
			const path = join(binDir, name);
			writeFileSync(path, command, 'utf8');
			chmodSync(path, 0o755);
		}

		const scriptPath = resolve(process.cwd(), '.devcontainer/check-environment.sh');
		const script = readFileSync(scriptPath, 'utf8');
		const systemCheckEnd = script.indexOf('# 2. 檢查 Node.js 套件');
		expect(systemCheckEnd).toBeGreaterThan(0);
		const result = spawnSync('bash', ['-c', script.slice(0, systemCheckEnd)], {
			cwd: tempDir,
			env: {
				...process.env,
				MOCK_NODE_VERSION: nodeVersion,
				MOCK_NODE_ENGINE: engineRange,
				PATH: `${binDir}:${process.env.PATH ?? ''}`
			},
			encoding: 'utf8'
		});

		if (result.error) throw result.error;
		expect(result.status, `${result.stdout}\n${result.stderr}`).toBe(0);
		return `${result.stdout}\n${result.stderr}`;
	} finally {
		rmSync(tempDir, { recursive: true, force: true });
	}
}

describe('devcontainer Node.js engine validation', () => {
	const engineRange = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8'))
		.engines.node as string;

	it.each([
		['v24.23.0', false],
		['v24.24.0', true],
		['v24.25.0', true],
		['v25.0.0', false],
		['v24.24.0-rc.1', false],
		['v24.25.0-rc.1', false]
	])('reports whether %s satisfies the package engine range', (nodeVersion, satisfies) => {
		const output = runDevcontainerCheck(nodeVersion, engineRange);
		const expected = satisfies
			? `版本符合 (${engineRange})`
			: `警告: Node.js ${nodeVersion} 不符合 ${engineRange}`;

		expect(output).toContain(expected);
	});
});

/** 在暫存的 git repository 執行 next-version.sh；第一個 commit 會標上 tag。 */
function nextVersion(bump: string, commits: string[], tags = ['v1.7.0']) {
	const cwd = mkdtempSync(join(tmpdir(), 'moa-next-version-'));
	const run = (command: string, args: string[]) => {
		const result = spawnSync(command, args, {
			cwd,
			encoding: 'utf8',
			env: {
				PATH: process.env.PATH,
				HOME: cwd,
				GIT_CONFIG_NOSYSTEM: '1',
				GIT_AUTHOR_NAME: 'test',
				GIT_AUTHOR_EMAIL: 'test@example.com',
				GIT_COMMITTER_NAME: 'test',
				GIT_COMMITTER_EMAIL: 'test@example.com'
			}
		});
		if (result.error) throw result.error;
		return result;
	};
	const git = (...args: string[]) => {
		const result = run('git', args);
		expect(result.status, result.stderr).toBe(0);
	};

	try {
		git('init', '-q');
		git('commit', '-q', '--allow-empty', '-m', 'feat!: released already');
		for (const tag of tags) git('tag', tag);
		for (const message of commits) git('commit', '-q', '--allow-empty', '-m', message);
		const { status, stdout, stderr } = run('bash', [
			resolve(process.cwd(), '.github/scripts/next-version.sh'),
			bump
		]);
		return { status, version: stdout.trim(), stderr };
	} finally {
		rmSync(cwd, { recursive: true, force: true });
	}
}

describe('next release version', () => {
	it.each([
		['auto', ['fix: a', 'docs: feat: not a feature'], '1.7.1'],
		['auto', ['fix: a', 'feat(room): b', 'chore: c'], '1.8.0'],
		['auto', ['feat: a', 'fix(api)!: b'], '2.0.0'],
		['auto', ['fix: a\n\nBREAKING CHANGE: b'], '2.0.0'],
		['auto', ['fix: a\n\nfeat: mentioned in the body'], '1.7.1'],
		['patch', ['feat: a'], '1.7.1'],
		['minor', ['fix: a'], '1.8.0'],
		['major', ['fix: a'], '2.0.0']
	])('%s with %j becomes %s', (bump, commits, expected) => {
		expect(nextVersion(bump, commits)).toMatchObject({ status: 0, version: expected });
	});

	it('continues from the highest release tag and ignores other tags', () => {
		const tags = ['v1.9.0', 'v1.10.0', 'v2.0.0-rc.1', 'nightly'];
		expect(nextVersion('patch', ['fix: a'], tags).version).toBe('1.10.1');
	});

	it('refuses to release when nothing changed or the input is invalid', () => {
		for (const result of [
			nextVersion('minor', []),
			nextVersion('patch', ['fix: a'], []),
			nextVersion('1.8.0', ['fix: a'])
		]) {
			expect(result.status).not.toBe(0);
			expect(result.version).toBe('');
			expect(result.stderr).toContain('::error::');
		}
	});
});

describe('release workflow contracts', () => {
	it('does not execute notification actions from mutable branches', () => {
		for (const workflow of ['ci-test.yml', 'release.yml', 'cd.yml'].map(readWorkflow)) {
			expect(workflow).toContain('appleboy/telegram-action@');
			expect(workflow).not.toMatch(/appleboy\/telegram-action@(?![0-9a-f]{40}\b)/);
		}
	});

	it('lets GitHub merge owner pull requests only after the required checks', () => {
		const workflow = readWorkflow('auto-merge.yml');

		expect(workflow).toContain('--auto --squash');
		expect(workflow).toContain('head.repo.full_name == github.repository');
		expect(workflow).toContain('user.login == github.repository_owner');
		expect(workflow).toContain('!github.event.pull_request.draft');
		// 這個 workflow 持有 PAT，不可取得或執行 PR 的程式碼
		expect(workflow).not.toContain('uses:');
	});

	it('releases only on request, from main, with one approval right before deployment', () => {
		const release = readWorkflow('release.yml');
		const deploy = readWorkflow('cd.yml');

		expect(release.slice(release.indexOf('on:'), release.indexOf('concurrency:'))).toMatch(
			/^on:\n {2}workflow_dispatch:\n(?! {2}\w)/
		);
		expect(release).toContain("github.ref != 'refs/heads/main'");
		expect(release).not.toContain('environment:');
		expect(deploy.match(/environment: production/g)).toHaveLength(1);
	});

	it('reserves the version before building and publishes the release after deployment', () => {
		const release = readWorkflow('release.yml');

		expect(release).toContain('git push origin "v$version"');
		expect(release).toMatch(/ {2}build:[\s\S]*?needs: version\n/);
		expect(release).toMatch(/ {2}deploy:[\s\S]*?needs: \[version, build\]\n/);
		expect(release).toMatch(/ {2}publish:[\s\S]*?needs: \[version, deploy\]\n/);
		expect(release).toContain('--verify-tag');
	});

	it('keeps the five latest releases without touching tags or failing a finished release', () => {
		const release = readWorkflow('release.yml');
		const publish = release.slice(release.indexOf('  publish:'), release.indexOf('  notify:'));

		expect(publish.indexOf('gh release create')).toBeLessThan(publish.indexOf('gh release delete'));
		expect(publish).toContain("--jq '.[5:][].tagName'");
		expect(publish).toContain('continue-on-error: true');
		expect(release).not.toContain('--cleanup-tag');
	});

	it('deploys the images the release build publishes, after checking the host can pull them', () => {
		const release = readWorkflow('release.yml');
		const deploy = readWorkflow('cd.yml');
		const image = /^ {2}IMAGE: (\S+)$/m;

		expect(release.match(image)?.[1]).toBe('ghcr.io/ppuff1988/moa');
		expect(deploy.match(image)?.[1]).toBe(release.match(image)?.[1]);
		expect(release).toContain(
			'${{ env.IMAGE }}:${{ matrix.prefix }}v${{ needs.version.outputs.version }}'
		);
		expect(release).toContain("target: app, prefix: ''");
		expect(release).toContain('target: worker, prefix: worker-');
		for (const prefix of ['v', 'worker-v']) {
			expect(deploy).toContain(`"${prefix}\${DEPLOY_VERSION}"`);
		}
		expect(release).toContain('registry: ghcr.io');
		expect(`${release}${deploy}`).not.toMatch(/DOCKER_(USERNAME|PASSWORD)/);

		const pullCheck = deploy.indexOf('docker manifest inspect');
		expect(pullCheck).toBeGreaterThan(-1);
		expect(pullCheck).toBeLessThan(deploy.indexOf('DEPLOY_SSH_KEY'));
	});
	it('only asks the host to install a validated version', () => {
		const workflow = readWorkflow('cd.yml');

		expect(workflow).toContain('workflow_call:');
		expect(workflow).toContain('workflow_dispatch:');
		expect(workflow).toContain('cancel-in-progress: false');
		expect(workflow).toContain('"$GITHUB_REF" != refs/heads/main');
		expect(workflow).toContain('^[0-9]+\\.[0-9]+\\.[0-9]+$');
		expect(workflow).toContain('DEPLOY_SSH_KNOWN_HOSTS');
		expect(workflow).toContain('StrictHostKeyChecking=yes');
		expect(workflow).toContain('sha256sum --check --strict');
		expect(workflow).not.toContain('releases/latest/download');
		// 正式站的密鑰只在主機上，GitHub 只要求主機安裝指定版本
		expect(workflow).toContain('"$DEPLOY_USER@$DEPLOY_HOST" "$DEPLOY_VERSION"');
		expect(workflow).not.toMatch(/DATABASE_URL|JWT_SECRET|POSTGRES_|GOOGLE_|SMTP_/);
	});

	it('gives the email worker longer to stop than the queue waits for a sending email', () => {
		const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');
		const queueTimeout =
			Number(
				read('src/lib/server/email-queue.ts')
					.match(/QUEUE_STOP_TIMEOUT_MS = ([\d_]+)/)![1]
					.replaceAll('_', '')
			) / 1000;
		const deployTimeout = Number(
			read('deploy/deploy.sh').match(/stop --timeout (\d+) app email-worker/)![1]
		);

		expect(deployTimeout).toBeGreaterThan(queueTimeout);
		for (const compose of ['docker-compose.yml', 'deploy/docker-compose.yml']) {
			const gracePeriod = Number(read(compose).match(/stop_grace_period: (\d+)s/)![1]);
			expect(gracePeriod, compose).toBeGreaterThan(queueTimeout);
		}
	});
	it('cancels superseded CI runs before they can race current-head automation', () => {
		const workflow = readWorkflow('ci-test.yml');

		expect(workflow).toContain('group: ci-test-${{ github.event.pull_request.number }}');
		expect(workflow).toContain('cancel-in-progress: true');
	});
});

describe('Docker image Node.js engine alignment', () => {
	const packageJson = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8')) as {
		engines: { node: string };
		packageManager: string;
		dependencies: Record<string, string>;
	};
	const expectedNodeImage = `node:${packageJson.engines.node.replace(/^\^/, '')}-alpine`;
	const expectedNpmVersion = packageJson.packageManager.match(/^npm@(.+)$/)?.[1] ?? '';
	const dockerfiles = ['Dockerfile', '.devcontainer/Dockerfile.devcontainer'];

	it.each(dockerfiles)('%s uses the package Node engine minimum for every stage', (dockerfile) => {
		const contents = readFileSync(resolve(process.cwd(), dockerfile), 'utf8');
		const nodeImages = Array.from(
			contents.matchAll(/^\s*FROM\s+(?:--platform=\S+\s+)?(node:\S+)/gm),
			(match) => match[1]
		);

		expect(nodeImages.length).toBeGreaterThan(0);
		expect(nodeImages).toEqual(Array(nodeImages.length).fill(expectedNodeImage));
	});

	it('keeps Docker build instructions out of .dockerignore', () => {
		const dockerignore = readFileSync(resolve(process.cwd(), '.dockerignore'), 'utf8');

		expect(dockerignore).not.toMatch(/^\s*FROM\s+node:/m);
	});

	it('installs the package manager version declared by package.json in the devcontainer', () => {
		const dockerfile = readFileSync(
			resolve(process.cwd(), '.devcontainer/Dockerfile.devcontainer'),
			'utf8'
		);

		expect(dockerfile).toContain(`npm install -g npm@${expectedNpmVersion}`);
	});

	it('installs the package manager version before npm ci in every stage', () => {
		const contents = readFileSync(resolve(process.cwd(), 'Dockerfile'), 'utf8');
		const stages = contents.split(/^\s*FROM\b/gm).slice(1);

		for (const stage of stages) {
			const npmCiIndex = stage.indexOf('npm ci');
			if (npmCiIndex === -1) continue;

			const npmInstallIndex = stage.indexOf(`npm install -g npm@${expectedNpmVersion}`);
			expect(npmInstallIndex).toBeGreaterThanOrEqual(0);
			expect(npmInstallIndex).toBeLessThan(npmCiIndex);
		}
	});

	it('runs the email worker with the locked tsx version and reports its health', () => {
		const contents = readFileSync(resolve(process.cwd(), 'Dockerfile'), 'utf8');
		const worker = contents.slice(contents.indexOf('AS worker'));

		expect(contents).not.toMatch(/npm install -g (?!npm@)/);
		expect(packageJson.dependencies).toHaveProperty('tsx');
		expect(worker).toContain('CMD ["node", "scripts/email-worker-health.js"]');
		// 不經由 tsx 指令啟動，停止信號才會直接送到 worker
		expect(worker).toContain('CMD ["node", "--import", "tsx", "scripts/email-worker.ts"]');
	});
});
