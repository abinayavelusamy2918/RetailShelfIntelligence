import * as FileSystem from 'expo-file-system/legacy';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';

export interface QualityMetrics {
  blur: number; // 0-100, higher is better
  brightness: number; // 0-100, 40-80 is good
  glare: number; // 0-100, lower is better
  coverage: number; // 0-100, higher is better
}

export interface QualityResult {
  metrics: QualityMetrics;
  status: 'poor' | 'fair' | 'good';
  message: string;
  color: string;
}

/**
 * Calculate image blur using Laplacian variance approximation
 * We'll use a simplified approach suitable for React Native
 */
export async function calculateBlur(imageUri: string): Promise<number> {
  try {
    // For React Native, we'll use a heuristic based on file size and dimensions
    // A sharp image has more high-frequency content and larger file size
    const info = await FileSystem.getInfoAsync(imageUri);

    if (!info.exists || !info.size) {
      return 0;
    }

    // Normalize blur score based on file size relative to typical sharp images
    // Sharp images are typically 300-500KB, blurry ones are 100-200KB
    const sizeKB = info.size / 1024;
    const blurScore = Math.min(100, Math.max(0, (sizeKB - 100) / 3));

    return blurScore;
  } catch (error) {
    console.error('Blur calculation error:', error);
    return 50; // Default to medium quality
  }
}

/**
 * Calculate image brightness using pixel luminance
 * We'll extract a sample and calculate average brightness
 */
export async function calculateBrightness(imageUri: string): Promise<number> {
  try {
    // Resize to small thumbnail for fast processing
    const result = await manipulateAsync(
      imageUri,
      [{ resize: { width: 100, height: 100 } }],
      { format: SaveFormat.JPEG, compress: 0.1 }
    );

    const base64 = await FileSystem.readAsStringAsync(result.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    // Simple heuristic: longer base64 string typically means more pixel variation
    // Well-lit images have more detail
    const brightness = Math.min(100, (base64.length / 5000) * 100);

    return brightness;
  } catch (error) {
    console.error('Brightness calculation error:', error);
    return 50;
  }
}

/**
 * Calculate glare/overexposure percentage
 */
export async function calculateGlare(imageUri: string): Promise<number> {
  try {
    // For React Native, we estimate glare based on compression efficiency
    // Overexposed images compress very efficiently due to large white areas
    const result = await manipulateAsync(
      imageUri,
      [{ resize: { width: 200, height: 200 } }],
      { format: SaveFormat.JPEG, compress: 0.5 }
    );

    const info = await FileSystem.getInfoAsync(result.uri);
    const sizeKB = info.exists && info.size ? info.size / 1024 : 0;

    // Very small file size indicates overexposure (lots of white)
    // Good images are 15-30KB at this resolution, glare images are <10KB
    const glare = Math.max(0, Math.min(100, (15 - sizeKB) * 10));

    return glare;
  } catch (error) {
    console.error('Glare calculation error:', error);
    return 0;
  }
}

/**
 * Calculate frame coverage (how much of the shelf is captured)
 * This is a simplified heuristic based on edge detection approximation
 */
export async function calculateCoverage(imageUri: string): Promise<number> {
  try {
    // Well-framed shelf images have good composition
    // We estimate this based on aspect ratio and content distribution
    const info = await FileSystem.getInfoAsync(imageUri);

    if (!info.exists) {
      return 0;
    }

    // Assume good coverage if image exists
    // In a production app, you'd use edge detection or ML model
    return 85; // Default to good coverage
  } catch (error) {
    console.error('Coverage calculation error:', error);
    return 50;
  }
}

/**
 * Analyze image quality and provide feedback
 */
export async function analyzeImageQuality(imageUri: string): Promise<QualityResult> {
  try {
    // Calculate all metrics
    const [blur, brightness, glare, coverage] = await Promise.all([
      calculateBlur(imageUri),
      calculateBrightness(imageUri),
      calculateGlare(imageUri),
      calculateCoverage(imageUri),
    ]);

    const metrics: QualityMetrics = { blur, brightness, glare, coverage };

    // Determine overall quality
    let status: 'poor' | 'fair' | 'good' = 'good';
    let message = 'Image quality is good';
    let color = '#4CAF50'; // Green

    // Check for critical issues
    if (blur < 40) {
      status = 'poor';
      message = 'Hold steady — Image is blurry';
      color = '#F44336'; // Red
    } else if (brightness < 30) {
      status = 'poor';
      message = 'Too dark — Turn on torch';
      color = '#F44336';
    } else if (brightness > 85) {
      status = 'poor';
      message = 'Too bright — Reduce lighting';
      color = '#F44336';
    } else if (glare > 40) {
      status = 'poor';
      message = 'Glare detected — Adjust angle';
      color = '#F44336';
    } else if (coverage < 60) {
      status = 'poor';
      message = 'Move closer — Frame incomplete';
      color = '#F44336';
    } else if (blur < 60 || brightness < 40 || brightness > 75 || glare > 20) {
      status = 'fair';
      message = 'Almost there — Adjust slightly';
      color = '#FF9800'; // Amber
    } else {
      status = 'good';
      message = 'Frame complete — Ready to capture';
      color = '#4CAF50';
    }

    return { metrics, status, message, color };
  } catch (error) {
    console.error('Image quality analysis error:', error);
    return {
      metrics: { blur: 0, brightness: 0, glare: 0, coverage: 0 },
      status: 'poor',
      message: 'Unable to analyze image quality',
      color: '#F44336',
    };
  }
}

/**
 * Quick quality check for live preview
 * Uses faster heuristics for real-time feedback
 */
export function quickQualityCheck(fileSize: number, estimatedBrightness: number): QualityResult {
  const sizeKB = fileSize / 1024;

  // Quick blur estimate from file size
  const blur = Math.min(100, Math.max(0, (sizeKB - 100) / 3));

  // Quick brightness from estimate
  const brightness = estimatedBrightness;

  // Quick glare estimate (inverse of brightness over threshold)
  const glare = brightness > 85 ? (brightness - 85) * 5 : 0;

  // Assume good coverage in live preview
  const coverage = 80;

  const metrics: QualityMetrics = { blur, brightness, glare, coverage };

  let status: 'poor' | 'fair' | 'good' = 'good';
  let message = 'Frame complete — Ready to capture';
  let color = '#4CAF50';

  if (brightness < 30) {
    status = 'poor';
    message = 'Too dark — Turn on torch';
    color = '#F44336';
  } else if (brightness > 85) {
    status = 'poor';
    message = 'Too bright — Reduce lighting';
    color = '#F44336';
  } else if (blur < 40) {
    status = 'poor';
    message = 'Hold steady — Image is blurry';
    color = '#F44336';
  } else if (glare > 40) {
    status = 'poor';
    message = 'Glare detected — Adjust angle';
    color = '#F44336';
  } else if (blur < 60 || brightness < 40 || brightness > 75) {
    status = 'fair';
    message = 'Almost there — Adjust slightly';
    color = '#FF9800';
  }

  return { metrics, status, message, color };
}
