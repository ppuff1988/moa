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
import { describe, expect, it, vi } from 'vitest';

function readWorkflow(name: string): string {
	const path = resolve(process.cwd(), '.github/workflows', name);
	return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

function readGithubScript(name: string, stepId: string): string {
	const lines = readWorkflow(name).split('\n');
	const idIndex = lines.findIndex((line) => line.trim() === `id: ${stepId}`);
	const scriptIndex = lines.findIndex(
		(line, index) => index > idIndex && line.trim() === 'script: |'
	);
	if (idIndex < 0 || scriptIndex < 0) return '';

	const script: string[] = [];
	for (const line of lines.slice(scriptIndex + 1)) {
		if (line && !line.startsWith('            ')) break;
		script.push(line.startsWith('            ') ? line.slice(12) : '');
	}
	return script.join('\n');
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

describe('release workflow contracts', () => {
	it('does not execute notification actions from mutable branches', () => {
		const workflows = [
			'ci-test.yml',
			'ci-release.yml',
			'cd.yml',
			'auto-merge-dev.yml',
			'auto-merge-hotfix.yml',
			'sync-main-to-dev.yml'
		].map(readWorkflow);

		for (const workflow of workflows) {
			expect(workflow).not.toMatch(/appleboy\/telegram-action@(master|main|latest)/);
		}
	});

	it('persists manual release requests before dispatching the version coordinator', () => {
		const workflow = readWorkflow('prepare-release.yml');
		const autoVersion = readWorkflow('auto-version.yml');
		const autoMerge = readWorkflow('auto-merge-release.yml');

		expect(workflow).toContain('name: Prepare Release');
		expect(workflow).toContain('workflow_dispatch:');
		expect(workflow).toContain('moa-release-request');
		expect(workflow).toContain("labels: ['release-request']");
		expect(workflow).toContain("workflow_id: 'auto-version.yml'");
		expect(workflow).toContain("ref: 'main'");
		expect(workflow).toContain("context.ref !== 'refs/heads/main'");
		expect(workflow).toContain('context.actor !== context.repo.owner');
		expect(workflow).not.toContain('group: version-preparation');
		expect(workflow).not.toContain('enablePullRequestAutoMerge');
		expect(workflow).not.toContain('git push origin main');
		expect(workflow).not.toContain('git push origin dev');

		expect(autoVersion).toContain('group: version-preparation');
		expect(autoVersion).toContain('issues:');
		expect(autoVersion).toContain("labels: 'release-request'");
		expect(autoVersion).toContain('moa-release-request');
		expect(autoVersion).toContain("branch: 'dev'");
		expect(autoVersion).toContain('release/v${NEW_VERSION}');
		expect(autoVersion).toContain("base: 'main'");
		expect(autoVersion).toContain('git merge-base --is-ancestor origin/main HEAD');
		expect(autoVersion).toContain('head -n 1 || true');
		expect(autoVersion).toContain('npm version "$BUMP_TYPE" --no-git-tag-version --ignore-scripts');
		expect(autoVersion).toContain("state: 'closed'");
		expect(autoVersion).toContain('recentClosedPulls');
		expect(autoVersion).toContain('github.rest.actions.getWorkflowRun');
		expect(autoVersion).toContain("run.path === '.github/workflows/prepare-release.yml'");
		expect(autoVersion).toContain("issue.author_association !== 'OWNER'");
		expect(autoVersion).toContain("pull.author_association === 'OWNER'");
		expect(autoVersion).toContain('await authenticateReleaseRequest(issue)');
		expect(autoVersion.match(/authenticateReleaseRequest\(issue\)/g)).toHaveLength(5);
		expect(autoVersion).toContain('expectedCompletion');
		expect(autoVersion).toContain('expectedPreparation');
		expect(autoVersion).toContain('release_sha=');
		expect(autoVersion).toContain('RELEASE_SHA: ${{ steps.push_release.outputs.release_sha }}');
		expect(autoVersion).toContain('pr.head.sha !== process.env.RELEASE_SHA');
		expect(autoVersion).toContain('github.rest.issues.createComment');
		expect(autoVersion).toContain('Release request #${requestNumber} 已由 PR');
		expect(autoVersion).toContain('git diff --quiet "origin/${RELEASE_BRANCH}" -- .');
		expect(autoVersion).toContain("pr.author_association !== 'OWNER'");
		expect(autoMerge).toContain("startsWith(github.event.workflow_run.head_branch, 'release/v')");
		expect(autoMerge).toContain("pr.author_association !== 'OWNER'");
		expect(autoMerge).toContain('github.rest.actions.getWorkflowRun');
		expect(autoMerge).toContain("run.path === '.github/workflows/prepare-release.yml'");
		expect(autoMerge).toContain('expectedPreparation');
		expect(autoMerge).toContain('pr.head.sha');
		expect(autoMerge).toContain('compareVersions(headVersion, baseVersion) <= 0');
		expect(autoMerge).toContain("mergeMethod: 'MERGE'");
	});

	it('serializes hotfixes by repository state and advances the queue after main changes', () => {
		const workflow = readWorkflow('auto-version.yml');

		expect(workflow).toContain('pull_request_target:');
		expect(workflow).not.toMatch(/^ {2}pull_request:$/m);
		expect(workflow).toContain("github.event.pull_request.author_association == 'OWNER'");
		expect(workflow).toContain('github.event.pull_request.user.login == github.repository_owner');
		expect(workflow).toContain('types: [opened, reopened, synchronize, ready_for_review, closed]');
		expect(workflow).toContain('push:');
		expect(workflow).toContain('branches: [main, dev]');
		expect(workflow).toContain('group: version-preparation');
		expect(workflow).toContain('github.paginate(github.rest.pulls.list');
		expect(workflow).toContain("pull.head.ref.startsWith('release/v')");
		expect(workflow.match(/const trustedHotfixPull = \(pull\) =>/g)).toHaveLength(2);
		expect(workflow.match(/filter\(\(pull\) => trustedHotfixPull\(pull\)\)/g)).toHaveLength(2);
		expect(workflow).toContain('等待 Release PR');
		expect(workflow).toContain("startsWith(github.event.pull_request.head.ref, 'release/v')");
		expect(workflow).toContain('const selectedPr = hotfixPulls[0];');
		expect(workflow.match(/!pull\.draft/g)).toHaveLength(2);
		expect(workflow).not.toContain('if (selectedPr.draft)');
		expect(workflow.indexOf('const selectedPr = hotfixPulls[0];')).toBeLessThan(
			workflow.indexOf('等待 Release PR')
		);
		expect(workflow).toContain("state: 'open'");
		expect(workflow).toContain('github.rest.git.getRef');
		expect(workflow).toContain('releaseRef.object.sha !== pull.head.sha');
		expect(workflow).toContain('github.rest.git.deleteRef');
		expect(workflow).toContain('搶占 Release PR');
		expect(workflow).toContain('preemptedPullNumbers');
		expect(workflow).toContain('activeReleasePulls');
		expect(workflow).toContain('完成先前中斷的 Release PR');
		expect(workflow).toContain("core.setOutput('kind', 'release')");
		expect(workflow).toContain("core.setOutput('kind', 'hotfix')");
		expect(workflow).toContain('目前工作已不是版本佇列首項');
		expect(workflow.indexOf('uses: actions/setup-node@v6')).toBeLessThan(
			workflow.indexOf('uses: actions/checkout@v6')
		);
		expect(
			workflow.match(
				/if: steps\.queue\.outputs\.has_work == 'true' && steps\.queue\.outputs\.kind == 'release'/g
			)
		).toHaveLength(4);
		expect(workflow).toContain('working-directory: ${{ runner.temp }}');
		expect(workflow).toContain('--ignore-scripts --registry=https://registry.npmjs.org');
		expect(workflow).not.toContain('cache: npm');
		expect(workflow).not.toContain('git merge --no-edit origin/main');
		expect(workflow).toContain('github.rest.repos.merge');
		expect(workflow).toContain("core.setOutput('main_sha', mainBranch.commit.sha)");
		expect(workflow).toContain('github.rest.repos.compareCommitsWithBasehead');
		expect(workflow).toContain('mainBranch.commit.sha !== selectedMainSha');
		expect(workflow).not.toContain('reservedVersions');
		expect(workflow).not.toContain(
			'npm version "$EXPECTED_VERSION" --no-git-tag-version --ignore-scripts'
		);
		expect(workflow).not.toContain('git push origin "HEAD:${HEAD_BRANCH}"');
		expect(workflow).toContain('github.rest.git.createBlob');
		expect(workflow).toContain('github.rest.git.createTree');
		expect(workflow).toContain('github.rest.git.createCommit');
		expect(workflow).toContain('github.rest.git.updateRef');
		expect(workflow).toContain('force: false');
		expect(workflow).not.toContain('git push origin main');
		expect(workflow).not.toContain('git push origin dev');
	});

	it('merges main back into dev without squashing its ancestry', () => {
		const workflow = readWorkflow('sync-main-to-dev.yml');
		const autoMerge = readWorkflow('auto-merge-dev.yml');

		expect(workflow).toContain('pull_request:');
		expect(workflow).toContain('types: [closed]');
		expect(workflow).toContain('github.event.pull_request.merged == true');
		expect(workflow).toContain("head: 'main'");
		expect(workflow).toContain("base: 'dev'");
		expect(workflow).not.toContain('enablePullRequestAutoMerge');
		expect(autoMerge).toContain("github.event.workflow_run.event == 'pull_request'");
		expect(autoMerge).toContain("sourceBranch === 'main' ? 'merge' : 'squash'");
		expect(autoMerge).toContain('等待 AI Review');
	});

	it.each([
		['手動執行', 'workflow_dispatch', { action: undefined }],
		['PR 合併', 'pull_request', { action: 'closed' }]
	])('sends a sync notification Telegram can parse：%s', async (_name, eventName, payload) => {
		const script = readGithubScript('sync-main-to-dev.yml', 'compose');
		const github = {
			rest: {
				repos: {
					getContent: vi.fn(async () => ({
						data: {
							content: Buffer.from(JSON.stringify({ version: '1.4.2' })).toString('base64')
						}
					}))
				},
				pulls: {
					list: vi.fn(async () => ({
						data: [{ html_url: 'https://github.com/ppuff1988/moa/pull/166' }]
					}))
				}
			}
		};
		const core = { setOutput: vi.fn() };
		const context = { repo: { owner: 'ppuff1988', repo: 'moa_app' }, eventName, payload };
		const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

		await new AsyncFunction('github', 'context', 'core', 'Buffer', 'process', script)(
			github,
			context,
			core,
			Buffer,
			{ env: { RESULT: 'success' } }
		);

		const text = core.setOutput.mock.calls.find(([name]) => name === 'text')?.[1] as string;
		// Telegram 會把反引號以外的底線視為斜體開頭；不成對就拒收整則訊息。
		expect(text).toContain(`\`${payload.action ?? eventName}\``);
		expect(text.replace(/`[^`]*`/g, '')).not.toContain('_');
	});

	it('reconciles every merged version and marks completion only after deployment', () => {
		const workflow = readWorkflow('ci-release.yml');
		const buildDockerJob = workflow.slice(
			workflow.indexOf('\n  build-docker:'),
			workflow.indexOf('\n  prepare-tag:')
		);
		const createReleaseJob = workflow.slice(
			workflow.indexOf('\n  create-release:'),
			workflow.indexOf('\n  notify:')
		);

		expect(workflow).toContain('pull_request:');
		expect(workflow).toContain('types: [closed]');
		expect(workflow).toContain('schedule:');
		expect(workflow).toContain("cron: '17 19 * * *'");
		expect(workflow).not.toContain("cron: '*/30 * * * *'");
		expect(workflow).toContain("pull.head.ref.startsWith('release/v')");
		expect(workflow).toContain("pull.head.ref.startsWith('hotfix/')");
		expect(workflow).toContain('name: 選取最舊的未發布版本');
		expect(workflow).toContain('github.paginate(github.rest.pulls.list');
		expect(workflow).toContain('pull.merge_commit_sha');
		expect(workflow).toContain('github.rest.repos.getReleaseByTag');
		expect(workflow).toContain('github.rest.repos.listReleases');
		expect(workflow).toContain('latestPublishedVersion');
		expect(workflow).toContain('compareVersions(version, latestPublishedVersion) <= 0');
		expect(workflow).toContain('const pendingReleases = [];');
		expect(workflow).toContain('pendingReleases.push({ pull, version });');
		expect(workflow).toContain('pendingReleases.findLastIndex');
		expect(workflow).toContain('github.rest.repos.compareCommitsWithBasehead');
		expect(workflow).toContain("!['ahead', 'identical'].includes(comparison.status)");
		expect(workflow).toContain('const selectedRelease = pendingReleases[selectedIndex];');
		expect(workflow).toContain('async function resolveTagCommit(version)');
		expect(workflow).toContain('既有 tag v${version}');
		expect(workflow).toContain('ref: ${{ needs.select-release.outputs.release_sha }}');
		expect(
			workflow.match(/ref: \$\{\{ needs\.select-release\.outputs\.release_sha \}\}/g)
		).toHaveLength(2);
		expect(workflow).toContain("workflow_id: 'ci-release.yml'");
		expect(workflow).toContain('uses: ./.github/workflows/cd.yml');
		expect(workflow).toContain("needs.deploy-production.result == 'success'");
		expect(workflow).toContain('tagCommit !== releaseSha');
		expect(workflow).toContain('generate_release_notes: true');
		expect(buildDockerJob).toContain('    environment: production');
		expect((buildDockerJob.match(/^\s+pull: true$/gm) ?? []).length).toBe(2);
		expect(createReleaseJob).toContain('    environment: production');
		expect(workflow).not.toContain(
			"github.rest.actions.createWorkflowDispatch({\n                owner: context.repo.owner,\n                repo: context.repo.repo,\n                workflow_id: 'cd.yml'"
		);
		expect(workflow).not.toContain('ref: main');
		expect(workflow).not.toContain("workflows: ['Auto Version Bump']");
	});

	it('lets a later descendant hotfix supersede a failed release', async () => {
		const selector = readGithubScript('ci-release.yml', 'release');
		const pullsList = vi.fn();
		const releasesList = vi.fn();
		const mergedPulls = [
			{
				number: 120,
				merged_at: '2026-08-30T10:00:00Z',
				merge_commit_sha: 'release-sha',
				head: { ref: 'release/v1.2.0', repo: { full_name: 'ppuff1988/moa' } }
			},
			{
				number: 121,
				merged_at: '2026-08-30T11:00:00Z',
				merge_commit_sha: 'hotfix-sha',
				head: { ref: 'hotfix/production', repo: { full_name: 'ppuff1988/moa' } }
			}
		];
		const versionBySha = new Map([
			['release-sha', '1.2.0'],
			['hotfix-sha', '1.2.1']
		]);
		const github = {
			paginate: vi.fn(async (endpoint: unknown) => (endpoint === pullsList ? mergedPulls : [])),
			rest: {
				pulls: { list: pullsList },
				repos: {
					listReleases: releasesList,
					getContent: vi.fn(async ({ ref }: { ref: string }) => ({
						data: {
							content: Buffer.from(JSON.stringify({ version: versionBySha.get(ref) })).toString(
								'base64'
							)
						}
					})),
					compareCommitsWithBasehead: vi.fn(async () => ({ data: { status: 'ahead' } }))
				},
				git: {
					getRef: vi.fn(async () => {
						throw Object.assign(new Error('not found'), { status: 404 });
					}),
					getTag: vi.fn()
				}
			}
		};
		const core = {
			info: vi.fn(),
			notice: vi.fn(),
			warning: vi.fn(),
			setOutput: vi.fn()
		};
		const context = {
			eventName: 'schedule',
			ref: 'refs/heads/main',
			repo: { owner: 'ppuff1988', repo: 'moa' },
			payload: { repository: { full_name: 'ppuff1988/moa' } }
		};
		const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

		await new AsyncFunction('github', 'context', 'core', 'Buffer', selector)(
			github,
			context,
			core,
			Buffer
		);

		expect(github.rest.repos.compareCommitsWithBasehead).toHaveBeenCalledWith(
			expect.objectContaining({ basehead: 'release-sha...hotfix-sha' })
		);
		expect(core.setOutput).toHaveBeenCalledWith('has_release', 'true');
		expect(core.setOutput).toHaveBeenCalledWith('release_sha', 'hotfix-sha');
		expect(core.setOutput).toHaveBeenCalledWith('version', '1.2.1');

		github.rest.repos.compareCommitsWithBasehead.mockResolvedValueOnce({
			data: { status: 'diverged' }
		});
		await expect(
			new AsyncFunction('github', 'context', 'core', 'Buffer', selector)(
				github,
				context,
				core,
				Buffer
			)
		).rejects.toThrow('無法安全 supersede');
	});

	it('deploys the images the release build publishes, after checking the host can pull them', () => {
		const release = readWorkflow('ci-release.yml');
		const deploy = readWorkflow('cd.yml');
		const image = /^ {2}IMAGE: (\S+)$/m;

		expect(release.match(image)?.[1]).toBe('ghcr.io/ppuff1988/moa');
		expect(deploy.match(image)?.[1]).toBe(release.match(image)?.[1]);
		for (const prefix of ['v', 'worker-v']) {
			expect(release).toContain(`\${{ env.IMAGE }}:${prefix}\${{ steps.version.outputs.version }}`);
			expect(deploy).toContain(`"\${IMAGE}:${prefix}\${DEPLOY_VERSION}"`);
			expect(deploy).toContain(`"${prefix}\${DEPLOY_VERSION}"`);
		}
		expect(release).toContain('registry: ghcr.io');
		expect(`${release}${deploy}`).not.toMatch(/DOCKER_(USERNAME|PASSWORD)/);

		const pullCheck = deploy.indexOf('docker manifest inspect');
		expect(pullCheck).toBeGreaterThan(-1);
		expect(pullCheck).toBeLessThan(deploy.indexOf('DEPLOY_SSH_KEY'));
	});

	it('deploys one immutable published version without duplicate event triggers', () => {
		const workflow = readWorkflow('cd.yml');
		const compose = readFileSync(resolve(process.cwd(), 'docker-compose.prod.yml'), 'utf8');
		const deploy = readFileSync(resolve(process.cwd(), 'deploy-prod.sh'), 'utf8');

		expect(workflow).toContain('workflow_call:');
		expect(workflow).toContain('workflow_dispatch:');
		expect(workflow).not.toContain('workflow_run:');
		expect(workflow).not.toMatch(/^ {2}release:$/m);
		expect(workflow).toContain('cancel-in-progress: false');
		expect(workflow).toContain("github.ref != 'refs/heads/main'");
		expect(workflow).toContain('git rev-list -n 1 "v${VERSION}"');
		expect(workflow).toContain('EXPECTED_SHA');
		expect(workflow).toContain('DEPLOY_SHA');
		expect(workflow).toContain('DEPLOY_SSH_KNOWN_HOSTS');
		expect(workflow).toContain('StrictHostKeyChecking=yes');
		expect(workflow).toContain('660b348d473bba81997445b534e7eaefaf4c4e16331866922326c338a7013dd9');
		expect(workflow).not.toContain('releases/latest/download');
		expect(workflow).not.toContain('appleboy/telegram-action@master');
		expect(workflow).not.toContain('git pull origin main');
		expect(workflow.indexOf('while [ "$attempt" -le "$max_attempts" ]')).toBeLessThan(
			workflow.indexOf('scp "${SCP_OPTS[@]}" "$ENV_FILE"')
		);

		expect(compose).toContain('image: ${APP_IMAGE}');
		expect(compose).toContain('image: ${WORKER_IMAGE}');
		expect(deploy).toContain('docker run --rm');
		expect(deploy).toContain('"${APP_IMAGE}"');
		expect(deploy).toContain('PREVIOUS_APP_IMAGE');
		expect(deploy).toContain("docker inspect --format '{{.Image}}' moa_app_prod");
		expect(deploy).toContain('docker image tag "$PREVIOUS_APP_IMAGE_ID"');
		expect(deploy).toContain('docker image tag "$PREVIOUS_WORKER_IMAGE_ID"');
		expect(deploy).not.toContain("docker inspect --format '{{.Config.Image}}'");
		expect(deploy).toContain('persist_image_selection');
		expect(deploy).toContain('trap finalize_deployment EXIT');
		expect(deploy).toContain('SWITCHOVER_STARTED=false');
		expect(deploy).toContain('ROLLBACK_ATTEMPTED=false');
		expect(deploy).toContain('if [ "$SWITCHOVER_STARTED" = "true" ]');
		expect(deploy).toContain(
			'if ! $DOCKER_COMPOSE -f docker-compose.prod.yml up -d app email-worker'
		);
		expect(deploy).toContain('DEPLOYMENT_SUCCEEDED=true');
		expect(deploy).toContain('已持久化 rollback image 選擇');
		expect(deploy).toContain('回復舊版本');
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
			read('deploy-prod.sh').match(/stop --timeout (\d+) app email-worker/)![1]
		);

		expect(deployTimeout).toBeGreaterThan(queueTimeout);
		for (const compose of ['docker-compose.yml', 'docker-compose.prod.yml']) {
			const gracePeriod = Number(read(compose).match(/stop_grace_period: (\d+)s/)![1]);
			expect(gracePeriod, compose).toBeGreaterThan(queueTimeout);
		}
	});

	it('actively restores both previous images when service replacement fails', () => {
		const fixture = mkdtempSync(resolve(tmpdir(), 'moa-deploy-rollback-'));
		const composeLog = resolve(fixture, 'compose.log');

		try {
			writeFileSync(resolve(fixture, 'package.json'), '{"version":"1.1.14"}\n');
			writeFileSync(
				resolve(fixture, '.env'),
				[
					'APP_IMAGE=registry.example/moa:v2',
					'WORKER_IMAGE=registry.example/moa:worker-v2',
					'DATABASE_URL=postgresql://example'
				].join('\n') + '\n'
			);
			writeFileSync(resolve(fixture, 'docker-compose.prod.yml'), 'services: {}\n');
			writeFileSync(resolve(fixture, 'deploy-prod.sh'), readFileSync('deploy-prod.sh', 'utf8'));
			writeFileSync(
				resolve(fixture, 'docker'),
				`#!/bin/sh
case "$1" in
  inspect)
    case "$*" in
      *moa_app_prod*) echo 'sha256:old-app' ;;
      *moa_email_worker_prod*) echo 'sha256:old-worker' ;;
    esac
    ;;
  ps) echo 'moa_postgres_prod healthy' ;;
  image|run) exit 0 ;;
esac
exit 0
`
			);
			writeFileSync(
				resolve(fixture, 'docker-compose'),
				`#!/bin/sh
printf '%s|%s|%s\\n' "\${APP_IMAGE:-}" "\${WORKER_IMAGE:-}" "$*" >> "$MOA_COMPOSE_LOG"
case "$*" in
  *pull*) exit 0 ;;
  *"up -d app email-worker"*)
    if [ "\${APP_IMAGE:-}" = 'moa-rollback:app' ] && [ "\${WORKER_IMAGE:-}" = 'moa-rollback:worker' ]; then
      exit 0
    fi
    exit 42
    ;;
esac
exit 0
`
			);
			for (const executable of ['deploy-prod.sh', 'docker', 'docker-compose']) {
				chmodSync(resolve(fixture, executable), 0o755);
			}
			// Keep the fixture command directory explicit so the host Docker daemon is never touched.
			const result = spawnSync('bash', ['deploy-prod.sh'], {
				cwd: fixture,
				env: {
					...process.env,
					PATH: `${fixture}:${process.env.PATH}`,
					MOA_COMPOSE_LOG: composeLog
				},
				encoding: 'utf8'
			});

			expect(result.status).toBe(1);
			const composeCalls = readFileSync(composeLog, 'utf8');
			expect(composeCalls).toContain(
				'registry.example/moa:v2|registry.example/moa:worker-v2|-f docker-compose.prod.yml up -d app email-worker'
			);
			expect(composeCalls).toContain(
				'moa-rollback:app|moa-rollback:worker|-f docker-compose.prod.yml up -d app email-worker'
			);
			const persistedEnvironment = readFileSync(resolve(fixture, '.env'), 'utf8');
			expect(persistedEnvironment).toContain('APP_IMAGE=moa-rollback:app');
			expect(persistedEnvironment).toContain('WORKER_IMAGE=moa-rollback:worker');
		} finally {
			rmSync(fixture, { recursive: true, force: true });
		}
	});

	it('waits for the hotfix version bump and uses native merge auto-merge', () => {
		const workflow = readWorkflow('auto-merge-hotfix.yml');

		expect(workflow).toContain(
			'group: auto-merge-hotfix-${{ github.event.workflow_run.pull_requests[0].number || github.event.workflow_run.id }}-${{ github.event.workflow_run.head_sha }}'
		);
		expect(workflow.match(/await getHotfixQueue\(\)/g)).toHaveLength(2);
		expect(workflow).toContain('cancel-in-progress: true');
		expect(workflow).toContain('headVersion === baseVersion');
		expect(workflow).toContain('const queueHead = hotfixPulls[0];');
		expect(workflow).toContain('queueHead.number !== pr.number');
		expect(workflow.match(/pull\.author_association === 'OWNER'/g)).toHaveLength(1);
		expect(workflow.match(/pull\.user\?\.login === context\.repo\.owner/g)).toHaveLength(1);
		expect(workflow).toContain("pr.author_association !== 'OWNER'");
		expect(workflow).toContain('pr.user?.login !== context.repo.owner');
		expect(workflow).toContain('enablePullRequestAutoMerge');
		expect(workflow).toContain("mergeMethod: 'MERGE'");
		expect(workflow).not.toContain("merge_method: 'squash'");
	});

	describe.each([
		{ kind: 'release', headRef: 'release/v1.5.0', headVersion: '1.5.0' },
		{ kind: 'hotfix', headRef: 'hotfix/example', headVersion: '1.4.3' }
	])('merges a reviewed $kind pull request', ({ kind, headRef, headVersion }) => {
		const headSha = 'a'.repeat(40);
		const owner = 'ppuff1988';
		const pull = {
			number: 7,
			node_id: 'PR_node',
			html_url: 'https://github.com/ppuff1988/moa/pull/7',
			body: '- Request: #5\n',
			state: 'open',
			draft: false,
			mergeable_state: 'clean',
			author_association: 'OWNER',
			user: { login: owner },
			head: { sha: headSha, ref: headRef, repo: { full_name: 'ppuff1988/moa' } },
			base: { sha: 'base-sha', ref: 'main' }
		};

		async function run(enableAutoMerge: () => Promise<unknown>) {
			const merge = vi.fn();
			const graphql = vi.fn(enableAutoMerge);
			const github = {
				graphql,
				paginate: vi.fn(async (list: () => unknown) => list()),
				rest: {
					pulls: { get: vi.fn(async () => ({ data: pull })), list: () => [pull], merge },
					issues: {
						get: vi.fn(async () => ({
							data: {
								state: 'closed',
								labels: ['release-request'],
								author_association: 'OWNER',
								user: { login: owner },
								body: '<!-- moa-release-request bump=auto run_id=9 -->'
							}
						})),
						listComments: () => [
							{
								author_association: 'OWNER',
								body: `Release commit \`${headSha}\` 已準備\nRelease PR #7 已建立：${pull.html_url}（commit \`${headSha}\`）`
							}
						]
					},
					actions: {
						getWorkflowRun: vi.fn(async () => ({
							data: {
								path: '.github/workflows/prepare-release.yml',
								event: 'workflow_dispatch',
								head_branch: 'main',
								actor: { login: owner }
							}
						}))
					},
					repos: {
						getContent: vi.fn(async ({ ref }: { ref: string }) => ({
							data: {
								content: Buffer.from(
									JSON.stringify({ version: ref === headSha ? headVersion : '1.4.2' })
								).toString('base64')
							}
						})),
						listCommitStatusesForRef: vi.fn(async () => ({
							data: [
								{
									context: 'ai-review',
									state: 'success',
									created_at: '2026-12-25T00:15:00Z',
									creator: { login: 'github-actions[bot]' }
								}
							]
						}))
					}
				}
			};
			const context = {
				repo: { owner, repo: 'moa' },
				payload: {
					repository: { full_name: 'ppuff1988/moa' },
					workflow_run: {
						head_sha: headSha,
						updated_at: '2026-12-25T00:10:00Z',
						pull_requests: [{ number: 7, base: { sha: 'base-sha', ref: 'main' } }]
					}
				}
			};
			const core = { info: vi.fn(), notice: vi.fn(), warning: vi.fn() };
			const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
			const result: Promise<void> = new AsyncFunction(
				'github',
				'context',
				'core',
				'Buffer',
				readGithubScript(`auto-merge-${kind}.yml`, 'merge')
			)(github, context, core, Buffer);
			await result.catch(() => {});
			return { result, merge, graphql };
		}

		it('enables auto-merge while requirements are still pending', async () => {
			const { result, merge, graphql } = await run(async () => ({}));

			await result;
			expect(graphql).toHaveBeenCalledWith(expect.stringContaining('enablePullRequestAutoMerge'), {
				pullRequestId: 'PR_node',
				mergeMethod: 'MERGE'
			});
			expect(merge).not.toHaveBeenCalled();
		});

		it('merges the reviewed commit directly when the pull request is already clean', async () => {
			const { result, merge } = await run(async () => {
				throw new Error(
					'Request failed due to following response errors:\n - Pull request Pull request is in clean status'
				);
			});

			await result;
			expect(merge).toHaveBeenCalledExactlyOnceWith({
				owner,
				repo: 'moa',
				pull_number: 7,
				sha: headSha,
				merge_method: 'merge'
			});
		});

		it('does not merge when auto-merge fails for any other reason', async () => {
			const { result, merge } = await run(async () => {
				throw new Error('Pull request Pull request is in unstable status');
			});

			await expect(result).rejects.toThrow('unstable status');
			expect(merge).not.toHaveBeenCalled();
		});
	});

	it('only auto-merges generated same-repository release requests', () => {
		const workflow = readWorkflow('auto-merge-release.yml');

		expect(workflow).toContain('pr.head.repo?.full_name !== context.payload.repository.full_name');
		expect(workflow).toContain('validateReleaseRequest(pr)');
		expect(workflow).toContain('release-request');
		expect(workflow).toContain('moa-release-request');
		expect(workflow).toContain('Release PR #${pr.number} 已建立');
		expect(workflow).toContain("comment.author_association === 'OWNER'");
	});

	it('uses the automation PAT when bot changes must trigger another workflow', () => {
		const prepareRelease = readWorkflow('prepare-release.yml');
		const autoVersion = readWorkflow('auto-version.yml');
		const autoMergeDev = readWorkflow('auto-merge-dev.yml');
		const autoMergeRelease = readWorkflow('auto-merge-release.yml');
		const autoMergeHotfix = readWorkflow('auto-merge-hotfix.yml');
		const syncMainToDev = readWorkflow('sync-main-to-dev.yml');

		expect(prepareRelease).toContain('github-token: ${{ secrets.PAT }}');
		expect(prepareRelease).toContain('github.rest.actions.createWorkflowDispatch');
		expect(autoVersion).toContain('token: ${{ secrets.PAT }}');
		expect(autoMergeDev).toContain('github-token: ${{ secrets.PAT }}');
		expect(autoMergeRelease).toContain('github-token: ${{ secrets.PAT }}');
		expect(autoMergeHotfix).toContain('github-token: ${{ secrets.PAT }}');
		expect(syncMainToDev).toContain('github-token: ${{ secrets.PAT }}');
	});

	it.each(['auto-merge-dev.yml', 'auto-merge-release.yml', 'auto-merge-hotfix.yml'])(
		'binds CI and a passing AI review to the current head in %s',
		(workflowName) => {
			const workflow = readWorkflow(workflowName);

			expect(workflow).toContain('pr.head.sha !== context.payload.workflow_run.head_sha');
			expect(workflow).toContain('pr.base.sha !== associatedPR.base.sha');
			expect(workflow).toContain('pr.base.ref !== associatedPR.base.ref');
			expect(workflow).toContain('const reviewedBaseSha = pr.base.sha');
			expect(workflow).toContain('const reviewedBaseRef = pr.base.ref');
			expect(workflow).toContain('pr.base.sha !== reviewedBaseSha');
			expect(workflow).toContain('pr.base.ref !== reviewedBaseRef');
			expect(workflow).toContain("pr.state !== 'open' || pr.draft");
			expect(workflow).toContain(
				'${{ github.event.workflow_run.pull_requests[0].number || github.event.workflow_run.id }}-${{ github.event.workflow_run.head_sha }}'
			);
			expect(workflow).toContain('await waitForAiReview(pr)');
			expect(workflow).toContain("status.context === 'ai-review'");
			expect(workflow).toContain("status.creator?.login === 'github-actions[bot]'");
			expect(workflow).toContain('Date.parse(status.created_at) >= ciCompletedAt');
			// 結果只能由 AI Review workflow 回報，自動合併流程不能自行寫入。
			expect(workflow).not.toContain('createCommitStatus');
			expect(workflow).not.toContain('codex-review');
			expect(workflow).toContain('PR 在 AI Review 期間有新 commit');
			expect(workflow).not.toContain("pr.mergeable_state === 'unstable'");
		}
	);

	it('passes the reviewed head SHA to the direct dev merge API', () => {
		const workflow = readWorkflow('auto-merge-dev.yml');

		expect(workflow).toContain('sha: reviewedSha');
	});

	it.each(['auto-merge-dev.yml', 'auto-merge-release.yml', 'auto-merge-hotfix.yml'])(
		'ignores stale successful CI without cancelling the current head in %s',
		(workflowName) => {
			const workflow = readWorkflow(workflowName);

			expect(workflow).toContain('github.event.workflow_run.head_sha');
			expect(workflow).toContain('core.notice(`Skip stale CI');
			expect(workflow).toContain('continue;');
		}
	);

	it('cancels superseded CI runs before they can race current-head automation', () => {
		const workflow = readWorkflow('ci-test.yml');

		expect(workflow).toContain('group: ci-test-${{ github.event.pull_request.number }}');
		expect(workflow).toContain('cancel-in-progress: true');
	});

	it('leaves reviewed manual main pull requests for a person to merge', () => {
		const workflow = readWorkflow('auto-merge-dev.yml');

		expect(workflow).toContain("['dev', 'main'].includes(pr.base.ref)");
		expect(workflow).toContain("pr.base.ref === 'main'");
		expect(workflow).toContain('AI Review 已完成，保留手動合併');
	});

	it('merges to dev only on an AI review reported after the current CI run', async () => {
		const script = readGithubScript('auto-merge-dev.yml', 'merge');
		const headSha = 'a'.repeat(40);
		const pull = {
			number: 7,
			title: 'feat: example',
			body: '',
			state: 'open',
			draft: false,
			mergeable_state: 'clean',
			head: { sha: headSha, ref: 'feature/example', repo: { full_name: 'ppuff1988/moa' } },
			base: { sha: 'base-sha', ref: 'dev' }
		};
		const status = (state: string, createdAt: string, login = 'github-actions[bot]') => ({
			context: 'ai-review',
			state,
			description: state,
			created_at: createdAt,
			creator: { login }
		});
		const before = '2026-12-25T00:00:00Z';
		const completedAt = '2026-12-25T00:10:00Z';
		const after = '2026-12-25T00:15:00Z';

		async function run(polls: unknown[][]) {
			let poll = 0;
			const merge = vi.fn();
			const github = {
				rest: {
					pulls: { get: vi.fn(async () => ({ data: pull })), merge },
					repos: {
						listCommitStatusesForRef: vi.fn(async () => ({
							data: polls[Math.min(poll++, polls.length - 1)]
						}))
					},
					git: { deleteRef: vi.fn() }
				}
			};
			const context = {
				repo: { owner: 'ppuff1988', repo: 'moa' },
				payload: {
					repository: { full_name: 'ppuff1988/moa' },
					workflow_run: {
						head_sha: headSha,
						updated_at: completedAt,
						pull_requests: [{ number: 7, base: { sha: 'base-sha', ref: 'dev' } }]
					}
				}
			};
			const core = { info: vi.fn(), notice: vi.fn(), setOutput: vi.fn() };
			const immediate = (callback: () => void) => callback();
			const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
			const result = new AsyncFunction(
				'github',
				'context',
				'core',
				'setTimeout',
				'console',
				script
			)(github, context, core, immediate, { log: vi.fn() });
			return { result, merge };
		}

		// 舊的失敗與等待中的狀態都不影響這次通過。
		const passed = await run([
			[status('failure', before)],
			[status('pending', after), status('failure', before)],
			[status('success', after), status('pending', after)]
		]);
		await passed.result;
		expect(passed.merge).toHaveBeenCalledWith(expect.objectContaining({ sha: headSha }));

		const failed = await run([[status('failure', after), status('success', before)]]);
		await expect(failed.result).rejects.toThrow('AI Review 未通過');
		expect(failed.merge).not.toHaveBeenCalled();

		// 舊結果與其他帳號寫入的狀態不能放行。
		const untrusted = await run([[status('success', after, 'someone'), status('success', before)]]);
		await expect(untrusted.result).rejects.toThrow('等待 AI Review 逾時');
		expect(untrusted.merge).not.toHaveBeenCalled();
	});

	it('requests a new Codex review after the automation changes a hotfix head', () => {
		const workflow = readWorkflow('auto-version.yml');

		expect(workflow).toContain('PULL_NUMBER: ${{ steps.queue.outputs.number }}');
		expect(workflow).toContain('@codex review');
		expect(workflow).toContain('moa-codex-review');
		expect(workflow).toContain('versionCommit.sha');
	});

	it('removes only safe merged head branches and reconciles missed cleanup', () => {
		const workflow = readWorkflow('cleanup-merged-branches.yml');

		expect(workflow).toContain('pull_request:');
		expect(workflow).toContain('types: [closed]');
		expect(workflow).toContain('schedule:');
		expect(workflow).toContain('workflow_dispatch:');
		expect(workflow).toContain('contents: write');
		expect(workflow).toContain('github.event.pull_request.merged == true');
		expect(workflow).toContain(
			'pull.head.repo?.full_name !== context.payload.repository.full_name'
		);
		expect(workflow).toContain(
			"const protectedBranches = new Set(['main', 'dev', 'staging', 'production'])"
		);
		expect(workflow).toContain("state: 'open'");
		expect(workflow).toContain('currentRef.object.sha !== pull.head.sha');
		expect(workflow).toContain('branchInfo.protected');
		expect(workflow).toContain('github.rest.git.deleteRef');
		expect(workflow).toContain('error.status !== 404');
		expect(workflow).toContain('const { data: closedPulls } = await github.rest.pulls.list');
		expect(workflow).not.toContain('closedPulls = await github.paginate');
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
