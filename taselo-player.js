/**
 * Taselo Player — the video and audio player for any website.
 *
 *   <script src="taselo-player.js" defer></script>
 *   <taselo-player src="film.mp4" poster="film.jpg" title="Our shop"></taselo-player>
 *
 * One element, <taselo-player>, for video, audio, podcasts and playlists. No libraries, nothing loaded from
 * other sites until the visitor asks for it (YouTube and Vimeo load only on click). Without JavaScript the
 * <video>, <audio> or list of links put inside the element still work as they are.
 *
 * Attributes (all optional except a source):
 *   src            a file, or a YouTube / Vimeo address
 *   kind           video | audio (guessed from the file name)
 *   layout         video: classic, minimal · audio: card, wave, compact, bar
 *   title, artist, poster (cover for audio), album
 *   chapters       a .vtt file, or lines like "0:00 Intro" separated by new lines or ";"
 *   thumbnails     a .vtt file of pictures for the seek bar (sprite#xywh=x,y,w,h allowed)
 *   peaks          a waveform as a JSON list of numbers 0–1 (else it is measured from the file)
 *   start, end     play only a part (seconds or 1:23)
 *   accent         the colour of the player (any CSS colour)
 *   theme          dark | light | auto
 *   resume="off"   do not continue where the visitor stopped
 *   mini="off"     a playing video does not float in a corner when scrolled away
 *   download       show a download button
 *   loop, muted, autoplay (autoplay is allowed only muted, as browsers want)
 *   together       does not pause the other players when it starts
 *   hide           buttons left out, by name: prev next speed captions chapters transcript download
 *                  volume pip fullscreen time big-play list
 *
 * Every attribute can change at any time, and the player follows.
 * Inside the element: a <video> or <audio> with <source> and <track> (captions, chapters), or a list
 * <ol><li data-src="a.mp3" data-title="…" data-artist="…" data-cover="…" data-duration="3:12">…</li></ol>
 * which becomes a playlist.
 *
 * With a script (all of it free, on any site):
 *   const p = document.querySelector( 'taselo-player' );
 *   await p.ready;                                    // built, with its media ready to use
 *   p.play(); p.pause(); p.toggle(); p.seekTo( 90 ); p.next(); p.previous(); p.select( 2 );
 *   p.currentTime, p.duration, p.paused, p.volume, p.muted, p.playbackRate, p.index, p.item, p.chapter
 *   p.items = [ { src, title, artist, cover, kind, chapters } ];   // a new list to play
 *   p.captions = 'en';                                // or null for none
 *   p.fullscreen(); p.media                           // the <video> or <audio> itself
 *   TaseloPlayer.create( { src, title, layout, … } )  // a new player, to put anywhere
 *   TaseloPlayer.all()                                // the players of the page
 *   TaseloPlayer.mount( box, { src, poster, subtitles, kind, autoplay } )  // a player put in a box
 * Events, on the element (they reach document too): taselo-player:ready, play, pause, ended, time,
 * item, chapter, volume, rate, captions, mini, error; event.detail has index, item, time, duration,
 * chapter.
 * Before the script: window.TaseloPlayerConfig = { css, defaults: { layout: 'card', accent: '#c00' },
 * icons: { play: '<path …/>' }, words: { Play: 'Riproduci' } }.
 * Its look: the --tp-* colours on the element, and ::part(): player, frame, stage, media, poster,
 * caption, big-play, controls, tools, button, progress, wave, time, extras, volume, info, cover, title,
 * artist, panel, list, item, note; each button also has its own name, as ::part(play) or ::part(speed).
 *
 * Keyboard, when the player has focus: Space or K play/pause, J/L 10 s, ←/→ 5 s, ↑/↓ volume, M mute,
 * F full screen, C subtitles, < > speed, 0–9 jump to 0–90 %, N/P next/previous in a playlist.
 *
 * @license MIT — Taselo
 */
( function () {
	'use strict';

	if ( ! window.customElements || customElements.get( 'taselo-player' ) ) {
		return;
	}

	const VERSION = '0.1.0';
	const config = window.TaseloPlayerConfig || {};
	const t = ( text ) => ( config.words || {} )[ text ] || ( window.taseloI18n || {} )[ text ] || text;
	const here = document.currentScript && document.currentScript.src;
	const CSS_URL = config.css || ( here ? here.replace( /\.js(\?.*)?$/, '.css$1' ) : '' );
	const SPEEDS = [ 1, 1.25, 1.5, 1.75, 2, 0.75 ];
	const AUDIO_EXT = /\.(mp3|m4a|aac|oga|ogg|opus|wav|flac|weba)(\?|#|$)/i;
	const reduced = () => window.matchMedia && matchMedia( '(prefers-reduced-motion: reduce)' ).matches;
	const store = {
		get( key ) {
			try {
				return JSON.parse( localStorage.getItem( 'taselo-player:' + key ) );
			} catch ( e ) {
				return null;
			}
		},
		set( key, value ) {
			try {
				if ( value === null ) {
					localStorage.removeItem( 'taselo-player:' + key );
				} else {
					localStorage.setItem( 'taselo-player:' + key, JSON.stringify( value ) );
				}
			} catch ( e ) {}
		},
	};

	/* ---- Icons (Lucide-like, 24 px) ------------------------------------------------------------- */
	const ICONS = {
		play: '<path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L9.2 4.5A.8.8 0 0 0 8 5.2z" fill="currentColor"/>',
		pause: '<rect x="6.5" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="13.5" y="5" width="4" height="14" rx="1" fill="currentColor"/>',
		replay: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
		volume: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
		muted: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="m16 9.5 5 5m0-5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
		full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
		unfull: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
		pip: '<rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="12" y="11" width="7" height="6" rx="1" fill="currentColor"/>',
		cc: '<rect x="3" y="5" width="18" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10.5 10.2a2.3 2.3 0 1 0 0 3.6M17 10.2a2.3 2.3 0 1 0 0 3.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
		chapters: '<path d="M4 6h16M4 12h10M4 18h13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
		transcript: '<path d="M6 3h9l4 4v14H6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 11h7M9 15h7M9 7h3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
		download: '<path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 20h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
		prev: '<path d="M6 5h2v14H6zM19 5.8v12.4a.8.8 0 0 1-1.2.7L9 12.7a.8.8 0 0 1 0-1.4l8.8-6.2a.8.8 0 0 1 1.2.7z" fill="currentColor"/>',
		next: '<path d="M16 5h2v14h-2zM5 5.8v12.4a.8.8 0 0 0 1.2.7l8.8-6.2a.8.8 0 0 0 0-1.4L6.2 5.1A.8.8 0 0 0 5 5.8z" fill="currentColor"/>',
		back: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><text x="12" y="15.5" text-anchor="middle" font-size="7.5" font-weight="700" fill="currentColor" font-family="system-ui,sans-serif">10</text>',
		fwd: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><text x="12" y="15.5" text-anchor="middle" font-size="7.5" font-weight="700" fill="currentColor" font-family="system-ui,sans-serif">10</text>',
		close: '<path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
		note: '<path d="M9 18V5l11-2v13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="6" cy="18" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="17" cy="16" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/>',
	};
	Object.assign( ICONS, config.icons || {} );
	const icon = ( name ) => '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">' + ICONS[ name ] + '</svg>';

	/* ---- Small helpers --------------------------------------------------------------------------- */
	const clock = ( s ) => {
		if ( ! isFinite( s ) || s < 0 ) {
			s = 0;
		}
		s = Math.floor( s );
		const h = Math.floor( s / 3600 );
		const m = Math.floor( ( s % 3600 ) / 60 );
		const sec = String( s % 60 ).padStart( 2, '0' );
		return h ? h + ':' + String( m ).padStart( 2, '0' ) + ':' + sec : m + ':' + sec;
	};
	const spoken = ( s ) => {
		s = Math.max( 0, Math.floor( s || 0 ) );
		const h = Math.floor( s / 3600 );
		const m = Math.floor( ( s % 3600 ) / 60 );
		const parts = [];
		if ( h ) {
			parts.push( h + ' ' + t( h === 1 ? 'hour' : 'hours' ) );
		}
		if ( m ) {
			parts.push( m + ' ' + t( m === 1 ? 'minute' : 'minutes' ) );
		}
		parts.push( ( s % 60 ) + ' ' + t( s % 60 === 1 ? 'second' : 'seconds' ) );
		return parts.join( ' ' );
	};
	/** "1:23", "01:02:03.500", "83" or "83.5" → seconds. */
	const seconds = ( text ) => {
		if ( text === null || text === undefined || text === '' ) {
			return NaN;
		}
		const parts = String( text ).trim().replace( ',', '.' ).split( ':' ).map( Number );
		return parts.reduce( ( total, n ) => total * 60 + n, 0 );
	};
	const esc = ( text ) => String( text ).replace( /[&<>"']/g, ( c ) => ( { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } )[ c ] );
	const clamp = ( n, lo, hi ) => Math.min( hi, Math.max( lo, n ) );
	const remote = ( src ) => {
		let m = /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/.exec( src || '' );
		if ( m ) {
			return { site: 'youtube', id: m[ 1 ] };
		}
		m = /vimeo\.com\/(?:video\/)?(\d+)/.exec( src || '' );
		return m ? { site: 'vimeo', id: m[ 1 ] } : null;
	};

	/** A WebVTT file → [{start, end, text}]. Only what a player needs: times and text. */
	function parseVTT( text ) {
		const cues = [];
		const blocks = String( text ).replace( /\r/g, '' ).split( /\n{2,}/ );
		for ( const block of blocks ) {
			const lines = block.split( '\n' );
			const at = lines.findIndex( ( l ) => l.includes( '-->' ) );
			if ( at < 0 ) {
				continue;
			}
			const [ a, b ] = lines[ at ].split( '-->' );
			cues.push( {
				start: seconds( a ),
				end: seconds( b.trim().split( /\s/ )[ 0 ] ),
				text: lines.slice( at + 1 ).join( '\n' ).trim(),
			} );
		}
		return cues;
	}

	/** "0:00 Intro\n1:20 The shop" or "0:00 Intro; 1:20 The shop" → chapters. */
	function parseChapterLines( text ) {
		const list = [];
		String( text ).split( /\n|;/ ).forEach( ( line ) => {
			const m = /^\s*((?:\d+:)?\d{1,2}:\d{2}(?:\.\d+)?|\d+(?:\.\d+)?)\s*[-–—:]?\s*(.+?)\s*$/.exec( line );
			if ( m ) {
				list.push( { start: seconds( m[ 1 ] ), text: m[ 2 ] } );
			}
		} );
		list.sort( ( x, y ) => x.start - y.start );
		list.forEach( ( c, i ) => {
			c.end = list[ i + 1 ] ? list[ i + 1 ].start : Infinity;
		} );
		return list;
	}

	const fetchText = ( url ) => fetch( url, { credentials: 'same-origin' } ).then( ( r ) => ( r.ok ? r.text() : Promise.reject( r.status ) ) );

	/* ---- The players on the page: one plays at a time --------------------------------------------- */
	const players = new Set();

	/* ---- Styles: one sheet for every player, shared by all shadow roots ---------------------------- */
	let sheet = null;
	function styles( root ) {
		if ( ! CSS_URL ) {
			return Promise.resolve();
		}
		if ( 'adoptedStyleSheets' in Document.prototype && 'replace' in CSSStyleSheet.prototype ) {
			if ( ! sheet ) {
				sheet = fetchText( CSS_URL ).then( ( css ) => {
					const s = new CSSStyleSheet();
					s.replaceSync( css );
					return s;
				} );
			}
			// A file from another site that does not allow reading falls back to a <link>, which needs no permission.
			return sheet.then(
				( s ) => {
					root.adoptedStyleSheets = [ s ];
				},
				() => linked( root )
			);
		}
		return linked( root );
	}
	function linked( root ) {
		return new Promise( ( resolve ) => {
			const link = document.createElement( 'link' );
			link.rel = 'stylesheet';
			link.href = CSS_URL;
			link.onload = link.onerror = resolve;
			root.appendChild( link );
			root.tpLink = link; // kept when the player is drawn again
		} );
	}

	/** Each item: where it comes from (YouTube, Vimeo or a file) and whether it is a video or an audio. */
	function fill( items ) {
		items.forEach( ( item ) => {
			item.remote = remote( item.src );
			if ( item.kind !== 'video' && item.kind !== 'audio' ) {
				item.kind = item.remote || ! AUDIO_EXT.test( item.src ) ? 'video' : 'audio';
			}
		} );
		return items;
	}

	/* ====================================================================================================
	 * <taselo-player>
	 * ==================================================================================================== */
	class TaseloPlayer extends HTMLElement {
		constructor() {
			super();
			/** Resolves once the player is built: `await player.ready`. */
			this.ready = new Promise( ( done ) => ( this.isReady = done ) );
		}

		connectedCallback() {
			if ( this.root ) {
				return;
			}
			Object.entries( config.defaults || {} ).forEach( ( [ name, value ] ) => {
				if ( ! this.hasAttribute( name ) && value !== false && value !== null && value !== undefined ) {
					this.setAttribute( name, value === true ? '' : String( value ) );
				}
			} );
			this.root = this.attachShadow( { mode: 'open' } );
			if ( ! ( this.list_ && this.list_.length ) ) {
				this.list_ = this.readItems();
			} else if ( this.hasAttribute( 'title' ) ) {
				this.readItems(); // the list came from a script: only the title moves to the player
			}
			this.start_();
		}

		start_() {
			if ( ! this.root || this.building || this.el || ! this.list_.length ) {
				return;
			}
			this.building = true;
			this.index = 0;
			styles( this.root ).then( () => {
				this.building = false;
				this.build( 0 );
			} );
		}

		/* ---- For scripts ------------------------------------------------------------------------- */
		static get observedAttributes() {
			return [ 'src', 'kind', 'title', 'artist', 'album', 'poster', 'chapters', 'layout', 'theme', 'accent', 'hide', 'download', 'loop', 'muted', 'start', 'end' ];
		}

		attributeChangedCallback( name, was, now ) {
			if ( was === now || this.quiet || ! this.el ) {
				return;
			}
			const m = this.media;
			switch ( name ) {
				case 'accent':
					if ( now ) {
						this.style.setProperty( '--tp-accent', now );
					} else {
						this.style.removeProperty( '--tp-accent' );
					}
					return;
				case 'theme':
					this.el.tp.dataset.theme = now || ( this.el.tp.dataset.kind === 'video' ? 'dark' : 'auto' );
					return;
				case 'loop':
					m.loop = now !== null && ! this.many;
					return;
				case 'muted':
					m.muted = now !== null;
					return;
				case 'start':
				case 'end':
					this.clip = { start: seconds( this.getAttribute( 'start' ) ) || 0, end: seconds( this.getAttribute( 'end' ) ) || 0 };
					this.update();
					return;
				case 'title':
					if ( now === null ) {
						return;
					}
			}
			// The rest changes what is drawn: once, after all the attributes changed together.
			this.fresh = this.fresh || [ 'src', 'kind', 'title', 'artist', 'album', 'poster', 'chapters' ].includes( name );
			if ( ! this.soon ) {
				this.soon = true;
				queueMicrotask( () => {
					this.soon = false;
					if ( this.fresh ) {
						this.fresh = false;
						const list = this.readItems();
						if ( list.length ) {
							this.list_ = list;
						}
					}
					this.rebuild();
				} );
			}
		}

		/** Draws the player again, keeping the item, the time and whether it plays. */
		rebuild( keep = true ) {
			if ( ! this.el ) {
				this.start_();
				return;
			}
			const m = this.media;
			const index = keep && this.index < this.list_.length ? this.index : 0;
			const at = m.currentTime;
			const playing = ! m.paused && ! m.ended;
			const rate = m.playbackRate;
			m.pause();
			this.build( index );
			this.media.playbackRate = this.media.defaultPlaybackRate = rate;
			if ( keep && ( at || playing ) && ! this.list_[ index ].remote ) {
				this.media.preload = 'metadata';
				this.media.addEventListener( 'loadedmetadata', () => {
					this.media.currentTime = at;
					if ( playing ) {
						this.play();
					}
				}, { once: true } );
			}
		}

		get items() {
			return ( this.list_ || [] ).map( ( { tag, remote, ...item } ) => item );
		}

		/** A new list to play: [ { src, title, artist, cover, kind, chapters, duration } ] or addresses. */
		set items( list ) {
			this.list_ = fill( ( Array.isArray( list ) ? list : [ list ] ).filter( Boolean ).map( ( x ) => typeof x === 'string' ? { src: x } : {
				src: String( x.src || '' ),
				title: x.title || '',
				artist: x.artist || '',
				album: x.album || '',
				cover: x.cover || x.poster || '',
				duration: seconds( x.duration ),
				kind: x.kind || '',
				chapters: x.chapters || '',
			} ).filter( ( x ) => x.src ) );
			if ( this.list_.length ) {
				this.rebuild( false );
			}
		}

		get item() {
			const { tag, remote, ...item } = ( this.list_ || [] )[ this.index ] || {};
			return item.src ? item : null;
		}

		get currentTime() {
			return this.media ? this.media.currentTime : 0;
		}

		set currentTime( time ) {
			this.seekTo( +time );
		}

		get duration() {
			return this.media && isFinite( this.media.duration ) ? this.media.duration : 0;
		}

		get paused() {
			return ! this.media || this.media.paused;
		}

		get volume() {
			return this.media ? this.media.volume : 1;
		}

		set volume( v ) {
			this.ready.then( () => ( this.media.volume = clamp( +v, 0, 1 ) ) );
		}

		get muted() {
			return !! this.media && this.media.muted;
		}

		set muted( v ) {
			this.ready.then( () => ( this.media.muted = !! v ) );
		}

		get playbackRate() {
			return this.media ? this.media.playbackRate : 1;
		}

		set playbackRate( v ) {
			this.ready.then( () => ( this.media.playbackRate = clamp( +v, 0.25, 4 ) ) );
		}

		get chapter() {
			const c = this.chapterNow;
			return c ? { start: c.start, end: c.end, title: c.text } : null;
		}

		/** The language of the subtitles shown, or null. */
		get captions() {
			return this.captionTrack ? this.captionTrack.language || 'on' : null;
		}

		set captions( lang ) {
			this.ready.then( () => {
				const tracks = this.tracks || [];
				const off = lang === null || lang === false || lang === 'off' || lang === '';
				this.setCaptions( off ? null : tracks.find( ( tr ) => tr.language === lang ) || ( lang === true ? tracks[ 0 ] || null : null ), true );
			} );
		}

		previous() {
			return this.next( -1 );
		}

		/** Plays item i of the list. */
		select( i, autoplay = true ) {
			if ( this.el && i >= 0 && i < this.list_.length ) {
				this.load( i, autoplay );
				return true;
			}
			return false;
		}

		/** A new player: TaseloPlayer.create( { src, title, layout, items: [ … ], … } ), to put in the page. */
		static create( options = {} ) {
			const el = document.createElement( 'taselo-player' );
			Object.entries( options ).forEach( ( [ name, value ] ) => {
				if ( name === 'items' ) {
					el.items = value;
				} else if ( value === true ) {
					el.setAttribute( name, '' );
				} else if ( value !== false && value !== null && value !== undefined ) {
					el.setAttribute( name, String( value ) );
				}
			} );
			return el;
		}

		/** The players of the page. */
		static all() {
			return Array.from( document.querySelectorAll( 'taselo-player' ) );
		}

		static get version() {
			return VERSION;
		}

		disconnectedCallback() {
			players.delete( this );
			if ( this.observer ) {
				this.observer.disconnect();
			}
			if ( this.media ) {
				this.media.pause();
			}
		}

		/* ---- What to play ----------------------------------------------------------------------- */
		readItems() {
			const a = ( name ) => this.getAttribute( name );
			const items = [];
			const list = this.querySelector( ':scope > ol, :scope > ul' );
			if ( list ) {
				list.querySelectorAll( ':scope > li' ).forEach( ( li ) => {
					const link = li.querySelector( 'a[href]' );
					const src = li.dataset.src || ( link && link.href );
					if ( src ) {
						items.push( {
							src,
							title: li.dataset.title || li.textContent.trim(),
							artist: li.dataset.artist || '',
							cover: li.dataset.cover || '',
							duration: seconds( li.dataset.duration ),
							kind: li.dataset.kind || '',
							chapters: li.dataset.chapters || '',
						} );
					}
				} );
			}
			const tag = this.querySelector( ':scope > video, :scope > audio' );
			if ( ! items.length && ( a( 'src' ) || tag ) ) {
				items.push( {
					src: a( 'src' ) || '',
					tag,
					title: a( 'title' ) || '',
					artist: a( 'artist' ) || '',
					album: a( 'album' ) || '',
					cover: a( 'poster' ) || ( tag && tag.getAttribute( 'poster' ) ) || '',
					kind: a( 'kind' ) || ( tag ? tag.localName : '' ),
					chapters: a( 'chapters' ) || '',
				} );
			}
			// The title belongs to the player, not to a tooltip over the whole element.
			if ( this.hasAttribute( 'title' ) ) {
				this.dataset.title = this.getAttribute( 'title' );
				this.quiet = true;
				this.removeAttribute( 'title' );
				this.quiet = false;
			}
			return fill( items );
		}

		get kind() {
			return this.list_[ this.index ].kind;
		}

		/* ---- Drawing ----------------------------------------------------------------------------- */
		build( start = 0 ) {
			const a = ( name ) => this.getAttribute( name );
			if ( this.observer ) {
				this.observer.disconnect();
			}
			const first = this.list_[ 0 ];
			const video = first.kind === 'video';
			const layouts = video ? [ 'classic', 'minimal' ] : [ 'card', 'wave', 'compact', 'bar' ];
			this.layout = layouts.includes( a( 'layout' ) ) ? a( 'layout' ) : layouts[ 0 ];
			this.many = this.list_.length > 1;

			const accent = a( 'accent' );
			if ( accent ) {
				this.style.setProperty( '--tp-accent', accent );
			} else {
				this.style.removeProperty( '--tp-accent' );
			}
			const theme = a( 'theme' ) || ( video ? 'dark' : 'auto' );

			const tools = ( this.many ? `<button type="button" class="tp-btn" data-act="prev" aria-label="${ t( 'Previous' ) }">${ icon( 'prev' ) }</button>` : '' ) +
				`<button type="button" class="tp-btn tp-toggle" data-act="toggle" aria-label="${ t( 'Play' ) }">${ icon( 'play' ) }</button>` +
				( this.many ? `<button type="button" class="tp-btn" data-act="next" aria-label="${ t( 'Next' ) }">${ icon( 'next' ) }</button>` : '' );

			const seek = `<div class="tp-seek" role="slider" tabindex="0" aria-label="${ t( 'Seek' ) }" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
					<div class="tp-rail"><div class="tp-buffer"></div><div class="tp-done"></div><div class="tp-marks"></div></div>
					<div class="tp-knob"></div>
					<div class="tp-peek" hidden><div class="tp-peek__pic"></div><div class="tp-peek__chapter"></div><div class="tp-peek__time"></div></div>
				</div>`;

			const extras = `<button type="button" class="tp-btn tp-speed" data-act="speed" aria-label="${ t( 'Playback speed' ) }">1×</button>` +
				`<button type="button" class="tp-btn" data-act="cc" hidden aria-pressed="false" aria-label="${ t( 'Subtitles' ) }">${ icon( 'cc' ) }</button>` +
				`<button type="button" class="tp-btn" data-act="chapters" hidden aria-expanded="false" aria-label="${ t( 'Chapters' ) }">${ icon( 'chapters' ) }</button>` +
				`<button type="button" class="tp-btn" data-act="transcript" hidden aria-expanded="false" aria-label="${ t( 'Transcript' ) }">${ icon( 'transcript' ) }</button>` +
				( this.hasAttribute( 'download' ) ? `<a class="tp-btn" data-dl download aria-label="${ t( 'Download' ) }">${ icon( 'download' ) }</a>` : '' ) +
				`<span class="tp-volume"><button type="button" class="tp-btn" data-act="mute" aria-label="${ t( 'Mute' ) }">${ icon( 'volume' ) }</button>` +
				`<input class="tp-vol" type="range" min="0" max="1" step="0.05" value="1" aria-label="${ t( 'Volume' ) }"></span>` +
				( video && document.pictureInPictureEnabled ? `<button type="button" class="tp-btn" data-act="pip" aria-label="${ t( 'Picture in picture' ) }">${ icon( 'pip' ) }</button>` : '' ) +
				( video ? `<button type="button" class="tp-btn" data-act="full" aria-label="${ t( 'Full screen' ) }">${ icon( 'full' ) }</button>` : '' );

			const bar = `<div class="tp-bar">
					<div class="tp-tools">${ tools }</div>
					<span class="tp-time" data-cur>0:00</span>
					${ this.layout === 'wave' ? '<div class="tp-wave" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="' + t( 'Seek' ) + '"><canvas></canvas></div>' : seek }
					<span class="tp-time" data-dur>0:00</span>
					<div class="tp-extras">${ extras }</div>
				</div>`;

			const info = `<div class="tp-info">
					<div class="tp-cover" aria-hidden="true">${ icon( 'note' ) }<img alt="" hidden></div>
					<div class="tp-text"><div class="tp-title"></div><div class="tp-artist"></div></div>
				</div>`;

			const html = video
				? `<div class="tp-frame">
						<div class="tp-stage">
							<video class="tp-media" playsinline preload="none"></video>
							<img class="tp-poster" alt="" hidden>
							<div class="tp-caption" aria-hidden="true"></div>
							<button type="button" class="tp-big" data-act="toggle" aria-label="${ t( 'Play' ) }">${ icon( 'play' ) }</button>
							<div class="tp-spinner" aria-hidden="true"></div>
							<div class="tp-head"><div class="tp-title"></div><button type="button" class="tp-btn tp-close" data-act="unmini" aria-label="${ t( 'Close the small player' ) }">${ icon( 'close' ) }</button></div>
							${ bar }
						</div>
					</div>`
				: `<div class="tp-box">
						${ info }
						<audio class="tp-media" preload="none"></audio>
						${ bar }
					</div>`;

			this.root.innerHTML = `<style>[data-off]{display:none!important}</style><div class="tp" part="player" data-kind="${ first.kind }" data-layout="${ this.layout }" data-theme="${ theme }" data-state="idle">
					${ html }
					<div class="tp-note" role="status" aria-live="polite"></div>
					<div class="tp-panel" hidden><div class="tp-panel__head"><span class="tp-panel__name"></span><button type="button" class="tp-btn" data-act="closepanel" aria-label="${ t( 'Close' ) }">${ icon( 'close' ) }</button></div><div class="tp-panel__list"></div></div>
					${ this.many ? '<ol class="tp-list" part="list"></ol>' : '' }
				</div>`;

			if ( this.root.tpLink ) {
				this.root.prepend( this.root.tpLink );
			}
			const $ = ( s ) => this.root.querySelector( s );
			this.el = {
				tp: $( '.tp' ),
				stage: $( '.tp-stage' ),
				frame: $( '.tp-frame' ),
				poster: $( '.tp-poster' ),
				caption: $( '.tp-caption' ),
				bar: $( '.tp-bar' ),
				seek: $( '.tp-seek' ),
				wave: $( '.tp-wave' ),
				done: $( '.tp-done' ),
				buffer: $( '.tp-buffer' ),
				knob: $( '.tp-knob' ),
				marks: $( '.tp-marks' ),
				peek: $( '.tp-peek' ),
				cur: $( '[data-cur]' ),
				dur: $( '[data-dur]' ),
				vol: $( '.tp-vol' ),
				note: $( '.tp-note' ),
				panel: $( '.tp-panel' ),
				list: $( '.tp-list' ),
			};
			this.media = $( '.tp-media' );
			this.parts();
			this.chapterNow = null;
			this.chapters = [];
			this.thumbs = [];
			this.captionTrack = null;
			this.waiting = [];

			if ( this.many ) {
				this.drawList();
			}
			this.wire();
			this.load( start, false );
			this.lazy();
			// autoplay: once, without sound (browsers allow nothing else), when the player comes into view.
			if ( this.hasAttribute( 'autoplay' ) && ! this.autoplayed && ! this.list_[ start ].remote ) {
				this.autoplayed = true;
				this.media.muted = true;
				this.whenSeen( () => this.play() );
			}
			players.add( this );
			this.dataset.ready = '';
			this.isReady( this );
			this.emit( 'ready' );
		}

		/** Names for ::part(), and the pieces left out with hide="…". */
		parts() {
			const PARTS = {
				'.tp-frame': 'frame', '.tp-stage': 'stage', '.tp-media': 'media', '.tp-poster': 'poster', '.tp-caption': 'caption',
				'.tp-big': 'big-play', '.tp-head': 'head', '.tp-bar': 'controls', '.tp-tools': 'tools', '.tp-seek': 'progress',
				'.tp-wave': 'wave', '.tp-time': 'time', '.tp-extras': 'extras', '.tp-volume': 'volume', '.tp-info': 'info',
				'.tp-cover': 'cover', '.tp-title': 'title', '.tp-artist': 'artist', '.tp-panel': 'panel', '.tp-note': 'note',
			};
			const NAMES = { toggle: 'play', cc: 'captions', full: 'fullscreen', unmini: 'close-mini', closepanel: 'close-panel' };
			Object.entries( PARTS ).forEach( ( [ sel, name ] ) => this.root.querySelectorAll( sel ).forEach( ( el ) => el.setAttribute( 'part', name ) ) );
			this.root.querySelectorAll( '.tp-btn[data-act]' ).forEach( ( b ) => b.setAttribute( 'part', 'button ' + ( NAMES[ b.dataset.act ] || b.dataset.act ) ) );
			this.root.querySelectorAll( '[data-dl]' ).forEach( ( b ) => b.setAttribute( 'part', 'button download' ) );
			const big = this.root.querySelector( '.tp-big' );
			if ( big ) {
				big.setAttribute( 'part', 'big-play button' );
			}
			const HIDE = {
				prev: '[data-act="prev"]', next: '[data-act="next"]', speed: '[data-act="speed"]', captions: '[data-act="cc"]',
				chapters: '[data-act="chapters"]', transcript: '[data-act="transcript"]', download: '[data-dl]', volume: '.tp-volume',
				pip: '[data-act="pip"]', fullscreen: '[data-act="full"]', time: '.tp-time', 'big-play': '.tp-big', list: '.tp-list',
				cover: '.tp-cover', title: '.tp-text, .tp-head .tp-title', mute: '[data-act="mute"]',
			};
			( this.getAttribute( 'hide' ) || '' ).split( /[\s,]+/ ).forEach( ( name ) => HIDE[ name ] && this.root.querySelectorAll( HIDE[ name ] ).forEach( ( el ) => el.setAttribute( 'data-off', '' ) ) );
		}

		/** Puts item i in the player. */
		load( i, autoplay ) {
			const item = this.list_[ i ];
			this.index = i;
			const m = this.media;
			const a = ( name ) => this.getAttribute( name );
			this.ended = false;
			this.el.tp.dataset.state = 'idle';
			this.el.tp.classList.toggle( 'is-remote', !! item.remote );
			this.root.querySelectorAll( '.tp-title' ).forEach( ( el ) => {
				el.textContent = item.title || this.dataset.title || '';
			} );
			const artist = this.root.querySelector( '.tp-artist' );
			if ( artist ) {
				artist.textContent = [ item.artist, item.album ].filter( Boolean ).join( ' · ' );
			}
			const cover = this.root.querySelector( '.tp-cover img' );
			if ( cover ) {
				cover.hidden = ! item.cover;
				if ( item.cover ) {
					cover.src = item.cover;
				}
			}
			if ( this.el.poster ) {
				this.el.poster.hidden = ! item.cover;
				if ( item.cover ) {
					this.el.poster.src = item.cover;
				}
			}
			this.setLabel();

			// Sources and tracks: from the <video>/<audio> written in the page, or from src.
			m.pause();
			m.removeAttribute( 'src' );
			m.textContent = '';
			if ( item.tag ) {
				[ 'crossorigin', 'loop', 'muted' ].forEach( ( n ) => item.tag.hasAttribute( n ) && m.setAttribute( n, item.tag.getAttribute( n ) ) );
				item.tag.querySelectorAll( 'source, track' ).forEach( ( node ) => m.appendChild( node.cloneNode() ) );
				if ( item.tag.getAttribute( 'src' ) ) {
					m.src = item.tag.getAttribute( 'src' );
				}
			}
			if ( item.src && ! item.remote ) {
				m.src = item.src;
			}
			m.loop = this.hasAttribute( 'loop' ) && ! this.many;
			m.muted = this.hasAttribute( 'muted' ) || m.hasAttribute( 'muted' );
			this.clip = { start: seconds( a( 'start' ) ) || 0, end: seconds( a( 'end' ) ) || 0 };

			const dl = this.root.querySelector( '[data-dl]' );
			if ( dl ) {
				dl.href = m.currentSrc || m.src || item.src;
			}

			// Chapters, thumbnails, captions.
			this.chapters = [];
			this.thumbs = [];
			this.drawMarks();
			this.readChapters( item );
			if ( a( 'thumbnails' ) && i === 0 ) {
				fetchText( a( 'thumbnails' ) ).then( ( text ) => {
					const base = new URL( a( 'thumbnails' ), location.href );
					this.thumbs = parseVTT( text ).map( ( c ) => {
						const [ file, hash ] = c.text.split( '#xywh=' );
						return { start: c.start, end: c.end, url: new URL( file, base ).href, box: hash ? hash.split( ',' ).map( Number ) : null };
					} );
				}, () => {} );
			}
			this.watchTracks();

			if ( this.many ) {
				this.el.list.querySelectorAll( 'li' ).forEach( ( li, n ) => {
					li.classList.toggle( 'is-current', n === i );
					const b = li.querySelector( 'button' );
					if ( n === i ) {
						b.setAttribute( 'aria-current', 'true' );
					} else {
						b.removeAttribute( 'aria-current' );
					}
				} );
			}
			if ( this.layout === 'wave' ) {
				this.peaks = null;
				this.drawWave();
				this.measureWave( item );
			}
			this.update();
			this.session();
			this.emit( 'item' );
			if ( autoplay ) {
				this.play();
			} else if ( this.seen ) {
				m.preload = 'metadata';
			}
		}

		/* ---- Chapters --------------------------------------------------------------------------- */
		readChapters( item ) {
			const fromTrack = this.media.querySelector( 'track[kind="chapters"]' );
			const source = item.chapters || ( fromTrack && fromTrack.getAttribute( 'src' ) );
			if ( ! source ) {
				return;
			}
			const set = ( list ) => {
				if ( this.list_[ this.index ] !== item ) {
					return;
				}
				this.chapters = list.filter( ( c ) => isFinite( c.start ) );
				this.drawMarks();
				const btn = this.root.querySelector( '[data-act="chapters"]' );
				btn.hidden = ! this.chapters.length;
			};
			if ( /\.vtt(\?|#|$)/i.test( source ) && ! /\n|;/.test( source ) ) {
				fetchText( source ).then( ( text ) => set( parseVTT( text ) ), () => {} );
			} else {
				set( parseChapterLines( source ) );
			}
		}

		drawMarks() {
			const d = this.length_();
			if ( this.el.marks ) {
				this.el.marks.innerHTML = d && this.chapters.length > 1
					? this.chapters.slice( 1 ).map( ( c ) => `<span style="left:${ ( ( c.start - this.clip.start ) / d ) * 100 }%"></span>` ).join( '' )
					: '';
			}
			if ( this.el.panel.dataset.show === 'chapters' ) {
				this.showPanel( 'chapters', true );
			}
		}

		chapterAt( time ) {
			return this.chapters.find( ( c ) => time >= c.start && time < c.end ) || null;
		}

		/* ---- Captions and transcript -------------------------------------------------------------- */
		watchTracks() {
			const m = this.media;
			const btn = this.root.querySelector( '[data-act="cc"]' );
			const tx = this.root.querySelector( '[data-act="transcript"]' );
			const pick = () => {
				const tracks = Array.from( m.textTracks || [] ).filter( ( tr ) => tr.kind === 'subtitles' || tr.kind === 'captions' );
				btn.hidden = ! tracks.length;
				tx.hidden = ! tracks.length;
				if ( ! tracks.length ) {
					return;
				}
				const saved = store.get( 'captions' );
				const wanted = saved === 'off' ? null : tracks.find( ( tr ) => tr.language === saved ) || ( saved ? tracks[ 0 ] : tracks.find( ( tr ) => tr.mode === 'showing' ) || null );
				tracks.forEach( ( tr ) => {
					tr.mode = 'hidden'; // we draw the words ourselves; hidden tracks still load
					tr.oncuechange = () => tr === this.captionTrack && this.drawCaption();
				} );
				this.tracks = tracks;
				this.setCaptions( wanted, false );
			};
			if ( m.textTracks ) {
				m.textTracks.onaddtrack = pick;
			}
			pick();
		}

		setCaptions( track, remember ) {
			this.captionTrack = track;
			const btn = this.root.querySelector( '[data-act="cc"]' );
			btn.setAttribute( 'aria-pressed', track ? 'true' : 'false' );
			btn.setAttribute( 'aria-label', track ? t( 'Subtitles' ) + ': ' + ( track.label || track.language ) : t( 'Subtitles' ) + ': ' + t( 'off' ) );
			if ( remember ) {
				store.set( 'captions', track ? track.language || 'on' : 'off' );
			}
			this.drawCaption();
			this.emit( 'captions' );
		}

		drawCaption() {
			const box = this.el.caption;
			if ( ! box ) {
				return;
			}
			const cues = this.captionTrack && this.captionTrack.activeCues ? Array.from( this.captionTrack.activeCues ) : [];
			box.innerHTML = cues.map( ( c ) => '<span>' + esc( c.text.replace( /<[^>]+>/g, '' ) ).replace( /\n/g, '<br>' ) + '</span>' ).join( '<br>' );
			if ( this.el.panel.dataset.show === 'transcript' ) {
				this.markTranscript();
			}
		}

		transcriptTrack() {
			return this.captionTrack || ( this.tracks && this.tracks[ 0 ] ) || null;
		}

		markTranscript() {
			const now = this.media.currentTime;
			let current = null;
			this.el.panel.querySelectorAll( '[data-start]' ).forEach( ( b ) => {
				const on = now >= +b.dataset.start && now < +b.dataset.end;
				b.classList.toggle( 'is-now', on );
				if ( on ) {
					current = b;
				}
			} );
			if ( current && current !== this.lastLine && ! this.reading ) {
				const list = this.el.panel.querySelector( '.tp-panel__list' );
				list.scrollTo( { top: current.offsetTop - list.clientHeight / 3, behavior: reduced() ? 'auto' : 'smooth' } );
			}
			this.lastLine = current;
		}

		/* ---- Panel: chapters or transcript -------------------------------------------------------- */
		showPanel( what, keep ) {
			const p = this.el.panel;
			const open = keep || p.dataset.show !== what;
			this.root.querySelectorAll( '[data-act="chapters"], [data-act="transcript"]' ).forEach( ( b ) => b.setAttribute( 'aria-expanded', open && b.dataset.act === what ? 'true' : 'false' ) );
			if ( ! open ) {
				p.hidden = true;
				p.dataset.show = '';
				return;
			}
			let rows = [];
			if ( what === 'chapters' ) {
				rows = this.chapters.map( ( c ) => ( { start: c.start, end: c.end, text: c.text, time: true } ) );
			} else {
				const tr = this.transcriptTrack();
				rows = tr && tr.cues ? Array.from( tr.cues ).map( ( c ) => ( { start: c.startTime, end: c.endTime, text: c.text.replace( /<[^>]+>/g, '' ) } ) ) : [];
				if ( ! rows.length && tr ) {
					tr.mode = 'hidden';
					setTimeout( () => p.dataset.show === 'transcript' && this.showPanel( 'transcript', true ), 400 );
				}
			}
			p.querySelector( '.tp-panel__name' ).textContent = t( what === 'chapters' ? 'Chapters' : 'Transcript' );
			p.querySelector( '.tp-panel__list' ).innerHTML = rows.map( ( r ) =>
				`<button type="button" class="tp-line${ r.time ? ' tp-line--chapter' : '' }" data-start="${ r.start }" data-end="${ r.end }"><span class="tp-line__time">${ clock( r.start ) }</span><span class="tp-line__text">${ esc( r.text ) }</span></button>`
			).join( '' ) || `<p class="tp-empty">${ t( 'Nothing here yet.' ) }</p>`;
			p.dataset.show = what;
			p.hidden = false;
			this.markTranscript();
		}

		/* ---- Playlist ----------------------------------------------------------------------------- */
		drawList() {
			this.el.list.innerHTML = this.list_.map( ( item, i ) =>
				`<li part="item"><button type="button" data-item="${ i }">
					<span class="tp-list__n">${ i + 1 }</span>
					${ item.cover ? `<img class="tp-list__pic" src="${ esc( item.cover ) }" alt="" loading="lazy">` : '' }
					<span class="tp-list__text"><span class="tp-list__title">${ esc( item.title || item.src.split( '/' ).pop() ) }</span>${ item.artist ? `<span class="tp-list__artist">${ esc( item.artist ) }</span>` : '' }</span>
					<span class="tp-list__time">${ isFinite( item.duration ) ? clock( item.duration ) : '' }</span>
				</button></li>`
			).join( '' );
		}

		next( step = 1 ) {
			const i = this.index + step;
			if ( i >= 0 && i < this.list_.length ) {
				this.load( i, true );
				return true;
			}
			return false;
		}

		/* ---- Waveform (wave layout) ---------------------------------------------------------------- */
		measureWave( item ) {
			const given = this.getAttribute( 'peaks' );
			if ( given && this.index === 0 ) {
				try {
					this.peaks = JSON.parse( given );
					this.drawWave();
					return;
				} catch ( e ) {}
			}
			const cached = store.get( 'peaks:' + item.src );
			if ( cached ) {
				this.peaks = cached;
				this.drawWave();
				return;
			}
			const Ctx = window.AudioContext || window.webkitAudioContext;
			if ( ! Ctx || ! item.src ) {
				return;
			}
			const go = () => fetch( item.src, { credentials: 'same-origin' } )
				.then( ( r ) => {
					const size = +r.headers.get( 'content-length' );
					if ( ! r.ok || size > 60e6 ) {
						throw new Error( 'skip' );
					}
					return r.arrayBuffer();
				} )
				.then( ( buf ) => {
					const ctx = new Ctx();
					return ctx.decodeAudioData( buf ).finally( () => ctx.close && ctx.close() );
				} )
				.then( ( audio ) => {
					const data = audio.getChannelData( 0 );
					const n = 160;
					const step = Math.floor( data.length / n );
					const peaks = [];
					for ( let i = 0; i < n; i++ ) {
						let max = 0;
						for ( let j = i * step, k = j + step; j < k; j += 16 ) {
							const v = Math.abs( data[ j ] );
							if ( v > max ) {
								max = v;
							}
						}
						peaks.push( max );
					}
					const top = Math.max( ...peaks ) || 1;
					const list = peaks.map( ( p ) => Math.round( Math.pow( p / top, 0.8 ) * 100 ) / 100 );
					store.set( 'peaks:' + item.src, list );
					if ( this.list_[ this.index ] === item ) {
						this.peaks = list;
						this.drawWave();
					}
				} )
				.catch( () => {} );
			this.whenSeen( () => ( window.requestIdleCallback || setTimeout )( go ) );
		}

		drawWave( hover ) {
			const box = this.el.wave;
			if ( ! box ) {
				return;
			}
			const canvas = box.querySelector( 'canvas' );
			const w = box.clientWidth;
			const h = box.clientHeight;
			if ( ! w || ! h ) {
				return;
			}
			const r = window.devicePixelRatio || 1;
			if ( canvas.width !== Math.round( w * r ) || canvas.height !== Math.round( h * r ) ) {
				canvas.width = Math.round( w * r );
				canvas.height = Math.round( h * r );
			}
			const ctx = canvas.getContext( '2d' );
			ctx.setTransform( r, 0, 0, r, 0, 0 );
			ctx.clearRect( 0, 0, w, h );
			const css = getComputedStyle( this.el.tp );
			const on = css.getPropertyValue( '--tp-accent-solid' ).trim() || '#ea580c';
			const off = css.getPropertyValue( '--tp-line-strong' ).trim() || 'rgba(127,127,127,.35)';
			const bar = 3;
			const gap = 2;
			const count = Math.floor( w / ( bar + gap ) );
			const peaks = this.peaks;
			const done = this.progress();
			for ( let i = 0; i < count; i++ ) {
				const p = peaks ? peaks[ Math.floor( ( i / count ) * peaks.length ) ] || 0 : 0.08;
				const bh = Math.max( 2, p * ( h - 4 ) );
				const x = i * ( bar + gap );
				const at = ( i + 0.5 ) / count;
				ctx.fillStyle = at <= done ? on : off;
				ctx.globalAlpha = hover !== undefined && at <= hover && at > done ? 0.55 : 1;
				if ( hover !== undefined && at <= hover && at > done ) {
					ctx.fillStyle = on;
				}
				const y = ( h - bh ) / 2;
				ctx.beginPath();
				if ( ctx.roundRect ) {
					ctx.roundRect( x, y, bar, bh, 1.5 );
				} else {
					ctx.rect( x, y, bar, bh );
				}
				ctx.fill();
			}
			ctx.globalAlpha = 1;
		}

		/* ---- Playing ------------------------------------------------------------------------------ */
		length_() {
			const item = this.list_[ this.index ];
			const d = this.media && isFinite( this.media.duration ) ? this.media.duration : item.duration;
			if ( ! isFinite( d ) ) {
				return 0;
			}
			return ( this.clip.end && this.clip.end < d ? this.clip.end : d ) - this.clip.start;
		}

		progress() {
			const d = this.length_();
			return d ? clamp( ( this.media.currentTime - this.clip.start ) / d, 0, 1 ) : 0;
		}

		play() {
			const item = this.list_[ this.index ];
			if ( item.remote ) {
				this.openRemote( item );
				return;
			}
			const m = this.media;
			if ( ! this.hasAttribute( 'together' ) ) {
				players.forEach( ( p ) => p !== this && ! p.hasAttribute( 'together' ) && p.pause() );
			}
			if ( this.ended || ( this.clip.end && m.currentTime >= this.clip.end - 0.2 ) ) {
				m.currentTime = this.clip.start;
				this.ended = false;
			}
			const p = m.play();
			if ( p && p.catch ) {
				p.catch( ( err ) => {
					if ( err && err.name === 'NotAllowedError' ) {
						this.el.tp.dataset.state = 'paused';
					}
				} );
			}
		}

		pause() {
			if ( this.media && ! this.media.paused ) {
				this.media.pause();
			}
			const frame = this.root && this.root.querySelector( '.tp-remote' );
			if ( frame && ! this.hasAttribute( 'together' ) ) {
				frame.remove(); // a YouTube or Vimeo frame cannot be paused without its script: close it
				this.el.tp.classList.remove( 'is-open' );
			}
		}

		toggle() {
			if ( this.media.paused || this.ended ) {
				this.play();
			} else {
				this.pause();
			}
		}

		seekTo( time ) {
			const d = this.length_();
			if ( ! d ) {
				return;
			}
			this.media.currentTime = clamp( time, this.clip.start, this.clip.start + d - 0.05 );
			this.ended = false;
			this.update();
		}

		/** YouTube and Vimeo: nothing of theirs is loaded until the visitor presses play. */
		openRemote( item ) {
			if ( ! this.hasAttribute( 'together' ) ) {
				players.forEach( ( p ) => p !== this && p.pause() );
			}
			const r = item.remote;
			const start = Math.floor( this.clip.start );
			const url = r.site === 'youtube'
				? `https://www.youtube-nocookie.com/embed/${ r.id }?autoplay=1&rel=0&modestbranding=1&playsinline=1${ start ? '&start=' + start : '' }`
				: `https://player.vimeo.com/video/${ r.id }?autoplay=1&dnt=1${ start ? '#t=' + start + 's' : '' }`;
			const frame = document.createElement( 'iframe' );
			frame.className = 'tp-remote';
			frame.src = url;
			frame.title = item.title || t( 'Video' );
			frame.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media';
			frame.allowFullscreen = true;
			this.el.stage.appendChild( frame );
			this.el.tp.classList.add( 'is-open' );
			frame.focus();
		}

		/* ---- Labels and numbers on screen ---------------------------------------------------------- */
		setLabel() {
			const item = this.list_[ this.index ];
			const name = item.title || this.dataset.title;
			const what = t( item.kind === 'video' ? 'Video player' : 'Audio player' );
			this.root.querySelector( '.tp' ).setAttribute( 'aria-label', name ? what + ': ' + name : what );
			this.root.querySelector( '.tp' ).setAttribute( 'role', 'region' );
		}

		update() {
			const m = this.media;
			const d = this.length_();
			const now = m.currentTime - this.clip.start;
			const p = this.progress();
			this.el.cur.textContent = clock( now );
			this.el.dur.textContent = d ? clock( d ) : '0:00';
			const slider = this.el.seek || this.el.wave;
			slider.setAttribute( 'aria-valuenow', String( Math.round( p * 100 ) ) );
			slider.setAttribute( 'aria-valuetext', spoken( now ) + ' ' + t( 'of' ) + ' ' + spoken( d ) );
			if ( this.el.seek ) {
				this.el.done.style.transform = `scaleX(${ p })`;
				this.el.knob.style.left = p * 100 + '%';
				if ( m.buffered && m.buffered.length && d ) {
					this.el.buffer.style.transform = `scaleX(${ clamp( ( m.buffered.end( m.buffered.length - 1 ) - this.clip.start ) / d, 0, 1 ) })`;
				}
			} else {
				this.drawWave( this.hoverAt );
			}
			const c = this.chapterAt( m.currentTime );
			if ( c !== this.chapterNow ) {
				this.chapterNow = c;
				this.emit( 'chapter' );
				this.el.tp.dataset.chapter = c ? c.text : '';
				this.el.panel.querySelectorAll( '.tp-line--chapter' ).forEach( ( b ) => b.classList.toggle( 'is-now', c && +b.dataset.start === c.start ) );
			}
		}

		note( text, action ) {
			const n = this.el.note;
			n.innerHTML = '<span>' + esc( text ) + '</span>' + ( action ? `<button type="button" class="tp-note__btn" data-act="${ action[ 1 ] }">${ esc( action[ 0 ] ) }</button>` : '' );
			n.classList.add( 'is-on' );
			clearTimeout( this.noteTimer );
			this.noteTimer = setTimeout( () => n.classList.remove( 'is-on' ), action ? 6000 : 1400 );
		}

		/* ---- Events -------------------------------------------------------------------------------- */
		wire() {
			const m = this.media;
			const tp = this.el.tp;
			const btn = ( act ) => this.root.querySelector( `[data-act="${ act }"]` );
			const setIcon = () => {
				const playing = ! m.paused && ! m.ended;
				[ this.root.querySelector( '.tp-toggle' ), this.root.querySelector( '.tp-big' ) ].forEach( ( b ) => {
					if ( b ) {
						b.innerHTML = icon( playing ? 'pause' : this.ended ? 'replay' : 'play' );
						b.setAttribute( 'aria-label', t( playing ? 'Pause' : this.ended ? 'Play again' : 'Play' ) );
					}
				} );
			};

			m.addEventListener( 'play', () => {
				tp.dataset.state = 'playing';
				this.started = true;
				setIcon();
				this.session();
				this.emit( 'play' );
			} );
			m.addEventListener( 'pause', () => {
				if ( ! this.ended ) {
					tp.dataset.state = 'paused';
				}
				setIcon();
				this.savePlace();
				this.emit( 'pause' );
			} );
			m.addEventListener( 'waiting', () => tp.classList.add( 'is-waiting' ) );
			[ 'playing', 'canplay', 'pause' ].forEach( ( e ) => m.addEventListener( e, () => tp.classList.remove( 'is-waiting' ) ) );
			m.addEventListener( 'loadedmetadata', () => {
				if ( this.clip.start && m.currentTime < this.clip.start ) {
					m.currentTime = this.clip.start;
				}
				this.resumePlace();
				this.drawMarks();
				this.update();
				const item = this.list_[ this.index ];
				if ( this.many && ! isFinite( item.duration ) ) {
					item.duration = m.duration;
					const cell = this.el.list.querySelectorAll( '.tp-list__time' )[ this.index ];
					cell.textContent = clock( m.duration );
				}
				if ( item.kind === 'video' && m.videoWidth ) {
					this.style.setProperty( '--tp-ratio', m.videoWidth + '/' + m.videoHeight );
				}
			} );
			m.addEventListener( 'timeupdate', () => {
				if ( this.clip.end && m.currentTime >= this.clip.end ) {
					m.pause();
					m.dispatchEvent( new Event( 'ended' ) );
					return;
				}
				this.update();
				this.emit( 'time' );
				if ( this.captionTrack && this.el.panel.dataset.show === 'transcript' ) {
					this.markTranscript();
				}
				if ( Date.now() - ( this.savedAt || 0 ) > 4000 ) {
					this.savePlace();
				}
			} );
			m.addEventListener( 'progress', () => this.update() );
			m.addEventListener( 'ended', () => {
				this.ended = true;
				store.set( 'at:' + this.key(), null );
				this.emit( 'ended' );
				if ( this.many && this.next( 1 ) ) {
					return;
				}
				tp.dataset.state = 'ended';
				setIcon();
				this.unmini();
			} );
			m.addEventListener( 'volumechange', () => {
				const off = m.muted || m.volume === 0;
				const b = btn( 'mute' );
				b.innerHTML = icon( off ? 'muted' : 'volume' );
				b.setAttribute( 'aria-label', t( off ? 'Unmute' : 'Mute' ) );
				this.el.vol.value = off ? 0 : m.volume;
				this.el.vol.style.setProperty( '--tp-fill', ( off ? 0 : m.volume ) * 100 + '%' );
				store.set( 'volume', m.volume );
				this.emit( 'volume' );
			} );
			m.addEventListener( 'ratechange', () => {
				btn( 'speed' ).textContent = m.playbackRate + '×';
				btn( 'speed' ).setAttribute( 'aria-label', t( 'Playback speed' ) + ': ' + m.playbackRate + '×' );
				this.emit( 'rate' );
			} );
			m.addEventListener( 'error', () => {
				if ( m.error ) {
					tp.dataset.state = 'error';
					this.note( t( 'This file cannot be played here.' ) );
					this.emit( 'error' );
				}
			} );

			const vol = store.get( 'volume' );
			if ( typeof vol === 'number' ) {
				m.volume = vol;
			}
			const rate = store.get( 'rate' );
			if ( rate && SPEEDS.includes( rate ) ) {
				m.playbackRate = m.defaultPlaybackRate = rate;
			}
			this.el.vol.style.setProperty( '--tp-fill', m.volume * 100 + '%' );

			// Buttons. Once: the shadow root, the element and the page stay when the player is drawn again.
			if ( this.hooked ) {
				this.wireStage();
				return;
			}
			this.hooked = true;
			this.root.addEventListener( 'click', ( e ) => {
				const b = e.target.closest( '[data-act], [data-item], [data-start]' );
				if ( ! b ) {
					if ( e.target.closest( '.tp-media, .tp-poster, .tp-caption' ) && this.kind === 'video' ) {
						this.toggle();
					}
					return;
				}
				if ( b.dataset.item !== undefined ) {
					const i = +b.dataset.item;
					if ( i === this.index ) {
						this.toggle();
					} else {
						this.load( i, true );
					}
					return;
				}
				if ( b.dataset.start !== undefined ) {
					this.seekTo( +b.dataset.start );
					if ( this.media.paused ) {
						this.play();
					}
					return;
				}
				this.act( b.dataset.act );
			} );
			// Keyboard.
			this.root.addEventListener( 'keydown', ( e ) => this.key_( e ) );
			this.addEventListener( 'keydown', ( e ) => e.target === this && this.key_( e ) );
			if ( ! this.hasAttribute( 'tabindex' ) ) {
				this.tabIndex = -1;
			}
			document.addEventListener( 'fullscreenchange', () => {
				if ( ! this.el.stage ) {
					return;
				}
				const full = this.root.fullscreenElement || document.fullscreenElement === this;
				this.el.tp.classList.toggle( 'is-full', !! full );
				const b = btn( 'full' );
				if ( b ) {
					b.innerHTML = icon( full ? 'unfull' : 'full' );
					b.setAttribute( 'aria-label', t( full ? 'Leave full screen' : 'Full screen' ) );
				}
			} );
			this.wireStage();
		}

		/** What belongs to the pieces drawn: wired again each time the player is drawn. */
		wireStage() {
			const m = this.media;
			const tp = this.el.tp;
			this.el.vol.addEventListener( 'input', () => {
				m.volume = +this.el.vol.value;
				m.muted = m.volume === 0;
			} );

			this.wireSeek( this.el.seek || this.el.wave );

			// Video: controls hide while playing and the pointer rests.
			if ( this.el.stage ) {
				const wake = () => {
					tp.classList.add( 'is-awake' );
					clearTimeout( this.sleepTimer );
					this.sleepTimer = setTimeout( () => ! this.el.stage.matches( ':focus-within' ) && tp.classList.remove( 'is-awake' ), 2600 );
				};
				[ 'pointermove', 'pointerdown', 'focusin', 'keydown' ].forEach( ( e ) => this.el.stage.addEventListener( e, wake ) );
				this.el.stage.addEventListener( 'pointerleave', () => tp.classList.remove( 'is-awake' ) );
				this.el.stage.addEventListener( 'dblclick', ( e ) => ! e.target.closest( '.tp-bar' ) && this.act( 'full' ) );
			}

			// Panel: stop following the words while the visitor scrolls them.
			const list = this.el.panel.querySelector( '.tp-panel__list' );
			list.addEventListener( 'wheel', () => {
				this.reading = true;
				clearTimeout( this.readTimer );
				this.readTimer = setTimeout( () => ( this.reading = false ), 3000 );
			}, { passive: true } );

			if ( this.el.wave ) {
				new ResizeObserver( () => this.drawWave() ).observe( this.el.wave );
			}
		}

		act( what ) {
			const m = this.media;
			switch ( what ) {
				case 'toggle':
					this.toggle();
					break;
				case 'prev':
					if ( m.currentTime - this.clip.start > 3 || ! this.next( -1 ) ) {
						this.seekTo( this.clip.start );
					}
					break;
				case 'next':
					this.next( 1 );
					break;
				case 'mute':
					if ( m.muted || m.volume === 0 ) {
						m.muted = false;
						if ( m.volume === 0 ) {
							m.volume = 0.6;
						}
					} else {
						m.muted = true;
					}
					break;
				case 'speed': {
					const i = SPEEDS.indexOf( m.playbackRate );
					m.playbackRate = m.defaultPlaybackRate = SPEEDS[ ( i + 1 ) % SPEEDS.length ];
					store.set( 'rate', m.playbackRate );
					this.note( t( 'Speed' ) + ' ' + m.playbackRate + '×' );
					break;
				}
				case 'cc': {
					const list = this.tracks || [];
					const at = list.indexOf( this.captionTrack );
					const nextTrack = at + 1 < list.length ? list[ at + 1 ] : null;
					this.setCaptions( nextTrack, true );
					this.note( nextTrack ? t( 'Subtitles' ) + ': ' + ( nextTrack.label || nextTrack.language ) : t( 'Subtitles' ) + ': ' + t( 'off' ) );
					break;
				}
				case 'chapters':
				case 'transcript':
					this.showPanel( what );
					break;
				case 'closepanel':
					this.showPanel( this.el.panel.dataset.show );
					break;
				case 'pip':
					if ( document.pictureInPictureElement ) {
						document.exitPictureInPicture();
					} else {
						m.requestPictureInPicture().catch( () => {} );
					}
					break;
				case 'full':
					this.fullscreen();
					break;
				case 'unmini':
					this.unmini( true );
					break;
				case 'restart':
					this.seekTo( this.clip.start );
					this.el.note.classList.remove( 'is-on' );
					break;
			}
		}

		fullscreen() {
			const frame = this.el.frame;
			if ( ! frame ) {
				return;
			}
			if ( document.fullscreenElement ) {
				document.exitFullscreen();
			} else if ( frame.requestFullscreen ) {
				this.unmini( true );
				frame.requestFullscreen().catch( () => {} );
			} else if ( this.media.webkitEnterFullscreen ) {
				this.media.webkitEnterFullscreen(); // iPhone
			}
		}

		key_( e ) {
			if ( e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey ) {
				return;
			}
			const tag = e.composedPath()[ 0 ];
			if ( tag && tag.matches && tag.matches( 'input[type="range"]' ) && /Arrow/.test( e.key ) ) {
				return;
			}
			const m = this.media;
			const d = this.length_();
			const keys = {
				' ': () => this.toggle(),
				k: () => this.toggle(),
				j: () => this.seekTo( m.currentTime - 10 ),
				l: () => this.seekTo( m.currentTime + 10 ),
				ArrowLeft: () => this.seekTo( m.currentTime - 5 ),
				ArrowRight: () => this.seekTo( m.currentTime + 5 ),
				ArrowUp: () => {
					m.muted = false;
					m.volume = clamp( m.volume + 0.1, 0, 1 );
					this.note( t( 'Volume' ) + ' ' + Math.round( m.volume * 100 ) + '%' );
				},
				ArrowDown: () => {
					m.volume = clamp( m.volume - 0.1, 0, 1 );
					this.note( t( 'Volume' ) + ' ' + Math.round( m.volume * 100 ) + '%' );
				},
				m: () => this.act( 'mute' ),
				f: () => this.act( 'full' ),
				c: () => this.act( 'cc' ),
				n: () => this.next( 1 ),
				p: () => this.next( -1 ),
				'>': () => this.act( 'speed' ),
				'<': () => {
					const i = SPEEDS.indexOf( m.playbackRate );
					m.playbackRate = m.defaultPlaybackRate = SPEEDS[ ( i + SPEEDS.length - 1 ) % SPEEDS.length ];
					store.set( 'rate', m.playbackRate );
					this.note( t( 'Speed' ) + ' ' + m.playbackRate + '×' );
				},
				Home: () => this.seekTo( this.clip.start ),
				End: () => this.seekTo( this.clip.start + d ),
			};
			const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
			// Space and Enter on a button press that button, not the player.
			if ( ( k === ' ' || k === 'Enter' ) && tag && tag.closest && tag.closest( 'button, a' ) ) {
				return;
			}
			if ( keys[ k ] || keys[ e.key ] ) {
				( keys[ k ] || keys[ e.key ] )();
				e.preventDefault();
			} else if ( /^[0-9]$/.test( e.key ) && d ) {
				this.seekTo( this.clip.start + ( d * +e.key ) / 10 );
				e.preventDefault();
			}
		}

		/** The seek bar (or waveform): pointer, touch and keyboard, with a picture of the moment. */
		wireSeek( bar ) {
			const at = ( e ) => {
				const r = bar.getBoundingClientRect();
				return clamp( ( e.clientX - r.left ) / r.width, 0, 1 );
			};
			const peek = ( p ) => {
				const box = this.el.peek;
				if ( this.el.wave ) {
					this.hoverAt = p;
					this.drawWave( p );
				}
				if ( ! box ) {
					return;
				}
				if ( p === undefined ) {
					box.hidden = true;
					return;
				}
				const time = this.clip.start + p * this.length_();
				const c = this.chapterAt( time );
				const th = this.thumbs.find( ( x ) => time >= x.start && time < x.end );
				const pic = box.querySelector( '.tp-peek__pic' );
				pic.hidden = ! th;
				if ( th ) {
					const [ x, y, w, h ] = th.box || [ 0, 0, 160, 90 ];
					pic.style.cssText = `width:${ w }px;height:${ h }px;background:url("${ th.url }") -${ x }px -${ y }px${ th.box ? '' : '/cover' }`;
				}
				box.querySelector( '.tp-peek__chapter' ).textContent = c ? c.text : '';
				box.querySelector( '.tp-peek__time' ).textContent = clock( time - this.clip.start );
				box.hidden = false;
				const half = box.offsetWidth / 2;
				const width = bar.clientWidth;
				box.style.left = clamp( p * width, half, Math.max( half, width - half ) ) + 'px';
			};
			let dragging = false;
			let wasPlaying = false;
			bar.addEventListener( 'pointerdown', ( e ) => {
				if ( e.button !== 0 || ! this.length_() ) {
					return;
				}
				dragging = true;
				wasPlaying = ! this.media.paused;
				bar.setPointerCapture( e.pointerId );
				this.el.tp.classList.add( 'is-seeking' );
				this.seekTo( this.clip.start + at( e ) * this.length_() );
				peek( at( e ) );
			} );
			bar.addEventListener( 'pointermove', ( e ) => {
				if ( ! this.length_() ) {
					return;
				}
				if ( dragging ) {
					this.seekTo( this.clip.start + at( e ) * this.length_() );
				}
				if ( e.pointerType === 'mouse' || dragging ) {
					peek( at( e ) );
				}
			} );
			const stop = () => {
				if ( ! dragging ) {
					return;
				}
				dragging = false;
				this.el.tp.classList.remove( 'is-seeking' );
				peek();
				if ( wasPlaying && this.media.paused ) {
					this.play();
				}
			};
			bar.addEventListener( 'pointerup', stop );
			bar.addEventListener( 'pointercancel', stop );
			bar.addEventListener( 'pointerleave', () => ! dragging && peek() );
			bar.addEventListener( 'keydown', ( e ) => {
				const step = { ArrowLeft: -5, ArrowRight: 5, PageDown: -30, PageUp: 30 }[ e.key ];
				if ( step ) {
					this.seekTo( this.media.currentTime + step );
					e.preventDefault();
					e.stopPropagation();
				}
			} );
		}

		/* ---- Continue where the visitor stopped ---------------------------------------------------- */
		key() {
			return this.list_[ this.index ].src || ( this.media.currentSrc || '' ).split( '?' )[ 0 ];
		}

		savePlace() {
			if ( this.getAttribute( 'resume' ) === 'off' || ! this.started ) {
				return;
			}
			this.savedAt = Date.now();
			const now = this.media.currentTime;
			const d = this.media.duration;
			store.set( 'at:' + this.key(), now > 10 && d - now > 10 ? Math.floor( now ) : null );
		}

		resumePlace() {
			if ( this.getAttribute( 'resume' ) === 'off' || this.resumed === this.index ) {
				return;
			}
			this.resumed = this.index;
			const at = store.get( 'at:' + this.key() );
			if ( at && at < this.media.duration - 10 ) {
				this.media.currentTime = at;
				this.note( t( 'Continuing from' ) + ' ' + clock( at - this.clip.start ), [ t( 'Start over' ), 'restart' ] );
			}
		}

		/* ---- The phone's lock screen and the keyboard's media keys --------------------------------- */
		session() {
			if ( ! ( 'mediaSession' in navigator ) || this.media.paused ) {
				return;
			}
			const item = this.list_[ this.index ];
			try {
				navigator.mediaSession.metadata = new MediaMetadata( {
					title: item.title || this.dataset.title || document.title,
					artist: item.artist || '',
					album: item.album || '',
					artwork: item.cover ? [ { src: new URL( item.cover, location.href ).href } ] : [],
				} );
				const s = navigator.mediaSession;
				s.setActionHandler( 'play', () => this.play() );
				s.setActionHandler( 'pause', () => this.pause() );
				s.setActionHandler( 'seekbackward', () => this.seekTo( this.media.currentTime - 10 ) );
				s.setActionHandler( 'seekforward', () => this.seekTo( this.media.currentTime + 10 ) );
				s.setActionHandler( 'seekto', ( d ) => this.seekTo( d.seekTime ) );
				s.setActionHandler( 'previoustrack', this.many ? () => this.next( -1 ) : null );
				s.setActionHandler( 'nexttrack', this.many ? () => this.next( 1 ) : null );
			} catch ( e ) {}
		}

		/* ---- Loads nothing until the player is near the screen; a playing video floats when scrolled away */
		lazy() {
			if ( ! ( 'IntersectionObserver' in window ) ) {
				this.seen = true;
				this.media.preload = 'metadata';
				return;
			}
			this.observer = new IntersectionObserver( ( entries ) => {
				entries.forEach( ( e ) => {
					if ( e.isIntersecting && ! this.seen ) {
						this.seen = true;
						if ( ! this.list_[ this.index ].remote ) {
							this.media.preload = 'metadata';
						}
						this.waiting.forEach( ( f ) => f() );
						this.waiting = [];
					}
					this.visible = e.isIntersecting;
					this.floatCheck();
				} );
			}, { rootMargin: '300px 0px' } );
			this.observer.observe( this );
			this.media.addEventListener( 'play', () => this.floatCheck() );
		}

		whenSeen( f ) {
			if ( this.seen ) {
				f();
			} else {
				this.waiting.push( f );
			}
		}

		floatCheck() {
			if ( this.kind !== 'video' || this.getAttribute( 'mini' ) === 'off' || this.closedMini ) {
				return;
			}
			const r = this.getBoundingClientRect();
			const away = r.bottom < 0 || r.top > innerHeight;
			if ( away && ! this.media.paused && ! document.fullscreenElement && innerWidth >= 480 ) {
				if ( ! this.el.tp.classList.contains( 'is-mini' ) ) {
					this.el.tp.classList.add( 'is-mini' );
					this.emit( 'mini', { mini: true } );
				}
			} else if ( ! away ) {
				this.unmini();
			}
		}

		unmini( closed ) {
			if ( ! this.el.tp.classList.contains( 'is-mini' ) ) {
				return;
			}
			this.el.tp.classList.remove( 'is-mini' );
			this.emit( 'mini', { mini: false } );
			if ( closed ) {
				this.closedMini = true;
				this.pause();
			}
		}

		emit( name, more ) {
			this.dispatchEvent( new CustomEvent( 'taselo-player:' + name, { bubbles: true, composed: true, detail: {
				index: this.index, item: this.item, time: this.currentTime, duration: this.duration, chapter: this.chapter, ...more,
			} } ) );
		}
	}

	// Watching the scroll is cheap only when a video floats; checked on each frame of scrolling.
	addEventListener( 'scroll', () => {
		players.forEach( ( p ) => p.kind === 'video' && p.media && ! p.media.paused && p.floatCheck() );
	}, { passive: true } );

	customElements.define( 'taselo-player', TaseloPlayer );
	// The class itself, for scripts; with the readers of .vtt files and chapter lines, which other code uses.
	TaseloPlayer.parseVTT = parseVTT;
	TaseloPlayer.parseChapterLines = parseChapterLines;

	/**
	 * A player put in a box by other code: TaseloPlayer.mount( box, { src, poster, subtitles, kind, autoplay, title } ).
	 * Inside a .tsl-player, whose .taselo gives the media, as the players of the other Taselo plugins do.
	 */
	TaseloPlayer.mount = function ( box, o = {} ) {
		// The other Taselo plugins' own player stays where it does more than play: a 360° video, drawn by them.
		const round = box.classList.contains( 'tsl-lightbox__video' ) || !! ( box.closest( '.tsl-gal__fig' ) && box.closest( '.tsl-gal__fig' ).querySelector( '[data-round="1"]' ) );
		if ( round && others.mount ) {
			return others.mount( box, o );
		}
		const wrap = document.createElement( 'div' );
		wrap.className = 'tsl-player tsl-player--taselo';
		const el = document.createElement( 'taselo-player' );
		[ 'layout', 'accent', 'theme', 'title', 'artist' ].forEach( ( name ) => o[ name ] && el.setAttribute( name, o[ name ] ) );
		el.setAttribute( 'mini', 'off' );
		const tag = document.createElement( o.kind === 'audio' ? 'audio' : 'video' );
		tag.setAttribute( 'src', o.src || '' );
		if ( o.poster ) {
			tag.setAttribute( 'poster', o.poster );
		}
		if ( o.subtitles ) {
			const track = Object.assign( document.createElement( 'track' ), { kind: 'subtitles', src: o.subtitles, srclang: document.documentElement.lang || 'en', label: t( 'Subtitles' ) } );
			track.setAttribute( 'default', '' );
			tag.append( track );
		}
		el.append( tag );
		wrap.append( el );
		wrap.taselo = {
			player: el,
			get media() {
				return el.media;
			},
			play: () => el.play(),
			pause: () => el.pause(),
			toggle: () => el.toggle(),
		};
		box.replaceChildren( wrap );
		el.ready.then( () => {
			el.focus( { preventScroll: true } );
			if ( o.autoplay ) {
				el.play();
			}
		} );
		return el;
	};

	/*
	 * window.TaseloPlayer is shared with the other Taselo plugins, whose players put their own functions on it
	 * (mount, enhance, mountRemote). What they put there is kept, on this same class. When the site wants
	 * Taselo Player in their place (TaseloPlayerConfig.others), what this player does itself stays its own.
	 */
	const others = {};
	const take = ( value ) => {
		if ( value && value !== TaseloPlayer && ( typeof value === 'object' || typeof value === 'function' ) ) {
			Object.keys( value ).forEach( ( key ) => {
				if ( config.others && key in TaseloPlayer ) {
					others[ key ] = value[ key ];
				} else {
					TaseloPlayer[ key ] = value[ key ];
				}
			} );
		}
	};
	take( window.TaseloPlayer );
	Object.defineProperty( window, 'TaseloPlayer', { configurable: true, get: () => TaseloPlayer, set: take } );
}() );
