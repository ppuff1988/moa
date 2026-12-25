<script lang="ts">
	import { provideLocale } from '$lib/i18n';
	import type { Locale } from '$lib/i18n/locale';
	import LanguageSwitcherHarnessContent from './LanguageSwitcherHarnessContent.svelte';

	let { onChange = () => {} }: { onChange?: (locale: Locale) => void } = $props();
	let locale = $state<Locale>('zh-TW');

	provideLocale(
		() => locale,
		(next) => {
			locale = next;
			onChange(next);
		}
	);
</script>

<LanguageSwitcherHarnessContent />
