// Types for taselo-player: the <taselo-player> element and window.TaseloPlayer.

export interface TaseloPlayerItem {
	/** A file, or a YouTube / Vimeo address. */
	src: string;
	title?: string;
	artist?: string;
	album?: string;
	/** Cover for audio, poster for video. */
	cover?: string;
	/** Guessed from the file name when left out. */
	kind?: 'video' | 'audio';
	/** A .vtt file, or lines like "0:00 Intro" separated by new lines or ";". */
	chapters?: string;
	/** Seconds or "3:12". */
	duration?: number | string;
}

export interface TaseloPlayerChapter {
	start: number;
	end: number;
	title: string;
}

export interface TaseloPlayerEventDetail {
	index: number;
	item: TaseloPlayerItem | null;
	time: number;
	duration: number;
	chapter: TaseloPlayerChapter | null;
	/** Only for taselo-player:mini. */
	mini?: boolean;
}

export type TaseloPlayerEventName =
	| 'ready' | 'play' | 'pause' | 'ended' | 'time' | 'item' | 'chapter'
	| 'volume' | 'rate' | 'captions' | 'mini' | 'error';

/** Attributes, as given to TaseloPlayer.create(): true writes the attribute alone, false leaves it out. */
export interface TaseloPlayerOptions {
	src?: string;
	kind?: 'video' | 'audio';
	layout?: 'classic' | 'minimal' | 'card' | 'wave' | 'compact' | 'bar';
	title?: string;
	artist?: string;
	album?: string;
	poster?: string;
	chapters?: string;
	thumbnails?: string;
	peaks?: string;
	start?: string | number;
	end?: string | number;
	accent?: string;
	theme?: 'dark' | 'light' | 'auto';
	resume?: 'off';
	mini?: 'off';
	download?: boolean;
	loop?: boolean;
	muted?: boolean;
	autoplay?: boolean;
	together?: boolean;
	/** Buttons left out: prev next speed captions chapters transcript download volume mute pip fullscreen time big-play list cover title. */
	hide?: string;
	/** A playlist. */
	items?: Array<TaseloPlayerItem | string>;
	[attribute: string]: unknown;
}

export interface TaseloPlayerMountOptions {
	src: string;
	poster?: string;
	subtitles?: string;
	kind?: 'video' | 'audio';
	autoplay?: boolean;
	title?: string;
	artist?: string;
	layout?: TaseloPlayerOptions['layout'];
	accent?: string;
	theme?: TaseloPlayerOptions['theme'];
}

export interface TaseloPlayerConfig {
	/** Where taselo-player.css is; by default next to the script. Needed when the script is bundled. */
	css?: string;
	/** Attributes every player has unless it says otherwise. */
	defaults?: Partial<Record<string, string | boolean>>;
	/** SVG content (inside a 24×24 viewBox) in place of the player's own icons, by name. */
	icons?: Partial<Record<string, string>>;
	/** The player's words in another language: { Play: 'Riproduci', … }. */
	words?: Record<string, string>;
}

export declare class TaseloPlayerElement extends HTMLElement {
	/** Resolves once the player is built. */
	readonly ready: Promise<TaseloPlayerElement>;
	/** The <video> or <audio> that plays (inside the shadow root). */
	readonly media: HTMLMediaElement;
	readonly index: number;
	readonly item: TaseloPlayerItem | null;
	readonly chapter: TaseloPlayerChapter | null;
	readonly duration: number;
	readonly paused: boolean;
	readonly kind: 'video' | 'audio';
	currentTime: number;
	volume: number;
	muted: boolean;
	playbackRate: number;
	/** The language of the subtitles shown, or null; set a language, true for the first, or null for none. */
	captions: string | null | boolean;
	/** What it plays; a new list starts again from the first. */
	items: Array<TaseloPlayerItem | string>;
	play(): void;
	pause(): void;
	toggle(): void;
	seekTo( seconds: number ): void;
	next( step?: number ): boolean;
	previous(): boolean;
	select( index: number, autoplay?: boolean ): boolean;
	fullscreen(): void;
	/** Draws the player again, keeping the item, the time and whether it plays. */
	rebuild( keep?: boolean ): void;

	static create( options?: TaseloPlayerOptions ): TaseloPlayerElement;
	static mount( box: Element, options: TaseloPlayerMountOptions ): TaseloPlayerElement;
	static all(): TaseloPlayerElement[];
	static readonly version: string;
}

declare global {
	interface Window {
		TaseloPlayer: typeof TaseloPlayerElement;
		TaseloPlayerConfig?: TaseloPlayerConfig;
	}
	interface HTMLElementTagNameMap {
		'taselo-player': TaseloPlayerElement;
	}
	interface HTMLElementEventMap {
		'taselo-player:ready': CustomEvent<TaseloPlayerEventDetail>;
		'taselo-player:play': CustomEvent<TaseloPlayerEventDetail>;
		'taselo-player:pause': CustomEvent<TaseloPlayerEventDetail>;
		'taselo-player:ended': CustomEvent<TaseloPlayerEventDetail>;
		'taselo-player:time': CustomEvent<TaseloPlayerEventDetail>;
		'taselo-player:item': CustomEvent<TaseloPlayerEventDetail>;
		'taselo-player:chapter': CustomEvent<TaseloPlayerEventDetail>;
		'taselo-player:volume': CustomEvent<TaseloPlayerEventDetail>;
		'taselo-player:rate': CustomEvent<TaseloPlayerEventDetail>;
		'taselo-player:captions': CustomEvent<TaseloPlayerEventDetail>;
		'taselo-player:mini': CustomEvent<TaseloPlayerEventDetail>;
		'taselo-player:error': CustomEvent<TaseloPlayerEventDetail>;
	}
}

export default TaseloPlayerElement;
