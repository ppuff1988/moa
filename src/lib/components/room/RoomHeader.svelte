<script lang="ts">
	import UnifiedHeader from '$lib/components/shared/UnifiedHeader.svelte';

	export let roomName: string;
	export let gameStatus: string;
	export let playerCount: number;
	export let maxPlayers: number;
	export let autoAssignRolesAndColors: boolean = false;
	export let onlineVotingEnabled: boolean = false;
	export let isPublic: boolean = false;
</script>

<UnifiedHeader
	{roomName}
	{gameStatus}
	{playerCount}
	{maxPlayers}
	{autoAssignRolesAndColors}
	{onlineVotingEnabled}
	{isPublic}
/>
