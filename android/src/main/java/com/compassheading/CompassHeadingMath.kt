package com.compassheading

import android.hardware.SensorManager
import android.view.Surface
import kotlin.math.atan2

internal object CompassHeadingMath {
  /**
   * Heading uncertainty in degrees. Prefers the rotation vector's own estimate
   * (values[4], radians; -1 when unavailable), else maps the sensor's coarse
   * calibration status to an approximate value.
   */
  fun accuracyDegrees(status: Int, estimateRadians: Float? = null): Double {
    if (estimateRadians != null && estimateRadians >= 0f && estimateRadians.isFinite()) {
      return Math.toDegrees(estimateRadians.toDouble())
    }
    return when (status) {
      SensorManager.SENSOR_STATUS_ACCURACY_HIGH -> 15.0
      SensorManager.SENSOR_STATUS_ACCURACY_MEDIUM -> 30.0
      SensorManager.SENSOR_STATUS_ACCURACY_LOW -> 45.0
      else -> 180.0 // unreliable / unknown
    }
  }

  fun heading(matrix: FloatArray, displayRotation: Int, declination: Double): Double? {
    // Project the screen's top edge onto east/north before calculating azimuth.
    // Adding a display angle to an existing azimuth is only correct for a flat device.
    val axis = when (displayRotation) {
      Surface.ROTATION_90, Surface.ROTATION_270 -> 0
      else -> 1
    }
    val sign = when (displayRotation) {
      Surface.ROTATION_180, Surface.ROTATION_270 -> -1
      else -> 1
    }
    val east = matrix[axis].toDouble() * sign
    val north = matrix[axis + 3].toDouble() * sign
    // A vertical screen edge has no horizontal heading.
    if (east * east + north * north < 1e-6) return null

    val heading = Math.toDegrees(atan2(east, north)) + declination
    return ((heading % 360) + 360) % 360
  }
}
