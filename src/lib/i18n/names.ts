/** 資料庫與 API 使用的原始值。只用於顯示名稱對照，判斷邏輯與送出的資料一律使用原始值。 */
export type RoleName =
	| '許愿'
	| '方震'
	| '黃煙煙'
	| '木戶加奈'
	| '姬云浮'
	| '老朝奉'
	| '藥不然'
	| '鄭國渠'
	| '未知'
	| '未知角色';

export type AnimalName =
	| '鼠'
	| '牛'
	| '虎'
	| '兔'
	| '龍'
	| '蛇'
	| '馬'
	| '羊'
	| '猴'
	| '雞'
	| '狗'
	| '豬';

export type ColorName = '紅' | '橙' | '黃' | '綠' | '藍' | '紫' | '黑' | '白';

export type CampName = '許愿陣營' | '老朝奉陣營' | '未知';

export type GameResultName = '勝利' | '失敗' | '未知';

/** 鑑人結果沒有對象時，伺服器以這些文字代替玩家暱稱。 */
export type PlayerPlaceholder = '無' | '未知';

/** 查不到時回傳原文，例如玩家暱稱或之後新增的角色。 */
export function displayName<T extends string>(names: Record<T, string>): (value: string) => string {
	const lookup = new Map<string, string>(Object.entries(names));
	return (value) => lookup.get(value) ?? value;
}
