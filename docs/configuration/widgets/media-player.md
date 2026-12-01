# Media Player Widget

Shows what a `media_player` entity is playing, with album art, the title and artist, a progress bar and playback controls. You choose which controls appear.

**Default size:** 4×2

```yaml
type: media_player
entity: media_player.living_room
title: Living Room
```

## Properties

| Key | Type | Default | Description |
|-----|------|---------|-------------|
| `controls` | list | `[power, previous, play_pause, next]` | Buttons to show, in order. See [Controls](#controls). |
| `seek_step` | number | `15` | Seconds that `rewind` and `fast_forward` jump. |
| `artwork` | boolean | `true` | Show the album art. `false` keeps the regular widget background. |
| `progress` | boolean | `true` | Show the progress bar along the bottom edge. It appears only when the item has a known length. |

The [common properties](index.md#common-properties) also apply. `title` is the player's name in the top-left corner (the entity's friendly name by default). `subtitle` replaces the artist line under the track title.

## Controls

| Name | Button | Needs |
|------|--------|-------|
| `power` | Turn on / off (highlighted while on) | turn on or turn off support |
| `previous` | Previous track | previous track support |
| `rewind` | Jump back `seek_step` seconds | seek support and a known length |
| `play_pause` | Play / pause (stop for streams that can't pause) | play or pause support |
| `stop` | Stop | stop support |
| `fast_forward` | Jump ahead `seek_step` seconds | seek support and a known length |
| `next` | Next track | next track support |
| `volume_down` | Volume down | volume support |
| `volume_up` | Volume up | volume support |
| `mute` | Mute / unmute (highlighted while muted) | mute support |
| `shuffle` | Shuffle on / off (highlighted while on) | shuffle support |
| `repeat` | Repeat off → all → one (highlighted while on) | repeat support |

- Buttons the player doesn't support are hidden, so the same list works for speakers and TVs.
- While the player is off, only `power` is shown.
- If the tile is too narrow for every button, `play_pause`, `next`, `previous` and `power` are kept first (in your order), and the rest are dropped.
- Unknown names are reported in [Issues](../issues.md).
- A `restriction` on the widget applies to every button.

## Layout

- **Artwork:** while something is playing or paused, the album art fills the tile, darkened at the top and bottom so the text stays readable. On tiles at least twice as wide as they are high (e.g. the default 4×2), the art sits square on the right over a blurred copy, so it isn't cropped. Players that report no art (many TV apps) keep the regular background.
- **Badge:** the app or source name (e.g. "YouTube", "Spotify") is shown top-right while playing. `state_badge` overrides it.
- **Nothing playing:** the main line shows the state ("Off", "Idle", …).
- **One row (`height: 1`):** a thumbnail on the left, the title and artist beside it, and controls on the right. A 2×1 tile has no room for controls; each extra cell of width fits about two buttons.
- **1×1:** the art (or icon) with the first available control (usually `play_pause`) in the middle, and the title.

## Default Behavior

- **Tap**: opens the full player ([more-info dialog](../more-info.md#media-players))
- **Hold**: opens the full player
- **Control buttons**: run their command, after any `restriction` unlock

## Styling

| CSS variable | Used for |
|---|---|
| `--media-player-widget-background` | Background without artwork |
| `--media-player-widget-background-on` | Background without artwork, while playing |
| `--media-player-progress-color` | Progress bar fill (default white) |

## Examples

**Speaker with volume buttons:**

```yaml
type: media_player
entity: media_player.kitchen_speaker
controls: [previous, play_pause, next, volume_down, volume_up]
```

**TV with power and 30-second skips:**

```yaml
type: media_player
entity: media_player.living_room_appletv
title: Apple TV
controls: [power, rewind, play_pause, fast_forward]
seek_step: 30
```

**One-row player bar:**

```yaml
type: media_player
entity: media_player.everywhere
grid: { width: 6, height: 1 }
controls: [previous, play_pause, next, shuffle]
```
