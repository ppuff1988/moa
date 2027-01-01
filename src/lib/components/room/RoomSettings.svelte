<script lang="ts" module>
	export interface RoomSettingsValue {
		isPublic: boolean;
		autoAssignRolesAndColors: boolean;
		seatingMode: 'random' | 'manual';
		onlineVotingEnabled: boolean;
	}
</script>

<script lang="ts">
	import OptionPicker from '$lib/components/game/OptionPicker.svelte';
	import { useI18n } from '$lib/i18n';

	const t = useI18n();
	/** 建立房間時的選項；公開房的角色、投票與座位都是固定的，只顯示房間類型。只回報選擇，不處理送出 */
	let {
		value,
		disabled = false,
		onchange
	}: {
		value: RoomSettingsValue;
		disabled?: boolean;
		onchange: (value: RoomSettingsValue) => void;
	} = $props();

	const text = $derived($t.roomForm);
	const privateSettings = $derived([
		{
			label: text.roles,
			selected: value.autoAssignRolesAndColors ? 'auto' : 'manual',
			options: [
				{ value: 'manual', label: text.chooseRoles, hint: text.chooseRolesDescription },
				{ value: 'auto', label: text.autoAssign, hint: text.autoAssignDescription }
			],
			apply: (next: string): Partial<RoomSettingsValue> => ({
				autoAssignRolesAndColors: next === 'auto'
			})
		},
		{
			label: text.seating,
			selected: value.seatingMode,
			options: [
				{ value: 'random', label: text.randomSeating, hint: text.randomSeatingDescription },
				{ value: 'manual', label: text.manualSeating, hint: text.manualSeatingDescription }
			],
			apply: (next: string): Partial<RoomSettingsValue> => ({
				seatingMode: next === 'manual' ? 'manual' : 'random'
			})
		},
		{
			label: text.voting,
			selected: value.onlineVotingEnabled ? 'online' : 'offline',
			options: [
				{ value: 'offline', label: text.offlineVoting, hint: text.offlineVotingDescription },
				{ value: 'online', label: text.onlineVoting, hint: text.onlineVotingDescription }
			],
			apply: (next: string) => ({ onlineVotingEnabled: next === 'online' })
		}
	]);
	const settings = $derived([
		{
			label: text.type,
			selected: value.isPublic ? 'public' : 'private',
			options: [
				{ value: 'private', label: text.privateRoom, hint: text.privateRoomDescription },
				{ value: 'public', label: text.publicRoom, hint: text.publicRoomDescription }
			],
			apply: (next: string) => ({ isPublic: next === 'public' })
		},
		...(value.isPublic ? [] : privateSettings)
	]);
</script>

{#each settings as setting (setting.label)}
	<div class="setting">
		<span class="label" aria-hidden="true">{setting.label}</span>
		<OptionPicker
			label={setting.label}
			options={setting.options.map((option) => ({ ...option, tone: 'gold' as const }))}
			value={setting.selected}
			{disabled}
			onchange={(next) => next && onchange({ ...value, ...setting.apply(next) })}
		/>
		<p class="hint">{setting.options.find((option) => option.value === setting.selected)?.hint}</p>
	</div>
{/each}

<style>
	.setting {
		display: grid;
		gap: 0.375rem;
	}
	.label {
		color: #f5f1e8;
		font-size: 1rem;
		font-weight: 700;
	}
	.setting :global(button) {
		flex: 1 1 0;
		font-size: 1rem;
	}
	.setting .hint {
		margin: 0;
		color: #c8c1b4;
		font-size: 0.875rem;
		line-height: 1.5;
		text-wrap: pretty;
	}
</style>
