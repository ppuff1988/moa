import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

interface Finding {
	file: string;
	line: number;
	severity: 'high' | 'medium';
	title: string;
	detail: string;
}

interface ClaudeReview {
	completed: boolean;
	reason: string;
	summary: string;
	findings: Finding[];
	skipped?: boolean;
}

interface CodexReview {
	completed: boolean;
	findings: number;
	inProgress: boolean;
}

interface Gate {
	buildClaudeComment(input: {
		claude: ClaudeReview;
		headSha: string;
		repositoryUrl: string;
	}): string;
	decideGate(input: { codex: CodexReview; claude: ClaudeReview; headSha: string }): {
		state: string;
		description: string;
	};
	finishReview(input: Record<string, unknown>): Promise<void>;
	parseClaudeOutput(output: string | undefined): ClaudeReview;
	prepareReview(input: Record<string, unknown>): Promise<void>;
	readClaudeResult(raw: string): ClaudeReview;
	readCodexReview(input: {
		issueComments: unknown[];
		reviews: unknown[];
		reviewComments: unknown[];
		headSha: string;
	}): CodexReview;
	skippedClaude(): ClaudeReview;
}

const gate = createRequire(import.meta.url)(
	resolve(process.cwd(), '.github/ai-review/gate.cjs')
) as Gate;

const HEAD_SHA = '45b69a61c69d6dc7edbe1b09e32be63e6f4219d8';
const OLD_SHA = '8ecfe0fa6fdd5bb8d5b63a0066501c921a20e94b';
const CODEX = { login: 'chatgpt-codex-connector[bot]' };
const ACTIONS = { login: 'github-actions[bot]' };

const finding: Finding = {
	file: 'src/lib/example.ts',
	line: 12,
	severity: 'high',
	title: '回合資料遺失',
	detail: '重新連線時會覆蓋新資料。'
};
const claudePassed: ClaudeReview = {
	completed: true,
	reason: '',
	summary: '沒有問題',
	findings: []
};
const claudeFound: ClaudeReview = { ...claudePassed, findings: [finding] };
const claudeUnavailable: ClaudeReview = {
	completed: false,
	reason: '額度用完',
	summary: '',
	findings: []
};

function codexSummary(status: string, sha = HEAD_SHA, hasFindings = false) {
	const label =
		{ completed: '✅ **Completed**', failed: '❌ **Failed**' }[status] ?? '⏳ **Running**';
	return {
		user: CODEX,
		body: [
			'<!-- codex-pull-request-review-summary -->',
			`<!-- codex-review-state:v1 ${JSON.stringify({
				code_review: { commit_sha: sha, has_any_findings: hasFindings, status },
				security_review: { commit_sha: null, status: null }
			})} -->`,
			`| 📝 **Code Review** | ${label} | \`${sha.slice(0, 7)}\` | PR opened |`
		].join('\n')
	};
}

function claudeOutput(structured: unknown, overrides: Record<string, unknown> = {}) {
	return JSON.stringify({
		type: 'result',
		subtype: 'success',
		is_error: false,
		structured_output: structured,
		...overrides
	});
}

describe('AI Review 判定規則', () => {
	const codexPassed: CodexReview = { completed: true, findings: 0, inProgress: false };
	const codexFound: CodexReview = { completed: true, findings: 2, inProgress: false };
	const codexUnavailable: CodexReview = { completed: false, findings: 0, inProgress: false };

	it.each([
		['Codex 額度用完、Claude 通過', codexUnavailable, claudePassed, 'success', 'Claude 審查通過'],
		['Claude 沒完成、Codex 通過', codexPassed, claudeUnavailable, 'success', 'Codex 審查通過'],
		['Codex 通過、沒有執行 Claude', codexPassed, gate.skippedClaude(), 'success', 'Codex 審查通過'],
		['Codex 發現問題、沒有執行 Claude', codexFound, gate.skippedClaude(), 'failure', 'Codex 2 個'],
		[
			'略過 Claude 後 Codex 結果失效',
			codexUnavailable,
			gate.skippedClaude(),
			'failure',
			'都沒有完成審查'
		],
		['兩者都通過', codexPassed, claudePassed, 'success', 'Codex、Claude 審查通過'],
		['兩者都沒完成', codexUnavailable, claudeUnavailable, 'failure', '都沒有完成審查'],
		['Claude 發現問題', codexPassed, claudeFound, 'failure', 'Claude 1 個'],
		['Codex 發現問題', codexFound, claudePassed, 'failure', 'Codex 2 個']
	])('%s', (_name, codex, claude, state, description) => {
		const decision = gate.decideGate({ codex, claude, headSha: HEAD_SHA });

		expect(decision.state).toBe(state);
		expect(decision.description).toContain(description);
	});
});

describe('Claude 審查結果', () => {
	it('讀完變更且沒有發現問題時視為完成', () => {
		const review = gate.readClaudeResult(
			claudeOutput({ review_completed: true, summary: '沒有問題', findings: [] })
		);

		expect(review).toEqual(claudePassed);
		expect(gate.parseClaudeOutput(JSON.stringify(review))).toEqual(review);
	});

	it.each([
		['空白輸出', ''],
		['不是 JSON', 'error: network'],
		['額度用完', claudeOutput(undefined, { is_error: true, result: 'usage limit reached' })],
		['執行中斷', claudeOutput(undefined, { subtype: 'error_during_execution' })],
		['沒有結構化結果', claudeOutput(undefined)],
		['沒有讀完變更', claudeOutput({ review_completed: false, summary: '太長', findings: [] })],
		[
			'finding 格式不正確',
			claudeOutput({ review_completed: true, summary: '', findings: [{ file: 'a.ts' }] })
		]
	])('%s不會被當成通過', (_name, raw) => {
		const review = gate.readClaudeResult(raw);

		expect(review.completed).toBe(false);
		expect(review.reason).not.toBe('');
	});

	it('沒讀完但已發現問題時仍會擋下', () => {
		const review = gate.readClaudeResult(
			claudeOutput({ review_completed: false, summary: '', findings: [finding] })
		);

		expect(review.findings).toHaveLength(1);
	});

	it.each([undefined, '', '{}', 'null', '{"completed":true}'])(
		'審查 job 沒有有效輸出時視為未完成：%s',
		(output) => {
			expect(gate.parseClaudeOutput(output).completed).toBe(false);
		}
	);

	it('保留 SvelteKit 動態路由的中括號', () => {
		const comment = gate.buildClaudeComment({
			claude: {
				...claudeFound,
				findings: [{ ...finding, file: 'src/routes/room/[name]/+server.ts' }]
			},
			headSha: HEAD_SHA,
			repositoryUrl: 'https://github.com/ppuff1988/moa'
		});

		expect(comment).toContain('[`src/routes/room/[name]/+server.ts:12`]');
		expect(comment).toContain('/src/routes/room/%5Bname%5D/%2Bserver.ts#L12)');
	});

	it('留言附上固定 commit 的連結，且不會觸發通知或混入隱藏標記', () => {
		const comment = gate.buildClaudeComment({
			claude: {
				...claudeFound,
				findings: [{ ...finding, file: 'head/src/a.ts', detail: '@someone <!-- moa -->' }]
			},
			headSha: HEAD_SHA,
			repositoryUrl: 'https://github.com/ppuff1988/moa'
		});

		expect(comment).toContain(
			`[\`src/a.ts:12\`](https://github.com/ppuff1988/moa/blob/${HEAD_SHA}/src/a.ts#L12)`
		);
		expect(comment).not.toContain('@someone');
		expect(comment).not.toContain('<!-- moa -->');
	});
});

describe('Codex 審查結果', () => {
	const read = (input: Partial<Parameters<Gate['readCodexReview']>[0]>) =>
		gate.readCodexReview({
			issueComments: [],
			reviews: [],
			reviewComments: [],
			headSha: HEAD_SHA,
			...input
		});

	it('只採計目前 commit 的完成摘要', () => {
		expect(read({ issueComments: [codexSummary('completed')] }).completed).toBe(true);
		expect(read({ issueComments: [codexSummary('completed', OLD_SHA)] }).completed).toBe(false);
	});

	it('不採信其他帳號張貼的完成摘要', () => {
		const forged = { ...codexSummary('completed'), user: { login: 'someone' } };

		expect(read({ issueComments: [forged] }).completed).toBe(false);
	});

	it('額度用完的失敗摘要不算完成、不算發現問題，也不用等待', () => {
		// Codex 失敗時的摘要仍會帶 has_any_findings: true。
		expect(read({ issueComments: [codexSummary('failed', HEAD_SHA, true)] })).toEqual({
			completed: false,
			findings: 0,
			inProgress: false
		});
	});

	it('辨識仍在進行的審查', () => {
		expect(read({ issueComments: [codexSummary('in_progress')] }).inProgress).toBe(true);
		expect(read({ issueComments: [codexSummary('in_progress', OLD_SHA)] }).inProgress).toBe(false);
	});

	it('計入目前 commit 的逐行留言，忽略舊 commit', () => {
		const result = read({
			reviews: [
				{ id: 1, user: CODEX, commit_id: HEAD_SHA },
				{ id: 2, user: CODEX, commit_id: OLD_SHA }
			],
			reviewComments: [
				{ user: CODEX, pull_request_review_id: 1 },
				{ user: CODEX, pull_request_review_id: 2 }
			]
		});

		expect(result.findings).toBe(1);
	});

	it('摘要已標示有問題但逐行留言尚未出現時仍會擋下', () => {
		const result = read({ issueComments: [codexSummary('completed', HEAD_SHA, true)] });

		expect(result.findings).toBe(1);
	});
});

function createHarness(options: {
	comments?: unknown[] | (() => unknown[]);
	pulls?: Record<number, Record<string, unknown>>;
}) {
	const listComments = vi.fn();
	const listReviews = vi.fn();
	const listReviewComments = vi.fn();
	const defaultPull = {
		number: 164,
		state: 'open',
		draft: false,
		head: { sha: HEAD_SHA, repo: { full_name: 'ppuff1988/moa' } },
		base: { sha: 'base-sha', ref: 'main' }
	};
	const github = {
		paginate: vi.fn(async (endpoint: unknown) => {
			if (endpoint !== listComments) return [];
			return typeof options.comments === 'function' ? options.comments() : (options.comments ?? []);
		}),
		rest: {
			issues: { listComments, createComment: vi.fn(), updateComment: vi.fn() },
			pulls: {
				listReviews,
				listReviewComments,
				get: vi.fn(async ({ pull_number }: { pull_number: number }) => ({
					data: { ...defaultPull, number: pull_number, ...options.pulls?.[pull_number] }
				}))
			},
			repos: { createCommitStatus: vi.fn() }
		}
	};
	const core = {
		info: vi.fn(),
		notice: vi.fn(),
		warning: vi.fn(),
		setFailed: vi.fn(),
		setOutput: vi.fn()
	};
	const context = {
		repo: { owner: 'ppuff1988', repo: 'moa' },
		serverUrl: 'https://github.com',
		runId: 1,
		payload: {
			repository: { full_name: 'ppuff1988/moa' },
			workflow_run: { head_sha: HEAD_SHA, pull_requests: [{ number: 164 }] }
		}
	};
	return { github, core, context };
}

describe('AI Review workflow 步驟', () => {
	it('把目前 commit 標示為等待中並輸出審查對象', async () => {
		const harness = createHarness({});

		await gate.prepareReview(harness);

		expect(harness.github.rest.repos.createCommitStatus).toHaveBeenCalledWith(
			expect.objectContaining({ context: 'ai-review', state: 'pending', sha: HEAD_SHA })
		);
		expect(harness.core.setOutput).toHaveBeenCalledWith('pull_number', '164');
		expect(harness.core.setOutput).toHaveBeenCalledWith('base_sha', 'base-sha');
	});

	it.each([
		['draft', { draft: true }],
		['已關閉', { state: 'closed' }],
		['外部 fork', { head: { sha: HEAD_SHA, repo: { full_name: 'someone/moa' } } }],
		['過期 commit', { head: { sha: OLD_SHA, repo: { full_name: 'ppuff1988/moa' } } }]
	])('不審查%s的 PR', async (_name, pull) => {
		const harness = createHarness({ pulls: { 164: pull } });

		await gate.prepareReview(harness);

		expect(harness.github.rest.repos.createCommitStatus).not.toHaveBeenCalled();
		expect(harness.core.setOutput).not.toHaveBeenCalled();
	});

	it.each([
		['Codex 通過', [codexSummary('completed')], 'false'],
		['Codex 發現問題', [codexSummary('completed', HEAD_SHA, true)], 'false'],
		['Codex 額度用完', [codexSummary('failed', HEAD_SHA, true)], 'true'],
		['Codex 沒有啟動', [], 'true'],
		['Codex 只審查過舊 commit', [codexSummary('completed', OLD_SHA)], 'true']
	])('%s時決定是否執行 Claude', async (_name, comments, needsClaude) => {
		const harness = createHarness({ comments });

		await gate.prepareReview(harness);

		expect(harness.core.setOutput).toHaveBeenCalledWith('needs_claude', needsClaude);
	});

	it('先等進行中的 Codex 完成；逾時才改由 Claude 審查', async () => {
		let reads = 0;
		const finishing = createHarness({
			comments: () => [codexSummary(++reads === 1 ? 'in_progress' : 'completed')]
		});
		const sleep = vi.fn(async () => {});
		await gate.prepareReview({ ...finishing, sleep });
		expect(sleep).toHaveBeenCalledTimes(1);
		expect(finishing.core.setOutput).toHaveBeenCalledWith('needs_claude', 'false');

		const stuck = createHarness({ comments: [codexSummary('in_progress')] });
		await gate.prepareReview({ ...stuck, sleep });
		expect(stuck.core.setOutput).toHaveBeenCalledWith('needs_claude', 'true');
	});

	it.each([
		['沒有既有留言時不新增', [], 0],
		[
			'更新舊 commit 的留言',
			[{ id: 7, user: ACTIONS, body: '<!-- moa-claude-review -->\n舊結果' }],
			1
		]
	])('略過 Claude 仍可通過，%s', async (_name, existing, updates) => {
		const harness = createHarness({ comments: [codexSummary('completed'), ...existing] });

		await gate.finishReview({
			...harness,
			claude: gate.skippedClaude(),
			pullNumber: 164,
			headSha: HEAD_SHA
		});

		expect(harness.github.rest.repos.createCommitStatus).toHaveBeenLastCalledWith(
			expect.objectContaining({ state: 'success' })
		);
		expect(harness.github.rest.issues.createComment).not.toHaveBeenCalled();
		expect(harness.github.rest.issues.updateComment).toHaveBeenCalledTimes(updates);
		expect(harness.core.warning).not.toHaveBeenCalled();
	});

	it('同一個 commit 有多個 PR 時擋下，不共用審查結果', async () => {
		const harness = createHarness({ pulls: { 165: { base: { sha: 'main-sha', ref: 'main' } } } });
		harness.context.payload.workflow_run.pull_requests.push({ number: 165 });

		await gate.prepareReview(harness);

		expect(harness.github.rest.repos.createCommitStatus).toHaveBeenCalledWith(
			expect.objectContaining({ state: 'failure' })
		);
		expect(harness.core.setOutput).not.toHaveBeenCalled();
	});

	it('Codex 已開始時等它完成，並擋下後來發現的問題', async () => {
		let reads = 0;
		const harness = createHarness({
			comments: () => {
				reads += 1;
				return [
					reads === 1 ? codexSummary('in_progress') : codexSummary('completed', HEAD_SHA, true)
				];
			}
		});
		const sleep = vi.fn(async () => {});

		await gate.finishReview({
			...harness,
			claude: claudePassed,
			pullNumber: 164,
			headSha: HEAD_SHA,
			sleep
		});

		expect(sleep).toHaveBeenCalledTimes(1);
		expect(harness.github.rest.repos.createCommitStatus).toHaveBeenLastCalledWith(
			expect.objectContaining({ state: 'failure', sha: HEAD_SHA })
		);
	});

	it('Codex 額度用完時不等待，由 Claude 決定結果', async () => {
		const harness = createHarness({ comments: [codexSummary('failed', HEAD_SHA, true)] });
		const sleep = vi.fn(async () => {});

		await gate.finishReview({
			...harness,
			claude: claudePassed,
			pullNumber: 164,
			headSha: HEAD_SHA,
			sleep
		});

		expect(sleep).not.toHaveBeenCalled();
		expect(harness.github.rest.issues.createComment).toHaveBeenCalledOnce();
		expect(harness.github.rest.repos.createCommitStatus).toHaveBeenLastCalledWith(
			expect.objectContaining({ context: 'ai-review', state: 'success' })
		);
		expect(harness.core.setFailed).not.toHaveBeenCalled();
	});

	it('更新既有留言而不是重複張貼', async () => {
		const harness = createHarness({
			comments: [{ id: 7, user: ACTIONS, body: '<!-- moa-claude-review -->\n舊結果' }]
		});

		await gate.finishReview({
			...harness,
			claude: claudeUnavailable,
			pullNumber: 164,
			headSha: HEAD_SHA
		});

		expect(harness.github.rest.issues.updateComment).toHaveBeenCalledWith(
			expect.objectContaining({ comment_id: 7 })
		);
		expect(harness.github.rest.issues.createComment).not.toHaveBeenCalled();
		expect(harness.core.setFailed).toHaveBeenCalled();
	});
});

describe('AI Review workflow 權限', () => {
	const workflow = readFileSync(resolve(process.cwd(), '.github/workflows/ai-review.yml'), 'utf8');
	const claudeJob = workflow.slice(
		workflow.indexOf('\n  claude:'),
		workflow.indexOf('\n  decide:')
	);

	it('只有明確判定不需要時才略過 Claude', () => {
		expect(claudeJob).toContain("needs.prepare.outputs.needs_claude == 'true'");
		expect(workflow).toContain("process.env.NEEDS_CLAUDE === 'false'");
		expect(workflow).toContain('NEEDS_CLAUDE: ${{ needs.prepare.outputs.needs_claude }}');
	});

	it('只從 main 的可信版本啟動，並排除外部 fork', () => {
		expect(workflow).toContain('workflow_run:');
		expect(workflow).not.toMatch(/^ {2}pull_request(_target)?:/m);
		expect(workflow).toContain(
			'github.event.workflow_run.head_repository.full_name == github.repository'
		);
	});

	it('讀取 PR 內容的 job 只有唯讀權限與唯讀工具', () => {
		expect(claudeJob).toContain('permissions:\n      contents: read\n    outputs:');
		expect(claudeJob).not.toContain(': write');
		expect(claudeJob).not.toContain('secrets.PAT');
		expect(claudeJob).toContain('--restricted');
		expect(claudeJob).toContain('--safe-mode');
		expect(claudeJob).toContain('--tools "Read,Grep,Glob"');
		expect(claudeJob.match(/persist-credentials: false/g)).toHaveLength(2);
	});

	it('Claude 失敗時仍會執行判定', () => {
		expect(claudeJob).toContain('continue-on-error: true');
		expect(workflow).toContain('if: ${{ !cancelled() && needs.prepare.outputs.pull_number');
	});
});
