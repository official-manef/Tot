// Mirrors engine/src/types.rs and planner.rs (camelCase JSON).

export type Outcome = 'a' | 'b' | 'tie';

export interface Item {
	id: string;
	title: string;
	tags: string[];
	active: boolean;
	note?: string;
	durationMin?: number;
	routine?: import('#lib/content/tasks.ts').Cadence;
}

export interface Decision {
	a: string;
	b: string;
	outcome: Outcome;
	rtMs: number;
	kind: 'duel' | 'probe';
}

export interface ValueChoice {
	winner: string;
	loser: string;
	confirmed: boolean;
}

export interface Profile {
	chronotype: '' | 'pagi' | 'malam';
	energy: number;
	challenge: number;
	selfCritic: number;
	extra: Record<string, string>;
}

export interface RankedItem {
	id: string;
	rank: number;
	mu: number;
	sigma: number;
	score: number;
	pTop: number;
	rankLo: number;
	rankHi: number;
	comparisons: number;
}

export interface Driver {
	tag: string;
	revealed: number;
	stated: number | null;
}

export type NextCard =
	| { kind: 'duel'; a: string; b: string; reason: string }
	| { kind: 'recheck'; a: string; b: string; reason: string }
	| { kind: 'cycle'; a: string; b: string; cycle: string[]; reason: string }
	| { kind: 'values'; statedWinner: string; statedLoser: string; revealedGap: number; reason: string }
	| { kind: 'confirm'; top: string[]; reason: string }
	| { kind: 'done'; reason: string };

export interface Budget {
	asked: number;
	planned: number;
	remaining: number;
	estSecondsPerQuestion: number;
	fullOrderQuestions: number;
	topKQuestions: number;
	verdict: string;
}

export interface Analysis {
	ranking: RankedItem[];
	certainty: number;
	consistency: number;
	flips: number;
	tieNu: number;
	cycles: string[][];
	drivers: Driver[];
	next: NextCard;
	budget: Budget;
}

export interface Rhythm {
	key: string;
	label: string;
	focus: number;
	shortBreak: number;
	longBreak: number;
	cyclesBeforeLong: number;
	maxSame: number;
	note: string;
}

export interface PlanBlock {
	kind: 'focus' | 'break' | 'long_break';
	itemId: string | null;
	startMin: number;
	minutes: number;
	suggestions: string[];
	reason: string;
}

export interface Plan {
	rhythm: Rhythm;
	blocks: PlanBlock[];
	shares: { id: string; share: number; minutes: number }[];
	notes: string[];
}

export interface BreakAdvice {
	action: 'lanjut' | 'ganti' | 'istirahat_panjang' | 'selesai';
	nextItem: string | null;
	breakMinutes: number;
	nextFocusMinutes: number;
	suggestions: string[];
	reason: string;
}

export interface ToneAdvice {
	tone: 'lembut' | 'seimbang' | 'tegas';
	score: number;
	reason: string;
}

export interface MergeResult {
	items: { id: string; score: number; meanRank: number; voters: number; spread: number }[];
	kendallW: number | null;
	commonItems: number;
}
