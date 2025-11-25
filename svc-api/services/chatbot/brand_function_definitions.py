"""
Brand-specific function definitions for OpenAI GPT-4 function calling
These functions allow the chatbot to query brand analytics data
"""

import os
import httpx
from typing import Dict, Any, List


# Base URL for internal API calls
API_BASE_URL = os.getenv("API_BASE_URL", "http://localhost:8000")


# Available functions for brand analytics chatbot
BRAND_AVAILABLE_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "get_brand_dashboard",
            "description": "Get complete brand dashboard overview with KPIs, compliance, OOS metrics, and revenue. Use this for general brand performance questions.",
            "parameters": {
                "type": "object",
                "properties": {
                    "brand_id": {
                        "type": "string",
                        "description": "Brand identifier (e.g., 'Great Grains', 'Sunshine Snacks')"
                    },
                    "days": {
                        "type": "integer",
                        "description": "Number of days to analyze (default: 7)",
                        "default": 7
                    }
                },
                "required": ["brand_id"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_brand_sku_performance",
            "description": "Get detailed SKU-level performance metrics for the brand. Use this when asked about specific products or SKU issues.",
            "parameters": {
                "type": "object",
                "properties": {
                    "brand_id": {
                        "type": "string",
                        "description": "Brand identifier"
                    },
                    "days": {
                        "type": "integer",
                        "description": "Number of days to analyze (default: 7)",
                        "default": 7
                    }
                },
                "required": ["brand_id"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_brand_store_rankings",
            "description": "Get top and bottom performing stores for the brand. Use this when asked about which stores need attention or are performing well.",
            "parameters": {
                "type": "object",
                "properties": {
                    "brand_id": {
                        "type": "string",
                        "description": "Brand identifier"
                    },
                    "days": {
                        "type": "integer",
                        "description": "Number of days to analyze (default: 7)",
                        "default": 7
                    }
                },
                "required": ["brand_id"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_brand_oos_impact",
            "description": "Get out-of-stock impact analysis showing revenue loss. Use when asked about OOS, stockouts, or lost revenue.",
            "parameters": {
                "type": "object",
                "properties": {
                    "brand_id": {
                        "type": "string",
                        "description": "Brand identifier"
                    },
                    "days": {
                        "type": "integer",
                        "description": "Number of days to analyze (default: 7)",
                        "default": 7
                    }
                },
                "required": ["brand_id"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_brand_compliance_breakdown",
            "description": "Get detailed compliance breakdown by violation type. Use when asked about compliance issues or violations.",
            "parameters": {
                "type": "object",
                "properties": {
                    "brand_id": {
                        "type": "string",
                        "description": "Brand identifier"
                    }
                },
                "required": ["brand_id"]
            }
        }
    }
]


async def execute_brand_function(
    function_name: str,
    args: Dict[str, Any],
    brand_id: str,
    access_token: str
) -> Any:
    """
    Execute a brand analytics function by calling the internal API

    Args:
        function_name: Name of the function to execute
        args: Function arguments
        brand_id: Brand identifier
        access_token: JWT access token for authentication

    Returns:
        Function result data
    """

    # Map function names to API endpoints
    function_map = {
        "get_brand_dashboard": f"{API_BASE_URL}/brand/{brand_id}/dashboard",
        "get_brand_sku_performance": f"{API_BASE_URL}/brand/{brand_id}/sku-performance",
        "get_brand_store_rankings": f"{API_BASE_URL}/brand/{brand_id}/store-rankings",
        "get_brand_oos_impact": f"{API_BASE_URL}/brand/{brand_id}/oos-impact",
        "get_brand_compliance_breakdown": f"{API_BASE_URL}/brand/{brand_id}/compliance-breakdown"
    }

    if function_name not in function_map:
        return {"error": f"Unknown function: {function_name}"}

    endpoint = function_map[function_name]

    # Build query parameters
    params = {}
    if "days" in args:
        params["days"] = args["days"]

    try:
        print(f"[BRAND CHATBOT] Calling internal API: {endpoint}")
        print(f"[BRAND CHATBOT] Query params: {params}")

        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(
                endpoint,
                params=params,
                headers={"Authorization": f"Bearer {access_token}"}
            )

            print(f"[BRAND CHATBOT] API response status: {response.status_code}")

            if response.status_code == 200:
                data = response.json()
                print(f"[BRAND CHATBOT] API returned data: {type(data).__name__}")
                return data
            else:
                error_detail = response.text
                print(f"[BRAND CHATBOT] API error: {error_detail}")
                return {"error": f"Brand analytics API error: {error_detail}"}

    except Exception as e:
        print(f"[BRAND CHATBOT] Exception calling API: {str(e)}")
        import traceback
        traceback.print_exc()
        return {"error": f"Brand analytics {function_name.replace('_', ' ')} error: {str(e)}"}
