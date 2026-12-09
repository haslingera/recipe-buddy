package expo.modules.fieldtouch

import android.content.Context
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.ViewGroup
import android.widget.EditText
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView
import kotlin.math.abs

/**
 * Wraps a text field so a drag that starts on it scrolls the page.
 *
 * React Native's EditText asks its parents not to take the touch as soon as a finger lands on it, and only lets go on
 * the first movement if it can't scroll at all. A field whose text is a little wider than itself, or a pixel taller
 * (rounding), never lets go, so a drag starting on it never scrolled the page. Here a drag that is mostly up or down
 * goes to the page, unless the field itself still has text to scroll that way (a field that shows at most a few lines).
 */
class FieldTouchView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val slop = ViewConfiguration.get(context).scaledTouchSlop
  private var downX = 0f
  private var downY = 0f
  private var decided = false

  // React Native places the field (Yoga). ExpoView is a LinearLayout, which would otherwise lay the field out again
  // itself whenever its text changes, at the width of its text
  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    setMeasuredDimension(MeasureSpec.getSize(widthMeasureSpec), MeasureSpec.getSize(heightMeasureSpec))
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) = Unit

  override fun dispatchTouchEvent(event: MotionEvent): Boolean {
    when (event.actionMasked) {
      MotionEvent.ACTION_DOWN -> {
        downX = event.x
        downY = event.y
        decided = false
      }
      MotionEvent.ACTION_MOVE -> if (!decided) {
        val dx = event.x - downX
        val dy = event.y - downY
        if (abs(dy) > slop && abs(dy) > abs(dx)) {
          // Dragging down shows what is above: the field would scroll its text up
          val fieldScrolls = field(this)?.canScrollVertically(if (dy > 0) -1 else 1) == true
          if (!fieldScrolls) {
            decided = true
            parent?.requestDisallowInterceptTouchEvent(false)
          }
        } else if (abs(dx) > slop && abs(dx) > abs(dy)) {
          // Sideways: the field's own (moving the cursor, its text sideways)
          decided = true
        }
      }
    }
    return super.dispatchTouchEvent(event)
  }

  private fun field(view: View): EditText? {
    if (view is EditText) return view
    if (view is ViewGroup) {
      for (index in 0 until view.childCount) {
        field(view.getChildAt(index))?.let { return it }
      }
    }
    return null
  }
}
