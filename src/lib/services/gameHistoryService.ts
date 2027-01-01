import type { GameHistoryPage, GameReview } from '$lib/types/game-history';

async function request<T>(path: string): Promise<T> {
	const response = await fetch(`/api/user/games${path}`, {
		credentials: 'include',
		cache: 'no-store'
	});
	if (!response.ok) throw new Error(`對局紀錄回應 ${response.status}`);
	return response.json();
}

export const fetchGameHistory = (before?: string | null) =>
	request<GameHistoryPage>(before ? `?before=${encodeURIComponent(before)}` : '');
export const fetchGameReview = (gameId: string) =>
	request<GameReview>(`/${encodeURIComponent(gameId)}`);
