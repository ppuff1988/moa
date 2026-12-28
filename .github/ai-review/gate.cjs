// AI Review gate：由 .github/workflows/ai-review.yml 載入，一律使用 main 上的版本。
// 規則：以 Codex 的審查為準；Codex 沒有完成時才由 Claude 審查。
// 至少一個完成審查，且沒有發現問題，ai-review 才會通過。

const STATUS_CONTEXT = 'ai-review';
const CODEX_BOT = 'chatgpt-codex-connector[bot]';
const CODEX_SUMMARY_MARKER = 'codex-pull-request-review-summary';
const CLAUDE_COMMENT_AUTHOR = 'github-actions[bot]';
const CLAUDE_COMMENT_MARKER = '<!-- moa-claude-review -->';
const CODEX_WAIT_ATTEMPTS = 30;
const CODEX_WAIT_INTERVAL_MS = 20_000;
const STATUS_DESCRIPTION_LIMIT = 140;

const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const truncate = (text, limit) => (text.length > limit ? `${text.slice(0, limit - 1)}…` : text);

function notCompleted(reason) {
	return { completed: false, reason: truncate(reason, 300), summary: '', findings: [] };
}

/** Codex 已完成審查，因此沒有執行 Claude。 */
function skippedClaude() {
	return { ...notCompleted('Codex 已完成審查，不需要執行 Claude'), skipped: true };
}

function isFinding(value) {
	return (
		isRecord(value) &&
		typeof value.file === 'string' &&
		Number.isInteger(value.line) &&
		(value.severity === 'high' || value.severity === 'medium') &&
		typeof value.title === 'string' &&
		typeof value.detail === 'string'
	);
}

/** 解析 `claude -p --output-format json` 的輸出；任何不符預期的內容都視為未完成。 */
function readClaudeResult(raw) {
	let result;
	try {
		result = JSON.parse(raw);
	} catch {
		return notCompleted('沒有可解析的審查結果');
	}
	if (!isRecord(result)) return notCompleted('審查結果格式不正確');
	if (result.is_error !== false || result.subtype !== 'success') {
		const message = typeof result.result === 'string' ? result.result : String(result.subtype);
		return notCompleted(message);
	}

	const review = result.structured_output;
	if (
		!isRecord(review) ||
		typeof review.summary !== 'string' ||
		!Array.isArray(review.findings) ||
		!review.findings.every(isFinding)
	) {
		return notCompleted('審查結果格式不正確');
	}
	// 有發現就要擋下，即使 Claude 表示沒有讀完整份變更。
	if (review.review_completed !== true && review.findings.length === 0) {
		return notCompleted(`沒有讀完整份變更：${review.summary}`);
	}
	return { completed: true, reason: '', summary: review.summary, findings: review.findings };
}

/** 還原前一個 job 傳來的 readClaudeResult 結果；job 沒跑完時輸出會是空字串。 */
function parseClaudeOutput(output) {
	if (!output) return notCompleted('審查工作沒有完成');
	try {
		const review = JSON.parse(output);
		if (
			isRecord(review) &&
			typeof review.completed === 'boolean' &&
			Array.isArray(review.findings) &&
			review.findings.every(isFinding)
		) {
			return review;
		}
	} catch {
		// 與格式不正確相同處理。
	}
	return notCompleted('審查結果格式不正確');
}

function readCodexState(body) {
	const match = /<!-- codex-review-state:v1 (\{.*?\}) -->/.exec(body);
	if (!match) return null;
	try {
		const state = JSON.parse(match[1]);
		return isRecord(state) && isRecord(state.code_review) ? state.code_review : null;
	} catch {
		return null;
	}
}

/** 只採計 Codex 對目前 commit 的審查。 */
function readCodexReview({ issueComments, reviews, reviewComments, headSha }) {
	const shortSha = headSha.slice(0, 7);
	const currentReviewIds = new Set(
		reviews
			.filter((review) => review.user?.login === CODEX_BOT && review.commit_id === headSha)
			.map((review) => review.id)
	);
	const inlineFindings = reviewComments.filter(
		(comment) =>
			comment.user?.login === CODEX_BOT && currentReviewIds.has(comment.pull_request_review_id)
	).length;

	const summaries = issueComments
		.filter((comment) => comment.user?.login === CODEX_BOT)
		.map((comment) => comment.body || '')
		.filter((body) => body.includes(CODEX_SUMMARY_MARKER));
	const completedSummaries = summaries.filter(
		(body) => body.includes('✅ **Completed**') && body.includes(`\`${shortSha}\``)
	);
	const currentStates = summaries
		.map(readCodexState)
		.filter((state) => state?.commit_sha === headSha);

	const completed = completedSummaries.length > 0;
	// 摘要可能比逐行留言早出現，避免在這段空檔誤判為沒有問題。
	const summaryHasFindings =
		completed && currentStates.some((state) => state.has_any_findings === true);

	return {
		completed,
		findings: Math.max(inlineFindings, summaryHasFindings ? 1 : 0),
		inProgress:
			!completed &&
			currentStates.some((state) => !['completed', 'failed'].includes(String(state.status)))
	};
}

function decideGate({ codex, claude, headSha }) {
	const found = [];
	if (codex.findings > 0) found.push(`Codex ${codex.findings} 個`);
	if (claude.findings.length > 0) found.push(`Claude ${claude.findings.length} 個`);
	if (found.length > 0) {
		return { state: 'failure', description: `發現問題：${found.join('、')}` };
	}

	const passed = [];
	if (codex.completed) passed.push('Codex');
	if (claude.completed) passed.push('Claude');
	if (passed.length > 0) {
		return {
			state: 'success',
			description: `${passed.join('、')} 審查通過 (${headSha.slice(0, 7)})`
		};
	}
	return { state: 'failure', description: 'Codex 與 Claude 都沒有完成審查' };
}

/** 審查內容來自模型，避免觸發通知或混入隱藏標記。 */
function sanitize(text, limit) {
	return truncate(text, limit)
		.replace(/@(?=[\w-])/g, '@\u200b')
		.replace(/<!--/g, '&lt;!--');
}

function buildClaudeComment({ claude, headSha, repositoryUrl }) {
	const lines = [CLAUDE_COMMENT_MARKER];
	const commit = `\`${headSha.slice(0, 7)}\``;

	if (claude.skipped) {
		lines.push(`### Claude Review：⏭️ 未執行 (${commit})`, '', claude.reason);
		return lines.join('\n');
	}
	if (!claude.completed) {
		lines.push(`### Claude Review：⚠️ 沒有完成 (${commit})`, '', sanitize(claude.reason, 300));
		return lines.join('\n');
	}
	if (claude.findings.length === 0) {
		lines.push(
			`### Claude Review：✅ 沒有發現問題 (${commit})`,
			'',
			sanitize(claude.summary, 2000)
		);
		return lines.join('\n');
	}

	lines.push(
		`### Claude Review：❌ 發現 ${claude.findings.length} 個問題 (${commit})`,
		'',
		sanitize(claude.summary, 2000)
	);
	for (const finding of claude.findings) {
		const path = finding.file.replace(/^(?:\.\/)?head\//, '').replace(/[`\r\n]/g, '');
		const url = `${repositoryUrl}/blob/${headSha}/${path.split('/').map(encodeURIComponent).join('/')}#L${finding.line}`;
		const severity = finding.severity === 'high' ? '嚴重' : '中等';
		lines.push(
			'',
			`#### [${severity}] ${sanitize(finding.title.replace(/[\r\n]+/g, ' '), 200)}`,
			`[\`${path}:${finding.line}\`](${url})`,
			'',
			sanitize(finding.detail, 3000)
		);
	}
	return lines.join('\n');
}

async function setStatus({ github, context, sha, state, description }) {
	await github.rest.repos.createCommitStatus({
		owner: context.repo.owner,
		repo: context.repo.repo,
		sha,
		state,
		context: STATUS_CONTEXT,
		description: truncate(description, STATUS_DESCRIPTION_LIMIT),
		target_url: `${context.serverUrl}/${context.repo.owner}/${context.repo.repo}/actions/runs/${context.runId}`
	});
}

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

/** 讀取 Codex 對目前 commit 的審查；已經開始的審查會等它完成。 */
async function waitForCodex({ github, context, core, pullNumber, headSha, sleep }) {
	const pullTarget = {
		owner: context.repo.owner,
		repo: context.repo.repo,
		pull_number: pullNumber,
		per_page: 100
	};
	let codex;
	for (let attempt = 1; attempt <= CODEX_WAIT_ATTEMPTS; attempt += 1) {
		const [issueComments, reviews, reviewComments] = await Promise.all([
			github.paginate(github.rest.issues.listComments, {
				owner: context.repo.owner,
				repo: context.repo.repo,
				issue_number: pullNumber,
				per_page: 100
			}),
			github.paginate(github.rest.pulls.listReviews, pullTarget),
			github.paginate(github.rest.pulls.listReviewComments, pullTarget)
		]);
		codex = readCodexReview({ issueComments, reviews, reviewComments, headSha });
		// Codex 沒有啟動或額度用完時不等待；已經開始的審查則等它完成。
		if (!codex.inProgress || attempt === CODEX_WAIT_ATTEMPTS) break;
		core.info(`等待 Codex Review 完成 (${attempt}/${CODEX_WAIT_ATTEMPTS})`);
		await sleep(CODEX_WAIT_INTERVAL_MS);
	}
	return codex;
}

/** 找出這次 CI 對應的 PR，把 ai-review 設為等待中，並輸出後續 job 需要的 SHA 與是否需要 Claude。 */
async function prepareReview({ github, context, core, sleep = wait }) {
	const run = context.payload.workflow_run;
	const repository = context.payload.repository.full_name;
	const eligible = [];

	for (const associatedPR of run.pull_requests || []) {
		const { data: pr } = await github.rest.pulls.get({
			owner: context.repo.owner,
			repo: context.repo.repo,
			pull_number: associatedPR.number
		});
		if (
			pr.state !== 'open' ||
			pr.draft ||
			pr.head.repo?.full_name !== repository ||
			!['dev', 'main'].includes(pr.base.ref)
		) {
			core.notice(`跳過 PR #${pr.number}：不適用 AI Review`);
			continue;
		}
		if (pr.head.sha !== run.head_sha) {
			core.notice(`Skip stale CI for PR #${pr.number}: ${run.head_sha}`);
			continue;
		}
		eligible.push(pr);
	}

	if (eligible.length === 0) return;
	if (eligible.length > 1) {
		// status 綁定 commit 而不是 PR，不能用其中一個 PR 的審查放行另一個。
		const numbers = eligible.map((pr) => `#${pr.number}`).join('、');
		await setStatus({
			github,
			context,
			sha: run.head_sha,
			state: 'failure',
			description: `同一個 commit 有多個 PR（${numbers}），請只保留一個`
		});
		core.setFailed(`同一個 commit 有多個 PR：${numbers}`);
		return;
	}

	const [pr] = eligible;
	await setStatus({
		github,
		context,
		sha: pr.head.sha,
		state: 'pending',
		description: `等待 AI Review (${pr.head.sha.slice(0, 7)})`
	});
	core.setOutput('pull_number', String(pr.number));
	core.setOutput('head_sha', pr.head.sha);
	core.setOutput('base_sha', pr.base.sha);

	const codex = await waitForCodex({
		github,
		context,
		core,
		pullNumber: pr.number,
		headSha: pr.head.sha,
		sleep
	});
	core.setOutput('needs_claude', String(!codex.completed));
}

async function publishClaudeComment({ github, context, claude, pullNumber, headSha }) {
	const target = {
		owner: context.repo.owner,
		repo: context.repo.repo,
		issue_number: pullNumber
	};
	const body = buildClaudeComment({
		claude,
		headSha,
		repositoryUrl: `${context.serverUrl}/${context.repo.owner}/${context.repo.repo}`
	});
	const comments = await github.paginate(github.rest.issues.listComments, {
		...target,
		per_page: 100
	});
	const existing = comments.find(
		(comment) =>
			comment.user?.login === CLAUDE_COMMENT_AUTHOR &&
			(comment.body || '').startsWith(CLAUDE_COMMENT_MARKER)
	);
	if (existing) {
		await github.rest.issues.updateComment({
			owner: target.owner,
			repo: target.repo,
			comment_id: existing.id,
			body
		});
	} else if (!claude.skipped) {
		await github.rest.issues.createComment({ ...target, body });
	}
}

/** 合併 Codex 與 Claude 的結果，留言並寫入 ai-review status。 */
async function finishReview({ github, context, core, claude, pullNumber, headSha, sleep = wait }) {
	const codex = await waitForCodex({ github, context, core, pullNumber, headSha, sleep });

	const { data: pr } = await github.rest.pulls.get({
		owner: context.repo.owner,
		repo: context.repo.repo,
		pull_number: pullNumber
	});
	if (pr.head.sha === headSha) {
		await publishClaudeComment({ github, context, claude, pullNumber, headSha });
	}

	const decision = decideGate({ codex, claude, headSha });
	await setStatus({ github, context, sha: headSha, ...decision });
	core.info(
		`Codex 完成：${codex.completed}，問題 ${codex.findings}；` +
			`Claude 完成：${claude.completed}，問題 ${claude.findings.length}`
	);
	if (!claude.completed && !claude.skipped) core.warning(`Claude 沒有完成審查：${claude.reason}`);
	if (decision.state === 'success') core.notice(decision.description);
	else core.setFailed(decision.description);
}

module.exports = {
	buildClaudeComment,
	decideGate,
	finishReview,
	parseClaudeOutput,
	prepareReview,
	readClaudeResult,
	readCodexReview,
	skippedClaude
};
