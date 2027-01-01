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
	許愿: 'Xu Yuan',
	方震: 'Fang Zhen',
	黃煙煙: 'Huang Yanyan',
	木戶加奈: 'Kido Kana',
	姬云浮: 'Ji Yunfu',
	老朝奉: 'Lao Chaofeng',
	藥不然: 'Yao Buran',
	鄭國渠: 'Zheng Guoqu',
	未知: 'Unknown',
	未知角色: 'Unknown role'
});

const animal = displayName<AnimalName>({
	鼠: 'Rat',
	牛: 'Ox',
	虎: 'Tiger',
	兔: 'Rabbit',
	龍: 'Dragon',
	蛇: 'Snake',
	馬: 'Horse',
	羊: 'Goat',
	猴: 'Monkey',
	雞: 'Rooster',
	狗: 'Dog',
	豬: 'Pig'
});

const color = displayName<ColorName>({
	紅: 'Red',
	橙: 'Orange',
	黃: 'Yellow',
	綠: 'Green',
	藍: 'Blue',
	紫: 'Purple',
	黑: 'Black',
	白: 'White'
});

const camps = { good: 'Appraisers', bad: 'Counterfeiters' };

const camp = displayName<CampName>({
	許愿陣營: camps.good,
	老朝奉陣營: camps.bad,
	未知: 'Unknown'
});

const gameResult = displayName<GameResultName>({ 勝利: 'Win', 失敗: 'Loss', 未知: 'Unknown' });

const identifiedPlayer = displayName<PlayerPlaceholder>({ 無: 'None', 未知: 'Unknown' });

const NO_COLOR = 'No color';

const head = (value: string): string => `${animal(value.replace(/首$/, ''))} head`;

const plural = (count: number, one: string, many = `${one}s`): string =>
	`${count} ${count === 1 ? one : many}`;

/** 緊接在數字元素之後的單位，以不換行空格和數字隔開。 */
const unit =
	(one: string, many = `${one}s`) =>
	(count: number): string =>
		`\u00a0${count === 1 ? one : many}`;

/**
 * 英文字典。角色名稱採用拼音（木戶加奈為日本人，採用日文讀音），
 * 遊戲與陣營名稱採用桌遊的英文版名稱。印章圖樣中的單一漢字屬於裝飾，維持原字。
 */
export const en: Messages = {
	locale: 'en',
	names: {
		role,
		animal,
		artifact: head,
		color,
		camp,
		gameResult,
		identifiedPlayer
	},
	language: {
		label: 'Language',
		current: (name) => `Language: ${name}`
	},
	common: {
		siteName: 'The Deception of Antiques',
		shortName: 'MOA',
		close: 'Close',
		confirm: 'Confirm',
		cancel: 'Cancel',
		processing: 'Processing...',
		loading: 'Loading...',
		networkError: 'Network error. Please try again later.',
		player: 'Player',
		backToHome: 'Back to home',
		avatarAlt: (nickname) => `${nickname}'s avatar`,
		// 沒有顏色時伺服器回傳「未設定」
		colorLabel: (value) => (value === '未設定' ? NO_COLOR : color(value)),
		artifact: 'Zodiac head',
		artifactName: head,
		artifactStatue: (artifact) => `${artifact} sculpture`,
		genuine: 'Genuine',
		fake: 'Fake',
		camps,
		noColor: NO_COLOR,
		round: (round) => `Round ${round}`,
		rank: (rank) => `Rank ${rank}`,
		playerCount: (count) => plural(count, 'player'),
		votes: (votes) => plural(votes, 'vote'),
		voteUnit: unit('vote'),
		chips: (chips) => plural(chips, 'chip'),
		notSelected: 'Not selected'
	},
	errorPage: {
		notFoundTitle: 'Lost among the antiques',
		notFoundSubtitle: 'The treasure you are looking for seems to be lost to history',
		forbiddenTitle: 'No way through',
		forbiddenSubtitle: "You don't have permission to enter here",
		serverErrorTitle: 'The game is in disarray',
		serverErrorSubtitle: 'The server ran into a problem. Please try again later.',
		defaultTitle: 'Something went wrong',
		defaultSubtitle: 'We ran into a technical problem',
		goHome: 'Back to home',
		goHomeSubtitle: 'Return to where the game begins',
		footer: 'Ancient wisdom, passed down. Genuine or fake?'
	},
	passwordInput: {
		label: 'Password',
		placeholder: 'Enter your password',
		show: 'Show password',
		hide: 'Hide password'
	},
	auth: {
		backNavigation: 'Back to site',
		backToHome: 'Back to home',
		login: 'Log in',
		register: 'Sign up',
		loggingIn: 'Logging in...',
		registering: 'Signing up...',
		loginWithGoogle: 'Log in with Google',
		registerWithGoogle: 'Sign up with Google',
		or: 'or',
		nickname: 'Nickname',
		nicknamePlaceholder: 'Enter a nickname',
		email: 'Email',
		emailPlaceholder: 'Enter your email',
		password: 'Password',
		passwordPlaceholder: 'Enter your password',
		newAccountPasswordPlaceholder: 'At least 6 characters',
		confirmPassword: 'Confirm password',
		confirmPasswordPlaceholder: 'Enter the password again',
		agreeToTermsPrefix: 'I have read and agree to the ',
		termsLink: 'Terms of Use',
		forgotPasswordLink: 'Forgot password?',
		toRegister: 'No account yet? Sign up',
		toLogin: 'Already have an account? Log in',
		backToLogin: 'Back to login',
		termsRequired: 'Please read and agree to the Terms of Use',
		passwordMismatch: "The passwords don't match",
		nicknameTooShort: 'Nickname must be at least 2 characters',
		registeredCheckEmail: 'Signed up! Check your inbox to verify your email address.',
		loginFailed: 'Login failed. Please check your details.',
		registerFailed: 'Sign-up failed. Please check your details.',
		networkError: 'Network error. Please try again later.'
	},
	forgotPassword: {
		heading: 'Forgot password',
		description: "Enter your email and we'll send you a link to reset your password",
		emailPlaceholder: 'Enter your email',
		emailRequired: 'Please enter your email',
		submit: 'Send reset link',
		submitting: 'Sending...',
		failed: "Couldn't send the link. Please try again later.",
		toRegister: 'Create a new account'
	},
	resetPassword: {
		heading: 'Reset password',
		validating: 'Checking your reset link...',
		invalidLink: 'Invalid reset link',
		missingToken: 'The reset token is missing',
		requestAgain: 'Request a new reset link',
		description: 'Enter your new password',
		newPassword: 'New password',
		newPasswordPlaceholder: 'At least 6 characters',
		confirmNewPassword: 'Confirm new password',
		confirmNewPasswordPlaceholder: 'Enter the new password again',
		passwordRequired: 'Please enter a new password',
		passwordTooShort: 'Password must be at least 6 characters',
		submit: 'Reset password',
		submitting: 'Resetting...',
		succeeded: 'Password reset',
		failed: "Couldn't reset the password. Please try again later.",
		redirecting: 'Taking you to the login page in 3 seconds...'
	},
	oauth: {
		sealGenuine: '真',
		sealFake: '贗',
		sealVerifying: '驗',
		errorHeading: 'OAuth verification failed',
		sessionExpired: 'Your login session has expired or is invalid',
		possibleReasons: 'Possible reasons',
		reasonWaitedTooLong: 'You waited too long during the OAuth flow (more than 10 minutes)',
		reasonRepeatedClick: 'You clicked the login button more than once',
		reasonRefreshed: 'You refreshed this page',
		retry: 'Log in again',
		redirectCountdown: (seconds) => `Redirecting in ${plural(seconds, 'second')}`,
		processingHeading: 'Logging you in',
		processingDescription: 'Finishing your login, please wait...',
		successHeading: 'Logged in',
		successDescription: 'Taking you to the home page...',
		failedHeading: 'Login failed',
		verificationFailed: "We couldn't verify your login. Please try again.",
		unexpectedError: 'Something went wrong. Please log in again.',
		backToLoginPage: 'Back to the login page'
	},
	authPageMeta: {
		login: {
			title: 'Log in | The Deception of Antiques',
			description:
				'Log in to the unofficial The Deception of Antiques app and enjoy strategy and deduction with friends.'
		},
		register: {
			title: 'Sign up | The Deception of Antiques',
			description:
				'Create an account for the unofficial The Deception of Antiques app and use the online companion for free.'
		},
		forgotPassword: {
			title: 'Forgot password | The Deception of Antiques',
			description: 'Request a password reset for the unofficial The Deception of Antiques app.'
		},
		resetPassword: {
			title: 'Reset password | The Deception of Antiques',
			description: 'Set a new password for the unofficial The Deception of Antiques app.'
		},
		oauthSuccess: {
			title: 'Logged in | The Deception of Antiques',
			description: 'Third-party login succeeded for the unofficial The Deception of Antiques app.'
		},
		oauthError: {
			title: 'Login failed | The Deception of Antiques',
			description: 'Third-party login failed for the unofficial The Deception of Antiques app.'
		},
		verification: {
			title: 'Account verification | The Deception of Antiques',
			description: 'Account verification for the unofficial The Deception of Antiques app.'
		}
	},
	roomForm: {
		create: 'Create room',
		creating: 'Creating...',
		createFailed: "Couldn't create the room",
		join: 'Join room',
		joining: 'Joining...',
		joinFailed: "Couldn't join the room",
		password: 'Room password',
		passwordPlaceholder: 'Enter the room password',
		passwordRequired: 'Please enter the room password',
		passwordTooShort: 'Room password must be at least 3 characters',
		roomName: 'Room number',
		roomNamePlaceholder: '6 digits from your friend',
		roomNameRequired: 'Please enter the room number',
		newPasswordPlaceholder: 'At least 3 characters',
		roles: 'Roles and colors',
		chooseRoles: 'Players choose',
		chooseRolesDescription: 'Each player picks. Good with role cards.',
		autoAssign: 'Automatic',
		autoAssignDescription: 'Drawn at random when the game starts.',
		seating: 'Seating',
		randomSeating: 'Random',
		randomSeatingDescription: 'Drawn at the start. Best for online play.',
		manualSeating: 'Match the table',
		manualSeatingDescription: 'The host arranges the seats before starting.',
		voting: 'Voting',
		offlineVoting: 'In person',
		offlineVotingDescription: 'The host enters the totals.',
		onlineVoting: 'Online',
		onlineVotingDescription: 'Everyone votes on their own phone.',
		type: 'Room type',
		privateRoom: 'Private',
		privateRoomDescription: 'Join by room number and password. Not listed.',
		publicRoom: 'Public',
		publicRoomDescription:
			'Listed on the home page with your nickname. Any signed-in player can join.',
		publicRoomFixed: 'Public rooms always use automatic roles, online voting and random seating.',
		publicRoomNoPassword: 'Not needed for public rooms'
	},
	roomHeader: {
		room: 'Room',
		yourIdentity: 'Your identity',
		you: 'You',
		role: (roleName) => `Role · ${role(roleName)}`,
		yourChipColor: (value) => `Your chip color: ${value}`,
		sameTeam: 'Ally',
		teammateIdentity: "Your teammate's identity",
		teammate: 'Teammate',
		teammateChipColor: (value) => `Teammate's chip color: ${value}`,
		playerCount: 'Players',
		autoAssign: 'Auto-assign',
		autoAssignTitle: 'Roles and colors are drawn at random when the game starts',
		onlineVoting: 'Online voting',
		onlineVotingTitle: 'Every player submits their own chips',
		viewHistory: 'Action history',
		startGame: 'Start game',
		selectRoles: 'Choose roles',
		publicRoom: 'Public',
		voice: 'Voice',
		addVoice: 'Add voice'
	},
	discord: {
		label: 'Discord invite link',
		labelOptional: 'Discord invite link (optional)',
		invalid: 'Paste a Discord invite link, e.g. https://discord.gg/xxxx',
		privacyHint:
			'Only players in the room can see it. Invites expire after 7 days unless changed in Discord. You can replace it in the room.',
		filledHint:
			'Filled in from last time. Only players in the room can see it. Invites expire after 7 days unless changed in Discord. You can replace it in the room.',
		heading: 'Discord voice',
		ownership: "This is the host's own Discord, not ours.",
		join: 'Join Discord voice',
		copy: 'Copy link',
		copied: 'Link copied',
		copyFailed: "Couldn't copy automatically. Copy it here:",
		change: 'Change link',
		add: 'Add a Discord link',
		changeTitle: 'Change Discord link',
		publicHint:
			'A public room must keep an invite link. Saving updates it for everyone in the room and fills it in next time.',
		privateHint:
			'You can clear the link at any time. Saving updates it for everyone in the room and fills it in next time.',
		revokeHint: 'To turn off the old link, delete it in your Discord invite settings.',
		save: 'Save link',
		saving: 'Saving...',
		askHost: 'If the invite has expired, ask the host to change it.'
	},
	publicRooms: {
		heading: 'Public rooms',
		refreshRate: 'Updates every 5s',
		host: 'Host',
		join: 'Join',
		joinRoom: (roomName) => `Join room ${roomName}`,
		empty: 'No public rooms right now. Open one and wait for players.',
		loadFailed: "Couldn't load public rooms. Please try again later.",
		reload: 'Reload',
		joinFailed: (roomName, reason) => `${roomName}: ${reason}. The list has been updated.`,
		gameEnded: "The game has ended. It won't count toward wins."
	},
	blockList: {
		heading: 'Blocked players',
		unblock: 'Unblock',
		unblockPlayer: (nickname) => `Unblock ${nickname}`,
		scope: 'This room only. Unblocked players have to join again themselves.',
		unblocked: (nickname) => `${nickname} is unblocked.`,
		empty: 'No one is blocked.',
		canRejoin:
			'They can join again while the room has space and role selection or the game has not started.',
		loadFailed: "Couldn't load the blocked players",
		unblockFailed: "Couldn't unblock the player"
	},
	endGame: {
		action: 'End game',
		confirmTitle: 'End this game?',
		confirmMessage:
			"A player has been gone or offline for 3 minutes. No one can return to this game, and it won't count toward wins.",
		keepWaiting: 'Keep waiting',
		failed: "Couldn't end the game. Please try again later."
	},
	leaveRoom: {
		leave: 'Leave room',
		confirmTitle: 'Leave the room?',
		confirmMessage: 'Are you sure you want to leave the room?',
		confirm: 'Leave',
		failed: "Couldn't leave the room",
		error: 'Something went wrong while leaving the room'
	},
	lobby: {
		pageTitle: (roomName) => `Lobby - ${roomName} - The Deception of Antiques (unofficial app)`,
		pageDescription: (roomName) => `Waiting for players to join room ${roomName}`,
		loadingRoom: 'Loading room...',
		confirmSeatsFirst: 'Please confirm and save the seating below first',
		waitingForHost: 'Waiting for the host to start the game',
		onlineVotingNotice: 'This room uses online voting',
		onlineVotingRules:
			'Everyone gets 2 chips per round. Unused chips carry over; all must be used in round 3.',
		players: (count) => `Players (${count})`,
		authFailed: 'Authentication failed. Please log in again.',
		notInRoom: 'You are not in this room',
		roomNotFound: 'Room not found',
		loadFailed: "Couldn't load the room. Please try again.",
		playerJoined: (nickname) => `${nickname} joined the room`,
		playerLeft: (nickname) => `${nickname} left the room`,
		youWereKicked: 'The host removed you from the room',
		playerKicked: (nickname) => `${nickname} was removed from the room`,
		gameStarting: 'The game is about to start!',
		selectionStarted: 'Role selection has started',
		forceEnded: 'The game was ended because there are too few players',
		roomClosed: 'The room has been closed',
		unknownError: 'Something went wrong',
		leftRoom: 'You left the room',
		startSelectionFailed: "Couldn't start role selection",
		startGameFailed: "Couldn't start the game",
		updateReadyFailed: "Couldn't update your ready status",
		kickSucceeded: 'Player removed',
		kickFailed: "Couldn't remove the player",
		kickConfirm: (nickname) =>
			`Remove "${nickname}" from the room? They will need the room number and password to come back.`,
		kickConfirmButton: 'Remove',
		removedCanRejoin: 'You were removed from the room. You can join again.',
		removedAndBlocked: 'The host blocked you from this room.',
		publicKickConfirm: (nickname) =>
			`Remove ${nickname} from the room? They can join again while the room is waiting and has space.`,
		blockConfirm: (nickname) =>
			`Remove and block ${nickname}? They can't join this room again until you unblock them.`,
		blockConfirmButton: 'Remove and block',
		blockToo: 'Also block this player',
		blockScope:
			"This room only. The host can unblock them. This doesn't remove them from your Discord server."
	},
	lobbyStep: {
		needPlayers: (count: number) => `${count} more needed to start`,
		pressReady: (ready: number, total: number) => `Tap “I'm ready” (${ready}/${total} ready)`,
		waitReady: (ready: number, total: number) => `Waiting for the others (${ready}/${total} ready)`,
		canStart: 'Everyone is ready. You can start the game',
		waitHostSelect: 'Waiting for the host to start role selection',
		canSelect: 'Enough players. You can start choosing roles',
		chooseRole: (ready: number, total: number) =>
			`Choose a role and a color (${ready}/${total} locked)`,
		canLock: (ready: number, total: number) => `You can lock in now (${ready}/${total} locked)`,
		goToSeats: 'Go to seating',
		waitSelection: (ready: number, total: number) =>
			`Waiting for the others (${ready}/${total} locked)`
	},
	lobbyPick: {
		heading: 'Choose a role and a color',
		yourChoice: 'Your choice',
		retry: 'Try again'
	},
	seating: {
		heading: 'Seating',
		randomDescription: 'Random seats · Drawn when the game starts and fixed for all three rounds.',
		manualDescription:
			'Match the table · Start with the host and go around to the left until you are back at the first player.',
		moveForward: (nickname) => `Move ${nickname} up`,
		moveBackward: (nickname) => `Move ${nickname} down`,
		saving: 'Saving…',
		confirmSeats: 'Confirm seating',
		unsavedChanges: 'You have unsaved changes',
		circle: (nicknames) => `${nicknames} → back to the first player`,
		waitingForHost: 'Waiting for the host to confirm the seating.',
		yourLeft: 'On your left: ',
		yourRight: 'On your right: ',
		rosterChanged: 'The players have changed. Please confirm the seating again.',
		loadFailed: "Couldn't load the seating",
		saved: 'Seating saved. Everyone, please check your neighbors.',
		saveFailed: "Couldn't save"
	},
	playerCard: {
		locked: 'Locked in',
		choosing: 'Choosing',
		kick: 'Remove player',
		host: 'Host',
		ready: 'Ready',
		notReady: 'Not ready',
		chooseRole: 'Role',
		chooseColor: 'Color',
		cancelReady: 'Not ready',
		getReady: "I'm ready",
		lock: 'Lock in',
		unlock: 'Unlock',
		loadRolesFailed: "Couldn't load the roles",
		unlockFailed: "Couldn't unlock",
		lockFailed: "Couldn't lock in"
	},
	actionPhase: {
		identificationTitle: 'Step 1: Appraise',
		skillTitle: 'Step 2: Use your skill',
		assignTitle: 'Step 3: Pick the next player',
		identificationStep: 'Appraise',
		skillStep: 'Skill',
		assignStep: 'Next',
		currentPlayer: 'Current player',
		waiting: 'Waiting...',
		collapseOrder: 'Hide order',
		expandOrder: 'Show order',
		actionOrder: 'Turn order'
	},
	assignPhase: {
		loadingPlayers: 'Loading players...',
		allActed: 'Everyone has acted',
		roundActionsFinished: 'All turns are done for this round. Get ready to discuss.',
		enterDiscussion: 'Start discussion',
		heading: 'Pick the next player',
		description: (count) => `Choose someone who hasn't acted yet · ${plural(count, 'player')} left`
	},
	blockedAction: {
		title: 'You were attacked',
		description:
			'Your appraisals and skills will fail this round. Carry on as usual, then choose who goes next, so nobody notices.',
		acknowledge: 'Got it',
		identify:
			'You were attacked, so your appraisal will fail this round. Tap a head as usual, then choose who goes next',
		skill:
			'You were attacked, so your skill will fail this round. Carry on as usual, then choose who goes next'
	},
	skill: {
		completed: 'Done',
		available: 'Available',
		usedThisRound: 'Skill already used this round',
		good: 'Good',
		bad: 'Bad',
		identifyPlayer: 'Check player',
		identifyPlayerDescription: 'See which side a player is on',
		chooseTarget: 'Choose a player',
		identifyResults: 'Results',
		block: 'Block a head',
		blockDescription: 'Stop other players from appraising a zodiac head',
		chooseArtifactToBlock: 'Choose a zodiac head to block',
		blockHint: 'Tap one of the zodiac heads above',
		confirmBlock: (artifact) => `Block the ${artifact}`,
		selectArtifactFirst: 'Choose a zodiac head first',
		attack: 'Ambush player',
		attackDescription:
			"The target can't appraise or use skills for one round: this round if they haven't acted yet, otherwise next round",
		confirmIdentifyPlayer: 'Confirm check',
		confirmAttack: 'Confirm ambush',
		selectPlayerFirst: 'Choose a player first',
		chooseAttackTarget: 'Choose a target',
		swap: 'Swap',
		swapDescription: 'Swap which zodiac heads are genuine and fake',
		swapHint: 'Tap the button to swap genuine and fake',
		performSwap: 'Swap now',
		finish: 'Finish skill step',
		loading: 'Loading skills...'
	},
	identifyPhase: {
		heading: 'Identification phase',
		questions: {
			laoChaoFeng: 'Who is Lao Chaofeng?',
			xuYuan: 'Who is Xu Yuan?',
			fangZhen: 'Who is Fang Zhen?'
		},
		stakes: {
			laoChaoFeng: 'If more than half of the Appraisers are right, they get 1 point.',
			xuYuan: 'If you miss, the Appraisers get 2 points.',
			fangZhen: 'If you miss, the Appraisers get 1 point.'
		},
		submit: 'Submit choice',
		progressLabel: 'Voting progress',
		progress: (voted, total) => `${voted}/${total} voted`,
		submittedWaiting: 'Submitted. Waiting for the others.',
		noVote: "Your role doesn't vote. Waiting for the others.",
		waitingForHost: 'Everyone has voted. Waiting for the host to reveal the result.',
		readyToPublish: 'Everyone has voted. You can reveal the result.',
		publishing: 'Revealing...',
		publish: 'Reveal the result',
		submitted: 'Vote submitted',
		submitFailed: "Couldn't submit",
		submitNetworkError: "Couldn't submit. Please check your connection.",
		publishFailed: "Couldn't reveal the result",
		publishNetworkError: "Couldn't reveal the result. Please check your connection.",
		playerVoted: (voted, total) => `A player has voted (${voted}/${total})`
	},
	discussion: {
		label: 'Discussion and private notes',
		heading: (round) => `Round ${round} · Discussion`,
		showNotes: 'Private notes',
		hideNotes: 'Hide notes',
		viewSeats: 'View seats ›',
		retry: 'Retry',
		loadFailed: "Couldn't load",
		loading: 'Loading seats and notes…',
		noteRound: 'Notes for',
		round: (round) => `Round ${round}`,
		referenceLabel: 'Reference for this round',
		viewLabel: 'Notes view',
		byPlayer: 'By player',
		byArtifact: 'By zodiac head',
		privacy: 'Private notes · Only you can see them',
		conflict: 'Conflict',
		notSynced: 'Not synced',
		saving: 'Saving…',
		saved: 'Saved',
		roundLocked: (round) => `🔒 Round ${round} is over. Its notes are read-only.`,
		readOnly: 'The game is over. Notes are read-only.',
		sort: 'Sort',
		bySpeaking: 'Speaking order',
		byAction: 'Turn order',
		noSeats: 'This game has no seating, so players are listed in turn order.',
		availableAfterDiscussion:
			'You can take notes once this round reaches discussion. Switch rounds to read earlier notes.',
		roundArtifactsLabel: 'Zodiac heads this round · My results',
		myIdentification: 'My results',
		artifactSuffix: '',
		artifactResult: (artifact, result) => `${artifact}: ${result}`,
		notIdentified: 'Not appraised',
		claims: { genuine: 'Genuine', fake: 'Fake', unable: "Can't appraise" },
		notRecorded: 'No claim',
		attacked: 'Ambushed',
		actionPosition: (position) => `Turn ${position}`,
		notActed: 'Not acted yet',
		actionOrder: (position) => `Turn ${position}`,
		speakingPosition: (position) => `Speaks ${position}`
	},
	notes: {
		hasMemo: 'Has a note',
		empty: 'Nothing recorded',
		selfSuffix: ' (you)',
		alignments: { good: 'Good', unknown: 'Unknown', bad: 'Bad' },
		alignmentLabel: (nickname) => `Which side is ${nickname} on?`,
		guessRole: 'Guess role',
		guessRoleOf: (nickname) => `Guess ${nickname}'s role`,
		alignmentWithRole: (alignment, role) => `${alignment}: ${role}`,
		recordClaim: (nickname, artifact) => `Record ${nickname}'s claim about the ${artifact}`,
		recordRound: (nickname) =>
			`Record that ${nickname} was ambushed or could not appraise this round`,
		memo: 'Note (optional)',
		addMemo: '+ Note',
		nextPlayer: (nickname) => `Next: ${nickname}`,
		done: 'Done',
		conflictMessage:
			'This note was changed in another tab or device. What you typed here is still kept.',
		useCloud: 'Use the saved version',
		keepMine: 'Keep my changes',
		notSyncedRetry: 'Not synced. Please retry.',
		unsyncedDraft: 'Some changes are not synced yet. Please retry.'
	},
	seatOrder: {
		title: 'Seating',
		description:
			'Follow the arrows to the left. The last seat leads back to seat 1. Seats stay the same for all three rounds.',
		circleLabel: 'Seats, going around to the left',
		position: (from, to) => `Seat ${from} → ${to}`,
		noSeats: 'This game has no seating. You can read notes in turn order.'
	},
	artifacts: {
		expand: 'Show zodiac heads',
		collapse: 'Hide zodiac heads',
		unable: "Can't appraise",
		notIdentified: 'Not appraised',
		removeChip: (artifact) => `Remove a chip from the ${artifact}`,
		addChip: (artifact) => `Add a chip to the ${artifact}`,
		tapToIdentify: 'Tap a zodiac head above to appraise it',
		remaining: 'Appraisals left',
		allUsed: 'No appraisals left',
		roleCannotIdentify: 'Your role cannot appraise zodiac heads'
	},
	voting: {
		phase: 'Voting phase',
		onlineHeading: 'Place your chips',
		progressLabel: 'Voting progress',
		submitted: 'submitted',
		loadingChips: 'Loading chips...',
		chipsInHand: 'In hand',
		chipsOnTable: 'On the table',
		chipsMustUse: 'Still to use',
		chipsKept: 'Kept after',
		submittedPlayers: 'Players who have submitted',
		submissionStatus: 'Submitted',
		noneSubmitted: 'No one yet',
		locked: 'Your vote is locked in',
		lockedHint: 'Waiting for the others. Votes stay hidden until everyone has submitted.',
		finalRoundWarning: (chips) =>
			`Round 3: place ${plural(chips, 'more chip')} before you can submit.`,
		keepAll: 'Keep all chips',
		submitChips: (chips) => `Submit ${plural(chips, 'chip')}`,
		hostDescription: 'Enter the votes for each zodiac head',
		guestDescription: 'The host is entering the votes',
		submitResult: 'Submit result',
		hostSetting: 'Host is entering votes',
		confirmHeading: 'Confirm your vote',
		zeroVotes: 'No chips this round. All of them carry over to the next round.',
		cannotUndo: 'You cannot undo or change this after submitting.',
		submitting: 'Submitting...',
		confirmAndLock: 'Confirm and lock in',
		confirmDescription: 'Please check the votes below:',
		revealWarning: 'Submitting reveals whether the second-place zodiac head is genuine',
		confirmSubmit: 'Submit',
		needOneVote: 'Please give at least one zodiac head a vote',
		submitSuccess: 'Votes submitted',
		submitFailed: "Couldn't submit the votes",
		submitNetworkError: "Couldn't submit the votes. Please check your connection.",
		loadFailed: "Couldn't load the voting status",
		loadNetworkError: "Couldn't load the voting status. Please check your connection.",
		finalRoundRemaining: (chips) => `Round 3: ${plural(chips, 'chip')} still to be used`,
		votesLocked: 'Your vote is locked in and cannot be changed'
	},
	voteResult: {
		collapse: 'Hide results',
		expand: 'Show vote results',
		title: 'Voting result',
		description: 'Voting is complete for this round',
		resultsLabel: 'Votes for the four zodiac heads',
		colorVotes: (artifact) => `Votes by color for the ${artifact}`,
		noChips: 'No chips this round',
		chipLabel: (value, chips) => `${value}: ${plural(chips, 'chip')}`,
		firstPlacePending: '1st · Result hidden',
		secondPlace: (authenticity) => `2nd · ${authenticity}`,
		loading: 'Loading the result...',
		starting: 'Starting...',
		startRound: (round) => `Start round ${round}`,
		syncFailed: "The next round has started, but this page couldn't update. Please refresh.",
		startFailed: "Couldn't start the next round",
		startNetworkError: "Couldn't start the next round. Please check your connection."
	},
	settlement: {
		calculating: 'Calculating...',
		calculate: 'Finish the game',
		wins: (winner) => `${camp(winner)} win!`,
		failed: "Couldn't calculate the result",
		networkError: "Couldn't calculate the result. Please check your connection."
	},
	rematch: {
		create: 'Play again',
		createHint: (isPublic) =>
			isPublic
				? 'Same room number, settings and Discord link'
				: 'Same room number, password and settings',
		join: 'Join the next game',
		openHint:
			'The next game is ready. No password needed, and you can finish reading the result first.',
		closed: 'The next game has already started',
		waiting: 'Waiting for the host to choose “Play again” in the same room',
		failed: 'Could not play again. Please try again.'
	},
	finalResult: {
		wins: 'win',
		youWon: 'Your side won',
		youLost: 'Your side lost',
		score: "Appraisers' score",
		threshold: (points) => `${points} points needed to win`,
		breakdownHeading: 'How the score adds up',
		recapHeading: 'Picks from three rounds',
		unrevealed: 'Hidden',
		emptyRound: 'No picks',
		identifications: {
			laoChaoFeng: {
				found: 'Appraisers found Lao Chaofeng',
				missed: 'Appraisers missed Lao Chaofeng'
			},
			xuYuan: { found: 'Lao Chaofeng found Xu Yuan', missed: 'Lao Chaofeng missed Xu Yuan' },
			fangZhen: { found: 'Yao Buran found Fang Zhen', missed: 'Yao Buran missed Fang Zhen' }
		},
		picked: (nickname) => `Chose ${nickname}`,
		pickedVotes: (nickname, votes, required) =>
			`Top choice ${nickname}: ${plural(votes, 'vote')}, ${required} needed`,
		actual: (nickname) => `Correct answer: ${nickname}`,
		none: 'None',
		viewVotes: 'Who chose whom',
		votedFor: 'chose',
		playersHeading: "Everyone's role",
		unknownRole: 'Unknown role'
	},
	history: {
		title: 'Action history',
		loading: 'Loading...',
		chooseRound: 'Choose a round',
		myActions: 'What I did',
		verbs: {
			identify_artifact: 'Appraised',
			identify_player: 'Checked',
			attack_player: 'Ambushed',
			block_artifact: 'Blocked',
			swap_artifacts: 'Swapped',
			fool_player: 'Fooled',
			blocked_by_attack: "Couldn't act",
			skip: 'Skipped',
			unknown: 'Other'
		},
		outcomes: { done: 'Done', failed: 'Failed' },
		effectiveIn: (round) => `From round ${round}`,
		attackedNote: 'You were ambushed this round. Your appraisal and skill had no effect.',
		notYourTurn: "You haven't had your turn this round.",
		noActions: 'No actions recorded this round.',
		voteResult: 'Voting result',
		notVotedYet: 'Shown after voting ends.',
		firstPlace: '1st place',
		secondPlace: '2nd place',
		notRevealed: 'Not revealed',
		playerOrder: 'Turn order',
		orderLabel: (round) => `Turn order for round ${round}`,
		noRounds: 'No rounds have started yet',
		unavailable: "Couldn't load the action history",
		networkError: 'Network error'
	},
	game: {
		pageTitle: (roomName) => `Playing - ${roomName} - The Deception of Antiques (unofficial app)`,
		pageDescription: (roomName) => `Playing The Deception of Antiques in room ${roomName}`,
		loading: 'Loading game...',
		waitingForSync: 'Connection is unstable. Waiting to sync the latest state…',
		loadingResult: 'Loading the final result...',
		nameSeparator: ', ',
		leftRoom: 'left the room. Waiting for them to rejoin.',
		waitingForPlayer: { before: 'Waiting for', after: 'to act...' },
		waitingForOthers: 'Waiting for the other players...',
		startVoting: 'Start voting',
		waitForHost: 'The host starts voting when the discussion is over.',
		confirmIdentifyTitle: 'Confirm appraisal',
		confirmIdentify: (artifact) => `Appraise the ${artifact}?`,
		confirmIdentifyFallback: 'Appraise this zodiac head?',
		staleTitle: 'Out of date',
		staleMessage:
			'The zodiac heads shown are from the last round. Please refresh the page to get the latest data.',
		reload: 'Refresh',
		noIdentificationsLeft: 'You have no appraisals left',
		artifactUnavailable: "This zodiac head can't be appraised",
		identified: (artifact, result) => `You appraised the ${artifact}: ${result}`,
		unableToIdentify: (artifact) => `The ${artifact} can't be appraised`,
		identifyNetworkError: "Couldn't appraise. Please check your connection.",
		noPlayerChecksLeft: 'You have no player checks left',
		alreadyIdentified: (nickname, value) => `You already checked ${nickname}: ${value}`,
		identifiedPlayer: (nickname, value) => `You checked ${nickname}: ${value}`,
		playerUnavailable: "This player can't be checked",
		identifyPlayerFailed: 'The check failed',
		identifyPlayerNetworkError: "Couldn't check the player. Please check your connection.",
		noBlocksLeft: 'You have no blocks left',
		blocked: (artifact) => `Blocked the ${artifact}`,
		blockFailed: "Couldn't block the zodiac head",
		blockNetworkError: "Couldn't block the zodiac head. Please check your connection.",
		noAttacksLeft: 'You have no ambushes left',
		attacked: (nickname) => `Ambushed ${nickname}`,
		attackFailed: 'The ambush failed',
		attackNetworkError: "Couldn't ambush the player. Please check your connection.",
		noSwapsLeft: 'You have no swaps left',
		swapped: 'Swapped genuine and fake',
		swapFailed: "Couldn't swap",
		swapNetworkError: "Couldn't swap. Please check your connection.",
		assigned: (nickname) => `You picked ${nickname} to go next`,
		assignFailed: "Couldn't pick the next player",
		assignNetworkError: "Couldn't pick the next player. Please check your connection.",
		discussionStarted: 'Discussion has started',
		discussionFailed: "Couldn't start the discussion",
		discussionNetworkError: "Couldn't start the discussion. Please check your connection.",
		votingStarted: 'Voting has started',
		votingFailed: "Couldn't start voting",
		votingNetworkError: "Couldn't start voting. Please check your connection.",
		alreadyFinished: (winner) => `The game is over. ${camp(winner)} win!`,
		finished: (winner) => `Game over! ${camp(winner)} win!`,
		resultPublished: 'The voting result is out',
		roundStarted: (round) => `Round ${round} has started`,
		identificationStarted: 'The identification phase has started',
		roomLoadFailed: "Couldn't load the room",
		loadNetworkError: "Couldn't load the game. Please check your connection."
	},
	honors: {
		overall: {
			title: 'Master of the Game',
			comment: 'A thousand games train one eye. Winning proves it.',
			seal: '魁'
		},
		fallback: {
			title: 'Role Master',
			comment: 'Every win proves you belong at the table.',
			seal: '席'
		},
		// 以資料庫中的角色名稱為鍵
		roles: {
			許愿: {
				title: 'The Discerning Eye',
				comment: 'However deep the truth is hidden, it never escapes you.',
				seal: '鑑'
			},
			方震: {
				title: 'The Clear-Sighted',
				comment: 'Antiques can be faked. You already see through people.',
				seal: '察'
			},
			黃煙煙: {
				title: 'Jade in the Mist',
				comment: 'The fog has not lifted, but you already know what is real.',
				seal: '玉'
			},
			木戶加奈: {
				title: 'The Scholar',
				comment: 'Knowledge is the ruler that measures the truth.',
				seal: '博'
			},
			姬云浮: {
				title: 'The Hidden Blade',
				comment: 'No rush to show your hand. The moment will come.',
				seal: '藏'
			},
			老朝奉: {
				title: 'The Great Switch',
				comment: 'The real one up your sleeve, the fake one on display.',
				seal: '換'
			},
			藥不然: {
				title: 'The Smiling Dagger',
				comment: 'The smile has not faded, and the ambush is already here.',
				seal: '襲'
			},
			鄭國渠: {
				title: 'The Sealed Vault',
				comment: 'Lock away one treasure and the whole game shifts.',
				seal: '封'
			}
		}
	},
	leaderboard: {
		skipToContent: 'Skip to the leaderboard',
		navLabel: 'Leaderboard navigation',
		brandLabel: 'MOA home',
		logoAlt: 'MOA round ram head seal logo',
		brandTagline: 'Player honors',
		footer: 'MOA · Unofficial The Deception of Antiques companion',
		terms: 'Terms of Use',
		roleHeading: (roleName) => `${role(roleName)} wins`,
		heading: 'Player leaderboard',
		nameSeparator: ', ',
		andOthers: (names) => `${names} and others`,
		eyebrow: 'Wins earn a seat among the masters',
		roleIntro: (roleName) => `Every game you play as ${role(roleName)} adds to your record.`,
		intro: 'Some see the truth. Some steal the show.',
		roleIntroSecond: 'See how you compare at this seat.',
		introSecond: 'Every game adds a line to the board.',
		viewRankings: 'View rankings',
		roleHonors: 'Role masters',
		honorLabel: 'Honor for this leaderboard',
		roleHonorLabel: (roleName) => `${role(roleName)} · Role honor`,
		overallHonorLabel: 'Total wins · Highest honor',
		tiedWinners: (count) => `Tied · ${count}`,
		winner: 'Leader',
		noWinner: 'Awaiting the first win',
		vacant: 'This seat is open',
		statsLabel: 'Leaderboard statistics',
		rankedPlayers: 'Ranked players',
		completedGames: 'Games completed',
		mostWins: 'Most wins',
		playerUnit: () => '',
		gameUnit: () => '',
		winUnit: unit('win'),
		scope: 'Period',
		allTime: 'All time',
		rankingsEyebrow: 'Wins tell the story',
		roleRankings: (roleName) => `${role(roleName)} rankings`,
		rankings: 'Rankings',
		refresh: 'Refresh',
		categories: 'Leaderboard categories',
		overall: 'Total wins',
		updating: 'Updating the rankings…',
		roleTableLabel: (roleName) => `Rankings by wins as ${role(roleName)}`,
		tableLabel: 'Rankings by wins',
		rank: 'Rank',
		player: 'Player',
		wins: 'Wins',
		games: 'Games',
		winRate: 'Win rate',
		guestInitial: 'G',
		emptySeal: '席',
		emptyHeading: 'This seat awaits its first master.',
		roleEmpty: (roleName) => `No completed games as ${role(roleName)} yet.`,
		empty: 'No completed games to rank yet.',
		emptyHint: 'Finish a game to put your name on the board.',
		startGame: 'Go home and start a game',
		tableFooter: (count) => `Total players: ${count} · Showing the top 10`,
		rulesEyebrow: 'How the board works',
		rulesHeading: 'Ranking rules',
		rules: {
			wins: {
				title: 'Wins come first',
				text: 'Players are ranked by total wins. Equal wins share a rank, for example 1, 1, 3.'
			},
			games: {
				title: 'One game, one entry',
				text: 'Only completed games count. Unfinished or ended games do not. Leaving after a game ends keeps your record.'
			},
			roles: {
				title: 'Every role has a master',
				text: 'Role wins only count games won with that role. An honor needs at least one win, and ties share it.'
			}
		},
		updateNote: 'After a game ends, tap "Refresh" to see the latest results.',
		honorsEyebrow: 'Eight roles, eight styles',
		honorsNote: 'The player with the most wins in each role.',
		roleHonorLink: (roleName, title) => `${role(roleName)} · ${title} leaderboard`,
		roleWinner: 'Leader',
		noRoleWinner: 'Awaiting the first win',
		errorEyebrow: 'Leaderboard',
		unavailable: "The leaderboard can't be loaded right now",
		notFound: 'Leaderboard not found',
		reload: 'Reload',
		backToOverall: 'Back to total wins'
	},
	userStats: {
		eyebrow: 'Profile',
		title: 'Game history',
		loadingLabel: 'Loading game history',
		loading: 'Loading history',
		loadFailed: "Couldn't load your history",
		loadError: 'Something went wrong while loading your history',
		reload: 'Reload',
		winRateLabel: (winRate) => `Overall win rate ${winRate}%`,
		overallWinRate: 'Overall win rate',
		career: 'Career',
		winRate: 'Win rate',
		completedGames: 'Completed',
		games: (count) => plural(count, 'game'),
		totalWins: 'Total wins',
		wins: (count) => plural(count, 'win'),
		winUnit: unit('win'),
		campsEyebrow: 'Both sides',
		campWins: 'Wins by side',
		appearances: 'Times played',
		roleUsage: 'Roles played',
		roleAppearances: (roleName, count) => `Played ${role(roleName)} ${plural(count, 'time')}`,
		times: (count) => plural(count, 'time'),
		noRoles: 'No roles played yet',
		recentFive: 'Last five games',
		records: 'Game records',
		points: (score) => plural(score, 'point'),
		unknownDate: 'Unknown',
		dateTime: (date) => date.toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' }),
		noGames: 'No completed games yet'
	},
	editProfile: {
		title: 'Edit profile',
		email: 'Email',
		emailLocked: 'Your email cannot be changed',
		nickname: 'Nickname',
		nicknamePlaceholder: 'Enter a nickname',
		avatarUrl: 'Avatar URL',
		avatarHint:
			'Optional. Only Google account image URLs are supported. Leave empty to use the default avatar.',
		save: 'Save',
		saving: 'Saving...',
		nicknameRequired: 'Nickname cannot be empty',
		nicknameTooLong: 'Nickname cannot be longer than 50 characters',
		updateFailed: "Couldn't update",
		updateRetry: "Couldn't update. Please try again later."
	},
	navigation: {
		menu: 'Menu',
		home: 'Home',
		tutorial: 'Tutorial video',
		terms: 'Terms of Use',
		login: 'Log in / Sign up'
	},
	userArea: {
		editProfile: 'Edit profile',
		history: 'Game history',
		logout: 'Log out'
	},
	home: {
		pageTitle: 'The Deception of Antiques companion | MOA unofficial app · No download',
		description:
			'MOA is a free, unofficial web companion for the board game The Deception of Antiques. 6–8 players join a room on phone, tablet or computer for appraisals, voting and game flow. No download needed; best with the physical game.',
		subtitle: 'Trust your judgment. Spot the fakes.',
		backToRoom: 'Back to room',
		createRoom: 'Create room',
		joinRoom: 'Join room',
		leaderboardLink: 'Leaderboard · Role masters',
		footer: 'Ancient wisdom, passed down. Genuine or fake?',
		reviewLastGame: 'Review your last game'
	},
	landing: {
		skipToContent: 'Skip to main content',
		navLabel: 'Main navigation',
		brandLabel: 'MOA home',
		logoAlt: 'MOA round ram head seal logo',
		tagline: 'Unofficial companion',
		menu: 'Menu',
		nav: {
			features: 'Features',
			howToPlay: 'How to start',
			faq: 'FAQ',
			leaderboard: 'Leaderboard',
			login: 'Log in / Sign up'
		},
		heroEyebrow: 'Antiques on the table, hearts in play',
		heroSubtitle: 'Twelve antiques. A table full of secrets.',
		start: 'Start playing',
		watchTutorial: 'Watch the tutorial',
		companionNote: 'MOA unofficial companion · Best with the physical game',
		sceneLabel: 'Tiger, Dragon and Ox heads from the twelve zodiac heads',
		sceneCaption: 'Genuine or fake?',
		artifacts: {
			tiger: {
				name: 'Tiger',
				note: 'Yin · No. 3',
				alt: 'Stone tiger head with its mouth open, showing its teeth'
			},
			ox: {
				name: 'Ox',
				note: 'Chou · No. 2',
				alt: 'Stone ox head with curved horns'
			},
			dragon: {
				name: 'Dragon',
				note: 'Chen · No. 5',
				alt: 'Stone dragon head with finely carved scales and horns'
			}
		},
		seal: '待鑑',
		figureCaption: 'Antiques can be fake. So can people.',
		factsLabel: 'Game information',
		facts: {
			playersUnit: 'players',
			players: 'Friends around one table',
			durationUnit: 'min',
			duration: 'One game of truth and lies',
			noDownload: 'No download',
			noDownloadText: 'Open your browser and play'
		},
		explore: 'Scroll down for a closer look',
		featuresEyebrow: 'A game within a game · Features',
		featuresHeading: ['Appraise the antiques.', 'Read the people.'],
		featuresIntro: [
			'A good game tests more than your eye. ',
			'Every piece and every player at the table ',
			'has clues worth reading closely.'
		],
		genuineMark: '真',
		fakeMark: '偽',
		features: {
			artifacts: {
				number: 'I',
				title: 'Judge the pieces. Seeing is not believing.',
				text: 'Twelve zodiac heads, genuine and fake mixed together. Gather clues from every appraisal and piece together the truth behind the collection.'
			},
			people: {
				number: 'II',
				title: 'Judge the people. Hear what goes unsaid.',
				text: 'Every role has its own skills and loyalties. Trade information, test your allies, and watch for the details someone would rather hide.'
			},
			decision: {
				number: 'III',
				title: 'Make the call. Your judgment decides the game.',
				text: 'The clues may be incomplete, but the choice is in front of you. Reason and argue with your friends, then cast your vote for the answer you believe in.'
			}
		},
		howEyebrow: 'Getting started · How to play',
		howHeading: 'Three steps to play.',
		firstTime: 'First time? Watch the tutorial',
		steps: {
			signIn: {
				title: 'Log in and take a seat',
				text: 'Log in with Google or create an account to set up your player profile.'
			},
			createRoom: {
				title: 'Open a room and invite friends',
				text: 'One player creates a room and shares its name and password with the others.'
			},
			start: {
				title: 'Gather everyone and begin',
				text: 'Bring 6–8 players and the physical board game, and let the deduction begin.'
			}
		},
		faqEyebrow: 'Before you sit down · FAQ',
		faqHeading: 'Questions first, mysteries later.',
		faqIntro: 'Leave your questions here and bring your deductions to the table.',
		// 以頁面錨點為鍵
		faq: {
			'faq-about-moa': {
				question: 'What is MOA? Is it the official app for The Deception of Antiques?',
				answer:
					'MOA is a free, unofficial web companion for The Deception of Antiques (古董局中局). It is not the official app. It helps players create or join rooms, appraise zodiac heads, vote, and keep track of the game.'
			},
			'faq-about-game': {
				question: 'What kind of game is The Deception of Antiques?',
				answer:
					"The Deception of Antiques is a multiplayer board game that combines hidden roles, antique appraisal and strategy. Players take on different roles and work toward their side's goal while trading information and telling genuine from fake."
			},
			'faq-players-duration': {
				question: 'How many players do I need, and how long does a game take?',
				answer:
					'MOA supports 6–8 players. A game takes about 30–60 minutes, depending on how much you discuss. Allow some extra time for your first game to learn the roles and rules.'
			},
			'faq-devices': {
				question: 'Do I need to download an app? Can I play on my phone?',
				answer:
					'No download is needed. MOA runs in the browser on a phone, tablet or computer and needs an internet connection. Each player logs in on their own device and joins the same room.'
			},
			'faq-invite-friends': {
				question: 'How do I start a game and invite friends to my room?',
				answer:
					'Log in to MOA, have one player create a room, and share the room name and password. The others log in, choose to join a room, and enter the same details. Once 6–8 players are there and ready, you can start.'
			},
			'faq-public-rooms': {
				question: 'How can I play with other people?',
				answer:
					'Choose “Public” when you create a room and paste your Discord invite link. The room appears on the home page and any signed-in player can join without a password. MOA has no voice chat, so talk in the host’s Discord.'
			},
			'faq-price': {
				question: 'Does MOA cost anything?',
				answer:
					'MOA is currently free, with all companion features included. Just create an account or log in with Google.'
			},
			'faq-physical-game': {
				question: 'Do I still need the physical board game?',
				answer:
					'We recommend playing with the physical copy of The Deception of Antiques. MOA is an unofficial companion that handles the game flow and record keeping, so everyone can focus on talking and deducing at the table.'
			},
			'faq-back-home': {
				question: 'How do I get back to the home page from the login screen?',
				answer:
					'Tap "Back to home" at the top left of the login screen to return to the MOA home page. You don\'t need to log in first. The sign-up and forgot password pages have the same link.'
			}
		},
		needHelp: 'Having trouble?',
		reportIssue: 'Report a problem on GitHub',
		closingEyebrow: 'Your friends are waiting',
		closingHeading: 'There is a seat for you.',
		closingText: 'Ancient wisdom, passed down. Genuine or fake?',
		register: 'Sign up and play your first game',
		footerNavLabel: 'Footer navigation',
		terms: 'Terms of Use',
		tutorial: 'Tutorial video',
		copyright: (year) => `© ${year} MOA, unofficial The Deception of Antiques app`,
		closingLine: 'A good game for every gathering.'
	},
	updates: {
		sectionTitle: 'News',
		viewAllAnnouncements: 'See all updates',
		pageTitle: "What's new | The Deception of Antiques companion",
		pageDescription:
			'New features and fixes in each version of the unofficial The Deception of Antiques companion.',
		title: "What's new",
		intro: 'The new features and fixes players will notice in each update.',
		viewAll: 'See all updates',
		dismiss: "Dismiss what's new"
	},
	terms: {
		pageTitle: 'Terms of Use | The Deception of Antiques',
		pageDescription:
			'Terms of Use, account rules, intellectual property and service information for the unofficial The Deception of Antiques app.',
		title: 'Terms of Use',
		lastUpdated: 'Last updated: November 6, 2025',
		accept: {
			heading: '1. Acceptance of terms',
			text: 'Welcome to the unofficial The Deception of Antiques app (the "Service"). By using the Service, you agree to follow these Terms of Use. If you do not agree to these terms, please do not use the Service.'
		},
		service: {
			heading: '2. About the Service',
			text: 'The Service is an online companion for the board game The Deception of Antiques and provides features that support interactive play. We reserve the right to change, suspend or end the Service at any time without notice.'
		},
		account: {
			heading: '3. User accounts',
			text: 'When you create an account, you must provide true and accurate information. You are responsible for keeping your account secure and for all activity under your account.',
			rules: {
				age: 'You must be at least 13 years old to use the Service',
				single: 'Each user may create only one account',
				sharing: 'You may not share your account with others',
				report: 'If you notice unauthorized use of your account, please tell us immediately'
			}
		},
		conduct: {
			heading: '4. Rules of conduct',
			text: 'When using the Service, you agree not to:',
			rules: {
				content:
					'Post any content that is illegal, harassing, defamatory, abusive, threatening, harmful, vulgar, obscene or otherwise inappropriate',
				impersonation:
					'Impersonate others or misrepresent your relationship with any person or entity',
				malware: 'Upload files that contain viruses, trojans or other malicious code',
				interference:
					'Interfere with or disrupt the Service or the servers and networks connected to it',
				automation: 'Access the Service with any automated tools, such as bots or crawlers',
				harm: 'Do anything that may harm the Service or other users'
			}
		},
		property: {
			heading: '5. Intellectual property',
			text: 'All rights, title and interest in the Service and all of its content, features and functionality (including but not limited to software, text, images, graphics, logos and trademarks) belong to this website or its licensors. The copyright in the original work The Deception of Antiques (古董局中局) belongs to its original author.'
		},
		privacy: {
			heading: '6. Privacy policy',
			text: 'We value your privacy. Personal information collected when you use the Service is handled according to our privacy policy. By signing up, you agree that we may collect and use your information.'
		},
		disclaimer: {
			heading: '7. Disclaimer',
			text: 'The Service is provided "as is" without any express or implied warranties. We do not guarantee that the Service will be uninterrupted, timely, secure or error-free.'
		},
		liability: {
			heading: '8. Limitation of liability',
			text: 'To the maximum extent permitted by law, this website and its affiliates, directors, employees and agents are not liable for any direct, indirect, incidental, special or consequential damages arising from the use of, or inability to use, the Service.'
		},
		termination: {
			heading: '9. Account termination',
			text: 'We reserve the right to suspend or terminate your account and your access to the Service for any reason and without prior notice, including but not limited to violations of these terms.'
		},
		changes: {
			heading: '10. Changes to these terms',
			text: 'We may update these terms from time to time. The updated terms will be published on this page with the date of the last update. By continuing to use the Service, you accept the updated terms.'
		},
		contact: {
			heading: '11. Contact us',
			text: 'If you have any questions about these Terms of Use, please contact support at:'
		},
		backToRegister: 'Back to sign-up'
	},
	pwa: {
		updateAvailableTitle: 'Update available',
		updateAvailableDescription: 'It takes a few seconds. Your account and records stay the same.',
		later: 'Later',
		updating: 'Updating…',
		update: 'Update'
	}
};
