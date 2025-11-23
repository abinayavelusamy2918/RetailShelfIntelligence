import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { scansAPI } from '../services/api';
import { Check, AlertTriangle, Lightbulb, Camera, Ruler } from 'lucide-react';
import './ScanDetail.css';

export default function ScanDetail() {
  const { scanId } = useParams();
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const imageRef = useRef(null);

  const [scan, setScan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [expandedViolations, setExpandedViolations] = useState({});

  const fetchScanDetail = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const data = await scansAPI.getScanDetail(scanId);
      console.log('✅ Scan data loaded:', data);
      console.log('📦 Detections:', data.detections?.length || 0, data.detections);
      console.log('⚠️  Violations:', data.violations?.length || 0, data.violations);
      console.log('💡 Recommendations:', data.recommendations?.length || 0, data.recommendations);
      console.log('📊 Full scan object keys:', Object.keys(data));
      setScan(data);
    } catch (err) {
      console.error('❌ Error fetching scan detail:', err);
      setError('Failed to load scan details. Please try again.');
      // Use mock data for demo
      setScan(generateMockScanDetail(scanId));
    } finally {
      setLoading(false);
    }
  }, [scanId]);

  useEffect(() => {
    fetchScanDetail();
  }, [fetchScanDetail]);

  const drawBoundingBoxes = useCallback(() => {
    const canvas = canvasRef.current;
    const image = imageRef.current;

    if (!canvas || !image || !scan?.detections) return;

    const ctx = canvas.getContext('2d');
    canvas.width = image.offsetWidth;
    canvas.height = image.offsetHeight;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    scan.detections.forEach((det) => {
      const [x, y, w, h] = det.bbox;

      // Color based on confidence
      const color =
        det.conf > 0.8 ? '#10b981' : det.conf > 0.6 ? '#f59e0b' : '#ef4444';

      // Draw bounding box
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.strokeRect(
        x * canvas.width,
        y * canvas.height,
        w * canvas.width,
        h * canvas.height
      );

      // Draw SKU label background
      const labelText = `${det.sku} (${(det.conf * 100).toFixed(0)}%)`;
      ctx.font = 'bold 14px sans-serif';
      const textWidth = ctx.measureText(labelText).width;

      ctx.fillStyle = color;
      ctx.fillRect(
        x * canvas.width,
        y * canvas.height - 24,
        textWidth + 12,
        24
      );

      // Draw SKU label text
      ctx.fillStyle = 'white';
      ctx.fillText(labelText, x * canvas.width + 6, y * canvas.height - 6);
    });
  }, [scan]);

  useEffect(() => {
    if (scan && imageLoaded) {
      drawBoundingBoxes();
    }
  }, [scan, imageLoaded, drawBoundingBoxes]);

  const getQualityGuidance = useCallback((quality) => {
    if (quality?.ok) return null;

    const guidance = [];
    const issues = quality?.issues || [];

    if (issues.includes('brightness') || issues.includes('dark')) {
      guidance.push({
        icon: <Lightbulb size={20} />,
        title: 'Lighting is too dim',
        message: 'Use natural light or turn on overhead lights for better visibility.',
      });
    }

    if (issues.includes('blur') || issues.includes('blurry')) {
      guidance.push({
        icon: <Camera size={20} />,
        title: 'Image is blurry',
        message: 'Hold the device steady and ensure it\'s in focus before scanning.',
      });
    }

    if (issues.includes('coverage') || issues.includes('partial')) {
      guidance.push({
        icon: <Ruler size={20} />,
        title: 'Shelf not fully visible',
        message: 'Stand 1.5–2m back and center the shelf in the frame.',
      });
    }

    if (guidance.length === 0) {
      guidance.push({
        icon: <AlertTriangle size={20} />,
        title: 'Quality issues detected',
        message: 'Retake the scan with better lighting and coverage.',
      });
    }

    return guidance;
  }, []);

  const getViolationsByType = useCallback(() => {
    if (!scan?.violations) return {};

    const grouped = {};
    scan.violations.forEach((v) => {
      // Support both 'type' (mock data) and 'violation_type' (API data)
      const type = v.type || v.violation_type;
      if (!grouped[type]) {
        grouped[type] = [];
      }
      grouped[type].push(v);
    });

    return grouped;
  }, [scan]);

  const getViolationIcon = useCallback((type) => {
    const icons = {
      missing: '•',
      missing_product: '•',
      insufficient_quantity: '•',
      excess_quantity: '•',
      misplaced: '•',
      wrong_position: '•',
      unexpected: '•',
      facings_short: '•',
      price_mismatch: '•',
      duplicate: '•',
    };
    return icons[type] || '•';
  }, []);

  const getViolationTitle = useCallback((type) => {
    const titles = {
      missing: 'Missing Products',
      missing_product: 'Missing Products',
      insufficient_quantity: 'Insufficient Quantity',
      excess_quantity: 'Excess Quantity',
      misplaced: 'Misplaced Products',
      wrong_position: 'Wrong Positions',
      unexpected: 'Unexpected Products',
      facings_short: 'Insufficient Facings',
      price_mismatch: 'Price Mismatches',
      duplicate: 'Duplicates',
    };
    return titles[type] || type;
  }, []);

  const getSeverityBadge = useCallback((severity) => {
    const badges = {
      high: 'badge-danger',
      medium: 'badge-warning',
      low: 'badge-info',
    };
    return badges[severity] || 'badge-secondary';
  }, []);

  if (loading) {
    return (
      <div className="container">
        <div className="loading">
          <div className="spinner"></div>
        </div>
      </div>
    );
  }

  if (error || !scan) {
    return (
      <div className="container">
        <div className="card">
          <div className="error-message">{error || 'Scan not found'}</div>
          <button onClick={() => navigate('/capture-logs')} className="btn btn-primary">
            ← Back to Capture Logs
          </button>
        </div>
      </div>
    );
  }

  // Handle both old format (quality object) and new format (quality_status/quality_metrics)
  let qualityForGuidance;
  if (scan.quality) {
    // Old format from mock data
    qualityForGuidance = scan.quality;
  } else {
    // New format from API
    qualityForGuidance = {
      ok: scan.quality_status === 'GOOD',
      issues: scan.quality_hints || []
    };
  }

  const qualityGuidance = getQualityGuidance(qualityForGuidance);
  const violationsByType = getViolationsByType();

  console.log('🎨 Rendering scan detail page');
  console.log('Violations by type:', violationsByType);
  console.log('Quality guidance:', qualityGuidance);

  return (
    <div className="container scan-detail-container">
      {/* Header */}
      <div className="scan-detail-header">
        <button onClick={() => navigate('/capture-logs')} className="btn btn-secondary">
          ← Back
        </button>
        <div>
          <h1 className="page-title">Scan {scan.scan_id}</h1>
          <p className="page-subtitle">
            {format(new Date(scan.timestamp), 'MMM dd, yyyy HH:mm')} • {scan.category}
          </p>
        </div>
      </div>

      <div className="scan-detail-content">
        {/* Left: Image */}
        <div className="scan-detail-main">
          <div className="card image-container">
            <div className="image-wrapper">
              <img
                ref={imageRef}
                src={scan.image_url || 'https://via.placeholder.com/800x600?text=Shelf+Image'}
                alt="Shelf scan"
                onLoad={() => setImageLoaded(true)}
                className="shelf-image"
              />
              <canvas ref={canvasRef} className="detection-canvas" />
            </div>

            <div className="image-info">
              <div className="detection-legend">
                <span className="legend-item">
                  <span className="legend-color" style={{ backgroundColor: '#10b981' }}></span>
                  High confidence (&gt;80%)
                </span>
                <span className="legend-item">
                  <span className="legend-color" style={{ backgroundColor: '#f59e0b' }}></span>
                  Medium (60-80%)
                </span>
                <span className="legend-item">
                  <span className="legend-color" style={{ backgroundColor: '#ef4444' }}></span>
                  Low (&lt;60%)
                </span>
              </div>
            </div>
          </div>

          {/* Detected Products List */}
          {scan.detections && scan.detections.length > 0 && (
            <div className="card">
              <h3 className="sidebar-title">Detected Products ({scan.detections.length})</h3>
              <div style={{fontSize: '13px', color: 'rgba(255, 255, 255, 0.7)', marginBottom: '12px'}}>
                Products identified by VLM in this scan:
              </div>
              <div className="detections-list" style={{display: 'grid', gap: '8px'}}>
                {scan.detections.map((det, i) => (
                  <div
                    key={i}
                    className="detection-item"
                    style={{
                      padding: '10px 12px',
                      background: 'rgba(255, 255, 255, 0.05)',
                      borderRadius: '6px',
                      borderLeft: `3px solid ${det.conf > 0.8 ? '#10b981' : det.conf > 0.6 ? '#f59e0b' : '#ef4444'}`
                    }}
                  >
                    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '4px'}}>
                      <div style={{fontSize: '13px', fontWeight: '600', color: 'white', flex: 1}}>
                        {det.label || 'Unknown Product'}
                      </div>
                      <span
                        className="badge"
                        style={{
                          fontSize: '11px',
                          padding: '2px 6px',
                          backgroundColor: det.conf > 0.8 ? '#10b981' : det.conf > 0.6 ? '#f59e0b' : '#ef4444',
                          color: 'white'
                        }}
                      >
                        {(det.conf * 100).toFixed(0)}%
                      </span>
                    </div>
                    <div style={{fontSize: '12px', color: 'rgba(255, 255, 255, 0.7)'}}>
                      SKU: <code style={{fontSize: '11px', padding: '2px 4px', backgroundColor: 'rgba(255, 255, 255, 0.15)', color: 'rgba(255, 255, 255, 0.95)', borderRadius: '3px'}}>{det.sku}</code>
                    </div>
                    {det.bbox && (
                      <div style={{fontSize: '11px', color: 'rgba(255, 255, 255, 0.6)', marginTop: '4px'}}>
                        Position: [{det.bbox.map(v => v.toFixed(2)).join(', ')}]
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quality Guidance */}
          {qualityGuidance && (
            <div className="card quality-guidance">
              <h3 className="guidance-title">
                <AlertTriangle size={20} style={{ marginRight: '8px', verticalAlign: 'middle' }} />
                Quality Issues Detected
              </h3>
              <div className="guidance-list">
                {qualityGuidance.map((item, i) => (
                  <div key={i} className="guidance-item">
                    <div className="guidance-icon">{item.icon}</div>
                    <div>
                      <div className="guidance-item-title">{item.title}</div>
                      <div className="guidance-item-message">{item.message}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Violations & Actions */}
        <div className="scan-detail-sidebar">
          {/* Quality Status */}
          <div className="card">
            <h3 className="sidebar-title">Quality Status</h3>
            <div className="quality-status">
              {(scan.quality_status === 'GOOD' || scan.quality?.ok) ? (
                <span className="badge badge-success">
                  <Check size={14} style={{ marginRight: '4px' }} />
                  Pass
                </span>
              ) : (
                <span className="badge badge-warning">
                  <AlertTriangle size={14} style={{ marginRight: '4px' }} />
                  Issues
                </span>
              )}
            </div>
            {(scan.quality_metrics || scan.quality?.metrics) && (
              <div className="quality-metrics">
                {Object.entries(scan.quality_metrics || scan.quality?.metrics || {}).map(([key, value]) => (
                  <div key={key} className="metric-item">
                    <span className="metric-label">{key}:</span>
                    <span className="metric-value">{value.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Violations */}
          <div className="card">
            <h3 className="sidebar-title">Violations ({scan.violations?.length || 0})</h3>
            {Object.keys(violationsByType).length > 0 ? (
              <div className="violations-list">
                {Object.entries(violationsByType).map(([type, violations]) => {
                  const isExpanded = expandedViolations[type] || false;
                  const displayedViolations = isExpanded ? violations : violations.slice(0, 3);

                  return (
                  <div key={type} className="violation-group">
                    <div className="violation-group-header">
                      {getViolationIcon(type)} {getViolationTitle(type)} ({violations.length})
                    </div>
                    {displayedViolations.map((v, i) => {
                      // Support both top-level fields and nested details object
                      const details = v.details || {};
                      const severity = v.severity || details.severity;
                      const product_name = v.product_name || details.product_name;
                      const brand = v.brand || details.brand;
                      const sku_id = v.sku_id || v.sku;
                      const expected_position = v.expected_position || details.expected_position;
                      const actual_position = v.actual_position || details.actual_position;
                      const expected_price = v.expected_price || details.expected_price;
                      const actual_price = v.actual_price || details.actual_price;
                      const count = v.count || details.count;
                      const message = v.message || details.message;

                      return (
                        <div key={i} className="violation-item">
                          {/* Severity badge */}
                          {severity && (
                            <span className={`badge ${getSeverityBadge(severity)}`} style={{marginBottom: '8px'}}>
                              {severity.toUpperCase()}
                            </span>
                          )}

                          {/* Product info */}
                          {product_name && (
                            <div className="violation-detail">
                              <strong>Product:</strong> {product_name}
                            </div>
                          )}
                          {brand && (
                            <div className="violation-detail">
                              <strong>Brand:</strong> {brand}
                            </div>
                          )}
                          {sku_id && (
                            <div className="violation-detail">
                              <strong>SKU:</strong> <code>{sku_id}</code>
                            </div>
                          )}

                          {/* Position info (for wrong_position violations) */}
                          {expected_position && (
                            <div className="violation-detail">
                              <strong>Expected:</strong> {expected_position}
                            </div>
                          )}
                          {actual_position && (
                            <div className="violation-detail">
                              <strong>Actual:</strong> {actual_position}
                            </div>
                          )}

                          {/* Price info (for price_mismatch violations) */}
                          {expected_price && (
                            <div className="violation-detail">
                              <strong>Expected Price:</strong> ${expected_price}
                            </div>
                          )}
                          {actual_price && (
                            <div className="violation-detail">
                              <strong>Actual Price:</strong> ${actual_price}
                            </div>
                          )}

                          {/* Count info (for duplicate violations) */}
                          {count && (
                            <div className="violation-detail">
                              <strong>Count:</strong> {count} instances
                            </div>
                          )}

                          {/* Quantity info (for quantity violations) */}
                          {(v.expected_quantity !== undefined || details.expected_quantity !== undefined) && (
                            <div className="violation-detail">
                              <strong>Expected Quantity:</strong> {v.expected_quantity || details.expected_quantity}
                            </div>
                          )}
                          {(v.detected_quantity !== undefined || details.detected_quantity !== undefined) && (
                            <div className="violation-detail">
                              <strong>Detected Quantity:</strong> {v.detected_quantity || details.detected_quantity}
                            </div>
                          )}
                          {(v.shortage !== undefined || details.shortage !== undefined) && (
                            <div className="violation-detail">
                              <strong>Shortage:</strong> {v.shortage || details.shortage} units
                            </div>
                          )}
                          {(v.excess !== undefined || details.excess !== undefined) && (
                            <div className="violation-detail">
                              <strong>Excess:</strong> {v.excess || details.excess} units
                            </div>
                          )}

                          {/* Legacy format support */}
                          {v.slot_id && (
                            <div className="violation-detail">
                              <strong>Slot:</strong> {v.slot_id}
                            </div>
                          )}
                          {v.expected_sku && (
                            <div className="violation-detail">
                              <strong>Expected:</strong> <code>{v.expected_sku}</code>
                            </div>
                          )}
                          {v.found_sku && (
                            <div className="violation-detail">
                              <strong>Found:</strong> <code>{v.found_sku}</code>
                            </div>
                          )}

                          {/* Message */}
                          {message && (
                            <div className="violation-message" style={{marginTop: '8px', fontStyle: 'italic', color: '#666'}}>
                              {message}
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {violations.length > 3 && (
                      <div
                        className="violation-more"
                        onClick={() => setExpandedViolations(prev => ({ ...prev, [type]: !isExpanded }))}
                        style={{ cursor: 'pointer', userSelect: 'none' }}
                      >
                        {isExpanded ? '- Show less' : `+${violations.length - 3} more`}
                      </div>
                    )}
                  </div>
                  );
                })}
              </div>
            ) : (
              <div style={{padding: '16px', textAlign: 'center', color: 'rgba(255, 255, 255, 0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px'}}>
                <Check size={16} />
                No violations found - Shelf is compliant with planogram
              </div>
            )}
          </div>

          {/* Recommendations */}
          <div className="card">
            <h3 className="sidebar-title">Recommendations ({scan.recommendations?.length || 0})</h3>
            {scan.recommendations && scan.recommendations.length > 0 ? (
              <div className="recommendations-list">
                {scan.recommendations.map((rec, i) => (
                  <div key={i} className="recommendation-item" style={{
                    padding: '12px',
                    marginBottom: '8px',
                    background: 'rgba(255, 255, 255, 0.05)',
                    borderRadius: '6px',
                    borderLeft: '3px solid var(--primary)'
                  }}>
                    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '6px'}}>
                      <span className={`badge ${rec.priority === 'high' ? 'badge-danger' : rec.priority === 'medium' ? 'badge-warning' : 'badge-info'}`}>
                        {rec.priority?.toUpperCase() || 'MEDIUM'}
                      </span>
                      <span style={{fontSize: '12px', color: 'rgba(255, 255, 255, 0.7)', textTransform: 'uppercase', fontWeight: '600'}}>
                        {rec.type}
                      </span>
                    </div>
                    {rec.product_name && (
                      <div style={{fontSize: '13px', fontWeight: '600', marginBottom: '4px', color: 'white'}}>
                        {rec.product_name}
                      </div>
                    )}
                    {rec.sku_id && (
                      <div style={{fontSize: '12px', marginBottom: '6px', color: 'rgba(255, 255, 255, 0.7)'}}>
                        SKU: <code style={{fontSize: '11px', backgroundColor: 'rgba(255, 255, 255, 0.15)', color: 'rgba(255, 255, 255, 0.95)', padding: '2px 4px', borderRadius: '3px'}}>{rec.sku_id}</code>
                      </div>
                    )}
                    <div style={{fontSize: '13px', color: 'rgba(255, 255, 255, 0.85)', lineHeight: '1.4'}}>
                      {typeof rec.action === 'string' ? rec.action : JSON.stringify(rec.action)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{padding: '16px', textAlign: 'center', color: 'rgba(255, 255, 255, 0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px'}}>
                <Check size={16} />
                No recommendations - All products are correctly placed
              </div>
            )}
          </div>

          {/* Actions */}
          {scan.actions && scan.actions.length > 0 && (
            <div className="card">
              <h3 className="sidebar-title">Actions ({scan.actions.length})</h3>
              <div className="actions-list">
                {scan.actions.map((action, i) => (
                  <div key={i} className="action-item">
                    <div className="action-item-header">
                      <span className={`badge badge-${action.priority.toLowerCase()}`}>
                        {action.priority}
                      </span>
                      <span className="action-type">{action.type}</span>
                    </div>
                    <div className="action-item-sku">
                      <code>{action.sku}</code>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Summary */}
          {scan.summary && (
            <div className="card">
              <h3 className="sidebar-title">Summary</h3>
              <div className="summary-grid">
                <div className="summary-item">
                  <div className="summary-value">{scan.detections?.length || 0}</div>
                  <div className="summary-label">Detections</div>
                </div>
                <div className="summary-item">
                  <div className="summary-value">{scan.summary.missing || 0}</div>
                  <div className="summary-label">Missing</div>
                </div>
                <div className="summary-item">
                  <div className="summary-value">{scan.summary.misplaced || 0}</div>
                  <div className="summary-label">Misplaced</div>
                </div>
                <div className="summary-item">
                  <div className="summary-value">{scan.summary.unexpected || 0}</div>
                  <div className="summary-label">Unexpected</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Mock data generator
function generateMockScanDetail(scanId) {
  return {
    scan_id: scanId,
    timestamp: new Date().toISOString(),
    category: 'Snacks',
    image_url: 'https://via.placeholder.com/800x600?text=Retail+Shelf',
    quality: {
      ok: Math.random() > 0.3,
      issues: Math.random() > 0.7 ? ['brightness'] : [],
      metrics: {
        brightness: 0.65,
        blur: 0.12,
        coverage: 0.89,
      },
    },
    detections: [
      { sku: 'SKU_SN_001', label: 'Lays Classic Chips', conf: 0.92, bbox: [0.1, 0.2, 0.15, 0.25] },
      { sku: 'SKU_SN_002', label: 'Doritos Nacho Cheese', conf: 0.85, bbox: [0.3, 0.2, 0.15, 0.25] },
      { sku: 'SKU_SN_003', label: 'Cheetos Puffs', conf: 0.78, bbox: [0.5, 0.2, 0.15, 0.25] },
      { sku: 'SKU_SN_005', label: 'Pringles Original', conf: 0.88, bbox: [0.7, 0.2, 0.15, 0.25] },
    ],
    violations: [
      {
        type: 'missing_product',
        severity: 'high',
        sku_id: 'SKU_SN_004',
        product_name: 'Ruffles Sour Cream',
        brand: 'Lays',
        message: 'Product is missing from expected slot',
      },
      {
        type: 'insufficient_quantity',
        severity: 'medium',
        sku_id: 'SKU_SN_001',
        product_name: 'Lays Classic Chips',
        expected_quantity: 8,
        detected_quantity: 5,
        shortage: 3,
      },
    ],
    recommendations: [
      {
        type: 'RESTOCK',
        priority: 'high',
        sku_id: 'SKU_SN_004',
        product_name: 'Ruffles Sour Cream',
        action: 'Restock 6 units to fill missing slot',
      },
      {
        type: 'RESTOCK',
        priority: 'medium',
        sku_id: 'SKU_SN_001',
        product_name: 'Lays Classic Chips',
        action: 'Add 3 more units to meet planogram requirement',
      },
      {
        type: 'REPOSITION',
        priority: 'low',
        sku_id: 'SKU_SN_005',
        product_name: 'Pringles Original',
        action: 'Move to shelf position B2 for better visibility',
      },
    ],
    actions: [
      {
        action_id: 'ACT-001',
        type: 'RESTOCK',
        priority: 'High',
        sku: 'SKU_SN_004',
      },
      {
        action_id: 'ACT-002',
        type: 'RESTOCK',
        priority: 'Medium',
        sku: 'SKU_SN_001',
      },
    ],
    summary: {
      missing: 1,
      misplaced: 0,
      unexpected: 0,
      facings_short: 1,
    },
  };
}
