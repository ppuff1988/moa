<script lang="ts">
	import AuthForm from '$lib/components/auth/AuthForm.svelte';
	import type { PageData } from './$types';

	export let data: PageData;
</script>

<AuthForm
	mode="register"
	apiEndpoint="/api/auth/register"
	successRedirectUrl={data.returnPath}
	invite={data.invite}
/>
