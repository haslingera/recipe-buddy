#!/usr/bin/env bash
# Installs the APK on the running emulator and runs every flow in this folder (not the _shared ones), each once: a flow
# that fails is not tried again, as that would double the Actions minutes of every failure. Screenshots and videos go to
# the results folder, one folder per flow. Usage: run.sh <apk> <results folder>
set -u
apk=$1
results=$(mkdir -p "$2" && cd "$2" && pwd)
flows=$(cd "$(dirname "$0")" && pwd)

# A copy from an earlier run can be in the kept emulator, signed with another run's key: it would refuse the update
adb uninstall com.ahaslinger.recipebuddy > /dev/null 2>&1 || true
adb install -r "$apk" || exit 1
# The emulator's own apps can hang right after it starts from its snapshot ("Pixel Launcher isn't responding"), and the
# dialog covers the app: wait until it has started, hide such dialogs and close any that is already up
adb wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 1; done'
adb shell settings put global hide_error_dialogs 1 || true
settle() {
  adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS > /dev/null 2>&1 || true
  adb shell input keyevent KEYCODE_HOME || true
}
sleep 10
settle
failed=()
for flow in "$flows"/[!_]*.yaml; do
  name=$(basename "$flow" .yaml)
  passed=false
  out="$results/$name"
  mkdir -p "$out"
  echo "::group::$name"
  # Screenshots and recordings are written to the working folder
  settle
  adb logcat -c || true
  if (cd "$out" && maestro test --test-output-dir "$out" "$flow"); then passed=true; fi
  # What the app logged (warnings and errors from JavaScript, crashes)
  adb logcat -d -s ReactNativeJS:V AndroidRuntime:E > "$out/logcat.txt" 2>&1 || true
  # A crash fails the flow even when the screen it ended on looked fine: a native crash, or a JavaScript error nothing
  # caught (which ends the app in a release build)
  if grep -q -E "FATAL EXCEPTION|JavascriptException" "$out/logcat.txt"; then
    echo "::error::$name: the app crashed"
    grep -A20 -E "FATAL EXCEPTION|JavascriptException" "$out/logcat.txt" | head -60
    passed=false
  fi
  if ! $passed; then
    # In the job's log too, as its artifacts may not be at hand: what the app logged, and the texts on the screen
    echo "--- $name: the app's log (last 60 lines)"
    tail -60 "$out/logcat.txt"
    echo "--- $name: texts on the screen"
    maestro hierarchy 2>/dev/null | grep -oE '"(text|accessibilityText|hintText)" *: *"[^"]+"' | sort -u | head -60 || true
    # The screen as a PNG in base64 between these markers, to read it back from the log
    echo "--- $name: screenshot (base64 PNG)"
    adb exec-out screencap -p | base64 -w0 || true
    echo
    echo "--- $name: end of screenshot"
    # And the flow's own screenshots, to see where it went wrong
    # (Maestro names its folders after the flow, spaces and all)
    while IFS= read -r shot; do
      echo "--- $name: screenshot $(basename "$shot" | tr ' ' '_') (base64 PNG)"
      base64 -w0 "$shot"
      echo
      echo "--- $name: end of screenshot"
    done < <(find "$out" -name '*.png' | sort)
    echo "--- $name: the app's process"
    adb shell pidof com.ahaslinger.recipebuddy || echo "not running"
  fi
  if $passed; then
    # Screenshots a flow names look-… are for a person to look at even when it passes: in the log too
    while IFS= read -r shot; do
      echo "--- $name: screenshot $(basename "$shot") (base64 PNG)"
      base64 -w0 "$shot"
      echo
      echo "--- $name: end of screenshot"
    done < <(find "$out" -name 'look-*.png' | sort)
  fi
  echo "::endgroup::"
  $passed || failed+=("$name")
done

if [ ${#failed[@]} -gt 0 ]; then
  echo "::error::Android flows failed: ${failed[*]}"
  exit 1
fi
echo "All Android flows passed."
