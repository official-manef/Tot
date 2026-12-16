// A hold on unoccupied space arms navigation. Early movement belongs to the browser.
export function holdMenu(
	pane: HTMLElement,
	open: (dx: number, dy: number) => void,
	hint: (active: boolean) => void,
	enabled: () => boolean
) {
	let start: {x:number;y:number} | undefined;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let armed = false;
	const reset = () => {
		clearTimeout(timer);
		start = undefined;
		if (armed) hint(false);
		armed = false;
	};
	const begin = (event:TouchEvent) => {
		reset();
		const target=event.target;
		if (!enabled() || event.touches.length!==1 || !(target instanceof Element)) return;
		if (target.closest('button, a, input, textarea, select, label, summary, dialog, [role="button"], [contenteditable], [draggable="true"]')) return;
		if (document.querySelector('dialog[open]') || document.activeElement?.matches('input,textarea,select,[contenteditable]')) return;
		const {clientX:x,clientY:y}=event.touches[0];
		if (x<24 || x>innerWidth-24 || y<28 || y>innerHeight-28 || (window.visualViewport?.scale ?? 1)>1.01) return;
		if (Array.from(target.childNodes).some(n=>n.nodeType===Node.TEXT_NODE && n.textContent?.trim())) return;
		start={x,y};
		timer=setTimeout(()=>{
			if (!window.getSelection()?.isCollapsed || document.querySelector('dialog[open]')) {reset();return}
			armed=true;
			hint(true);
		},300);
	};
	const move = (event:TouchEvent) => {
		if (!start) return;
		if (event.touches.length!==1) return reset();
		const p=event.touches[0];
		if (!armed) {
			if (Math.hypot(p.clientX-start.x,p.clientY-start.y)>9) reset();
			return;
		}
		if (event.cancelable) event.preventDefault();
		else reset();
	};
	const end = (event:TouchEvent) => {
		const origin=start, active=armed, p=event.changedTouches[0];
		reset();
		if (!active || !origin || !p || event.touches.length || !enabled()) return;
		const dx=p.clientX-origin.x,dy=p.clientY-origin.y;
		if (Math.max(Math.abs(dx),Math.abs(dy))<32) return;
		if (event.cancelable) event.preventDefault();
		open(dx,dy);
	};
	pane.addEventListener('touchstart',begin,{passive:true});
	pane.addEventListener('touchmove',move,{passive:false});
	pane.addEventListener('touchend',end,{passive:false});
	pane.addEventListener('touchcancel',reset);
	window.addEventListener('blur',reset);
	document.addEventListener('visibilitychange',reset);
	return ()=>{
		reset();
		pane.removeEventListener('touchstart',begin);
		pane.removeEventListener('touchmove',move);
		pane.removeEventListener('touchend',end);
		pane.removeEventListener('touchcancel',reset);
		window.removeEventListener('blur',reset);
		document.removeEventListener('visibilitychange',reset);
	};
}
