import { addNotification, notifications, removeNotification } from '$lib/stores/notifications';
import { get } from 'svelte/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const messages = () => get(notifications).map((item) => item.message);

describe('notifications', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.runAllTimers();
		vi.useRealTimers();
	});

	it('時間到就消失，不需要有元件在畫面上', () => {
		addNotification('你已離開房間', 'success', 3000);
		vi.advanceTimersByTime(2999);
		expect(messages()).toEqual(['你已離開房間']);
		vi.advanceTimersByTime(1);
		expect(messages()).toEqual([]);
	});

	it('同類型的新訊息取代舊的，並重新計時', () => {
		addNotification('小明 加入', 'info', 3000);
		vi.advanceTimersByTime(2000);
		addNotification('阿華 加入', 'info', 3000);
		expect(messages()).toEqual(['阿華 加入']);
		vi.advanceTimersByTime(2000);
		expect(messages()).toEqual(['阿華 加入']);
	});

	it('不同類型最多同時顯示兩則，保留較新的', () => {
		addNotification('一', 'info');
		addNotification('二', 'error');
		addNotification('三', 'success');
		expect(messages()).toEqual(['二', '三']);
	});

	it('可以提早關閉', () => {
		const id = addNotification('一', 'error');
		addNotification('二', 'info');
		removeNotification(id);
		expect(messages()).toEqual(['二']);
	});
});
