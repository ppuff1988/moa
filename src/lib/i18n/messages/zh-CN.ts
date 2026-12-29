import { chineseNumeral } from '$lib/utils/round';

import {
	displayName,
	type AnimalName,
	type CampName,
	type ColorName,
	type GameResultName,
	type PlayerPlaceholder,
	type RoleName
} from '../names';
import type { Messages } from './zh-TW';

const role = displayName<RoleName>({
	許愿: '许愿',
	方震: '方震',
	黃煙煙: '黄烟烟',
	木戶加奈: '木户加奈',
	姬云浮: '姬云浮',
	老朝奉: '老朝奉',
	藥不然: '药不然',
	鄭國渠: '郑国渠',
	未知: '未知',
	未知角色: '未知角色'
});

const animal = displayName<AnimalName>({
	鼠: '鼠',
	牛: '牛',
	虎: '虎',
	兔: '兔',
	龍: '龙',
	蛇: '蛇',
	馬: '马',
	羊: '羊',
	猴: '猴',
	雞: '鸡',
	狗: '狗',
	豬: '猪'
});

const color = displayName<ColorName>({
	紅: '红',
	橙: '橙',
	黃: '黄',
	綠: '绿',
	藍: '蓝',
	紫: '紫',
	黑: '黑',
	白: '白'
});

const camp = displayName<CampName>({
	許愿陣營: '许愿阵营',
	老朝奉陣營: '老朝奉阵营',
	未知: '未知'
});

const gameResult = displayName<GameResultName>({ 勝利: '胜利', 失敗: '失败', 未知: '未知' });

const identifiedPlayer = displayName<PlayerPlaceholder>({ 無: '无', 未知: '未知' });

const NO_COLOR = '未设置颜色';

/** 简体中文字典，采用中国大陆用语。角色、獸首等資料值的鍵維持資料庫中的繁體原文。 */
export const zhCN: Messages = {
	locale: 'zh-CN',
	names: {
		role,
		animal,
		artifact: (artifact) => `${animal(artifact.replace(/首$/, ''))}首`,
		color,
		camp,
		gameResult,
		identifiedPlayer
	},
	language: {
		label: '语言',
		current: (name) => `语言：${name}`
	},
	common: {
		siteName: '古董局中局',
		shortName: '古董局中局',
		close: '关闭',
		confirm: '确认',
		cancel: '取消',
		processing: '处理中...',
		loading: '加载中...',
		networkError: '网络错误，请稍后再试',
		player: '玩家',
		backToHome: '返回首页',
		avatarAlt: (nickname: string) => `${nickname}的头像`,
		// 沒有顏色時伺服器回傳「未設定」
		colorLabel: (value: string) => (value === '未設定' ? NO_COLOR : `${color(value)}色`),
		artifact: '兽首',
		artifactName: (value: string) => `${animal(value)}首`,
		artifactStatue: (artifact: string) => `${artifact}雕像`,
		genuine: '真品',
		fake: '赝品',
		camps: { good: '许愿阵营', bad: '老朝奉阵营' },
		noColor: NO_COLOR,
		round: (round: number) => `第 ${round} 回合`,
		roundTitle: (round: number) => `第${chineseNumeral(round)}回合`,
		rank: (rank: number) => `第 ${rank} 名`,
		playerCount: (count: number) => `${count} 位玩家`,
		votes: (votes: number) => `${votes} 票`,
		voteUnit: () => '票',
		chips: (chips: number) => `${chips} 枚`,
		notSelected: '未入选'
	},
	errorPage: {
		notFoundTitle: '迷失古董局',
		notFoundSubtitle: '您寻找的宝物似乎已遗失在历史长河中',
		forbiddenTitle: '此路不通',
		forbiddenSubtitle: '您没有权限进入此处',
		serverErrorTitle: '局中局乱了',
		serverErrorSubtitle: '服务器遇到了一些问题，请稍后再试',
		defaultTitle: '出现问题',
		defaultSubtitle: '遇到了一些技术问题',
		goHome: '返回首页',
		goHomeSubtitle: '回到古董局中局的起点',
		footer: '传承千年智慧，品鉴古董真伪'
	},
	passwordInput: {
		label: '密码',
		placeholder: '请输入密码',
		show: '显示密码',
		hide: '隐藏密码'
	},
	auth: {
		backNavigation: '返回网站',
		backToHome: '返回首页',
		login: '登录',
		register: '注册',
		loggingIn: '登录中...',
		registering: '注册中...',
		loginWithGoogle: '使用 Google 账号登录',
		registerWithGoogle: '使用 Google 账号注册',
		or: '或',
		nickname: '昵称',
		nicknamePlaceholder: '请输入昵称',
		email: '邮箱',
		emailPlaceholder: '请输入邮箱',
		password: '密码',
		passwordPlaceholder: '请输入密码',
		newAccountPasswordPlaceholder: '请输入密码（至少 6 个字符）',
		confirmPassword: '确认密码',
		confirmPasswordPlaceholder: '请再次输入密码以确认',
		agreeToTermsPrefix: '我已阅读并同意',
		termsLink: '用户条款',
		forgotPasswordLink: '忘记密码？',
		toRegister: '还没有账号？点此注册',
		toLogin: '已有账号？点此登录',
		backToLogin: '返回登录',
		termsRequired: '请阅读并同意用户条款',
		passwordMismatch: '密码确认不一致',
		nicknameTooShort: '昵称至少需要 2 个字符',
		registeredCheckEmail: '注册成功！请前往您的邮箱完成验证',
		loginFailed: '登录失败，请检查输入数据',
		registerFailed: '注册失败，请检查输入数据',
		networkError: '网络错误，请稍后再试'
	},
	forgotPassword: {
		heading: '忘记密码',
		description: '输入您的邮箱，我们将发送密码重置链接给您',
		emailPlaceholder: '请输入您的邮箱',
		emailRequired: '请输入邮箱',
		submit: '发送重置链接',
		submitting: '发送中...',
		failed: '发送失败，请稍后再试',
		toRegister: '注册新账号'
	},
	resetPassword: {
		heading: '重置密码',
		validating: '正在验证重置链接...',
		invalidLink: '无效的重置链接',
		missingToken: '缺少重置 token',
		requestAgain: '重新申请重置链接',
		description: '请输入您的新密码',
		newPassword: '新密码',
		newPasswordPlaceholder: '请输入新密码（至少 6 个字符）',
		confirmNewPassword: '确认新密码',
		confirmNewPasswordPlaceholder: '请再次输入新密码',
		passwordRequired: '请输入新密码',
		passwordTooShort: '密码长度至少需要 6 个字符',
		submit: '重置密码',
		submitting: '重置中...',
		succeeded: '重置成功',
		failed: '重置失败，请稍后再试',
		redirecting: '3 秒后将自动跳转到登录页面...'
	},
	oauth: {
		sealGenuine: '真',
		sealFake: '赝',
		sealVerifying: '验',
		errorHeading: 'OAuth 验证失败',
		sessionExpired: '您的登录会话已过期或无效',
		possibleReasons: '可能的原因',
		reasonWaitedTooLong: '这可能是因为您在 OAuth 流程中等待太久（超过10分钟）',
		reasonRepeatedClick: '或是您重复点击了登录按钮',
		reasonRefreshed: '或是您刷新了此页面',
		retry: '重新登录',
		redirectCountdown: (seconds: number) => `${seconds} 秒后自动跳转`,
		processingHeading: '登录处理中',
		processingDescription: '正在完成登录流程，请稍候...',
		successHeading: '登录成功',
		successDescription: '即将为您跳转到首页...',
		failedHeading: '登录失败',
		verificationFailed: '登录验证失败，请重新尝试',
		unexpectedError: '发生错误，请重新登录',
		backToLoginPage: '返回登录页面'
	},
	authPageMeta: {
		login: {
			title: '登录｜古董局中局',
			description: '登录古董局中局非官方APP，与好友一起体验策略与推理的乐趣。'
		},
		register: {
			title: '注册｜古董局中局',
			description: '注册古董局中局非官方APP账号，免费使用在线桌游辅助工具。'
		},
		forgotPassword: {
			title: '忘记密码｜古董局中局',
			description: '申请重置古董局中局非官方APP的登录密码。'
		},
		resetPassword: {
			title: '重置密码｜古董局中局',
			description: '设置新的古董局中局非官方APP登录密码。'
		},
		oauthSuccess: {
			title: '登录成功｜古董局中局',
			description: '古董局中局非官方APP第三方账号登录成功。'
		},
		oauthError: {
			title: '登录失败｜古董局中局',
			description: '古董局中局非官方APP第三方账号登录失败。'
		},
		verification: {
			title: '账号验证｜古董局中局',
			description: '古董局中局非官方APP账号验证。'
		}
	},
	roomForm: {
		create: '创建房间',
		creating: '创建中...',
		createFailed: '创建房间失败',
		join: '加入房间',
		joining: '加入中...',
		joinFailed: '加入房间失败',
		roomName: '房间名称',
		roomNamePlaceholder: '请输入要加入的房间名称',
		roomNameRequired: '请输入房间名称',
		roomNameTooShort: '房间名称至少需要 1 个字符',
		password: '房间密码',
		passwordPlaceholder: '请输入房间密码',
		passwordRequired: '请输入房间密码',
		passwordTooShort: '房间密码至少需要 3 个字符',
		seating: '座位安排',
		randomSeating: '随机座位',
		randomSeatingDescription: '适合在线上玩，开局时由系统随机安排。',
		manualSeating: '按现场座位',
		manualSeatingDescription: '房主按现场座位排列，开局后固定。',
		seatingHelp: '座位安排与在线投票、自动选角分开设置。',
		autoAssign: '自动分配角色与颜色',
		autoAssignDescription: '所有玩家准备后，系统会在游戏开始时随机分配。',
		onlineVoting: '在线投票',
		onlineVotingDescription: '每位玩家自行分配筹码；未使用可累积，第三轮必须全部投出。',
		roomNameGenerated: '系统将自动为您生成房间名称'
	},
	roomHeader: {
		room: '房间',
		yourIdentity: '你的身份',
		you: '你',
		role: (roleName: string) => `角色 · ${role(roleName)}`,
		yourChipColor: (color: string) => `你的筹码颜色：${color}`,
		sameTeam: '同队',
		teammateIdentity: '队友身份',
		teammate: '队友',
		teammateChipColor: (color: string) => `队友筹码颜色：${color}`,
		playerCount: '玩家数',
		autoAssign: '自动分配',
		autoAssignTitle: '角色与颜色会在游戏开始时随机分配',
		onlineVoting: '在线投票',
		onlineVotingTitle: '所有玩家将自行提交投票筹码',
		status: '状态',
		playersNeeded: (count: number) => `还需 ${count} 人`,
		canStart: '可以开始',
		roleSelection: '选角',
		selectedCount: (ready: number, total: number) => `${ready}/${total} 已选`,
		viewHistory: '查看行动历史',
		startGame: '开始游戏',
		selectRoles: '选择角色'
	},
	leaveRoom: {
		leave: '离开房间',
		confirmTitle: '确认离开房间',
		confirmMessage: '确定要离开房间吗？',
		confirm: '确认离开',
		failed: '离开房间失败',
		error: '离开房间时发生错误'
	},
	lobby: {
		pageTitle: (roomName: string) => `游戏大厅 - ${roomName} - 古董局中局非官方APP`,
		pageDescription: (roomName: string) => `在房间 ${roomName} 的游戏大厅等待其他玩家加入`,
		loadingRoom: '加载房间中...',
		confirmSeatsFirst: '请先确认并保存下方的座位安排',
		waitingForPlayers: '等待更多玩家加入',
		waitingForReady: '等待所有玩家准备',
		waitingForHost: '等待房主开始游戏',
		onlineVotingNotice: '本房间采用在线投票',
		onlineVotingRules: '每轮每人获得 2 枚筹码，未使用可累积；第三轮必须全部投出。',
		players: (count: number) => `房间玩家 (${count})`,
		authFailed: '认证失败，请重新登录',
		notInRoom: '您不在此房间中',
		roomNotFound: '房间不存在',
		loadFailed: '加载房间失败，请重试',
		playerJoined: (nickname: string) => `${nickname} 加入了房间`,
		playerLeft: (nickname: string) => `${nickname} 离开了房间`,
		youWereKicked: '您已被房主踢出房间',
		playerKicked: (nickname: string) => `${nickname} 被踢出房间`,
		gameStarting: '游戏即将开始！',
		selectionStarted: '选角阶段已开始',
		forceEnded: '由于人数不足，游戏已强制结束',
		roomClosed: '房间已关闭',
		unknownError: '发生错误',
		leftRoom: '已离开房间',
		startSelectionFailed: '开始选角失败',
		startGameFailed: '开始游戏失败',
		updateReadyFailed: '更新准备状态失败',
		kickSucceeded: '已踢出玩家',
		kickFailed: '踢出玩家失败',
		kickConfirm: (nickname) =>
			`确定要将“${nickname}”移出房间吗？对方要重新输入房号与密码才能回来。`,
		kickConfirmButton: '移出房间'
	},
	seating: {
		heading: '座位安排',
		randomDescription: '随机座位・开局时抽出一圈座位，三轮固定。',
		manualDescription: '按现场座位・从房主开始，按左手边的方向排一圈，最后回到第一位。',
		moveForward: (nickname: string) => `将${nickname}往前移`,
		moveBackward: (nickname: string) => `将${nickname}往后移`,
		saving: '保存中…',
		confirmSeats: '确认现场座位',
		unsavedChanges: '有尚未保存的调整',
		circle: (nicknames: string) => `${nicknames} → 回到第一位`,
		waitingForHost: '等待房主按现场位置确认座位。',
		yourLeft: '你的左边：',
		yourRight: '你的右边：',
		rosterChanged: '玩家名单已变动，请重新确认座位',
		loadFailed: '座位加载失败',
		saved: '座位已保存，请大家核对左右邻居',
		saveFailed: '保存失败'
	},
	playerCard: {
		locked: '已锁定',
		unlocked: '未锁定',
		kick: '踢出玩家',
		host: '房主',
		statusLabel: '状态：',
		ready: '已准备',
		notReady: '未准备',
		autoAssignNote: '角色与颜色将于游戏开始时揭晓',
		roleLabel: '角色:',
		colorLabel: '颜色:',
		roleSelected: '已选择',
		noRole: '未选角色',
		noColor: '未选颜色',
		chooseRole: '角色选择',
		rolePlaceholder: '请选择角色',
		chooseColor: '颜色选择',
		colorPlaceholder: '请选择颜色',
		cancelReady: '取消准备',
		getReady: '准备好了',
		lock: '锁定',
		unlock: '取消锁定',
		loadRolesFailed: '获取角色列表失败',
		unlockFailed: '取消锁定失败',
		selectionRequired: '请先选择角色和颜色',
		lockFailed: '锁定失败'
	},
	actionPhase: {
		identificationTitle: '阶段一：鉴定兽首',
		skillTitle: '阶段二：使用技能',
		assignTitle: '阶段三：指派玩家',
		identificationStep: '鉴定',
		skillStep: '技能',
		assignStep: '指派',
		currentPlayer: '当前玩家',
		waiting: '等待中...',
		collapseOrder: '收起顺序',
		expandOrder: '展开顺序',
		actionOrder: '行动顺序'
	},
	assignPhase: {
		loadingPlayers: '加载玩家列表中...',
		allActed: '所有玩家已完成行动',
		roundActionsFinished: '本回合行动阶段结束，准备进入讨论',
		enterDiscussion: '进入讨论阶段',
		heading: '指派下一位行动者',
		description: (count: number) => `选择尚未行动的玩家 · 还有 ${count} 位玩家待指派`
	},
	blockedAction: {
		identify: '本回合鉴定会失败，请照常点选兽首，再指派下一位',
		skill: '本回合技能会失败，请照常操作，再指派下一位'
	},
	skill: {
		completed: '已完成',
		available: '可使用',
		usedThisRound: '本回合技能已使用',
		good: '好人',
		bad: '坏人',
		identifyPlayer: '鉴定玩家',
		identifyPlayerDescription: '查看一位玩家的阵营身份',
		chooseTarget: '选择目标玩家',
		identifyResults: '鉴定结果',
		block: '封锁兽首',
		blockDescription: '阻止其他玩家获取特定兽首',
		chooseArtifactToBlock: '选择要封锁的兽首',
		blockHint: '请点击上方的兽首图标进行选择',
		confirmBlock: (artifact: string) => `确认封锁${artifact}`,
		selectArtifactFirst: '请先选择兽首',
		attack: '偷袭玩家',
		attackDescription: '目标有一轮无法鉴定或使用技能：尚未行动者本轮生效，已行动者下一轮生效',
		confirmIdentifyPlayer: '确认鉴定',
		confirmAttack: '确认偷袭',
		selectPlayerFirst: '请先选择玩家',
		chooseAttackTarget: '选择偷袭目标',
		swap: '交换真伪',
		swapDescription: '交换两个兽首的真伪属性',
		swapHint: '点击按钮交换两个随机兽首的真伪属性',
		performSwap: '执行交换技能',
		finish: '完成技能阶段',
		loading: '加载技能信息中...'
	},
	identifyPhase: {
		heading: '鉴人阶段',
		description: '并未找出全部真品，投票找出目标角色',
		progress: (voted: number, total: number) => `投票进度: ${voted} / ${total}`,
		allVoted: '全员已投票',
		findLaoChaoFeng: '许愿阵营：找出老朝奉',
		findLaoChaoFengHint: '需过半数票选才能成功找出 (+1分)',
		findXuYuan: '老朝奉：找出许愿',
		findXuYuanHint: '找出许愿则老朝奉不失分，否则许愿阵营 +2分',
		findFangZhen: '药不然：找出方震',
		findFangZhenHint: '找出方震则药不然不失分，否则许愿阵营 +1分',
		noVoteRights: '您的角色在鉴人阶段没有投票权',
		currentRole: (roleName: string) => `当前角色: ${role(roleName)}`,
		noRole: '未分配角色',
		pleaseWait: '请等待其他玩家完成投票...',
		submit: '提交鉴人投票',
		zhengGuoQuNoVote: '郑国渠在鉴人阶段没有投票权',
		waitingForOthers: '等待其他玩家完成投票...',
		submittedWaiting: '已提交投票，等待其他玩家...',
		currentProgress: (voted: number, total: number) => `当前进度: ${voted} / ${total}`,
		publishing: '公布中...',
		publish: '公布鉴人结果',
		publishHint: '所有玩家已完成投票，点击按钮公布最终结果',
		submitted: '已提交鉴人投票',
		submitFailed: '提交失败',
		submitNetworkError: '提交失败，请检查网络连接',
		publishFailed: '公布失败',
		publishNetworkError: '公布失败，请检查网络连接',
		playerVoted: (voted: number, total: number) => `有玩家完成投票 (${voted}/${total})`
	},
	discussion: {
		label: '讨论与私人笔记',
		heading: (round: number) => `第 ${round} 轮・讨论`,
		showNotes: '私人笔记',
		hideNotes: '收起私人笔记',
		viewSeats: '查看座位 ›',
		retry: '重试',
		loadFailed: '加载失败',
		loading: '加载座位与笔记中…',
		noteRound: '笔记回合',
		round: (round: number) => `第 ${round} 轮`,
		roundInAction: (round: number) => `第 ${round} 轮（行动中）`,
		referenceLabel: '本轮参考信息',
		viewLabel: '笔记视图',
		byPlayer: '按玩家记录',
		byArtifact: '按兽首对照',
		privacy: '私人笔记・只有你看得到',
		conflict: '有版本冲突',
		notSynced: '尚未同步',
		saving: '保存中…',
		saved: '已保存',
		readOnly: '游戏已结束，笔记仅供回看。',
		sort: '排序',
		bySpeaking: '按发言',
		byAction: '按行动',
		noSeats: '此局没有座位记录，按行动顺序查看。',
		availableAfterDiscussion: '本轮进入讨论后即可记录；可切换回合查看先前笔记。',
		roundArtifactsLabel: '本轮兽首・我的鉴定',
		roundArtifacts: '本轮兽首',
		myIdentification: '我的鉴定',
		myIdentificationResult: (result: string) => `我的鉴定：${result}`,
		artifactSuffix: '首',
		artifactResult: (artifact: string, result: string) => `${artifact}：${result}`,
		notIdentified: '未鉴定',
		claims: { genuine: '真', fake: '伪', unable: '无法鉴定' },
		claimComparison: '说法对照',
		notRecorded: '未记录',
		attackedUnable: '被攻击・无法鉴定',
		actionPosition: (position: number) => `第 ${position} 位行动`,
		notActed: '尚未行动',
		speakingPosition: (position: string | number) => `发言 ${position}`
	},
	notes: {
		attackedSummary: '自述被攻击・本轮无法鉴定',
		claimSummary: (value: string, claim: string) => `${animal(value)}：${claim}`,
		summarySeparator: '／',
		hasMemo: '有备注',
		empty: '尚未记录',
		selfSuffix: '（你）',
		alignments: { good: '偏好人', unknown: '未判断', bad: '偏坏人' },
		alignmentLabel: (nickname: string) => `${nickname}的阵营判断`,
		myAlignment: '我的阵营判断',
		alignmentHint: '个人推测，只有你看得到；按笔记回合保存。',
		recordClaim: (nickname: string, artifact: string) => `记录${nickname}的${artifact}说法`,
		attacked: '被攻击',
		memo: '备注（选填）',
		conflictMessage: '另一个标签页或设备已修改此笔记，本次输入仍保留。',
		useCloud: '使用云端版本',
		keepMine: '保留本次修改',
		claimTitle: (nickname: string, artifact: string) => `${nickname}的${artifact}说法`,
		claimTitleFallback: '兽首说法',
		attackedOption: '被攻击（无法鉴定）',
		clear: '清除记录',
		claimHint:
			'被攻击会套用至此玩家整轮，清除本轮兽首说法；改选其他状态或清除记录会取消整轮被攻击。备注会保留。',
		notSyncedRetry: '尚未同步，请重试',
		unsyncedDraft: '有尚未同步的草稿，请重试'
	},
	seatOrder: {
		title: '固定座位',
		description: '沿箭头指向左邻，最后接回 1 号。三轮座位固定。',
		circleLabel: '按左邻方向的固定座位',
		position: (from: number, to: number) => `${from} 号 → ${to} 号`,
		noSeats: '此局没有座位记录，可按行动顺序查看笔记。'
	},
	artifacts: {
		expand: '展开兽首',
		collapse: '收起兽首',
		unable: '无法鉴定',
		notIdentified: '未鉴定',
		removeChip: (artifact: string) => `减少投给${artifact}的筹码`,
		addChip: (artifact: string) => `增加投给${artifact}的筹码`,
		tapToIdentify: '点击上方的兽首进行鉴定',
		remaining: '剩余鉴定次数',
		allUsed: '已用完所有鉴定次数',
		roleCannotIdentify: '你的角色无法鉴定兽首'
	},
	voting: {
		phase: '投票阶段',
		onlineHeading: '把筹码放到生肖下方',
		progressLabel: '投票提交进度',
		submitted: '已提交',
		loadingChips: '正在加载筹码...',
		chipsInHand: '手中筹码',
		chipsOnTable: '已放上桌',
		chipsMustUse: '仍须投出',
		chipsKept: '提交后保留',
		submittedPlayers: '已提交玩家',
		submissionStatus: '提交状态',
		noneSubmitted: '尚未有人提交',
		playerSubmitted: (color: string) => `${color}已提交`,
		locked: '你的投票已锁定',
		lockedHint: '等待其他玩家提交；全员完成前不会公开票数。',
		finalRoundWarning: (chips: number) => `第三轮必须再分配 ${chips} 枚筹码才能提交。`,
		keepAll: '确认保留全部筹码',
		submitChips: (chips: number) => `确认提交 ${chips} 枚筹码`,
		hostDescription: '请为每个兽首分配投票数',
		guestDescription: '房主正在设置投票数',
		submitResult: '提交投票结果',
		hostSetting: '房主设置中',
		confirmHeading: '确认本轮投票',
		zeroVotes: '本轮不投筹码，全部保留至下一轮。',
		cannotUndo: '提交后不可取消或修改。',
		submitting: '提交中...',
		confirmAndLock: '确认并锁定',
		confirmDescription: '请确认以下投票结果：',
		revealWarning: '提交后将公布排名第二的兽首真伪',
		confirmSubmit: '确认提交',
		needOneVote: '请至少为一个兽首分配投票数',
		submitSuccess: '投票提交成功',
		submitFailed: '提交投票失败',
		submitNetworkError: '提交投票失败，请检查网络连接',
		loadFailed: '加载投票状态失败',
		loadNetworkError: '加载投票状态失败，请检查网络连接',
		finalRoundRemaining: (chips: number) => `第三轮还有 ${chips} 枚筹码必须投出`,
		votesLocked: '投票已锁定，无法修改'
	},
	voteResult: {
		collapse: '收起结果',
		expand: '查看投票结果',
		title: '投票结果公布',
		description: '本回合投票已完成',
		resultsLabel: '四个兽首投票结果',
		goldMedal: '第一名金牌',
		silverMedal: '第二名银牌',
		colorVotes: (artifact: string) => `${artifact}颜色票数`,
		noChips: '本轮无筹码',
		chipLabel: (label: string, chips: number) => `${label}筹码 ${chips} 枚`,
		firstPlacePending: '第一名 · 真伪待揭晓',
		secondPlace: (authenticity: string) => `第二名 · ${authenticity}`,
		pending: '待揭晓',
		loading: '加载投票结果中...',
		starting: '启动中...',
		startRound: (round: number) => `开始第${chineseNumeral(round)}回合`,
		syncFailed: '下一回合已开始，但页面同步失败，请刷新',
		startFailed: '开始下一回合失败',
		startNetworkError: '开始下一回合失败，请检查网络连接'
	},
	settlement: {
		calculating: '计算中...',
		calculate: '进行游戏结算',
		wins: (winner: string) => `${camp(winner)}获胜！`,
		failed: '结算失败',
		networkError: '结算失败，请检查网络连接'
	},
	finalResult: {
		redSide: '红方',
		blackSide: '黑方',
		heading: '最终结算',
		wins: '获胜',
		note: '三轮鉴定与角色判定均已完成',
		scoreSummary: (score: number, threshold: number) =>
			`许愿阵营最终得分 ${score}，胜利门槛 ${threshold}`,
		score: '许愿阵营得分',
		finalScore: '许愿阵营最终得分',
		thresholdReached: '已越过胜利门槛',
		pointsToThreshold: (points: number) => `距离门槛 ${points} 分`,
		artifactsKicker: '三轮入选记录',
		artifactsHeading: '兽首鉴定结果',
		genuineOfTwo: '/ 2 真品',
		roundRank: (rank: number) => `本回合第 ${rank} 名`,
		emptyRound: '本回合没有入选记录',
		identificationKicker: '终局角色判定',
		identificationHeading: '鉴人阶段结果',
		identifications: {
			laoChaoFeng: { label: '阵营判定', from: '许愿阵营', objective: '找出老朝奉' },
			xuYuan: { label: '反制判定', from: '老朝奉', objective: '找出许愿' },
			fangZhen: { label: '角色判定', from: '药不然', objective: '找出方震' }
		},
		success: '判定成功',
		failure: '判定失败',
		target: '投票目标',
		none: '无',
		actual: '实际身份',
		notRevealed: '未公开',
		requiredVotes: '得票门槛',
		scoring: '计分结果',
		awarded: (points: number) => `许愿阵营 +${points}`,
		viewVotes: '查看投票明细',
		voterCount: (count: number) => `${count} 人`,
		playersKicker: '全员身份公开',
		playersHeading: '玩家角色',
		unknownRole: '未知角色'
	},
	history: {
		title: '回合历史',
		loading: '加载中...',
		playerColor: '玩家颜色：',
		role: '角色：',
		currentRound: '当前回合：',
		inProgress: '进行中',
		playerOrder: '玩家行动顺序',
		orderLabel: (round: number) => `第 ${round} 回合玩家顺序`,
		you: '你',
		myOrder: (position: number, total: number) =>
			`我的行动顺序：第 ${position} 位（共 ${total} 位玩家）`,
		voteResultLabel: (round: number) => `第 ${round} 回合投票结果`,
		voteResult: '投票结果',
		firstPlace: '第一名',
		secondPlace: '第二名',
		firstPlaceVotes: (votes: number) => `${votes} 票 · 真伪未公开`,
		secondPlaceVotes: (votes: number, authenticity: string) => `${votes} 票 · ${authenticity}`,
		chipDetails: '四兽首票数与筹码明细',
		artifactCount: (count: number) => `${count} 个兽首`,
		selected: '入选',
		noChipDetails: '无玩家筹码明细',
		chipLabel: (nickname: string, color: string, chips: number) =>
			`${nickname}的${color}筹码 ${chips} 枚`,
		attackedWarning: '本回合你被攻击了，无法执行任何行动！',
		actionsHeading: '已执行的行动：',
		attackedNoAction: '因被攻击而无法行动',
		noActions: '尚未执行任何行动',
		noRounds: '游戏尚未开始任何回合',
		loadFailed: '获取数据失败',
		unavailable: '无法获取行动历史',
		networkError: '网络错误',
		actionTypes: {
			identify_artifact: '鉴定宝物',
			identify_player: '鉴定玩家',
			attack_player: '攻击玩家',
			block_artifact: '封锁宝物',
			swap_artifacts: '交换真伪',
			fool_player: '迷惑玩家',
			blocked_by_attack: '被攻击无法行动',
			skip: '跳过',
			unknown: '未知行动'
		},
		phases: {
			action: '行动阶段',
			discussion: '讨论阶段',
			voting: '投票阶段',
			result: '投票结果',
			identification: '鉴人阶段',
			completed: '游戏结束'
		},
		details: {
			artifact: (artifact: string) => `宝物：${animal(artifact.replace(/首$/, ''))}首`,
			unable: '无法鉴定',
			result: (result: string) => `结果：${result}`,
			targetPlayer: (nickname: string) => `目标玩家：${nickname}`,
			attackedUnableToIdentify: '自己被攻击无法鉴定',
			identifyResult: (value: string) => `鉴定结果：${value}`,
			affectedInRound: (round: string) => `将在第 ${round} 回合受影响`,
			blockedInRound: (round: string) => `该玩家将在第 ${round} 回合无法行动`,
			attackedUnableToBlock: '被攻击无法封锁',
			artifactBlocked: '该宝物已被封锁',
			attackedUnableToSwap: '被攻击无法交换真伪',
			swappedCount: (count: number) => `交换了 ${count} 个宝物的真伪`,
			swapped: '交换了本回合宝物的真伪',
			playerFooled: '该玩家被迷惑'
		}
	},
	game: {
		pageTitle: (roomName: string) => `游戏中 - ${roomName} - 古董局中局非官方APP`,
		pageDescription: (roomName: string) => `正在房间 ${roomName} 进行古董局中局桌游对局`,
		loading: '加载游戏中...',
		waitingForSync: '连接不稳，正在等待同步最新状态…',
		loadingResult: '加载最终结果中...',
		nameSeparator: '、',
		leftRoom: '已离开房间，等待玩家重新加入',
		waitingForPlayer: { before: '等待', after: '行动中...' },
		waitingForOthers: '等待其他玩家行动中...',
		startVoting: '开始投票',
		waitForHost: '讨论完毕后，由房主开始投票。',
		confirmIdentifyTitle: '确认鉴定',
		confirmIdentify: (artifact: string) => `确定要鉴定 ${artifact} 吗？`,
		confirmIdentifyFallback: '确定要鉴定此兽首吗？',
		staleTitle: '数据已过期',
		staleMessage: '兽首数据还停留在上一回合，请刷新页面以获取最新数据。',
		reload: '刷新',
		assignNext: '请指派下一位玩家',
		noIdentificationsLeft: '你已经用完所有鉴定次数',
		artifactUnavailable: '此兽首无法鉴定',
		identified: (artifact: string, result: string) => `你鉴定了${artifact}，结果：${result}`,
		identificationsLeft: (count: number) => `你还可以再鉴定 ${count} 次`,
		unableToIdentify: (artifact: string) => `${artifact}无法鉴定`,
		identifyNetworkError: '鉴定兽首失败，请检查网络连接',
		noPlayerChecksLeft: '你没有剩余的鉴人次数',
		alreadyIdentified: (nickname: string, value: string) =>
			`你已经鉴定过 ${nickname}，阵营：${value}`,
		identifiedPlayer: (nickname: string, value: string) => `你鉴定了 ${nickname}，阵营：${value}`,
		playerUnavailable: '无法鉴定此玩家',
		identifyPlayerFailed: '鉴定失败',
		identifyPlayerNetworkError: '鉴定玩家失败，请检查网络连接',
		noBlocksLeft: '你没有剩余的封锁次数',
		blocked: (artifact: string) => `成功封锁 ${artifact}`,
		blockFailed: '封锁兽首失败',
		blockNetworkError: '封锁兽首失败，请检查网络连接',
		noAttacksLeft: '你没有剩余的攻击次数',
		attacked: (nickname: string) => `成功攻击 ${nickname}`,
		attackFailed: '攻击失败',
		attackNetworkError: '攻击玩家失败，请检查网络连接',
		noSwapsLeft: '你没有剩余的交换次数',
		swapped: '交换真伪成功',
		swapFailed: '交换真伪失败',
		swapNetworkError: '交换真伪失败，请检查网络连接',
		assigned: (nickname: string) => `你指派了 ${nickname} 作为下一位玩家`,
		assignFailed: '指派下一位玩家失败',
		assignNetworkError: '指派下一位玩家失败，请检查网络连接',
		discussionStarted: '已进入讨论阶段',
		discussionFailed: '进入讨论阶段失败',
		discussionNetworkError: '进入讨论阶段失败，请检查网络连接',
		votingStarted: '投票阶段已开始',
		votingFailed: '开始投票失败',
		votingNetworkError: '开始投票失败，请检查网络连接',
		alreadyFinished: (winner: string) => `游戏已结束！${camp(winner)}获胜！`,
		finished: (winner: string) => `游戏结束！${camp(winner)}获胜！`,
		resultPublished: '投票结果已公布',
		roundStarted: (round: number) => `第 ${round} 回合已开始`,
		identificationStarted: '进入鉴人阶段',
		roomLoadFailed: '加载房间失败',
		loadNetworkError: '加载游戏失败，请检查网络连接'
	},
	honors: {
		overall: { title: '鉴局魁首', comment: '千局磨一眼，胜负见真章。', seal: '魁' },
		fallback: { title: '角色名家', comment: '每一场胜利，都是入局的证明。', seal: '席' },
		// 以数据库中的角色名称为键
		roles: {
			許愿: { title: '慧眼识珍', comment: '真伪藏得再深，也逃不过你的眼。', seal: '鉴' },
			方震: { title: '洞若观火', comment: '古董尚有假，人心已看穿。', seal: '察' },
			黃煙煙: { title: '烟中辨玉', comment: '迷雾未散，真品已在心中。', seal: '玉' },
			木戶加奈: { title: '博古通今', comment: '以见识为尺，量出器物真章。', seal: '博' },
			姬云浮: { title: '藏锋守拙', comment: '不急着亮底牌，自有破局时。', seal: '藏' },
			老朝奉: { title: '偷天换日', comment: '真品入袖，赝品登堂。', seal: '换' },
			藥不然: { title: '笑里藏刀', comment: '笑意未退，偷袭已至。', seal: '袭' },
			鄭國渠: { title: '封局藏真', comment: '封住一件宝，搅动整盘局。', seal: '封' }
		}
	},
	leaderboard: {
		skipToContent: '跳至排行榜内容',
		navLabel: '排行榜导航',
		brandLabel: '古董局中局首页',
		logoAlt: '古董局中局金色龙首 Logo',
		brandTagline: '玩家荣誉 · 名家榜',
		footer: '古董局中局 · 非官方桌游辅助工具',
		terms: '用户条款',
		roleHeading: (roleName: string) => `${role(roleName)}胜场榜`,
		heading: '玩家胜场榜',
		nameSeparator: '、',
		andOthers: (names: string, count: string) => `${names}等 ${count} 位`,
		eyebrow: '以胜场为证，为名家留席',
		roleIntro: (roleName: string) => `每一次扮演${role(roleName)}，都留下属于你的战绩。`,
		intro: '有人慧眼识珍，有人偷天换日。',
		roleIntroSecond: '在这一席，与同道一较高下。',
		introSecond: '每一场对局，都为名家榜添上一笔。',
		viewRankings: '查看胜场排名',
		roleHonors: '八席名家',
		honorLabel: '本榜荣誉',
		roleHonorLabel: (roleName: string) => `${role(roleName)} · 专属荣誉`,
		overallHonorLabel: '总胜场 · 最高荣誉',
		tiedWinners: (count: string) => `并列得主 · ${count} 位`,
		winner: '本榜得主',
		noWinner: '首胜待开',
		vacant: '虚位以待',
		statsLabel: '本榜统计',
		rankedPlayers: '上榜玩家',
		completedGames: '完成对局',
		mostWins: '本榜最高胜场',
		playerUnit: () => '位',
		gameUnit: () => '场',
		winUnit: () => '胜',
		scope: '统计范围',
		allTime: '历来累计',
		rankingsEyebrow: '胜场见真章',
		roleRankings: (roleName: string) => `${role(roleName)}名家录`,
		rankings: '群英名次录',
		refresh: '更新排名',
		categories: '排行榜分类',
		overall: '总胜场榜',
		updating: '正在更新榜单…',
		roleTableLabel: (roleName: string) => `${role(roleName)}胜场排名`,
		tableLabel: '玩家胜场排名',
		rank: '名次',
		player: '玩家',
		wins: '胜场',
		games: '出场',
		winRate: '胜率',
		guestInitial: '客',
		emptySeal: '席',
		emptyHeading: '此席，静候第一位名家。',
		roleEmpty: (roleName: string) => `还没有扮演${role(roleName)}的完成对局。`,
		empty: '目前还没有可列入排行的完成对局。',
		emptyHint: '完成一场游戏，让你的名字登上名家录。',
		startGame: '回首页，邀友开局',
		tableFooter: (count: string) => `共 ${count} 位玩家 · 显示前 10 名`,
		rulesEyebrow: '榜上有名，自有章法',
		rulesHeading: '入榜规则',
		rules: {
			wins: {
				title: '胜场为先',
				text: '按累计胜场从高到低排序；同胜场并列名次，例如 1、1、3。'
			},
			games: {
				title: '一局一笔',
				text: '只计正式完成的对局。未完成或强制结束不计入，结束后离房仍保留战绩。'
			},
			roles: {
				title: '各席有主',
				text: '角色胜场只计扮演该角色的获胜对局。至少一胜才授予荣誉，同分并列得主。'
			}
		},
		updateNote: '完成结算后，点击“更新排名”查看最新战绩。',
		honorsEyebrow: '一角一绝，各有千秋',
		honorsNote: '以角色累计胜场，记下每一席的得主。',
		roleHonorLink: (roleName: string, title: string) => `${role(roleName)}・${title}胜场榜`,
		roleWinner: '本席得主',
		noRoleWinner: '尚待首胜',
		errorEyebrow: '名家榜',
		unavailable: '榜单暂时无法加载',
		notFound: '找不到这份榜单',
		reload: '重新加载',
		backToOverall: '返回总胜场榜'
	},
	userStats: {
		eyebrow: '个人档案',
		title: '历史战绩',
		loadingLabel: '正在加载历史战绩',
		loading: '加载战绩中',
		loadFailed: '无法加载战绩数据',
		loadError: '加载战绩时发生错误',
		reload: '重新加载',
		winRateLabel: (winRate: number) => `整体胜率 ${winRate}%`,
		overallWinRate: '整体胜率',
		career: '生涯表现',
		winRate: '胜率',
		completedGames: '完成对局',
		games: (count: number) => `${count} 场`,
		totalWins: '累计胜场',
		wins: (count: number) => `${count} 胜`,
		winUnit: () => '胜',
		campsEyebrow: '红黑双方',
		campWins: '阵营胜场',
		appearances: '出场次数',
		roleUsage: '角色使用',
		roleAppearances: (roleName: string, count: number) => `${role(roleName)}出场 ${count} 次`,
		times: (count: number) => `${count} 次`,
		noRoles: '尚无角色使用数据',
		recentFive: '最近五场',
		records: '对局记录',
		points: (score: number) => `${score} 分`,
		unknownDate: '未知',
		dateTime: (date) =>
			date.toLocaleDateString('zh-CN', {
				year: 'numeric',
				month: '2-digit',
				day: '2-digit',
				hour: '2-digit',
				minute: '2-digit'
			}),
		noGames: '尚无完成的游戏记录'
	},
	editProfile: {
		title: '编辑个人资料',
		email: '邮箱',
		emailLocked: '邮箱无法修改',
		nickname: '昵称',
		nicknamePlaceholder: '请输入昵称',
		avatarUrl: '头像 URL',
		avatarHint: '选填，只支持 Google 账号的图片网址；留空将使用默认头像',
		save: '保存',
		saving: '保存中...',
		nicknameRequired: '昵称不能为空',
		nicknameTooLong: '昵称不能超过 50 个字符',
		updateFailed: '更新失败',
		updateRetry: '更新失败，请稍后再试'
	},
	navigation: {
		menu: '菜单',
		home: '首页',
		tutorial: '教学视频',
		terms: '用户条款',
		login: '登录/注册'
	},
	userArea: {
		editProfile: '编辑个人资料',
		history: '历史战绩',
		logout: '退出登录'
	},
	home: {
		pageTitle: '古董局中局桌游辅助工具｜MOA 非官方 App・免下载',
		description:
			'MOA 是《古董局中局》的免费非官方网页桌游辅助工具，支持 6–8 人使用手机、平板或电脑加入房间，协助鉴定、投票与游戏流程。免下载，建议搭配实体桌游使用。',
		subtitle: '在这个充满神秘色彩的古董世界中，运用您的智慧与判断力',
		backToRoom: '回到房间',
		backToRoomHint: '继续您的游戏旅程',
		leaveRoomHint: '退出当前的游戏房间',
		createRoom: '创建房间',
		createRoomHint: '邀请朋友一起体验古董鉴赏的乐趣',
		joinRoom: '加入房间',
		joinRoomHint: '加入其他玩家已经创建的游戏房间',
		leaderboardLink: '玩家排行榜 · 八席名家',
		footer: '传承千年智慧，品鉴古董真伪'
	},
	landing: {
		skipToContent: '跳至主要内容',
		navLabel: '主要导航',
		brandLabel: '古董局中局首页',
		logoAlt: '古董局中局金色龙首 Logo',
		tagline: '非官方桌游辅助工具',
		menu: '菜单',
		nav: {
			features: '游戏特色',
			howToPlay: '如何开始',
			faq: '常见问题',
			leaderboard: '玩家排行榜',
			login: '登录／注册'
		},
		heroEyebrow: '以古董为引，以人心为局',
		heroSubtitle: '一席古董，满局人心。',
		start: '立即开始游戏',
		watchTutorial: '观看教学视频',
		companionNote: 'MOA 非官方辅助工具 · 建议搭配实体桌游使用',
		sceneLabel: '十二兽首中的虎首、龙首与牛首藏品展示',
		sceneCaption: '十二兽首 · 真伪待辨',
		artifacts: {
			tiger: { name: '虎首', note: '寅 · 藏品之三', alt: '虎首石雕，张口露齿的生肖藏品' },
			ox: { name: '牛首', note: '丑 · 藏品之二', alt: '牛首石雕，带有弯角的生肖藏品' },
			dragon: {
				name: '龙首',
				note: '辰 · 藏品之五',
				alt: '龙首石雕，刻有细致鳞纹与龙角的生肖藏品'
			}
		},
		seal: '待鉴',
		figureCaption: '藏品有真伪，人心有深浅。',
		factsLabel: '游戏信息',
		facts: {
			playersUnit: '人',
			players: '好友同席，推理交锋',
			durationUnit: '分钟',
			duration: '一场真假难辨的对局',
			noDownload: '免下载',
			noDownloadText: '打开浏览器，即可入局'
		},
		explore: '往下，细看这一局',
		featuresEyebrow: '局中有局 · 游戏特色',
		featuresHeading: ['鉴的是古董，', '读的是人心。'] as [string, string],
		featuresIntro: [
			'一场好局，不只考验眼力。',
			'从藏品到同桌的每一个人，',
			'都有值得细读的线索。'
		] as [string, string, string],
		genuineMark: '真',
		fakeMark: '伪',
		features: {
			artifacts: {
				number: '壹',
				title: '辨物，眼见未必为真。',
				text: '十二兽首，真伪交错。从每一次鉴定中寻找线索，拼出藏品背后的真相。'
			},
			people: {
				number: '贰',
				title: '识人，听懂话外之音。',
				text: '每个身份都有自己的能力与立场。交换情报、试探盟友，也留意那些刻意隐瞒的细节。'
			},
			decision: {
				number: '叁',
				title: '破局，让判断成为胜负。',
				text: '线索未必完整，选择却已在眼前。与朋友推理、辩论，为你相信的答案投下关键一票。'
			}
		},
		howEyebrow: '入局指南 · 如何开始',
		howHeading: '三步，入局。',
		firstTime: '第一次玩？先看教学',
		steps: {
			signIn: { title: '登录，准备入席', text: '使用 Google 账号或注册登录，准备好你的玩家身份。' },
			createRoom: {
				title: '开房，邀友同局',
				text: '由一位玩家创建房间，将房间名称与密码分享给朋友。'
			},
			start: {
				title: '人齐，开始鉴宝',
				text: '集合 6–8 位玩家，搭配实体桌游，展开这一场推理对决。'
			}
		},
		faqEyebrow: '入席之前 · 常见问题',
		faqHeading: '先解惑，再破局。',
		faqIntro: '把疑问留在这里，把推理带到桌上。',
		// 以页面锚点为键
		faq: {
			'faq-about-moa': {
				question: 'MOA 是什么？是古董局中局官方 App 吗？',
				answer:
					'MOA 是《古董局中局》的免费非官方网页桌游辅助工具，不是官方 App。它协助玩家创建或加入房间、进行兽首鉴定与投票，以及记录游戏流程。'
			},
			'faq-about-game': {
				question: '古董局中局是什么游戏？',
				answer:
					'《古董局中局》是一款结合身份推理、古董鉴定与策略博弈的多人桌游。玩家扮演不同角色，在交流情报与辨别真伪的过程中，完成各自的阵营目标。'
			},
			'faq-players-duration': {
				question: '古董局中局需要几个人？一局要多久？',
				answer:
					'MOA 支持 6–8 位玩家，一局游戏约 30–60 分钟，实际时间因讨论节奏而异。第一次游玩时，建议多留一些时间熟悉角色与规则。'
			},
			'faq-devices': {
				question: '需要下载 App 吗？手机可以玩吗？',
				answer:
					'不需要下载 App。MOA 可在手机、平板或电脑的浏览器中使用，需保持网络连接。每位玩家使用自己的设备登录，即可加入同一个房间。'
			},
			'faq-invite-friends': {
				question: '如何开局并邀请朋友加入房间？',
				answer:
					'先登录 MOA，由一位玩家创建房间，将房间名称与密码分享给朋友。其他玩家登录后选择加入房间，输入相同信息；集合 6–8 人并完成房间内的准备流程后即可开始。'
			},
			'faq-price': {
				question: 'MOA 需要付费吗？',
				answer: 'MOA 目前免费提供完整的桌游辅助功能，注册账号或使用 Google 账号登录即可使用。'
			},
			'faq-physical-game': {
				question: '还需要准备实体桌游吗？',
				answer:
					'建议搭配《古董局中局》实体桌游使用。MOA 是非官方辅助工具，协助进行游戏流程与信息记录，让大家更专注于桌上的交流与推理。'
			},
			'faq-back-home': {
				question: '进入登录页面后，如何回到首页？',
				answer:
					'点击登录页面左上角的“返回首页”即可回到 MOA 公开首页，不需要先登录。注册与忘记密码页面也有相同的返回入口。'
			}
		},
		needHelp: '使用时遇到问题？',
		reportIssue: '到 GitHub 反馈问题',
		closingEyebrow: '好友已至，静待开局',
		closingHeading: '这一局，等你入席。',
		closingText: '传承千年智慧，品鉴古董真伪。',
		register: '注册，开始第一局',
		footerNavLabel: '页脚导航',
		terms: '用户条款',
		tutorial: '教学视频',
		copyright: (year: number) => `© ${year} 古董局中局非官方APP`,
		closingLine: '为每一场相聚，留一席好局。'
	},
	updates: {
		sectionTitle: '公告区',
		viewAllAnnouncements: '查看全部公告',
		pageTitle: '更新公告｜古董局中局',
		pageDescription: '古董局中局非官方APP各版本新增的功能与修复的问题。',
		title: '更新公告',
		intro: '每次更新中，玩家会注意到的新功能与修复。',
		viewAll: '查看更新内容',
		dismiss: '关闭更新公告'
	},
	terms: {
		pageTitle: '用户条款｜古董局中局',
		pageDescription: '古董局中局非官方APP的用户条款、账号规范、知识产权与服务说明。',
		title: '用户条款',
		lastUpdated: '最后更新日期：2025年11月6日',
		accept: {
			heading: '1. 接受条款',
			text: '欢迎使用古董局中局非官方APP（以下简称“本服务”）。使用本服务即表示您同意遵守以下用户条款。如果您不同意这些条款，请勿使用本服务。'
		},
		service: {
			heading: '2. 服务说明',
			text: '本服务是一个古董局中局桌游的在线辅助工具，为玩家提供互动游戏的辅助功能。我们保留随时修改、暂停或终止服务的权利，恕不另行通知。'
		},
		account: {
			heading: '3. 用户账号',
			text: '注册账号时，您必须提供真实、准确的信息。您有责任维护账号的安全性，并对所有通过您的账号进行的活动负责。',
			rules: {
				age: '您必须年满 13 岁才能使用本服务',
				single: '每位用户仅能注册一个账号',
				sharing: '不得与他人共享您的账号',
				report: '如发现账号遭到未经授权的使用，请立即通知我们'
			}
		},
		conduct: {
			heading: '4. 使用规范',
			text: '使用本服务时，您同意不会：',
			rules: {
				content: '发布任何违法、骚扰、诽谤、辱骂、威胁、有害、粗俗、淫秽或其他不当的内容',
				impersonation: '冒充他人或虚报您与任何人或实体的关系',
				malware: '上传含有病毒、木马程序或其他恶意代码的文件',
				interference: '干扰或破坏本服务或与本服务相关的服务器和网络',
				automation: '使用任何自动化工具（如机器人、爬虫）访问本服务',
				harm: '进行任何可能损害本服务或其他用户的行为'
			}
		},
		property: {
			heading: '5. 知识产权',
			text: '本服务及其所有内容、功能和特色的所有权利、所有权和利益（包括但不限于软件、文字、图像、图形、标志和商标）均属于本网站或其授权人所有。古董局中局原作版权归原作者所有。'
		},
		privacy: {
			heading: '6. 隐私政策',
			text: '我们重视您的隐私。使用本服务时收集的个人信息将按照我们的隐私政策处理。注册即表示您同意我们收集和使用您的信息。'
		},
		disclaimer: {
			heading: '7. 免责声明',
			text: '本服务按“现状”提供，不提供任何明示或暗示的保证。我们不保证服务不会中断、及时、安全或无错误。'
		},
		liability: {
			heading: '8. 责任限制',
			text: '在法律允许的最大范围内，本网站及其关联公司、董事、员工或代理人对于因使用或无法使用本服务而产生的任何直接、间接、偶然、特殊或后果性损害概不负责。'
		},
		termination: {
			heading: '9. 账号终止',
			text: '我们保留在不事先通知的情况下，因任何原因暂停或终止您的账号和访问本服务权限的权利，包括但不限于违反这些条款的行为。'
		},
		changes: {
			heading: '10. 条款变更',
			text: '我们可能会不时更新这些条款。变更后的条款将在本页面公布，并标注最后更新日期。继续使用本服务即表示您接受修改后的条款。'
		},
		contact: {
			heading: '11. 联系我们',
			text: '如对本用户条款有任何疑问，请联系客服邮箱：'
		},
		backToRegister: '返回注册页面'
	},
	pwa: {
		offlineReadyTitle: '离线模式已就绪',
		offlineReadyDescription: '应用现在可以离线使用',
		updateAvailableTitle: '新版本可用',
		updateAvailableDescription: '点击更新以使用最新版本',
		update: '更新'
	}
};
