import { en } from '../messages/en';
import type { MessagePattern, ServerMessages } from './index';

const { names, honors } = en;

/** 伺服器固定訊息：以伺服器回傳的繁體原文為鍵。 */
const exact: Record<string, string> = {
	需要認證: 'Please log in first',
	'認證令牌已過期，請重新登入': 'Your login has expired. Please log in again.',
	無效的認證令牌: 'Your login is invalid. Please log in again.',
	用戶不存在: 'User not found',
	房間不存在: 'Room not found',
	您不在此房間中: 'You are not in this room',
	只有房主可以執行此操作: 'Only the host can do this',
	遊戲尚未開始: 'The game has not started yet',
	找不到當前回合資訊: 'The current round could not be found',
	你還沒有選擇角色: 'You have not chosen a role yet',
	角色不存在: 'Role not found',
	當前沒有進行中的回合: 'No round is in progress',
	當前階段不是行動階段: 'It is not the action phase',
	目前不是你的行動回合: 'It is not your turn',
	'有玩家已離開房間，請等待玩家重新加入':
		'A player has left the room. Please wait for them to rejoin.',
	當前階段不是鑑人階段: 'It is not the identification phase',
	'你被攻擊封鎖，無法執行此操作': 'You were ambushed and cannot do this',
	必須在選角階段才能執行此操作: 'You can only do this during role selection',
	遊戲已結束: 'The game is over',
	遊戲已被強制結束: 'The game was ended early',
	遊戲狀態不符合要求: 'The game is not in the right state for this',
	只能在等待階段執行此操作: 'You can only do this while waiting for players',
	只能在選角階段執行此操作: 'You can only do this during role selection',
	只能在遊戲進行中執行此操作: 'You can only do this while a game is in progress',
	'回合必須為 1 至 3': 'The round must be 1 to 3',
	只有房主可設定座位: 'Only the host can set the seating',
	此時無法調整座位: 'The seating cannot be changed right now',
	'請依目前玩家名單排列所有座位，每人一次': 'Please seat every current player exactly once',
	此回合尚未開始: 'This round has not started yet',
	此回合尚未進入討論: 'This round has not reached discussion yet',
	'遊戲已結束，筆記僅供回看': 'The game is over. Notes are read-only.',
	玩家不屬於此局: 'This player is not in this game',
	獸首不屬於此回合: 'This zodiac head is not in this round',
	'所有玩家已離開房間，遊戲已終止': 'All players have left the room. The game has ended.',
	'由於人數不足，遊戲已強制結束': 'The game was ended because there are too few players',
	請房主依目前玩家名單重新確認座位:
		'The players have changed. The host needs to confirm the seating again.',
	'玩家人數必須為 6-8 人': 'The game needs 6-8 players',
	'無法生成唯一的房間名稱，請稍後再試':
		'Could not generate a unique room name. Please try again later.',
	房間名稱已存在: 'This room name already exists',
	遊戲不存在: 'Game not found',
	'遊戲已開始，無法加入': 'The game has already started, so you cannot join',
	玩家已在遊戲中: 'The player is already in the game',
	遊戲已經開始或正在選角: 'The game has already started or is in role selection',
	必須先開始選角才能開始遊戲: 'Start role selection before starting the game',
	所有玩家必須準備完成才能開始遊戲: 'Everyone must be ready before the game can start',
	所有玩家必須選擇角色才能開始遊戲: 'Everyone must choose a role before the game can start',
	所有玩家必須選擇顏色才能開始遊戲: 'Everyone must choose a color before the game can start',
	此房間不是自動分派模式: 'This room does not assign roles automatically',
	遊戲已經開始: 'The game has already started',
	只有房主才能踢出玩家: 'Only the host can remove players',
	房主不能踢自己: 'The host cannot remove themselves',
	玩家不在房間中: 'The player is not in the room',
	玩家不存在: 'Player not found',
	回合不存在: 'Round not found',
	'回合數必須為 2 或 3': 'The round must be 2 or 3',
	上一回合沒有有效的行動順序: 'The previous round has no valid turn order',
	當前回合不存在: 'The current round could not be found',
	您的角色沒有鑑人投票資格: 'Your role does not vote in the identification phase',
	投票資料格式錯誤: 'The vote data is not valid',
	請選擇有效的指認目標: 'Please choose a valid player',
	指認目標不屬於本場有效玩家: 'This player is not an active player in this game',
	排行榜參數不正確: 'The leaderboard options are not valid',
	'排行榜暫時無法載入，請稍後重試。':
		'The leaderboard cannot be loaded right now. Please try again later.',
	找不到這個角色的排行榜: 'There is no leaderboard for this role',
	'驗證失敗，請重新登入': 'Verification failed. Please log in again.',
	'加入房間失敗，請稍後再試': "Couldn't join the room. Please try again later.",
	尚未加入房間: 'You have not joined a room yet',
	'更新準備狀態失敗，請稍後再試': "Couldn't update your ready status. Please try again later.",
	'未登入或 session 已過期': 'You are not logged in, or your session has expired',
	'Session 無效或已過期': 'Your session is invalid or has expired',
	'JWT token 生成成功': 'JWT token created',
	'伺服器錯誤，請稍後再試': 'Server error. Please try again later.',
	'嘗試次數過多，請稍後再試': 'Too many attempts. Please try again later.',
	'請輸入 Email': 'Please enter your email',
	'如果該 Email 已註冊，您將收到密碼重置郵件':
		'If this email is registered, you will receive a password reset email',
	'此帳號使用第三方登入（如 Google），無法重置密碼':
		'This account uses third-party login (such as Google), so its password cannot be reset',
	'密碼重置郵件已發送，請檢查您的信箱': 'Password reset email sent. Please check your inbox.',
	'請填寫 Email 和密碼': 'Please enter your email and password',
	'Email 或密碼錯誤': 'Incorrect email or password',
	'此帳號使用 Google 登入，請使用 Google 登入按鈕':
		'This account uses Google. Please use the Google login button.',
	'請先驗證您的 Email 地址。我們已重新發送驗證郵件，請檢查您的信箱（包括垃圾郵件資料夾）。':
		'Please verify your email address first. We have sent a new verification email. Check your inbox, including the spam folder.',
	'請先驗證您的 Email 地址。驗證郵件目前無法寄出，請稍後再登入一次；先前收到的驗證連結若未過期，仍可使用。':
		'Please verify your email address first. We cannot send the verification email right now. Please log in again later. A verification link you already received still works if it has not expired.',
	'驗證郵件目前無法寄出，請稍後再試；先前收到的驗證連結若未過期，仍可使用。':
		'We cannot send the verification email right now. Please try again later. A verification link you already received still works if it has not expired.',
	'密碼重置郵件目前無法寄出，請稍後再試':
		'We cannot send the password reset email right now. Please try again later.',
	'註冊成功，但驗證郵件目前無法寄出。請稍後登入，系統會重新寄送。':
		'Signed up, but we cannot send the verification email right now. Log in later and we will send it again.',
	登入成功: 'Logged in',
	登出成功: 'Logged out',
	'請求格式錯誤，需要 JSON 格式': 'The request must be in JSON format',
	'JSON 格式錯誤': 'The JSON is not valid',
	請填寫所有必填欄位: 'Please fill in all required fields',
	密碼不一致: 'The passwords do not match',
	'請輸入有效的 Email 格式': 'Please enter a valid email address',
	密碼不能只包含空白字符: 'The password cannot be only spaces',
	'密碼至少需要 6 個字元': 'The password must be at least 6 characters',
	'密碼最多 100 個字元': 'The password cannot be longer than 100 characters',
	'暱稱至少需要 2 個字元': 'Nickname must be at least 2 characters',
	'暱稱最多 50 個字元': 'Nickname cannot be longer than 50 characters',
	暱稱包含不允許的內容: 'The nickname contains content that is not allowed',
	'Email 已被使用': 'This email is already in use',
	'註冊成功！請檢查您的信箱以驗證 Email 地址':
		'Signed up! Check your inbox to verify your email address.',
	'請提供 Email 地址': 'Please enter an email address',
	'如果該 Email 存在且未驗證，我們已發送驗證郵件':
		'If this email exists and is not verified, we have sent a verification email',
	'此 Email 已經驗證，可以直接登入': 'This email is already verified. You can log in.',
	'驗證郵件已發送，請檢查您的信箱（包括垃圾郵件資料夾）':
		'Verification email sent. Check your inbox, including the spam folder.',
	缺少必要參數: 'Some required information is missing',
	'密碼長度至少需要 6 個字元': 'The password must be at least 6 characters',
	重置連結無效或已過期: 'The reset link is invalid or has expired',
	'密碼重置成功，請使用新密碼登入': 'Password reset. Please log in with your new password.',
	獲取角色列表失敗: "Couldn't load the roles",
	無法獲取行動歷史: "Couldn't load the action history",
	你没有攻击玩家的能力: 'You cannot ambush players',
	请指定攻擊目标: 'Please choose a player to ambush',
	不能攻擊自己: 'You cannot ambush yourself',
	目標玩家不存在: 'The target player was not found',
	你已經在本回合使用過攻擊了: 'You have already used your ambush this round',
	你沒有封鎖獸首的能力: 'You cannot block zodiac heads',
	請提供要封鎖的獸首ID: 'Please choose a zodiac head to block',
	找不到該獸首: 'This zodiac head was not found',
	該獸首已經被封鎖了: 'This zodiac head is already blocked',
	你已經用完所有封鎖次數: 'You have no blocks left',
	'你被攻擊了，無法執行封鎖獸首': 'You were ambushed and cannot block a zodiac head',
	只有房主可以進行結算: 'Only the host can finish the game',
	必須在第三輪結果階段才能結算: 'The game can only be finished after the round 3 result',
	'許愿陣營獲勝！': 'The Appraisers win!',
	進入鑑人階段: 'The identification phase has started',
	結算計算失敗: "Couldn't calculate the result",
	缺少回合數或回合數格式錯誤: 'The round number is missing or not valid',
	'遊戲結束！': 'Game over!',
	投票階段已完成: 'The voting phase is complete',
	完成投票階段時發生錯誤: 'Something went wrong while completing the voting phase',
	請指定回合: 'Please specify a round',
	'筆記格式不正確，備註最多 500 字': 'The note is not valid. Notes can be up to 500 characters.',
	遊戲尚未結束: 'The game is not over yet',
	獲取最終結果失敗: "Couldn't load the final result",
	當前不在鑑人階段: 'It is not the identification phase',
	獲取狀態失敗: "Couldn't load the status",
	請提供獸首名稱: 'Please choose a zodiac head',
	你已經鑑定過這個獸首了: 'You have already appraised this zodiac head',
	無法鑑定: "Can't appraise",
	你已經用完所有鑑定次數: 'You have no appraisals left',
	姬云浮被攻擊後永久無法鑑定獸首: 'Ji Yunfu can never appraise again after being ambushed',
	鑑定完成: 'Appraisal complete',
	你沒有鑑定玩家的能力: 'You cannot check players',
	請指定鑑定目標: 'Please choose a player to check',
	不能鑑定自己: 'You cannot check yourself',
	目標玩家還沒有選擇角色: 'This player has not chosen a role yet',
	找不到目標玩家的角色信息: 'The role of this player could not be found',
	你已經鑑定過這個玩家了: 'You have already checked this player',
	你已經嘗試鑑定過這個玩家了: 'You have already tried to check this player',
	'你被攻擊了，無法執行鑑定': 'You were ambushed and cannot do this',
	'無效的 JSON 格式': 'The JSON is not valid',
	目標玩家ID是必需的: 'Please choose a player',
	無效的玩家ID: 'The player is not valid',
	目標玩家不在房間中: 'This player is not in the room',
	不能踢出自己: 'You cannot remove yourself',
	'成功踢出玩家，因人數不足遊戲已結束':
		'Player removed. The game has ended because there are too few players.',
	成功踢出玩家: 'Player removed',
	'已離開房間，請重新加入以回到遊戲': 'You left the room. Rejoin to return to the game.',
	'成功離開房間，已轉移房主': 'You left the room. A new host has been chosen.',
	成功離開房間: 'You left the room',
	'已經鎖定，請先取消鎖定': 'You are already locked in. Please unlock first.',
	請選擇角色和顏色: 'Please choose a role and a color',
	無效的角色ID: 'The role is not valid',
	'7人局不能選擇姬云浮': 'Ji Yunfu is not available in a 7-player game',
	無效的顏色: 'The color is not valid',
	'此顏色已被其他玩家鎖定，請重新選擇':
		'Another player has already locked in this color. Please choose another.',
	鎖定成功: 'Locked in',
	必須指定下一位玩家: 'Please pick the next player',
	指定的玩家不在遊戲中: 'The chosen player is not in the game',
	指定的玩家本回合已行動: 'The chosen player has already acted this round',
	您已離開此房間: 'You have left this room',
	此房間未開啟線上投票: 'This room does not use online voting',
	目前不是投票階段: 'It is not the voting phase',
	'本輪投票已提交，無法修改': 'Your vote for this round is already submitted and cannot be changed',
	當輪獸首資料不完整: 'The zodiac heads for this round are incomplete',
	投票籌碼必須是當輪獸首的非負整數:
		"Chips must be whole numbers of 0 or more, placed on this round's zodiac heads",
	投入籌碼超過目前可用數量: 'You do not have that many chips',
	第三輪必須投出全部剩餘籌碼: 'All remaining chips must be used in round 3',
	'提交投票失敗，請稍後再試': "Couldn't submit the votes. Please try again later.",
	只有房主可以公布結果: 'Only the host can reveal the result',
	尚有合資格玩家未完成投票: 'Some players have not voted yet',
	公布結果失敗: "Couldn't reveal the result",
	手動選角房間不使用準備切換: 'Rooms with manual role selection do not use the ready button',
	準備狀態必須是布林值: 'The ready status must be true or false',
	'遊戲已經開始，無法更新準備狀態':
		'The game has already started, so your ready status cannot be changed',
	已準備: 'You are ready',
	已取消準備: 'You are no longer ready',
	只有房主才能執行此操作: 'Only the host can do this',
	'存在重複的角色選擇，請玩家重新選擇': 'Some players chose the same role. Please choose again.',
	'存在重複的顏色選擇，請玩家重新選擇': 'Some players chose the same color. Please choose again.',
	'所有玩家選擇檢查通過，可以開始遊戲': "Everyone's choices are fine. The game can start.",
	遊戲尚未開始回合: 'No round has started yet',
	投票結果資料不完整: 'The voting result is incomplete',
	獲取回合狀態時發生錯誤: 'Something went wrong while loading the round',
	無效的座位格式: 'The seating is not valid',
	仍有玩家尚未完成行動: 'Some players have not acted yet',
	已進入討論階段: 'Discussion has started',
	自動分派房間不使用選角階段: 'Rooms with automatic roles do not use role selection',
	'成功開始遊戲，進入選角階段': 'The game has started. Choose your roles.',
	投票階段已開始: 'Voting has started',
	開始投票失敗: "Couldn't start voting",
	驗證失敗: 'Verification failed',
	遊戲開始成功: 'The game has started',
	開始遊戲失敗: "Couldn't start the game",
	遊戲已開始選角階段: 'Role selection has already started',
	開始選角失敗: "Couldn't start role selection",
	'無效的回合數字（只能是 2 或 3）': 'The round is not valid (it must be 2 or 3)',
	遊戲已完成所有回合: 'All rounds are complete',
	開始失敗: "Couldn't start",
	您已經投過票了: 'You have already voted',
	'所有玩家已完成投票，房主可以公布結果': 'Everyone has voted. The host can reveal the result.',
	投票成功: 'Vote submitted',
	提交失敗: "Couldn't submit",
	線上投票房間必須由所有玩家自行提交籌碼:
		'In online voting rooms, every player must submit their own chips',
	找不到當前投票回合: 'The current voting round could not be found',
	當前回合獸首資料不完整: 'The zodiac heads for this round are incomplete',
	票數必須是非負整數: 'Votes must be whole numbers of 0 or more',
	請至少為一個獸首分配投票數: 'Please give at least one zodiac head a vote',
	投票提交成功: 'Votes submitted',
	投票提交失敗: "Couldn't submit the votes",
	你沒有交換真偽的能力: 'You cannot swap genuine and fake',
	你已經在本回合使用過交換真偽了: 'You have already used your swap this round',
	'你被攻擊了，無法執行交換真偽': 'You were ambushed and cannot swap',
	當前回合獸首數量不正確: 'The number of zodiac heads in this round is wrong',
	交換真偽完成: 'Swapped genuine and fake',
	無法獲取隊友信息: "Couldn't load your teammate's information",
	'尚未鎖定，無需取消': 'You are not locked in, so there is nothing to unlock',
	取消鎖定成功: 'Unlocked',
	座位模式必須為隨機或依現場座位: 'Seating must be random or match the table',
	請填寫房間密碼: 'Please enter the room password',
	'密碼長度最少需要 3 個字元': 'The password must be at least 3 characters',
	自動分派設定必須是布林值: 'The automatic roles setting must be true or false',
	線上投票設定必須是布林值: 'The online voting setting must be true or false',
	創建房間成功: 'Room created',
	請填寫房間名稱和密碼: 'Please enter the room name and password',
	房間密碼錯誤: 'Incorrect room password',
	您已經在房間中: 'You are already in the room',
	成功加入房間: 'Joined the room',
	伺服器錯誤: 'Server error',
	未授權: 'Not authorized',
	獲取遊戲資料失敗: "Couldn't load the game data",
	暱稱不能為空: 'Nickname cannot be empty',
	'暱稱不能超過 50 個字符': 'Nickname cannot be longer than 50 characters',
	'頭像只支援 Google 帳號的圖片網址': 'Only Google account image URLs are supported',
	獲取統計資料失敗: "Couldn't load the statistics",
	房間已滿: 'The room is full',
	下一回合資料同步失敗: "Couldn't load the next round",
	'無法載入或儲存，請重試': "Couldn't load or save. Please try again.",
	'網絡錯誤，請稍後再試': 'Network error. Please try again later.',
	無法獲取用戶信息: "Couldn't load your user information",
	'玩家勝場排行榜與八席名家｜古董局中局 MOA':
		'Player leaderboard and role masters | The Deception of Antiques MOA',
	'查看古董局中局玩家累計勝場排名，以及八個角色的專屬榮譽與勝場榜。只計正式完成對局，同勝場並列。':
		'See The Deception of Antiques player rankings by total wins, plus honors and leaderboards for all eight roles. Only completed games count, and equal wins share a rank.'
};

const CHINESE_NUMERALS = ['一', '二', '三'];

/** 「第二回合」等國字回合數轉成數字；認不得時保留原字。 */
const roundNumber = (numeral: string): string => {
	const index = CHINESE_NUMERALS.indexOf(numeral);
	return index < 0 ? numeral : String(index + 1);
};

const players = (count: string): string => (count === '1' ? '1 player' : `${count} players`);
const have = (count: string): string => `${players(count)} ${count === '1' ? 'has' : 'have'}`;

const patterns: MessagePattern[] = [
	[/^成功攻擊 (.+)$/, (nickname) => `Ambushed ${nickname}`],
	[/^成功封鎖 (.)首$/, (animal) => `Blocked the ${names.artifact(animal)}`],
	[/^遊戲結束，(.+)獲勝！$/, (winner) => `Game over! ${names.camp(winner)} win!`],
	[/^第 (\d+) 回合已自動開始$/, (round) => `Round ${round} has started automatically`],
	[/^第(.+)回合已開始$/, (round) => `Round ${roundNumber(round.trim())} has started`],
	[/^第 (\d+) 回合不存在$/, (round) => `Round ${round} was not found`],
	[/^第 (\d+) 回合尚未完成$/, (round) => `Round ${round} is not complete yet`],
	[
		/^第 (\d+) 回合尚未完成投票結果公布$/,
		(round) => `The voting result for round ${round} is not out yet`
	],
	[/^第 (\d+) 回合已(?:經)?存在$/, (round) => `Round ${round} already exists`],
	[/^找不到第 (\d+) 回合$/, (round) => `Round ${round} was not found`],
	[/^找不到角色：(.+)$/, (role) => `Role not found: ${names.role(role)}`],
	[/^當前階段是 (.+)，不是討論階段$/, (phase) => `It is not the discussion phase (now: ${phase})`],
	[/^當前階段是 (.+)，不是投票階段$/, (phase) => `It is not the voting phase (now: ${phase})`],
	[
		/^遊戲狀態不正確（當前: (.+)）$/,
		(status) => `The game is not in the right state for this (now: ${status})`
	],
	[
		/^(.+) 在回合 (\d+) 被封鎖$/,
		(role, round) => `${names.role(role)} is blocked in round ${round}`
	],
	[/^您的角色必須且只能指認(.+)$/, (role) => `Your role can only identify ${names.role(role)}`],
	[/^6人局不能選擇(.+)$/, (role) => `${names.role(role)} is not available in a 6-player game`],
	[/^還有 (\d+) 位玩家尚未鎖定選擇$/, (count) => `${have(count)} not locked in yet`],
	[/^還有 (\d+) 位玩家未選擇角色$/, (count) => `${have(count)} not chosen a role yet`],
	[/^還有 (\d+) 位玩家未選擇顏色$/, (count) => `${have(count)} not chosen a color yet`],
	[
		/^還有 (\d+) 位玩家未準備完成$/,
		(count) => `${players(count)} ${count === '1' ? 'is' : 'are'} not ready yet`
	],
	[
		/^至少需要(\d+)名玩家才能開始遊戲$/,
		(count) => `At least ${players(count)} are needed to start the game`
	],
	[
		/^玩家人數不正確，目前 (\d+) 人，需要 6-8 人$/,
		(count) => `The game needs 6-8 players. Players now: ${count}.`
	],
	[
		/^發現重複的角色，請重新選擇：(.+)$/,
		(roles) =>
			`Some players chose the same role. Please choose again: ${roles.split('、').map(names.role).join(', ')}`
	],
	[
		/^(.+?)勝場榜.*｜古董局中局 MOA$/,
		(role) => {
			const title = (honors.roles as Record<string, { title: string }>)[role]?.title;
			return `${names.role(role)} leaderboard${title ? ` · ${title}` : ''} | The Deception of Antiques MOA`;
		}
	],
	[
		/^查看扮演(.+?)的玩家勝場、出場數與勝率。.*依角色累計勝場排名，同分並列。$/,
		(role) => {
			const comment = (honors.roles as Record<string, { comment: string }>)[role]?.comment;
			return `See wins, games and win rates for players of ${names.role(role)}. ${comment ? `${comment} ` : ''}Ranked by total wins with this role; ties share a rank.`;
		}
	]
];

export const enServerMessages: ServerMessages = { exact, patterns };
