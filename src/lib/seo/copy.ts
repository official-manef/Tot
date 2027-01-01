// Public, crawlable copy for the landing and explainer pages, one object per language.
// Written for people first, and structured (clear question → direct answer) so search
// engines and AI answer engines can quote it accurately.

import type { Locale } from '#lib/i18n/locale.ts';

export interface Faq {
	q: string;
	a: string;
}

export interface LandingCopy {
	title: string;
	description: string;
	h1: string;
	lead: string;
	cta: string;
	ctaNote: string;
	howTitle: string;
	steps: { name: string; text: string }[];
	featuresTitle: string;
	features: { icon: string; title: string; text: string }[];
	faqTitle: string;
	faq: Faq[];
	learnMore: string;
	switchLang: string;
}

export const LANDING: Record<Locale, LandingCopy> = {
	id: {
		title: 'Urutkan prioritas: matriks keputusan ini-atau-itu & timer fokus',
		description:
			'Bandingkan dua tugas sekaligus, mesin Bayesian menyusun ranking prioritas beserta keyakinannya, lalu atur blok fokus Pomodoro dan jeda. Gratis, local-first, PWA.',
		h1: 'Semua terasa penting? Pilih satu dari dua.',
		lead:
			'Pilih Prioritas mengubah daftar yang bikin pusing menjadi urutan yang jelas. Kamu cukup menjawab “ini atau itu”. Mesin hitung memilih pertanyaan yang paling membantu, mengecek apakah pilihanmu konsisten, lalu menyusun blok fokus dan jeda untukmu.',
		cta: 'Mulai gratis',
		ctaNote: 'Tanpa daftar akun. Data tersimpan di perangkatmu; masuk dengan Google untuk sinkron dan AI.',
		howTitle: 'Cara kerjanya dalam 3 langkah',
		steps: [
			{ name: 'Kenali', text: 'Jawab 9 pertanyaan ketuk tentang gaya kerja dan nilai-nilaimu. Tidak perlu mengetik.' },
			{ name: 'Pilih', text: 'Bandingkan dua item sekaligus. Urutan bergerak langsung, dan setiap 5 jawaban ada jeda verifikasi.' },
			{ name: 'Fokus', text: 'Mulai blok Pomodoro atau ritme lain. Setelah tiap blok, aturan yang jelas menentukan lanjut, ganti proyek, atau istirahat.' }
		],
		featuresTitle: 'Yang membuatnya berbeda',
		features: [
			{ icon: '🧮', title: 'Matematika, bukan tebakan', text: 'Model Bradley–Terry–Davidson Bayesian menghitung urutan beserta tingkat keyakinannya. Jawaban “sama penting” ikut dihitung.' },
			{ icon: '🎯', title: 'Pertanyaan paling berguna dulu', text: 'Setiap pertanyaan dipilih karena paling banyak mengurangi keraguan tentang fokus teratasmu, sehingga 3 menit pun cukup.' },
			{ icon: '🪞', title: 'Cek jujur tiap 5 jawaban', text: 'Mendeteksi pilihan berputar (A>B>C>A), jawaban janggal, dan nilai yang kamu katakan tapi tidak kamu pilih.' },
			{ icon: '⏱️', title: 'Pomodoro yang mengerti kamu', text: 'Ritme 25/5, 50/10, 52/17, 90/20, atau Flowtime. Tugas berat di jam puncakmu, tugas ringan saat energi turun.' },
			{ icon: '💧', title: 'Jeda yang menyehatkan', text: 'Pengingat air putih, aturan mata 20-20-20, peregangan, napas kotak, dan berhenti saat sudah larut.' },
			{ icon: '🔒', title: 'Privasi dan AI yang aman', text: 'Local-first. Data di browser disimpan sebagai teks biasa, bukan terenkripsi. AI berjalan di server dengan batas pemakaian; kunci API milikmu dienkripsi AES-256-GCM.' }
		],
		faqTitle: 'Pertanyaan yang sering ditanyakan',
		faq: [
			{ q: 'Apa itu Pilih Prioritas?', a: 'Pilih Prioritas adalah aplikasi web gratis untuk mengurutkan prioritas dengan perbandingan berpasangan (“ini atau itu”), lalu menjalankan sesi fokus dengan jeda yang diatur otomatis.' },
			{ q: 'Bagaimana cara menentukan prioritas kalau semuanya terasa penting?', a: 'Bandingkan dua hal sekaligus, bukan semuanya sekaligus. Otak lebih mudah memilih satu dari dua. Pilih Prioritas mengumpulkan pilihan itu dan menghitung urutan keseluruhan beserta seberapa yakin hasilnya.' },
			{ q: 'Berapa lama waktu yang dibutuhkan?', a: 'Kamu memilih sendiri: 1, 3, 5, 10, atau 15 menit. Untuk 6–10 item, 3–5 menit biasanya cukup untuk menentukan 3 fokus teratas.' },
			{ q: 'Apa bedanya dengan matriks Eisenhower?', a: 'Matriks Eisenhower mengelompokkan tugas ke 4 kotak. Pilih Prioritas menghasilkan urutan lengkap dengan angka keyakinan, dan mengecek apakah pilihanmu sesuai dengan nilai yang kamu katakan (misalnya penting vs mendesak).' },
			{ q: 'Apakah ada Pomodoro?', a: 'Ya. Ada Pomodoro 25/5, Pemanasan 15/5, Fokus dalam 50/10, 52/17, siklus 90/20, dan Flowtime. Setelah tiap blok kamu memilih “lagi enak”, “biasa”, “jenuh”, atau “capek”, lalu aplikasi menyarankan lanjut, ganti proyek, jeda panjang, atau selesai.' },
			{ q: 'Apakah gratis dan apakah dataku aman?', a: 'Gratis. Data local-first tersimpan di browser-mu sebagai teks biasa, bukan terenkripsi, jadi siapa pun yang memakai profil browser yang sama bisa membacanya. Jika masuk dengan Google, data disinkron ke akunmu. Cookie sesi dienkripsi. AI bawaan punya batas harian; kunci API milikmu di server dienkripsi AES-256-GCM dan tidak pernah dikirim balik ke browser.' },
			{ q: 'Bisakah dipakai bersama tim atau keluarga?', a: 'Bisa. Bagikan daftar sebagai JSON, setiap orang menilai di perangkatnya, lalu gabungkan hasilnya dengan skor Borda dan tingkat kesepakatan Kendall W.' },
			{ q: 'Bisakah dipasang di HP?', a: 'Bisa. Pilih Prioritas adalah PWA: buka di browser lalu pilih “Tambahkan ke layar utama”. Mesin hitung tetap jalan offline.' }
		],
		learnMore: 'Pelajari matematikanya',
		switchLang: 'English'
	},
	en: {
		title: 'Rank priorities: this-or-that decision matrix & focus timer',
		description:
			'Compare two tasks at a time; a Bayesian engine ranks your priorities with certainty scores, then plans Pomodoro focus blocks and breaks. Free, local-first PWA.',
		h1: 'Everything feels important? Pick one of two.',
		lead:
			'Pick Priorities turns an overwhelming list into a clear order. You only answer “this or that”. The engine asks the most useful questions, checks that your choices are consistent, then plans focus blocks and breaks for you.',
		cta: 'Start free',
		ctaNote: 'No sign-up needed. Data stays on your device; sign in with Google to sync and use AI.',
		howTitle: 'How it works in 3 steps',
		steps: [
			{ name: 'Know you', text: 'Answer 9 tap questions about your work style and values. No typing.' },
			{ name: 'Pick', text: 'Compare two items at a time. The order moves live, with a verification break every 5 answers.' },
			{ name: 'Focus', text: 'Start a Pomodoro or another rhythm. After each block, clear rules decide whether to continue, switch project or rest.' }
		],
		featuresTitle: 'What makes it different',
		features: [
			{ icon: '🧮', title: 'Maths, not guesswork', text: 'A Bayesian Bradley–Terry–Davidson model computes the order and how certain it is. “Equally important” answers count too.' },
			{ icon: '🎯', title: 'Most useful question first', text: 'Each question is chosen because it removes the most doubt about your top focus, so even 3 minutes is enough.' },
			{ icon: '🪞', title: 'An honest check every 5 answers', text: 'Detects circular choices (A>B>C>A), odd answers, and values you say you hold but do not choose.' },
			{ icon: '⏱️', title: 'A Pomodoro that knows you', text: '25/5, 50/10, 52/17, 90/20 or Flowtime. Heavy tasks in your peak hours, light ones when energy dips.' },
			{ icon: '💧', title: 'Breaks that keep you healthy', text: 'Water reminders, the 20-20-20 eye rule, stretches, box breathing, and stopping when it gets late.' },
			{ icon: '🔒', title: 'Privacy and safe AI', text: 'Local-first. Browser data is stored as plaintext, not encrypted. AI runs on the server with usage limits; your own API key is encrypted with AES-256-GCM.' }
		],
		faqTitle: 'Frequently asked questions',
		faq: [
			{ q: 'What is Pick Priorities?', a: 'Pick Priorities is a free web app that ranks your priorities through pairwise comparison (“this or that”) and then runs focus sessions with automatically planned breaks.' },
			{ q: 'How do I prioritise when everything feels important?', a: 'Compare two things at a time instead of everything at once. People choose between two options far more easily. Pick Priorities collects those choices and computes the overall order and how certain it is.' },
			{ q: 'How long does it take?', a: 'You choose: 1, 3, 5, 10 or 15 minutes. For 6–10 items, 3–5 minutes is usually enough to settle your top 3.' },
			{ q: 'How is it different from the Eisenhower matrix?', a: 'The Eisenhower matrix sorts tasks into 4 boxes. Pick Priorities produces a full order with a certainty score, and checks whether your choices match the values you state (for example important vs urgent).' },
			{ q: 'Does it include a Pomodoro timer?', a: 'Yes: Pomodoro 25/5, Warm-up 15/5, Deep focus 50/10, 52/17, 90/20 cycles and Flowtime. After each block you choose “in the flow”, “okay”, “bored” or “tired”, and the app suggests continuing, switching project, a long break or stopping.' },
			{ q: 'Is it free, and is my data safe?', a: 'It is free. Local-first data is stored in your browser as plaintext, not encrypted, so anyone using the same browser profile can read it. If you sign in with Google, it syncs to your account. The session cookie is encrypted. The built-in AI has a daily limit; your own API key is encrypted with AES-256-GCM on the server and never sent back to the browser.' },
			{ q: 'Can I use it with a team or family?', a: 'Yes. Share the list as JSON, everyone ranks it on their own device, then merge the results with a Borda score and Kendall’s W agreement.' },
			{ q: 'Can I install it on my phone?', a: 'Yes. Pick Priorities is a PWA: open it in your browser and choose “Add to Home Screen”. The engine keeps working offline.' }
		],
		learnMore: 'Learn the maths',
		switchLang: 'Bahasa Indonesia'
	}
};

export const HOW_PATH: Record<Locale, string> = { id: '/cara-kerja', en: '/en/how-it-works' };
export const HOME_PATH: Record<Locale, string> = { id: '/id', en: '/en' };

// Unique, non-brand-first search snippets for the explainer pages (one per language).
export const HOW_SEO: Record<Locale, { title: string; description: string }> = {
	id: {
		title: 'Cara kerja ranking prioritas: model Bayesian Bradley–Terry–Davidson',
		description:
			'Penjelasan matematika dan aturan di balik ranking prioritas: perbandingan berpasangan Bradley–Terry–Davidson Bayesian, checkpoint konsistensi tiap 5 jawaban, Pomodoro, dan jeda.'
	},
	en: {
		title: 'How priority ranking works: Bayesian Bradley–Terry–Davidson model',
		description:
			'The maths and rules behind priority ranking: Bayesian Bradley–Terry–Davidson pairwise comparison, consistency checkpoints every 5 answers, and Pomodoro and break rules.'
	}
};
