<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type {
		Player,
		SkillActions,
		IdentifiedPlayerResult,
		UsedSkills,
		BeastHead
	} from '$lib/types/game';
	import PlayerPicker from './PlayerPicker.svelte';
	import SkillCard from './SkillCard.svelte';

	const t = useI18n();

	let {
		players,
		currentUser,
		skillActions,
		usedSkills,
		remainingSkills,
		identifiedPlayers,
		selectedBeastHead,
		beastHeads = [],
		attackablePlayers,
		onCheckPlayer,
		onBlockArtifact,
		onAttackPlayer,
		onSwapArtifact,
		onFinish,
		isAttacked = false
	}: {
		players: Player[];
		currentUser: { nickname: string } | null;
		skillActions: SkillActions | null;
		usedSkills: UsedSkills;
		remainingSkills: UsedSkills | null;
		identifiedPlayers: IdentifiedPlayerResult[];
		selectedBeastHead: number | null;
		beastHeads?: BeastHead[];
		attackablePlayers: Player[];
		onCheckPlayer: (playerId: number | string) => void;
		onBlockArtifact: (beastId: number) => void;
		onAttackPlayer: (playerId: number | string) => void;
		onSwapArtifact: () => void;
		onFinish: () => void;
		/** 本輪被攻擊；操作畫面只換說明文字，避免現場被旁人看出來 */
		isAttacked?: boolean;
	} = $props();

	/** 先選取玩家，再按確認才送出，避免誤觸 */
	let checkTarget = $state<number | null>(null);
	let attackTarget = $state<number | null>(null);

	const otherPlayers = $derived(players.filter((p) => p.nickname !== currentUser?.nickname));
	const knownCamps = $derived(
		Object.fromEntries(identifiedPlayers.map(({ playerId, camp }) => [playerId, camp]))
	);
	const checkedPlayers = $derived(otherPlayers.filter((p) => knownCamps[Number(p.id)]));
	const selectedBeast = $derived(beastHeads.find((beast) => beast.id === selectedBeastHead));
	const describe = (description: string) => (isAttacked ? $t.blockedAction.skill : description);

	function confirmCheck() {
		if (checkTarget === null) return;
		const target = checkTarget;
		checkTarget = null;
		onCheckPlayer(target);
	}

	function confirmAttack() {
		if (attackTarget === null) return;
		const target = attackTarget;
		attackTarget = null;
		onAttackPlayer(target);
	}
</script>

<div class="skill-phase">
	{#if skillActions}
		{#if skillActions.checkPeople > 0}
			<SkillCard
				title={$t.skill.identifyPlayer}
				description={describe($t.skill.identifyPlayerDescription)}
				used={usedSkills.checkPeople > 0}
				available={(remainingSkills?.checkPeople ?? 0) > 0}
				result={checkedPlayers.length > 0 ? checkedResults : undefined}
			>
				<PlayerPicker
					label={$t.skill.chooseTarget}
					players={otherPlayers}
					{knownCamps}
					value={checkTarget}
					onchange={(playerId) => (checkTarget = playerId)}
				/>
				<button
					type="button"
					class="btn-gold"
					disabled={checkTarget === null}
					onclick={confirmCheck}
				>
					{checkTarget === null ? $t.skill.selectPlayerFirst : $t.skill.confirmIdentifyPlayer}
				</button>
			</SkillCard>
		{/if}

		{#if skillActions.block > 0}
			<SkillCard
				title={$t.skill.block}
				description={describe($t.skill.blockDescription)}
				used={usedSkills.block > 0}
				available={(remainingSkills?.block ?? 0) > 0}
			>
				<p>{$t.skill.blockHint}</p>
				<button
					type="button"
					class="btn-gold"
					disabled={selectedBeastHead === null}
					onclick={() => selectedBeastHead !== null && onBlockArtifact(selectedBeastHead)}
				>
					{selectedBeastHead === null
						? $t.skill.selectArtifactFirst
						: $t.skill.confirmBlock(
								selectedBeast ? $t.common.artifactName(selectedBeast.animal) : $t.common.artifact
							)}
				</button>
			</SkillCard>
		{/if}

		{#if skillActions.attack > 0}
			<SkillCard
				title={$t.skill.attack}
				description={describe($t.skill.attackDescription)}
				used={usedSkills.attack > 0}
				available={(remainingSkills?.attack ?? 0) > 0}
			>
				<PlayerPicker
					label={$t.skill.chooseAttackTarget}
					players={attackablePlayers}
					value={attackTarget}
					onchange={(playerId) => (attackTarget = playerId)}
				/>
				<button
					type="button"
					class="btn-gold"
					disabled={attackTarget === null}
					onclick={confirmAttack}
				>
					{attackTarget === null ? $t.skill.selectPlayerFirst : $t.skill.confirmAttack}
				</button>
			</SkillCard>
		{/if}

		{#if skillActions.swap > 0}
			<SkillCard
				title={$t.skill.swap}
				description={describe($t.skill.swapDescription)}
				used={usedSkills.swap > 0}
				available={(remainingSkills?.swap ?? 0) > 0}
			>
				<p>{$t.skill.swapHint}</p>
				<button type="button" class="btn-gold" onclick={onSwapArtifact}
					>{$t.skill.performSwap}</button
				>
			</SkillCard>
		{/if}

		<button type="button" class="btn-quiet finish-button" onclick={onFinish}
			>{$t.skill.finish}</button
		>
	{:else}
		<p role="status">{$t.skill.loading}</p>
	{/if}
</div>

{#snippet checkedResults()}
	<PlayerPicker label={$t.skill.identifyResults} players={checkedPlayers} {knownCamps} />
{/snippet}

<style>
	.skill-phase {
		display: grid;
		gap: 12px;
	}
	p {
		margin: 0;
		color: #c8c1b4;
		font-size: 0.875rem;
		line-height: 1.6;
	}
</style>
