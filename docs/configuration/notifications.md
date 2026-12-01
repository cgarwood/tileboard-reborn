# Notifications

Home Assistant can show notifications on your dashboards: a banner across the top of the screen for everyday messages, or a large card that stays until someone dismisses it for urgent ones. Notifications also show over the screensaver. They can have buttons, and they can be [spoken](#spoken-notifications) on a tablet with a [Sendspin](sendspin.md) player.

## Sending a Notification

Fire a `tileboard` event with `command: notify` from an automation or script:

```yaml
actions:
  - event: tileboard
    event_data:
      command: notify
      title: Laundry
      message: The washer is done
      icon: mdi-washing-machine
```

| Key        | Description                                                                                                            |
| ---------- | ---------------------------------------------------------------------------------------------------------------------- |
| `message`  | The notification text. Line breaks are kept. (`message` or `title` is required.)                                       |
| `title`    | Bold heading above the message.                                                                                        |
| `level`    | `info` (default), `warning` or `critical`. See below.                                                                  |
| `icon`     | MDI icon, e.g. `mdi-garage-open`. Defaults to an icon for the level.                                                   |
| `duration` | Seconds the banner stays on screen (`info` and `warning` only). Defaults to the `notifications.duration` setting.      |
| `expire`   | Removes it from the [history](#history) (and the screen, if it's still showing) after this long: seconds, or `HH:MM:SS`. Defaults to the `notifications.expire` setting, or never. |
| `target`   | Which dashboards show it: one name or a list. Leave it out to show it on every dashboard. See [Targeting](#targeting). |
| `announce` | `true` or `only` pairs it with a Sendspin announcement. See [Spoken Notifications](#spoken-notifications).          |
| `data`     | Buttons and other options, in the Home Assistant Companion app's format. See [Actionable Notifications](#actionable-notifications). |

This is a built-in command: you don't need to add it to your [`events`](events.md) list. You can try it from **Developer Tools → Events** with `tileboard` as the event type.

## Levels

- **`info`** and **`warning`** slide in as a banner at the top of the screen (blue or orange). A bar along the bottom edge shows how long it will stay. Tap it to dismiss it early. If several arrive together, they're shown one after another.
- **`critical`** covers the screen with a large red card that stays until someone taps **Dismiss**. Use it for things that need attention now, like a smoke alarm or a water leak. If more than one is waiting, the card says how many more there are.

Both appear over the screensaver without stopping it.

## Targeting

`target` sends a notification to specific dashboards. Each name can be:

- the name of the config on the TileBoard server (the `<name>` in `?config=<name>`),
- the config's top-level `id`, or
- the device's TileBoard ID, shown in **Device Info** (top bar menu ⋮).

```yaml
- event: tileboard
  event_data:
    command: notify
    message: Bedtime in 15 minutes
    target: [kids_room, playroom]
```

## Spoken Notifications

On a tablet with a [Sendspin](sendspin.md) player, a notification can go with a Music Assistant announcement (a chime, text-to-speech, or both). Music Assistant doesn't pass the announcement's text to the player, so send the text as a notification with `announce` just before playing the announcement:

```yaml
sequence:
  - event: tileboard
    event_data:
      command: notify
      title: Doorbell
      message: Someone is at the front door
      announce: true
      target: kitchen
  - action: music_assistant.play_announcement
    target:
      entity_id: media_player.tileboard_kitchen
    data:
      message: Someone is at the front door
      tts_entity_id: tts.home_assistant_cloud
```

The notification appears as usual. When the announcement starts playing on the tablet, a speaker icon pulses on the banner or critical card, and a banner's countdown waits until the announcement ends. The history marks it with a bullhorn. Levels, buttons and tags work the same as for any other notification.

`announce` can be:

- `true`: the notification shows right away on the dashboards it targets, and is paired with the next announcement that plays on each of them.
- `only`: the notification shows only on tablets where an announcement starts within the next minute, when it starts. Leave out `target` and every dashboard receives it, but only the tablets you played the announcement on show it. Dashboards without `sendspin` ignore it.

Notifications are paired with announcements in the order they arrive, so send each notification just before its announcement. Announcements with no notification show nothing; the now-playing bar stays hidden while they play.

The Android Companion app's text-to-speech format works too: `message: TTS` with the text in `data.tts_text` shows that text, as if it were sent with `announce: true`.

## Actionable Notifications

Notifications can have buttons. They use the same syntax as the [Home Assistant Companion app's actionable notifications](https://companion.home-assistant.io/docs/notifications/actionable-notifications): put the `data:` block you would send to `notify.mobile_app_<phone>` inside the event data, unchanged.

When someone presses a button, TileBoard fires the same `mobile_app_notification_action` event the Companion app does. Automations and blueprints that wait for an answer from a phone work with an answer from a tablet too.

```yaml
automation:
  - alias: Doorbell asks to unlock
    triggers:
      - trigger: state
        entity_id: binary_sensor.doorbell
        to: 'on'
    actions:
      - variables:
          unlock: "{{ 'UNLOCK_' ~ context.id }}"
          ignore: "{{ 'IGNORE_' ~ context.id }}"
      - event: tileboard
        event_data:
          command: notify
          title: Doorbell
          message: Someone is at the front door
          target: kitchen
          data:
            tag: doorbell
            actions:
              - action: '{{ unlock }}'
                title: Unlock
                destructive: true
                authenticationRequired: true
              - action: '{{ ignore }}'
                title: Ignore
              - action: URI
                title: Camera
                uri: entityId:camera.front_door
      - wait_for_trigger:
          - trigger: event
            event_type: mobile_app_notification_action
            event_data:
              action: '{{ unlock }}'
          - trigger: event
            event_type: mobile_app_notification_action
            event_data:
              action: '{{ ignore }}'
        timeout: '00:02:00'
        continue_on_timeout: false
      - if: '{{ wait.trigger.event.data.action == unlock }}'
        then:
          - action: lock.unlock
            target:
              entity_id: lock.front_door
```

To ask a phone and a tablet at the same time, send the same `data:` block to both. The first answer wins.

### Actions

Each entry in `data.actions`:

| Key                      | Description |
| ------------------------ | ----------- |
| `action`                 | ID sent back as the event's `action` (required). `URI` makes a link button that opens `uri` and sends no event. |
| `title`                  | Button label. Defaults to the `action`. |
| `uri`                    | What to open: `entityId:<entity>` shows its more-info dialog, `/<page id>` goes to a TileBoard page, and `https://…` opens the address. Home Assistant paths like `/lovelace/…` don't work here. |
| `behavior: textInput`    | Asks for text first, and sends it as the event's `reply_text`. `textInputButtonTitle` and `textInputPlaceholder` set the send button's label and the field's placeholder. |
| `destructive`            | `true` shows a red button. |
| `authenticationRequired` | `true` asks for a confirmation first, or for the PIN of the restriction set in [`notifications.restriction`](#settings). |

Use unique action IDs, such as `UNLOCK_{{ context.id }}` above. Otherwise an answer could be taken for one to a different notification.

### Other `data` Options

| Key                             | Description |
| ------------------------------- | ----------- |
| `tag`                           | A new notification with the same tag replaces the old one. Send `message: clear_notification` with the tag to remove it. |
| `clickAction` (or `url`)        | What tapping the notification itself opens, in the same forms as `uri`. |
| `notification_icon`             | Icon, as `mdi:door` or `mdi-door`. The top-level `icon` takes precedence. |
| `timeout`                       | Seconds the banner stays on screen. The top-level `duration` takes precedence. |
| `sticky` / `persistent`         | `true` keeps the banner up until someone taps it or presses a button. |
| `push: {interruption-level: …}` | `critical` shows the critical card, and `time-sensitive` a warning banner. The top-level `level` takes precedence. |
| `tts_text`                      | With `message: TTS`, the text to show. See [Spoken Notifications](#spoken-notifications). |

Other Companion app options (`group`, `channel`, `importance`, `ttl`, `priority`, `image`, `color`, …) are accepted and ignored.

```yaml
# Removes the doorbell notification from every dashboard
- event: tileboard
  event_data:
    command: notify
    message: clear_notification
    data:
      tag: doorbell
```

### Answering

- Buttons appear on the banner, on the critical card and in the [history](#history) list. The banner doesn't time out while someone is typing a reply. After the banner is gone, the notification can still be answered from the history list.
- Once a button is pressed, the notification closes on every dashboard showing it, and the history list shows the answer. An answer from a phone that got the same notification (a `mobile_app_notification_action` event with a matching action ID) closes it on the dashboards too.
- The event has the same fields as the Companion app's: `action`, `reply_text` (for text replies), `message`, `title`, `tag` and `action_1_key`/`action_1_title`/`action_1_uri`, and so on. It also has `source: tileboard`, `sourceDeviceID` (the TileBoard ID from **Device Info**) and `sourceDeviceName` (the config's `id`, or its server config name).
- If the event can't be sent (for example, while disconnected), the problem is listed under Issues and the notification can be answered again from the history list.

## History

A bell appears in the top bar once a notification has arrived, with a count of unread ones. Tap it, or choose **Notifications** in the top bar's menu, to see the last 50 notifications. New ones are marked with a dot and count as read once you close the list. A notification also counts as read when you tap its banner or dismiss its critical card. **Clear** empties the list.

History is kept on the tablet, so it survives reloads and config changes.

Notifications sent with `expire` remove themselves once that time has passed. This is checked once a minute. It's useful for messages that only matter for a while, like a morning briefing:

```yaml
- event: tileboard
  event_data:
    command: notify
    title: Good morning
    message: "{{ briefing }}"
    announce: true
    expire: "02:00:00" # gone from the history two hours later
```

## Settings

```yaml
notifications:
  duration: 15 # seconds a banner stays up (default 10)
  expire: "24:00:00" # default expire for every notification (default: never)
  restriction: door_pin # asked for by authenticationRequired actions (default: a confirmation)

layout:
  header:
    notifications: false # hide the bell (the menu item still works)
```

Set `notifications: false` to ignore notifications on a dashboard.

`restriction` names one of your [restrictions](restrictions.md). Its PIN or confirmation, `conditions` and `unlock_time` apply to actions marked `authenticationRequired: true`. Without it, those actions ask for a simple confirmation.

## Notes

- Home Assistant only sends custom events like `tileboard` to administrator accounts, so the dashboard has to be logged in as an administrator to receive notifications and send answers.
- Notifications sent while the dashboard is disconnected from Home Assistant are missed.
- To also speak a message, see [Spoken Notifications](#spoken-notifications).
