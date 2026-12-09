package expo.modules.fieldtouch

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class FieldTouchModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("FieldTouch")
    View(FieldTouchView::class) {}
  }
}
