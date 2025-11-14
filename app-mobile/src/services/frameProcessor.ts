import { Frame } from 'react-native-vision-camera';
import { QualityResult } from './imageQuality';

/**
 * Analyzes a camera frame for brightness
 * This is a simplified version that estimates brightness based on frame data
 */
export function analyzeFrameBrightness(frame: Frame): number {
  'worklet';

  // In a real implementation, you would analyze the pixel data
  // For now, we'll return a default value since pixel analysis requires native code
  // This is a placeholder that will be enhanced with actual frame analysis
  return 50;
}

/**
 * Determines quality based on simple heuristics
 * This will be called from the frame processor
 */
export function determineQuality(brightness: number, hasTorch: boolean): QualityResult {
  'worklet';

  let status: 'poor' | 'fair' | 'good' = 'good';
  let message = 'Frame complete — Ready to capture';
  let color = '#4CAF50';

  if (brightness < 30) {
    status = 'poor';
    message = 'Too dark — Turn on torch';
    color = '#F44336';
  } else if (brightness < 40) {
    status = 'fair';
    message = 'Low light — Consider using torch';
    color = '#FF9800';
  } else if (brightness > 85) {
    status = 'poor';
    message = 'Too bright — Reduce lighting';
    color = '#F44336';
  }

  return {
    metrics: {
      blur: 80,
      brightness,
      glare: brightness > 85 ? 50 : 0,
      coverage: 85,
    },
    status,
    message,
    color,
  };
}
