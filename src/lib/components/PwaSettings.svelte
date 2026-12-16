<script lang="ts">
	import { onMount } from 'svelte';
	import { applyUpdate, blocked, build, checkUpdate, inspect, pwa } from '#lib/pwa/client.svelte.ts';
	import { i18n } from '#lib/i18n/i18n.svelte.ts';

	let { dirty }: { dirty: boolean } = $props();
	const id = $derived(i18n.locale === 'id');
	const busy = $derived(pwa.installing || pwa.applying || pwa.checking || pwa.working);
	const reason = $derived(pwa.pending ? (dirty ? 'draft' : blocked()) : '');
	const release = $derived(new Date(Number(build)).toLocaleString(id ? 'id-ID' : 'en-GB',
		{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}));
	let permission = $state<NotificationPermission | null>(null);
	onMount(() => {
		const updatePermission = () => {
			if ('Notification' in window && 'ServiceWorkerRegistration' in window && 'showNotification' in ServiceWorkerRegistration.prototype)
				permission = Notification.permission;
		};
		updatePermission();
		window.addEventListener('focus',updatePermission);
		void inspect('status', true);
		return () => window.removeEventListener('focus',updatePermission);
	});
	async function enableAlerts() {
		try { permission = await Notification.requestPermission(); }
		catch { permission = null; }
	}
	const messages: Record<string,[string,string]> = {
		unavailable:['Mode offline belum siap. Periksa ruang kosong, izin penyimpanan situs dan koneksi, lalu pilih Perbaiki cache.', 'Offline mode unavailable. Check free space, site storage permissions and your connection, then choose Repair cache.'],
		current:['TOT sudah versi terbaru.', 'TOT is up to date.'],
		clean:['Tidak ada cache lama.', 'No old files to remove.'],
		cleaned:['Cache lama sudah dibersihkan.', 'Old cache cleared.'],
		repaired:['File offline sudah siap.', 'Offline files are ready.'],
		incomplete:['Ada file offline yang kurang. Pilih Perbaiki cache.', 'Offline files are missing. Choose Repair cache.'],
		shared:['Tutup tab TOT lainnya atau selesaikan pembaruan untuk membersihkan cache lama.', 'Close other TOT tabs or finish updating to clear old files.'],
		error:['Belum berhasil. Cek koneksi lalu coba lagi.', 'Unable to finish. Check your connection and retry.'],
		paused:['Pembaruan ditunda. Coba lagi setelah selesai.', 'Update paused. Try again when finished.'],
		timer:['Selesaikan sesi fokus dan jeda sebelum memperbarui.', 'Finish your focus session and break before updating.'],
		draft:['Simpan atau kosongkan isian dulu.', 'Save or clear the draft first.'],
		storage:['Ekspor cadangan dulu. Penyimpanan perangkat bermasalah.', 'Export a backup first. Device storage is unavailable.'],
		sync:['Tunggu sinkronisasi selesai.', 'Wait for sync to finish.']
	};
	const info = $derived(messages[reason || pwa.feedback]?.[id ? 0 : 1]);
</script>

{#if pwa.available}
	<section class="pwa-settings">
		<h3>{id ? 'Pembaruan TOT' : 'TOT updates'}</h3>
		<p class="muted small">{id ? 'Versi' : 'Build'} {release}</p>
		<p class="status small" class:ready={pwa.cached}>
			{pwa.cached === true ? (id ? 'Siap dipakai offline' : 'Ready offline') : pwa.cached === false ?
				(id ? 'File offline belum lengkap' : 'Offline files incomplete') : (id ? 'Status offline belum diketahui' : 'Offline status unknown')}
		</p>
		{#if pwa.pending}
			<button class="btn primary apply-update" disabled={busy || pwa.offline || !!reason} onclick={applyUpdate}>
				{pwa.applying ? (id ? 'Memuat…' : 'Loading…') : (id ? 'Perbarui dan muat ulang' : 'Update and reload')}
			</button>
		{:else}
			<button class="btn check" disabled={busy || pwa.offline} onclick={() => checkUpdate()}>
				{pwa.installing ? (id ? 'Mengunduh…' : 'Downloading…') : pwa.checking ? (id ? 'Memeriksa…' : 'Checking…') : (id ? 'Cek pembaruan' : 'Check for updates')}
			</button>
		{/if}
		<div class="cache">
			<button class="btn small clean" disabled={busy || pwa.pending || pwa.cached !== true} onclick={() => inspect('clean')}>{id ? 'Bersihkan cache lama' : 'Clear old cache'}</button>
			{#if pwa.cached !== true}
				<button class="btn small repair" disabled={busy || pwa.pending || pwa.offline} onclick={() => inspect('repair')}>{id ? 'Perbaiki cache' : 'Repair cache'}</button>
			{/if}
		</div>
		<p class="muted small">{id ? 'Hanya file aplikasi lama yang dihapus. Tugas dan progres tetap tersimpan.' : 'Only old app files are removed. Tasks and progress stay on this device.'}</p>
		<p class="feedback small" role="status">{pwa.working ? (id ? 'Memeriksa cache…' : 'Checking cache…') : pwa.offline ? (id ? 'Sambungkan internet untuk cek pembaruan.' : 'Reconnect to check for updates.') : info ?? ''}</p>
		{#if permission === 'default'}
			<button class="btn small alerts" onclick={enableAlerts}>{id ? 'Aktifkan notifikasi timer' : 'Enable timer alerts'}</button>
			<p class="muted small">{id ? 'Pengingat bekerja saat TOT masih berjalan.' : 'Alerts work while TOT is running.'}</p>
		{/if}
		{#if permission === 'denied'}<p class="muted small">{id ? 'Notifikasi diblokir di pengaturan perangkat.' : 'Notifications blocked in device settings.'}</p>{/if}
		{#if permission === 'granted'}<p class="muted small">{id ? 'Notifikasi timer aktif saat TOT berjalan.' : 'Timer alerts enabled while TOT is running.'}</p>{/if}
	</section>
{/if}
<style>
	.pwa-settings{display:grid;gap:.7rem;min-width:0;border-bottom:1px solid #ddd6e9;padding-bottom:1rem}
	h3,p{margin:0}
	.status{font-weight:600;display:flex;align-items:center;gap:.5rem}
	.status::before{content:'';display:block;width:.65rem;height:.65rem;border-radius:50%;background:#d29c32}
	.ready::before{background:#168c67}
	.cache{display:flex;flex-wrap:wrap;gap:.65rem}
	.cache button{flex:1 1 8rem;white-space:normal}
	.btn{min-height:44px}
	.feedback{font-weight:600;color:var(--primary-2)}
	.feedback:empty{display:none}
</style>
