<script lang="ts">
	import type { Locale } from '#lib/i18n/locale.ts';
	import { HOME_PATH, HOW_PATH } from '#lib/seo/copy.ts';
	import { BRAND, origin, PUBLISHER } from '#lib/seo/site.ts';
	import Seo from './Seo.svelte';

	let { locale }: { locale: Locale } = $props();
	const base = origin();

	const COPY = {
		id: {
			title: 'Cara kerja Pilih Prioritas: model Bayesian Bradley–Terry–Davidson',
			description:
				'Penjelasan matematika di balik Pilih Prioritas: perbandingan berpasangan Bayesian, pemilihan pertanyaan berbasis informasi, checkpoint konsistensi, dan aturan Pomodoro serta jeda.',
			h1: 'Cara kerja Pilih Prioritas',
			summary:
				'Ringkasnya: setiap jawaban “ini atau itu” menjadi data untuk model statistik. Model itu menghitung skor prioritas tiap item dan seberapa yakin skornya, memilih pertanyaan berikutnya yang paling informatif, lalu memakai urutan akhir untuk menyusun blok fokus.',
			back: 'Kembali ke beranda',
			start: 'Coba sekarang',
			sections: [
				{
					h: '1. Model pilihan: Bradley–Terry–Davidson Bayesian',
					p: 'Setiap item punya nilai prioritas tersembunyi θ. Untuk pasangan (i, j) dengan d = θᵢ − θⱼ, peluang memilih i adalah e^{d/2}/D, memilih j adalah e^{−d/2}/D, dan “sama penting” adalah ν/D, dengan D = e^{d/2} + e^{−d/2} + ν. Ini perluasan Davidson (1970) atas model Bradley–Terry. Mesin mencari puncak posterior dengan metode Newton, lalu memakai pendekatan Laplace untuk ketidakpastian.'
				},
				{
					h: '2. Waktu jawab sebagai bukti',
					p: 'Menurut model drift–diffusion, keputusan yang mudah diambil lebih cepat. Jawaban yang lebih cepat dari median dirimu sendiri diberi bobot sedikit lebih besar (0,6–1,4). Kecepatan dibandingkan dengan dirimu sendiri, bukan dengan orang lain.'
				},
				{
					h: '3. Pertanyaan paling berguna dulu',
					p: 'Untuk setiap pasangan, mesin menghitung informasi yang diharapkan ½·ln(1 + s²·h(m)), lalu memberi bobot lebih pada pasangan di sekitar batas “fokus teratas”. Item yang belum pernah muncul didahulukan, dan kartu yang baru tampil lebih jarang dipilih kembali.'
				},
				{
					h: '4. Checkpoint tiap 5 jawaban',
					p: 'Mesin mencari tiga masalah: nilai yang kamu katakan (misalnya penting di atas mendesak) tetapi tidak tecermin dalam pilihan, pilihan yang berputar (A > B > C > A), dan jawaban yang paling janggal menurut model. Kamu yang memutuskan mana yang benar.'
				},
				{
					h: '5. Keyakinan dan kapan berhenti',
					p: '400 sampel dari posterior menghasilkan peluang setiap item masuk fokus teratas, rentang peringkat 80%, dan peluang kelompok teratas tetap sama meski urutannya berubah. Mesin bisa berhenti lebih awal jika semua tugas sudah muncul, ada minimal n − 1 jawaban untuk n tugas, dan peluang itu mencapai 90%.'
				},
				{
					h: '6. Fokus, jeda, dan ganti proyek',
					p: 'Ritme Pomodoro 25/5, 15/5, 50/10, 52/17, 90/20, atau Flowtime. Tugas berat ditaruh di jam puncak sesuai kronotipe, tugas ringan saat energi turun. Pindah proyek hanya terjadi di jeda (attention residue). Rasa “jenuh” memicu pergantian jenis kerja, rasa “capek” memicu jeda panjang, dan setelah pukul 23.00 aplikasi menyarankan berhenti.'
				},
				{
					h: '7. Nada dorongan',
					p: 'Nada lembut, seimbang, atau tegas dipilih dari profil dan perilakumu. Setelah gagal atau saat capek, nada tidak pernah tegas, mengikuti riset self-compassion (Neff; Breines & Chen, 2012).'
				}
			]
		},
		en: {
			title: 'How Pick Priorities works: a Bayesian Bradley–Terry–Davidson model',
			description:
				'The maths behind Pick Priorities: Bayesian pairwise comparison, information-based question selection, consistency checkpoints, and Pomodoro and break rules.',
			h1: 'How Pick Priorities works',
			summary:
				'In short: every “this or that” answer becomes data for a statistical model. The model computes a priority score for each item and how certain it is, chooses the most informative next question, then uses the final order to plan focus blocks.',
			back: 'Back to home',
			start: 'Try it now',
			sections: [
				{
					h: '1. Choice model: Bayesian Bradley–Terry–Davidson',
					p: 'Each item has a hidden priority θ. For a pair (i, j) with d = θᵢ − θⱼ, the chance of picking i is e^{d/2}/D, picking j is e^{−d/2}/D, and “equally important” is ν/D, where D = e^{d/2} + e^{−d/2} + ν. This is Davidson’s (1970) extension of the Bradley–Terry model. The engine finds the posterior peak with Newton’s method and uses a Laplace approximation for uncertainty.'
				},
				{
					h: '2. Response time as evidence',
					p: 'Drift–diffusion models show that easy decisions are made faster. Answers faster than your own median weigh slightly more (0.6–1.4). Speed is compared with yourself, never with other people.'
				},
				{
					h: '3. The most useful question first',
					p: 'For every pair the engine computes the expected information ½·ln(1 + s²·h(m)) and gives more weight to pairs near the “top focus” boundary. Items never shown come first, and recent items are less likely to repeat.'
				},
				{
					h: '4. A checkpoint every 5 answers',
					p: 'The engine looks for three problems: values you state (for example important over urgent) that your choices do not reflect, circular choices (A > B > C > A), and the answer the model finds most surprising. You decide which is right.'
				},
				{
					h: '5. Certainty and when to stop',
					p: '400 posterior samples give each item’s chance of being in the top focus, an 80% rank range, and the probability that the same tasks make the top group in any order. Early stopping requires coverage of all n tasks, at least n − 1 answers and 90% group probability.'
				},
				{
					h: '6. Focus, breaks and switching projects',
					p: 'Pomodoro 25/5, 15/5, 50/10, 52/17, 90/20 or Flowtime. Heavy tasks go in your chronotype’s peak hours, light ones when energy dips. Switching projects only happens at breaks (attention residue). Feeling “bored” switches the kind of work, “tired” triggers a long break, and after 23:00 the app suggests stopping.'
				},
				{
					h: '7. Tone of encouragement',
					p: 'A gentle, balanced or firm tone is chosen from your profile and behaviour. After a setback or when tired, the tone is never firm, following self-compassion research (Neff; Breines & Chen, 2012).'
				}
			]
		}
	} as const;

	const c = $derived(COPY[locale]);
	const jsonld = $derived([
		{
			'@context': 'https://schema.org',
			'@type': 'TechArticle',
			headline: c.h1,
			description: c.description,
			inLanguage: locale,
			url: base + HOW_PATH[locale],
			about: ['Pairwise comparison', 'Bradley–Terry model', 'Prioritization', 'Pomodoro Technique'],
			author: { '@type': 'Organization', name: PUBLISHER.name, url: PUBLISHER.url },
			publisher: { '@type': 'Organization', name: PUBLISHER.name, url: PUBLISHER.url },
			isPartOf: { '@type': 'WebApplication', name: BRAND[locale], url: base + HOME_PATH[locale] }
		},
		{
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: BRAND[locale], item: base + HOME_PATH[locale] },
				{ '@type': 'ListItem', position: 2, name: c.h1, item: base + HOW_PATH[locale] }
			]
		}
	]);
</script>

<Seo {locale} title={c.title} description={c.description} path={HOW_PATH[locale]} alternates={HOW_PATH} {jsonld} type="article" />

<main class="article">
	<p><a href={HOME_PATH[locale]}>← {c.back}</a></p>
	<h1>{c.h1}</h1>
	<p class="summary">{c.summary}</p>
	{#each c.sections as s (s.h)}
		<section class="card">
			<h2>{s.h}</h2>
			<p>{s.p}</p>
		</section>
	{/each}
	<p><a class="btn primary" href="/app?start=list">{c.start}</a></p>
</main>

<style>
	.article {
		max-width: 44rem;
		margin: 0 auto;
		padding: 1.5rem 1.25rem 3rem;
	}
	a {
		color: var(--primary);
	}
	.btn {
		text-decoration: none;
	}
	.summary {
		font-size: 1.1rem;
		background: var(--primary-soft);
		border-radius: var(--radius);
		padding: 1rem;
	}
	section {
		margin-top: 1.5rem;
	}
.article section p {margin:0}.article .btn {color:white}
</style>
