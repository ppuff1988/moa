// Game API service for all game-related API calls
import { goto } from '$app/navigation';
import { findArchivedRoom } from '$lib/services/rematchService';
import { addNotification } from '$lib/stores/notifications';
import { getRoomPath } from '$lib/utils/roomPath';
import type {
	BeastHead,
	PerformedAction,
	PublishedVotingResult,
	SkillActions
} from '$lib/types/game';

export interface RoundStatusResponse {
	success: boolean;
	phase: string;
	round: number;
	isHost: boolean;
	gameStatus: string;
	votingResult: PublishedVotingResult | null;
}

export class GameService {
	private roomName: string;

	constructor(roomName: string) {
		this.roomName = roomName;
	}

	private getHeaders(): Record<string, string> {
		return { 'Content-Type': 'application/json' };
	}

	private getReadHeaders(): Record<string, string> {
		return {};
	}

	private async handleResponse(response: Response) {
		if (!response.ok) {
			try {
				const clone = response.clone();
				const data = await clone.json();

				if (response.status === 403 && data.message === '您不在此房間中') {
					// 手機休眠期間遊戲已結束並開了新局：回到剛玩完的那一局看結果
					const archivedRoom = await findArchivedRoom(this.roomName);
					if (archivedRoom) {
						window.location.replace(getRoomPath(archivedRoom, 'finished'));
						return response;
					}
					addNotification((m) => m.lobby.notInRoom, 'error');
					await goto('/', { replaceState: true, invalidateAll: true });
				} else if (response.status === 404 && data.message === '房間不存在') {
					addNotification((m) => m.lobby.roomNotFound, 'error');
					await goto('/', { replaceState: true, invalidateAll: true });
				} else if (response.status === 401) {
					addNotification((m) => m.lobby.authFailed, 'error');
					await goto('/auth/login', { replaceState: true, invalidateAll: true });
				}
			} catch {
				// 如果解析 JSON 失敗，忽略
			}
		}
		return response;
	}

	async fetchArtifacts(): Promise<BeastHead[]> {
		const response = await fetch(`/api/room/${encodeURIComponent(this.roomName)}/artifacts`, {
			credentials: 'include',
			headers: this.getReadHeaders()
		});

		await this.handleResponse(response);

		if (response.ok) {
			const data = await response.json();
			return data.artifacts || [];
		}
		return [];
	}

	async fetchMyRole(): Promise<{
		roleName: string | null;
		skillActions: SkillActions | null;
		performedActions: PerformedAction[];
		canAction: boolean;
	}> {
		const response = await fetch(`/api/room/${encodeURIComponent(this.roomName)}/my-role`, {
			credentials: 'include',
			headers: this.getReadHeaders()
		});

		await this.handleResponse(response);

		if (response.ok) {
			const data = await response.json();
			return {
				roleName: data.hasRole && data.roleName ? data.roleName : null,
				skillActions: data.skillActions || null,
				performedActions: data.performedActions || [],
				canAction: data.canAction !== undefined ? data.canAction : true
			};
		}
		return { roleName: null, skillActions: null, performedActions: [], canAction: true };
	}

	async updatePlayersAndRound() {
		const response = await fetch(`/api/room/${encodeURIComponent(this.roomName)}/players`, {
			credentials: 'include',
			headers: this.getReadHeaders()
		});

		await this.handleResponse(response);

		if (response.ok) {
			return await response.json();
		}
		return null;
	}

	async fetchRoundStatus(): Promise<RoundStatusResponse | null> {
		const response = await fetch(`/api/room/${encodeURIComponent(this.roomName)}/round-status`, {
			credentials: 'include',
			headers: this.getReadHeaders()
		});

		await this.handleResponse(response);

		if (response.ok) {
			return await response.json();
		}
		return null;
	}

	async identifyArtifact(artifactName: string) {
		const response = await fetch(
			`/api/room/${encodeURIComponent(this.roomName)}/identify-artifact`,
			{
				method: 'POST',
				credentials: 'include',
				headers: this.getHeaders(),
				body: JSON.stringify({ artifactName })
			}
		);

		await this.handleResponse(response);

		const data = await response.json();
		return { ok: response.ok, data };
	}

	async identifyPlayer(targetPlayerId: number) {
		const response = await fetch(`/api/room/${encodeURIComponent(this.roomName)}/identify-player`, {
			method: 'POST',
			credentials: 'include',
			headers: this.getHeaders(),
			body: JSON.stringify({ targetPlayerId })
		});

		await this.handleResponse(response);

		const data = await response.json();
		return { ok: response.ok, data };
	}

	async blockArtifact(artifactId: number) {
		const response = await fetch(`/api/room/${encodeURIComponent(this.roomName)}/block-artifact`, {
			method: 'POST',
			credentials: 'include',
			headers: this.getHeaders(),
			body: JSON.stringify({ artifactId })
		});

		await this.handleResponse(response);

		const data = response.ok ? await response.json() : await response.json();
		return { ok: response.ok, data };
	}

	async attackPlayer(targetPlayerId: number) {
		const response = await fetch(`/api/room/${encodeURIComponent(this.roomName)}/attack-player`, {
			method: 'POST',
			credentials: 'include',
			headers: this.getHeaders(),
			body: JSON.stringify({ targetPlayerId })
		});

		await this.handleResponse(response);

		const data = response.ok ? await response.json() : await response.json();
		return { ok: response.ok, data };
	}

	async swapArtifacts() {
		const response = await fetch(`/api/room/${encodeURIComponent(this.roomName)}/swap-artifacts`, {
			method: 'POST',
			credentials: 'include',
			headers: this.getHeaders()
		});

		await this.handleResponse(response);

		const data = response.ok ? await response.json() : await response.json();
		return { ok: response.ok, data };
	}

	async assignNextPlayer(nextPlayerId: number) {
		const response = await fetch(`/api/room/${encodeURIComponent(this.roomName)}/next-player`, {
			method: 'POST',
			credentials: 'include',
			headers: this.getHeaders(),
			body: JSON.stringify({ nextPlayerId })
		});

		await this.handleResponse(response);

		const data = response.ok ? await response.json() : await response.json();
		return { ok: response.ok, data };
	}

	async startDiscussion() {
		const response = await fetch(
			`/api/room/${encodeURIComponent(this.roomName)}/start-discussion`,
			{
				method: 'POST',
				credentials: 'include',
				headers: this.getHeaders()
			}
		);

		await this.handleResponse(response);

		const data = response.ok ? await response.json() : await response.json();
		return { ok: response.ok, data };
	}

	async startVoting() {
		const response = await fetch(`/api/room/${encodeURIComponent(this.roomName)}/start-voting`, {
			method: 'POST',
			credentials: 'include',
			headers: this.getHeaders()
		});

		await this.handleResponse(response);

		const data = response.ok ? await response.json() : await response.json();
		return { ok: response.ok, data };
	}

	async fetchFinalResult() {
		const response = await fetch(`/api/room/${encodeURIComponent(this.roomName)}/final-result`, {
			credentials: 'include',
			headers: this.getReadHeaders()
		});

		await this.handleResponse(response);

		if (response.ok) {
			return await response.json();
		}
		return null;
	}
}
