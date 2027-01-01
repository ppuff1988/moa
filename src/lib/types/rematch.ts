/** 完賽後「再玩一局」的狀態 */
export interface RematchState {
	/** none：還沒開新局；open：可以加入；closed：新局已經開始，無法加入 */
	status: 'none' | 'open' | 'closed';
	/** 本人可以開新局：原房主，或原房主已離開或離線 */
	canCreate: boolean;
	/** 這一局目前的房間名稱；開新局後會換成封存名稱 */
	roomName: string;
}
