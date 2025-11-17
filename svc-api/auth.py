"""
JWT authentication middleware for svc-api
"""
import os
from typing import List, Optional
from fastapi import Header, HTTPException, status
import jwt
import httpx

# JWT configuration
SECRET_KEY = os.getenv("JWT_SECRET_KEY", "your-secret-key-change-in-production-please")
ALGORITHM = "HS256"
METADATA_SERVICE_URL = os.getenv("METADATA_SERVICE_URL", "http://localhost:8001")


class CurrentUser:
    """Current authenticated user"""
    def __init__(self, user_id: str, email: str, role: str, store_ids: List[str]):
        self.user_id = user_id
        self.email = email
        self.role = role
        self.store_ids = store_ids

    def can_access_store(self, store_id: str) -> bool:
        """Check if user can access a specific store"""
        # Regional managers can access all stores
        if self.role == "regional_manager":
            return True

        # Others can only access their assigned stores
        return store_id in self.store_ids

    def get_accessible_stores(self) -> Optional[List[str]]:
        """Get list of accessible stores. Returns None for regional managers (all stores)"""
        if self.role == "regional_manager":
            return None  # None means all stores
        return self.store_ids


def decode_jwt_token(token: str) -> dict:
    """
    Decode and verify JWT token

    Args:
        token: JWT token string

    Returns:
        Dictionary containing token payload

    Raises:
        HTTPException: If token is invalid or expired
    """
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])

        # Verify token type
        if payload.get("type") != "access":
            print(f"[AUTH ERROR] Invalid token type: {payload.get('type')}")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token type",
                headers={"WWW-Authenticate": "Bearer"},
            )

        return payload

    except jwt.ExpiredSignatureError as e:
        print(f"[AUTH ERROR] Token has expired: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token has expired",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except jwt.InvalidTokenError as e:
        print(f"[AUTH ERROR] Invalid token: {str(e)}, token preview: {token[:20]}...")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token",
            headers={"WWW-Authenticate": "Bearer"},
        )


async def get_current_user(authorization: Optional[str] = Header(None)) -> CurrentUser:
    """
    FastAPI dependency to get current authenticated user

    Args:
        authorization: Authorization header (Bearer token)

    Returns:
        CurrentUser instance

    Raises:
        HTTPException: If authentication fails
    """
    if not authorization:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authorization header",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Extract token from Bearer scheme
    parts = authorization.split()
    if len(parts) != 2 or parts[0].lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authorization header format. Expected 'Bearer <token>'",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = parts[1]

    # Decode and verify token
    payload = decode_jwt_token(token)

    # Extract user information from token
    user_id = payload.get("user_id")
    email = payload.get("email")
    role = payload.get("role")
    store_ids = payload.get("store_ids", [])

    if not user_id or not email or not role:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token payload",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return CurrentUser(user_id=user_id, email=email, role=role, store_ids=store_ids)


async def verify_store_access(
    store_id: str,
    current_user: CurrentUser
) -> None:
    """
    Verify that current user has access to the specified store

    Args:
        store_id: Store ID to check access for
        current_user: Current authenticated user

    Raises:
        HTTPException: If user doesn't have access to the store
    """
    if not current_user.can_access_store(store_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"You don't have access to store {store_id}"
        )


def get_store_filter(current_user: CurrentUser) -> Optional[List[str]]:
    """
    Get store filter for database queries

    Args:
        current_user: Current authenticated user

    Returns:
        List of store IDs to filter by, or None for no filter (all stores)
    """
    return current_user.get_accessible_stores()
