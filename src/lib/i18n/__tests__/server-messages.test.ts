import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { DEFAULT_LOCALE, LOCALES } from '../locale';
import { getMessages } from '..';
import { findServerMessage, translateServerMessage } from '../server-messages';

const root = process.cwd();
const HAN = /\p{Script=Han}/u;
const translatedLocales = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE);

/** 不會顯示在網站畫面上的檔案：信件與驗證結果頁（階段 5）、測試端點、郵件佇列監控。 */
const IGNORED_FILES = [
	'src/lib/server/email.ts',
	'src/lib/server/email-queue.ts',
	'src/lib/server/email-worker.ts',
	'src/routes/api/auth/verify-email/+server.ts',
	'src/routes/api/email-queue/',
	'src/routes/api/test/'
];

/** 前端自行產生、和伺服器訊息走同一個顯示流程的錯誤。 */
const CLIENT_FILES = [
	'src/lib/composables/useJwtAuth.ts',
	'src/lib/composables/useRoomLobby.ts',
	'src/lib/services/discussionService.ts',
	'src/lib/utils/discussion.ts',
	'src/lib/utils/nextRound.ts'
];

/** 只在程式內部使用、不會顯示的文字。 */
const INTERNAL_TEXTS = new Set(['首', 'canAction 為 false', '玩家{}', '{}首']);

/** 屬於資料值，由字典的 `names` 對照，不是訊息。 */
function isName(text: string): boolean {
	const { names, common } = getMessages('zh-CN');
	return (
		[
			'姬云浮',
			'方震',
			'老朝奉',
			'未知',
			'未知角色',
			'鼠',
			'牛',
			'虎',
			'兔',
			'蛇',
			'羊',
			'猴',
			'狗',
			'橙',
			'紫',
			'黑',
			'白'
		].includes(text) ||
		names.role(text) !== text ||
		names.animal(text) !== text ||
		names.color(text) !== text ||
		names.camp(text) !== text ||
		names.gameResult(text) !== text ||
		names.identifiedPlayer(text) !== text ||
		common.colorLabel(text) === common.noColor
	);
}

function listFiles(directory: string): string[] {
	return readdirSync(join(root, directory), { recursive: true, withFileTypes: true })
		.filter((entry) => entry.isFile())
		.map((entry) => relative(root, join(entry.parentPath, entry.name)));
}

function serverFiles(): string[] {
	return [...listFiles('src/lib/server'), ...listFiles('src/routes')].filter(
		(file) =>
			file.endsWith('.ts') &&
			!file.includes('__tests__') &&
			!file.endsWith('.test.ts') &&
			(file.startsWith('src/lib/server/') ||
				file.endsWith('.server.ts') ||
				/\+server\.ts$/.test(file)) &&
			!IGNORED_FILES.some((ignored) => file.startsWith(ignored))
	);
}

/** 取出中文字串；樣板字串中的變數以 `{}` 表示。略過 console 與 SQL。 */
function chineseTexts(file: string): string[] {
	const source = ts.createSourceFile(
		file,
		readFileSync(join(root, file), 'utf8'),
		ts.ScriptTarget.Latest,
		true
	);
	const texts: string[] = [];

	const visit = (node: ts.Node): void => {
		if (ts.isCallExpression(node) && /^console\b/.test(node.expression.getText(source))) return;
		if (ts.isTaggedTemplateExpression(node)) return;

		let text: string | undefined;
		if (ts.isStringLiteralLike(node)) text = node.text;
		else if (ts.isTemplateExpression(node)) {
			text = node.head.text + node.templateSpans.map((span) => `{}${span.literal.text}`).join('');
		}
		if (text && HAN.test(text)) texts.push(text);
		ts.forEachChild(node, visit);
	};
	visit(source);
	return texts;
}

/** 變數可能是數字或名稱，兩種都試，任何一種有對照即可。 */
function hasTranslation(text: string, locale: (typeof LOCALES)[number]): boolean {
	return ['2', '許愿', '鼠'].some(
		(value) => findServerMessage(text.replaceAll('{}', value), locale) !== undefined
	);
}

const texts = [...new Set([...serverFiles(), ...CLIENT_FILES].flatMap(chineseTexts))].filter(
	(text) => !INTERNAL_TEXTS.has(text) && !isName(text)
);

describe('伺服器訊息對照', () => {
	it('有掃描到伺服器訊息', () => {
		expect(texts.length).toBeGreaterThan(200);
		expect(texts).toContain('Email 或密碼錯誤');
		expect(texts).toContain('成功攻擊 {}');
	});

	it.each(translatedLocales)('%s：每一則訊息都有對照，新增或改字時要同步更新', (locale) => {
		expect(texts.filter((text) => !hasTranslation(text, locale))).toEqual([]);
	});
});

describe('translateServerMessage', () => {
	it('繁體中文顯示原文', () => {
		expect(translateServerMessage('Email 或密碼錯誤', 'zh-TW')).toBe('Email 或密碼錯誤');
	});

	it.each([
		['Email 或密碼錯誤', '邮箱或密码错误'],
		['成功封鎖 龍首', '成功封锁 龙首'],
		['遊戲結束，許愿陣營獲勝！', '游戏结束，许愿阵营获胜！'],
		['第二回合已開始', '第二回合已开始'],
		['第 1 回合尚未完成投票結果公布', '第 1 回合尚未公布投票结果'],
		['6人局不能選擇藥不然', '6人局不能选择药不然'],
		['您的角色必須且只能指認老朝奉', '您的角色必须且只能指认老朝奉'],
		['發現重複的角色，請重新選擇：黃煙煙、鄭國渠', '发现重复的角色，请重新选择：黄烟烟、郑国渠'],
		['藥不然勝場榜・笑裡藏刀｜古董局中局 MOA', '药不然胜场榜・笑里藏刀｜古董局中局 MOA']
	])('简体中文：%s', (text, expected) => {
		expect(translateServerMessage(text, 'zh-CN')).toBe(expected);
	});

	it.each([
		['Email 或密碼錯誤', 'Incorrect email or password'],
		['成功封鎖 龍首', 'Blocked the Dragon head'],
		['遊戲結束，老朝奉陣營獲勝！', 'Game over! Counterfeiters win!'],
		['第二回合已開始', 'Round 2 has started'],
		['第 2 回合已自動開始', 'Round 2 has started automatically'],
		['還有 1 位玩家未選擇角色', '1 player has not chosen a role yet'],
		['還有 3 位玩家未準備完成', '3 players are not ready yet'],
		['6人局不能選擇鄭國渠', 'Zheng Guoqu is not available in a 6-player game'],
		[
			'發現重複的角色，請重新選擇：黃煙煙、鄭國渠',
			'Some players chose the same role. Please choose again: Huang Yanyan, Zheng Guoqu'
		],
		[
			'藥不然勝場榜・笑裡藏刀｜古董局中局 MOA',
			'Yao Buran leaderboard · The Smiling Dagger | The Deception of Antiques MOA'
		]
	])('English：%s', (text, expected) => {
		expect(translateServerMessage(text, 'en')).toBe(expected);
	});

	it('英文訊息沒有殘留中文', () => {
		const leftovers = texts
			.map((text) => findServerMessage(text.replaceAll('{}', '2'), 'en'))
			.filter((text) => text && HAN.test(text));
		expect(leftovers).toEqual([]);
	});

	it('玩家暱稱原樣保留', () => {
		expect(translateServerMessage('成功攻擊 龍龍與雞', 'zh-CN')).toBe('成功攻击 龍龍與雞');
	});

	it.each(['沒有對照的訊息', 'constructor', '__proto__', ''])('沒有對照時顯示原文：%j', (text) => {
		expect(translateServerMessage(text, 'zh-CN')).toBe(text);
	});
});
