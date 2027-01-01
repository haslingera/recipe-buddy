# Android

The owner uses the Android app every day. The web build is what Claude sees most easily, but a web check alone is
never enough: anything that touches the keyboard, gestures, scrolling, text layout, Reanimated, notifications or a
native library is tried on Android before the change is handed over: the owner tries it on the phone, from the
"check on Android" list in the pull request. There are no automated Android tests (the crash tour was dropped).

## Pitfalls the web doesn't show

- **No views inside `Text`.** A `View` nested in a `Text` crashed cooking mode on Android. Inline pieces of a line are
  `Text` too.
- **Content inside a room or card of height 0 measures 0.** iOS and Android fit a child into its parent's own height, so
  what is measured to learn how far a room has to open came back as 0 while a browser gave
  the full height. Rows then popped in half a second late. What is measured lies free of the closed parent
  (`position: 'absolute'` in `Presence`) or the parent has no height until it is known.
- **A measured height changes by a pixel while things move.** iOS and Android round a view's top and bottom edge to the
  screen's pixels, so `onLayout` gives a height a pixel more or less depending on where the view is. Taken as a new
  height on each frame, it started a step's line of ingredients over and over, which then crept open for more than a
  second, its letters cut in half. An animation that depends on a measured height ignores changes under 1
  (`measureFooter` in `TextField`).
- **`elevation` needs a background on the same view.** Without one Android draws the shadow inside the view too, as a
  grey frame over a white card. The view with the `elevation` is the one with the background.
- **Nothing with an `elevation` fades.** Android draws the shadow under the whole view, and a parent's opacity goes to
  each layer by itself, so while a card is half transparent its shadow shows through it as a grey frame. A card that
  fades has a `boxShadow` instead, which is only drawn around it (`shadowAround` in the theme).
  Where the `elevation` also keeps it above its neighbours (a toast over the tab bar) it stays, with a shadow that can't
  be seen: `fadingShadow`, which `Toast`, `Sheet` and `SuggestionCard` have.
- **`elevation` ignores the theme's shadow.** Android draws its shadow by its own rules, without the opacity, blur and
  offset we set, so a shadow tuned on the web hardly changes on the phone. A soft shadow that has to look the same has a
  `boxShadow` there (`shadowAround` in the theme).
- **Alarms aren't exact by themselves.** Without the "Alarms & reminders" permission a timer's notification comes
  minutes late with the screen off. See Timers in `docs/features/cooking-mode.md`.
- **Hermes and regular expressions.** Lookbehind (`(?<=…)`, `(?<!…)`) and named groups (`(?<name>…)`) aren't safe on
  Hermes. Use plain groups and check the text before or after by hand.
- **Centering a horizontal `ScrollView`.** Content with `flexGrow: 1` and `justifyContent: 'center'` doesn't scroll on
  Android. Center it with a `minWidth` of the measured row instead.
- **A field that arrives takes the focus once its room is open.** Android scrolls a focused field above the keyboard
  only once, as it takes the focus; a field in a `Presence` row that is still opening was focused behind the keyboard
  (which looked as if "Add ingredient" did nothing). So a `TextField` inside an arriving row waits for its room
  (`useArrival`) before it takes the focus, and on iOS and Android a focused `TextField` glides the page to keep itself
  above the keyboard once its room is open, once the keyboard is up, and as its text grows by a line (`usePageScroll`). Focus a new field through its
  ref or `autoFocus`, never around the kit.
- **The keyboard during a move.** The keyboard coming up lays out what sits above it on every frame, so a sheet whose
  field takes the focus as it opens is laid out again and again while it moves. In a `Sheet` a field with `autoFocus` therefore waits until
  the sheet is in (`useArrival`); never focus one around that.
- **A drag that starts on a text field.** React Native's field asks the page not to take a touch as soon as a finger
  lands on it and lets go only if it can't scroll at all, so a field whose text was a little wider than itself kept the
  drag and the page didn't scroll. `TextField` wraps its input in `FieldTouch` (`modules/field-touch`, a local native
  module, Android only), which hands a mostly vertical drag to the page unless the field still has text to scroll that
  way. The wrapper measures and lays out nothing itself: as a `LinearLayout` (`ExpoView`) it squeezed the field to the
  width of its text.
- **Button labels get cut.** Android measures text a little narrower, so a label can lose its last word ("Add
  ingredient" shows "Add"). A button's label is one line (`numberOfLines={1}`) and must fit; check every new label on
  Android, in German too.
- **Nothing outside its parent.** Android leaves what sticks out of its parent view out of the accessibility tree: it
  is drawn, but TalkBack and UI tests can't find it. The tab bar's layer therefore reaches up to the window's top
  so the add button, the timer chips and the toast above the bar are inside it.

- **Backspace on an empty field.** Some Android keyboards don't send a key event for Backspace when the field is
  already empty, so `ListLine`'s `onBackspaceEmpty` (go to the line above, remove a cleared line) may never come. A row
  can always be removed by swiping it, through the cross on hover, or with the accessibility action "Remove".
- **Swiping inside a scrolling page.** `SwipeAway` claims a drag only once it is clearly sideways (8px, and 1.5 times
  more sideways than up or down) and then doesn't hand it back, so a slightly slanted scroll never removes a row. Check
  on the phone that scrolling the list still works when the finger starts on a row.

## Known open Android bugs

Seen in the emulator; whoever picks one up removes it here in the same pull request:

- None known right now.
