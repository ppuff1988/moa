/**
 * 開關陪玩環境：npm run bots、npm run bots:stop、npm run bots:logs
 */
import { spawnSync } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const composeFile = join(dirname(fileURLToPath(import.meta.url)), 'docker-compose.yml');

const { positionals, values } = parseArgs({
	allowPositionals: true,
	options: {
		players: { type: 'string', default: '8' },
		'attack-me': { type: 'boolean', default: false },
		host: { type: 'string' },
		port: { type: 'string', default: '5180' }
	}
});

/** 手機連得到的區域網路位址；略過 Docker 與 VPN 建立的虛擬網卡 */
function findLanAddress() {
	for (const [name, addresses] of Object.entries(networkInterfaces())) {
		if (/^(docker|br-|veth|virbr|tun|tap|tailscale|utun|wg)/.test(name)) continue;
		const address = addresses?.find((item) => item.family === 'IPv4' && !item.internal);
		if (address) return address.address;
	}
	return '127.0.0.1';
}

const host = values.host ?? findLanAddress();
const env = {
	...process.env,
	BOTS_HOST: host,
	BOTS_PORT: values.port,
	BOTS_PLAYERS: values.players,
	BOTS_ATTACK_ME: String(values['attack-me'])
};

function compose(...args) {
	const { status, error } = spawnSync('docker', ['compose', '-f', composeFile, ...args], {
		env,
		stdio: 'inherit'
	});
	if (error) console.error('無法執行 docker，請確認 Docker 已安裝並啟動。');
	if (status !== 0) process.exit(status ?? 1);
}

switch (positionals[0]) {
	case 'start':
		if (!['6', '7', '8'].includes(values.players)) {
			console.error('--players 只能是 6、7 或 8');
			process.exit(1);
		}
		compose('up', '--build', '--detach', '--wait');
		console.log(`
陪玩環境已啟動：http://${host}:${values.port}

1. 手機連同一個 Wi-Fi，開啟上面的網址，以 migrations/init_test_users.sql 的第一個帳號登入。
2. 建立房間，自動玩家會自己加入並補滿 ${values.players} 人。

查看動作：npm run bots:logs
關閉並清除資料：npm run bots:stop`);
		break;
	case 'stop':
		compose('down', '--volumes');
		break;
	case 'logs':
		compose('logs', '--follow', '--no-log-prefix', '--tail', '50', 'bots');
		break;
	default:
		console.error('用法：cli.js <start|stop|logs>');
		process.exit(1);
}
