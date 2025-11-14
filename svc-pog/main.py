"""
Planogram Matcher Service (svc-pog)

Compares CV detections against planograms and generates staff actions
"""
import logging
from typing import Dict, Any
import yaml
import requests
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from models import (
    CompareRequest, CompareResponse, ActionsRequest, ActionsResponse,
    HealthResponse, Violation
)
from matcher import PlanogramMatcher
from rule_engine import RuleEngine

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Load configuration
with open('config.yml', 'r') as f:
    config = yaml.safe_load(f)

# Initialize FastAPI app
app = FastAPI(
    title="Planogram Matcher Service",
    description="Compares CV detections against planograms and generates staff actions",
    version="1.0.0"
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize matcher and rule engine
matcher = PlanogramMatcher(config)
rule_engine = RuleEngine(config)

# Meta service URL
META_SERVICE_URL = config.get('service', {}).get('meta_service_url', 'http://localhost:8001')


def fetch_planogram(store_id: str, category: str) -> Dict[str, Any]:
    """
    Fetch planogram from svc-meta

    Args:
        store_id: Store identifier
        category: Product category

    Returns:
        Planogram dict with slots

    Raises:
        HTTPException: If planogram cannot be fetched
    """
    try:
        response = requests.get(
            f"{META_SERVICE_URL}/meta/store-planogram",
            params={'store_id': store_id, 'category': category},
            timeout=5
        )
        response.raise_for_status()
        return response.json()
    except requests.exceptions.RequestException as e:
        logger.error(f"Failed to fetch planogram from meta service: {e}")
        raise HTTPException(
            status_code=503,
            detail=f"Failed to fetch planogram from meta service: {str(e)}"
        )


def fetch_top_skus(store_id: str, limit: int = 10) -> list:
    """
    Fetch top SKUs from svc-meta

    Args:
        store_id: Store identifier
        limit: Number of top SKUs to fetch

    Returns:
        List of top SKU IDs
    """
    try:
        response = requests.get(
            f"{META_SERVICE_URL}/meta/top-skus",
            params={'store_id': store_id, 'limit': limit},
            timeout=5
        )
        response.raise_for_status()
        data = response.json()
        return [sku['sku'] for sku in data.get('top_skus', [])]
    except requests.exceptions.RequestException as e:
        logger.warning(f"Failed to fetch top SKUs: {e}")
        return []


@app.get("/health", response_model=HealthResponse)
async def health_check():
    """Health check endpoint"""
    # Check if meta service is reachable
    meta_reachable = False
    try:
        response = requests.get(f"{META_SERVICE_URL}/health", timeout=2)
        meta_reachable = response.status_code == 200
    except:
        pass

    return HealthResponse(
        status="healthy",
        service="svc-pog",
        meta_service_reachable=meta_reachable
    )


@app.post("/compare", response_model=CompareResponse)
async def compare_to_planogram(request: CompareRequest):
    """
    Compare detections to planogram and detect violations

    Args:
        request: CompareRequest with scan_id, store_id, category, detections

    Returns:
        CompareResponse with violations and summary
    """
    logger.info(f"Processing compare request: scan_id={request.scan_id}, "
               f"store_id={request.store_id}, category={request.category}, "
               f"detections={len(request.detections)}")

    try:
        # 1. Fetch planogram from meta service
        planogram_data = fetch_planogram(request.store_id, request.category)
        planogram_id = planogram_data.get('planogram_id', 'unknown')
        slots = planogram_data.get('slots', [])

        if not slots:
            logger.warning(f"No slots found in planogram for store={request.store_id}, category={request.category}")
            return CompareResponse(
                scan_id=request.scan_id,
                planogram_id=planogram_id,
                summary={'total_slots': 0, 'missing': 0, 'misplaced': 0, 'unexpected': 0, 'facings_short': 0},
                violations=[],
                metadata={'warning': 'No planogram slots found'}
            )

        logger.info(f"Fetched planogram: {planogram_id} with {len(slots)} slots")

        # 2. Fetch top SKUs for prioritization
        top_skus = fetch_top_skus(request.store_id)
        logger.info(f"Fetched {len(top_skus)} top SKUs")

        # 3. Convert detections to dict format
        detections_dict = [
            {
                'sku': d.sku,
                'conf': d.conf,
                'bbox': d.bbox
            }
            for d in request.detections
        ]

        # 4. Match detections to slots
        matched_slots, unmatched_slots, unexpected_detections = matcher.match_detections_to_slots(
            detections_dict,
            slots
        )

        # 5. Detect violations
        violations_list, summary = matcher.detect_violations(
            matched_slots,
            unmatched_slots,
            unexpected_detections,
            top_skus
        )

        # 6. Convert to Pydantic models
        violations = [Violation(**v) for v in violations_list]

        logger.info(f"Compare complete: {len(violations)} violations detected")

        return CompareResponse(
            scan_id=request.scan_id,
            planogram_id=planogram_id,
            summary=summary,
            violations=violations,
            metadata={
                'matched_slots': len(matched_slots),
                'unmatched_slots': len(unmatched_slots),
                'unexpected_detections': len(unexpected_detections),
                'top_skus': top_skus
            }
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error processing compare request: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal error: {str(e)}")


@app.post("/actions", response_model=ActionsResponse)
async def generate_actions(request: ActionsRequest):
    """
    Generate staff actions from violations

    Args:
        request: ActionsRequest with scan_id and violations

    Returns:
        ActionsResponse with list of actions
    """
    logger.info(f"Generating actions for scan_id={request.scan_id}, violations={len(request.violations)}")

    try:
        # Convert violations to dict format
        violations_dict = [v.model_dump() for v in request.violations]

        # Generate actions
        actions_list = rule_engine.generate_actions(
            request.scan_id,
            violations_dict
        )

        # Build summary
        summary = {
            'total_actions': len(actions_list),
            'high_priority': len([a for a in actions_list if a['priority'] == 'High']),
            'medium_priority': len([a for a in actions_list if a['priority'] == 'Medium']),
            'low_priority': len([a for a in actions_list if a['priority'] == 'Low'])
        }

        logger.info(f"Actions generated: {summary}")

        return ActionsResponse(
            scan_id=request.scan_id,
            actions=actions_list,
            summary=summary
        )

    except Exception as e:
        logger.error(f"Error generating actions: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal error: {str(e)}")


if __name__ == "__main__":
    import uvicorn

    host = config.get('service', {}).get('host', '0.0.0.0')
    port = config.get('service', {}).get('port', 8003)

    logger.info(f"Starting Planogram Matcher Service on {host}:{port}")
    logger.info(f"Meta service URL: {META_SERVICE_URL}")

    uvicorn.run(app, host=host, port=port)
