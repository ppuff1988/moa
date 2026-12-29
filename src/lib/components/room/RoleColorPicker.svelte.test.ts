import { page } from '@vitest/browser/context';
import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';

import RoleColorPicker from './RoleColorPicker.svelte';

const props = () => ({
	roles: [
		{ id: 1, name: '許愿' },
		{ id: 2, name: '老朝奉' }
	],
	roleId: null,
	color: null,
	takenColors: { 紅: '名字很長很長很長的玩家一二三四五' },
	locked: false,
	onrole: vi.fn(),
	oncolor: vi.fn(),
	onretry: vi.fn()
});

it('點選角色與顏色；別人鎖定的顏色標出是誰且不能選', async () => {
	await page.viewport(320, 700);
	const given = props();
	const { container } = render(RoleColorPicker, given);

	await page.getByRole('button', { name: '老朝奉' }).click();
	expect(given.onrole).toHaveBeenCalledExactlyOnceWith(2);
	await page.getByRole('button', { name: '藍色' }).click();
	expect(given.oncolor).toHaveBeenCalledExactlyOnceWith('藍');

	const taken = page.getByRole('button', { name: /紅色/ });
	await expect.element(taken).toBeDisabled();
	await expect.element(taken).toHaveTextContent('名字很長');
	expect(container.scrollWidth).toBeLessThanOrEqual(container.clientWidth);
});

it('鎖定後只顯示自己的選擇', async () => {
	const { container } = render(RoleColorPicker, {
		...props(),
		roleId: 1,
		color: '藍',
		locked: true
	});
	expect(container.querySelectorAll('button')).toHaveLength(0);
	expect(container.textContent).toContain('許愿');
	expect(container.textContent).toContain('藍色');
});
