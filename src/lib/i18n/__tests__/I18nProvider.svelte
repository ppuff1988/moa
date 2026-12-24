<script lang="ts">
	import { provideLocale } from '..';
	import type { Locale } from '../locale';
	import I18nConsumer from './I18nConsumer.svelte';

	let { locale }: { locale: Locale } = $props();

	provideLocale(() => locale);
</script>

<I18nConsumer />
