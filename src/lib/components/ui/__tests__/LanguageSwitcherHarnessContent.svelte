<script lang="ts">
	import { useI18n } from '$lib/i18n';
	import { resolveText } from '$lib/i18n/display-text';
	import LanguageSwitcher from '../LanguageSwitcher.svelte';

	const t = useI18n();
</script>

<LanguageSwitcher />
<input type="text" />
<button>{$t.common.close}</button>
<p>{resolveText('Email 或密碼錯誤', $t)}</p>
