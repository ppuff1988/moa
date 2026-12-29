/**
 * 自動玩家：7 個測試帳號加入真人所在的最新房間，輪到誰就替誰送出動作。
 * 動作大多隨機，不會推理；用途是讓一個人也能走完整場遊戲。
 *
 * 會直接讀取資料庫中的角色與房間密碼，因此只允許連到陪玩環境的資料庫。
 */
import pg from 'pg';

const { DATABASE_URL = '', APP_URL = '' } = process.env;
const { hostname, pathname } = new URL(DATABASE_URL || 'postgres://unset/unset');
if (hostname !== 'db' || pathname !== '/moa_bots' || process.env.NODE_ENV === 'production') {
	throw new Error('自動玩家只能在陪玩環境執行，請使用 npm run bots');
}

const MAX_PLAYERS = Number(process.env.BOTS_PLAYERS ?? 8);
const ATTACK_ME = process.env.BOTS_ATTACK_ME === 'true';
/** 每個動作前的停頓，讓真人看得清楚 */
const PACE_MS = 2500;
const POLL_MS = 1000;

const HUMAN_EMAIL = 'a@a.com';
const COLORS = ['紅', '橙', '黃', '綠', '藍', '紫', '黑', '白'];
/** 測試帳號原本以角色命名，容易和抽到的角色混淆 */
const NICKNAMES = {
	a: '小明',
	b: '阿華',
	c: '小美',
	d: '志豪',
	e: '怡君',
	f: '建宏',
	g: '雅婷',
	h: '俊傑'
};
/** 鑑人階段各角色要找的人；好人找老朝奉，鄭國渠不投票 */
const IDENTIFY_TARGET = { 老朝奉: 'xuYuan', 藥不然: 'fangZhen', 鄭國渠: null };

const pool = new pg.Pool({ connectionString: DATABASE_URL, max: 2 });
const query = async (text, values) => (await pool.query(text, values)).rows;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const shuffled = (list) =>
	list
		.map((item) => [Math.random(), item])
		.sort(([a], [b]) => a - b)
		.map(([, item]) => item);
const log = (...args) => console.log(new Date().toLocaleTimeString('zh-TW'), ...args);

const bots = Object.keys(NICKNAMES)
	.slice(1)
	.map((letter) => ({ email: `${letter}@${letter}.com`, password: letter }));

async function login(bot) {
	const response = await fetch(`${APP_URL}/api/auth/login`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ email: bot.email, password: bot.password })
	});
	if (!response.ok) throw new Error(`${bot.email} 登入失敗（${response.status}）`);
	bot.token = (await response.json()).token;
	const [user] = await query('SELECT id, nickname FROM users WHERE email = $1', [bot.email]);
	bot.userId = user.id;
	bot.name = user.nickname;
}

async function call(bot, method, path, body = {}, retried = false) {
	const response = await fetch(`${APP_URL}/api${path}`, {
		method,
		headers: { 'content-type': 'application/json', authorization: `Bearer ${bot.token}` },
		body: method === 'GET' ? undefined : JSON.stringify(body)
	});
	if (response.status === 401 && !retried) {
		await login(bot);
		return call(bot, method, path, body, true);
	}
	const data = await response.json().catch(() => ({}));
	if (method !== 'GET') {
		log(bot.name, path.split('/').pop(), response.status, data.message ?? data.error ?? '');
	}
	return { status: response.status, data };
}

async function findRoom() {
	const [room] = await query(
		`SELECT g.id, g.room_name, g.room_password, g.status,
			g.auto_assign_roles_and_colors AS auto, g.online_voting_enabled AS online
		FROM games g
		JOIN game_players p ON p.game_id = g.id
		JOIN users u ON u.id = p.user_id
		WHERE u.email = $1 AND p.room_presence = 'active' AND p.left_at IS NULL
			AND g.status NOT IN ('finished', 'terminated')
		ORDER BY g.created_at DESC LIMIT 1`,
		[HUMAN_EMAIL]
	);
	return room;
}

/** 真人已經離開的房間，自動玩家也跟著離開 */
async function leaveOtherRooms(room) {
	const stale = await query(
		`SELECT g.room_name, p.user_id
		FROM game_players p JOIN games g ON g.id = p.game_id
		WHERE p.user_id = ANY($1) AND p.room_presence = 'active' AND p.left_at IS NULL
			AND g.status NOT IN ('finished', 'terminated') AND g.id IS DISTINCT FROM $2::uuid`,
		[bots.map((bot) => bot.userId), room?.id ?? null]
	);
	for (const { room_name, user_id } of stale) {
		const bot = bots.find((item) => item.userId === user_id);
		await call(bot, 'POST', `/room/${room_name}/leave`);
	}
}

async function waitInLobby({ room, api, seats, present, seatOf }) {
	const absent = bots.find((bot) => !seatOf(bot));
	if (absent && seats.length < MAX_PLAYERS) {
		await call(absent, 'POST', '/room/join', {
			roomName: room.room_name,
			password: room.room_password
		});
		return;
	}
	if (!room.auto) return;
	for (const bot of present) {
		if (!seatOf(bot).is_ready) await call(bot, 'PATCH', `${api}/ready`, { isReady: true });
	}
}

/** 真人先選，自動玩家再選剩下的角色與顏色；真人改選後撞到的自動玩家會讓開 */
async function chooseRole({ api, seats, present, seatOf, isBot }) {
	if (seats.some((seat) => !isBot(seat) && !seat.is_ready)) return;
	const human = seats.find((seat) => !isBot(seat));
	const clashing = present.find(
		(item) => seatOf(item).is_ready && seatOf(item).role_id === human?.role_id
	);
	if (clashing) {
		await call(clashing, 'POST', `${api}/unlock-role`);
		return;
	}
	const bot = present.find((item) => !seatOf(item).is_ready);
	if (!bot) return;
	const taken = seats.filter((seat) => seat.is_ready);
	const { data } = await call(bot, 'GET', `/roles?playerCount=${seats.length}`);
	await call(bot, 'POST', `${api}/lock-role`, {
		roleId: data.roles.find((role) => !taken.some((seat) => seat.role_id === role.id)).id,
		color: COLORS.find((color) => !taken.some((seat) => seat.color === color))
	});
}

async function takeTurn({ api, seats, present, seatOf, isBot }, state) {
	const actor = present.find((bot) => seatOf(bot).id === state.currentActionPlayer?.id);
	if (!actor) return;
	await sleep(PACE_MS);

	const me = seatOf(actor);
	const others = seats.filter((seat) => seat.id !== me.id);
	const { skill } = (await call(actor, 'GET', `${api}/my-role`)).data;
	const beasts = shuffled((await call(actor, 'GET', `${api}/artifacts`)).data.artifacts);

	for (const beast of beasts.slice(0, skill.checkArtifact ?? 0)) {
		await call(actor, 'POST', `${api}/identify-artifact`, { artifactName: `${beast.animal}首` });
	}
	if (skill.swap && Math.random() < 0.7) await call(actor, 'POST', `${api}/swap-artifacts`);
	if (skill.block) {
		await call(actor, 'POST', `${api}/block-artifact`, { artifactId: pick(beasts).id });
	}
	if (skill.attack) {
		const human = others.find((seat) => !isBot(seat));
		const target = ATTACK_ME && human ? human : pick(others);
		await call(actor, 'POST', `${api}/attack-player`, { targetPlayerId: target.id });
	}
	if (skill.checkPeople) {
		// 已經鑑定過的玩家會回 400，換下一位
		for (const target of shuffled(others)) {
			const { status } = await call(actor, 'POST', `${api}/identify-player`, {
				targetPlayerId: target.id
			});
			if (status !== 400) break;
		}
	}

	const acted = new Set(state.actionedPlayers.map((player) => player.id));
	const waiting = seats.filter((seat) => !acted.has(seat.id));
	if (!waiting.length) {
		await call(actor, 'POST', `${api}/start-discussion`);
		return;
	}
	// 指定攻擊真人時，藥不然先行動，當輪就看得到被攻擊的畫面
	const attackerFirst = ATTACK_ME && waiting.some((seat) => isBot(seat) && seat.role === '藥不然');
	const next = pick(attackerFirst ? waiting.filter(isBot) : waiting);
	await call(actor, 'POST', `${api}/next-player`, { nextPlayerId: next.id });
}

async function voteOnline({ api, present }) {
	for (const bot of present) {
		const { status, data } = await call(bot, 'GET', `${api}/online-voting`);
		if (status !== 200 || data.hasSubmitted) continue;
		await sleep(PACE_MS / 3);
		const { artifacts } = (await call(bot, 'GET', `${api}/artifacts`)).data;
		const chips =
			data.round === 3 ? data.chipBalance : Math.floor(Math.random() * (data.chipBalance + 1));
		const votes = {};
		for (let index = 0; index < chips; index++) {
			const { id } = pick(artifacts);
			votes[id] = (votes[id] ?? 0) + 1;
		}
		await call(bot, 'POST', `${api}/online-voting`, { votes });
	}
}

async function identifyPlayers({ api, seats, present, seatOf }) {
	for (const bot of present) {
		const me = seatOf(bot);
		const target = me.role in IDENTIFY_TARGET ? IDENTIFY_TARGET[me.role] : 'laoChaoFeng';
		if (!target) continue;
		const { data } = await call(bot, 'GET', `${api}/identification-status`);
		if (data.hasVoted !== false) continue;
		await sleep(PACE_MS / 3);
		await call(bot, 'POST', `${api}/submit-identification`, {
			votes: { [target]: pick(seats.filter((seat) => seat.id !== me.id)).id }
		});
	}
}

async function step() {
	const room = await findRoom();
	await leaveOtherRooms(room);
	if (!room) return;

	const seats = await query(
		`SELECT p.id, p.user_id, p.is_ready, p.color, p.role_id, r.name AS role
		FROM game_players p LEFT JOIN roles r ON r.id = p.role_id
		WHERE p.game_id = $1 AND p.room_presence = 'active' AND p.left_at IS NULL
		ORDER BY p.joined_at`,
		[room.id]
	);
	const seatOf = (bot) => seats.find((seat) => seat.user_id === bot.userId);
	const table = {
		room,
		api: `/room/${encodeURIComponent(room.room_name)}`,
		seats,
		present: bots.filter(seatOf),
		seatOf,
		isBot: (seat) => bots.some((bot) => bot.userId === seat.user_id)
	};

	if (room.status === 'waiting') return waitInLobby(table);
	if (room.status === 'selecting') return chooseRole(table);
	if (!table.present.length) return;

	const { data: state } = await call(table.present[0], 'GET', `${table.api}/players`);
	const phase = state.currentRound?.phase;
	if (phase === 'action') return takeTurn(table, state);
	if (phase === 'voting' && room.online) return voteOnline(table);
	if (phase === 'identification') return identifyPlayers(table);
}

for (const [letter, nickname] of Object.entries(NICKNAMES)) {
	await query('UPDATE users SET nickname = $1 WHERE email = $2 AND is_test', [
		nickname,
		`${letter}@${letter}.com`
	]);
}
for (const bot of bots) await login(bot);
log('自動玩家就緒，等待真人建立房間');

for (;;) {
	try {
		await step();
	} catch (error) {
		log('錯誤', error.message);
	}
	await sleep(POLL_MS);
}
