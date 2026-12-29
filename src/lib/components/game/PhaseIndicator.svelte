<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import type { Messages } from '$lib/i18n/messages/zh-TW';
	import type { GamePhase } from '$lib/types/game';

	const t = useI18n();

	export let isMyTurn: boolean;
	export let gamePhase: GamePhase;

	function getPhaseTitle(phase: GamePhase, messages: Messages['actionPhase']): string {
		switch (phase) {
			case 'identification':
				return messages.identificationTitle;
			case 'skill':
				return messages.skillTitle;
			case 'assign-next':
				return messages.assignTitle;
			default:
				return '';
		}
	}

	$: currentPhaseTitle = getPhaseTitle(gamePhase, $t.actionPhase);
	$: phaseNumber = gamePhase === 'identification' ? 1 : gamePhase === 'skill' ? 2 : 3;
</script>

{#if isMyTurn}
	<div class="phase-indicator">
		<div class="phase-header">
			<div class="phase-title">{currentPhaseTitle}</div>
		</div>
		<div class="phase-steps">
			<div
				class="step"
				class:active={gamePhase === 'identification'}
				class:completed={phaseNumber > 1}
			>
				<span class="step-label">{$t.actionPhase.identificationStep}</span>
			</div>
			<div class="step-arrow" class:active={phaseNumber >= 2}>→</div>
			<div class="step" class:active={gamePhase === 'skill'} class:completed={phaseNumber > 2}>
				<span class="step-label">{$t.actionPhase.skillStep}</span>
			</div>
			<div class="step-arrow" class:active={phaseNumber >= 3}>→</div>
			<div class="step" class:active={gamePhase === 'assign-next'}>
				<span class="step-label">{$t.actionPhase.assignStep}</span>
			</div>
		</div>
	</div>
{/if}

<style>
	.phase-indicator {
		background: linear-gradient(135deg, rgba(212, 175, 55, 0.15), rgba(212, 175, 55, 0.05));
		border: 2px solid rgba(212, 175, 55, 0.3);
		border-radius: calc(var(--radius) + 2px);
		padding: 1.25rem 1.5rem;
		backdrop-filter: blur(10px);
		box-shadow: 0 4px 12px rgba(212, 175, 55, 0.2);
	}

	.phase-header {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
		margin-bottom: 1rem;
	}

	.phase-title {
		color: hsl(var(--foreground));
		font-size: 1.25rem;
		font-weight: 700;
		text-align: center;
		margin: 0;
		text-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
	}

	.phase-steps {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.75rem;
	}

	.step {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
		padding: 0.75rem 1rem;
		background: rgba(255, 255, 255, 0.05);
		border: 2px solid rgba(255, 255, 255, 0.2);
		border-radius: calc(var(--radius));
		color: hsl(var(--muted-foreground));
		font-size: 0.875rem;
		font-weight: 500;
		white-space: nowrap;
		transition: all 0.3s ease;
		position: relative;
		min-width: 70px;
	}

	.step-label {
		font-size: 0.8125rem;
		transition: all 0.3s ease;
	}

	.step.completed {
		background: rgba(198, 166, 100, 0.1);
		border-color: rgba(198, 166, 100, 0.4);
		color: #dec18a;
	}

	.step.completed::after {
		content: '✓';
		position: absolute;
		top: 0.5rem;
		right: 0.5rem;
		font-size: 0.75rem;
		color: #dec18a;
	}

	.step.active {
		background: var(--gradient-gold);
		color: hsl(var(--secondary-foreground));
		border-color: rgba(212, 175, 55, 0.6);
		box-shadow: 0 0 15px rgba(212, 175, 55, 0.4);
		animation: activeGlow 2s ease-in-out infinite;
	}

	@keyframes activeGlow {
		0%,
		100% {
			box-shadow: 0 0 15px rgba(212, 175, 55, 0.4);
		}
		50% {
			box-shadow: 0 0 25px rgba(212, 175, 55, 0.6);
		}
	}

	.step-arrow {
		color: hsl(var(--muted-foreground));
		font-size: 1.5rem;
		opacity: 0.4;
		transition: all 0.3s ease;
	}

	.step-arrow.active {
		opacity: 1;
		color: #d4af37;
	}

	@media (max-width: 768px) {
		.phase-indicator {
			padding: 0.5rem;
		}

		.phase-header {
			margin-bottom: 0.375rem;
		}

		.phase-title {
			font-size: 1rem;
		}

		.phase-steps {
			gap: 0.5rem;
		}

		.step {
			padding: 0.25rem 0.75rem;
			min-width: 60px;
		}

		.step-label {
			font-size: 0.75rem;
		}

		.step-arrow {
			font-size: 1.25rem;
		}
	}

	/* 英文較長，預留右上角勾號的位置 */
	.step.completed:lang(en) {
		padding-right: 1.5rem;
	}
</style>
