# Taselo Player

A video and audio player for any website. One tag, `<taselo-player>`, for videos, songs, podcasts and playlists, with chapters, subtitles, a transcript that follows the voice, a waveform, and a video that waits in a corner while the visitor scrolls.

- **No dependencies.** One script and one stylesheet, about 20 KB gzipped together.
- **Nothing from other sites** until the visitor asks: YouTube and Vimeo load only when they press play.
- **Works without JavaScript:** the `<video>`, `<audio>` or list of links you put inside still play as they are.
- **Everything can be changed with a script:** methods, events, attributes that change live, CSS parts.
- **For everyone:** every button by keyboard and named for screen readers; less movement for who asks the device for it.
- **MIT licence.** Free, also for commercial sites.

[Live demo and guide](https://taselo.com/player) · For WordPress there is also a plugin, with a panel to make players without code.

## Start

From a CDN, with nothing to install:

```html
<script src="https://cdn.jsdelivr.net/npm/taselo-player@0/taselo-player.min.js" defer></script>

<taselo-player src="film.mp4" poster="film.jpg" title="Our shop"></taselo-player>
```

The stylesheet is found by itself, next to the script.

With npm:

```sh
npm install taselo-player
```

```js
import 'taselo-player';
// With a bundler the script cannot see where its stylesheet is: say it, before the import runs.
window.TaseloPlayerConfig = { css: '/assets/taselo-player.css' }; // copy node_modules/taselo-player/taselo-player.css there
```

## What it plays

```html
<!-- A file, or a YouTube / Vimeo address -->
<taselo-player src="https://www.youtube.com/watch?v=…" title="The tour"></taselo-player>

<!-- Your own <video> or <audio>, with sources and subtitles: it still works without JavaScript -->
<taselo-player chapters="0:00 Intro; 1:20 The workshop; 4:05 The shop">
  <video poster="film.jpg">
    <source src="film.webm" type="video/webm">
    <source src="film.mp4" type="video/mp4">
    <track kind="subtitles" src="film.en.vtt" srclang="en" label="English">
    <track kind="subtitles" src="film.it.vtt" srclang="it" label="Italiano">
  </video>
</taselo-player>

<!-- A playlist: audio and video can be mixed -->
<taselo-player layout="card">
  <ol>
    <li data-src="one.mp3" data-title="Morning" data-artist="The band" data-cover="one.jpg">Morning</li>
    <li data-src="two.mp3" data-title="Evening" data-artist="The band" data-duration="3:12">Evening</li>
  </ol>
</taselo-player>
```

## Attributes

All optional except a source. Every attribute can change at any time, and the player follows.

| Attribute | |
|---|---|
| `src` | a file, or a YouTube / Vimeo address |
| `kind` | `video` or `audio`; guessed from the file name |
| `layout` | video: `classic`, `minimal` · audio: `card`, `wave`, `compact`, `bar` |
| `title`, `artist`, `album`, `poster` | `poster` is the cover for audio |
| `chapters` | a `.vtt` file, or lines like `0:00 Intro` separated by new lines or `;` |
| `thumbnails` | a `.vtt` file of pictures for the time line (`sprite.jpg#xywh=x,y,w,h` allowed) |
| `peaks` | a waveform as a JSON list of numbers 0–1; else it is measured from the file |
| `start`, `end` | play only a part: seconds or `1:23` |
| `accent` | the colour of the player, any CSS colour |
| `theme` | `dark`, `light` or `auto` |
| `hide` | buttons left out: `prev next speed captions chapters transcript download volume mute pip fullscreen time big-play list cover title` |
| `resume="off"` | do not continue where the visitor stopped |
| `mini="off"` | a playing video does not float in a corner when scrolled away |
| `download`, `loop`, `muted` | |
| `autoplay` | starts without sound when it comes into view (browsers allow nothing else) |
| `together` | does not pause the other players when it starts |

## With a script

```js
const player = document.querySelector( 'taselo-player' );
await player.ready;

player.play();
player.pause();
player.toggle();
player.seekTo( 90 );
player.next();
player.previous();
player.select( 2 );
player.fullscreen();

player.currentTime;   // also to set
player.volume = 0.5;
player.muted = true;
player.playbackRate = 1.5;
player.captions = 'it';   // a language, or null for none
player.items = [ { src: 'new.mp3', title: 'A new list' } ];

player.duration; player.paused; player.index; player.item; player.chapter; player.media;
```

A new player from code:

```js
const player = TaseloPlayer.create( { src: 'song.mp3', title: 'Morning', layout: 'wave', accent: '#c2410c' } );
document.querySelector( '#music' ).append( player );

TaseloPlayer.mount( document.querySelector( '#box' ), { src: 'film.mp4', poster: 'film.jpg', autoplay: true } );
TaseloPlayer.all();   // the players of the page
```

### Events

On the element; they also reach `document`. `event.detail` has `index`, `item`, `time`, `duration`, `chapter`.

`taselo-player:ready` · `play` · `pause` · `ended` · `time` · `item` · `chapter` · `volume` · `rate` · `captions` · `mini` · `error`

```js
document.addEventListener( 'taselo-player:ended', ( e ) => {
  console.log( 'Finished:', e.detail.item.title );
} );
```

### Before the script

```html
<script>
  window.TaseloPlayerConfig = {
    defaults: { layout: 'card', accent: '#0f766e' },   // every player, unless it says otherwise
    words: { Play: 'Riproduci', Pause: 'Pausa' },       // the player's words in your language
    icons: { play: '<path d="…" fill="currentColor"/>' }, // your icons, inside a 24×24 viewBox
  };
</script>
<script src="https://cdn.jsdelivr.net/npm/taselo-player@0/taselo-player.min.js" defer></script>
```

## Its look

Colours are CSS variables on the element, and every piece can be styled with `::part()`.

```css
taselo-player {
  --tp-accent: #0f766e;
  --tp-radius: 4px;
}
taselo-player::part(controls) { backdrop-filter: blur(8px); }
taselo-player::part(speed) { display: none; }
```

Parts: `player`, `frame`, `stage`, `media`, `poster`, `caption`, `big-play`, `head`, `controls`, `tools`, `button`, `progress`, `wave`, `time`, `extras`, `volume`, `info`, `cover`, `title`, `artist`, `panel`, `list`, `item`, `note`. Each button also has its own name: `play`, `prev`, `next`, `speed`, `captions`, `chapters`, `transcript`, `download`, `mute`, `pip`, `fullscreen`.

## Keyboard

When the player has focus: Space or K play and pause, J and L 10 seconds, ← and → 5 seconds, ↑ and ↓ volume, M mute, F full screen, C subtitles, `<` and `>` speed, 0–9 jump to 0–90 %, N and P next and previous in a playlist.

## Browsers

Current Chrome, Edge, Firefox and Safari, on computers and phones (it uses custom elements and the shadow DOM).

## Licence

MIT © Taselo
