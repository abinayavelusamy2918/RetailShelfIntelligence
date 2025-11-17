# RetailShelf Intelligence Platform - Architecture Diagram

## System Architecture Overview

```mermaid
graph TB
    subgraph "Client Layer"
        Mobile["📱 Mobile App<br/>React Native + Expo<br/>Port: 19000-19002"]
        Web["🖥️ Web Dashboard<br/>React + Vite<br/>Port: 5173"]
    end

    subgraph "API Gateway Layer"
        API["🚀 svc-api<br/>FastAPI + Uvicorn<br/>Port: 8000<br/>---<br/>• Image Upload<br/>• Orchestration<br/>• Auth Middleware<br/>• Static Files"]
    end

    subgraph "Processing Services Layer"
        CV["🔍 svc-cv<br/>FastAPI + Python<br/>Port: 8002<br/>---<br/>• YOLOv8 Detection<br/>• GPT-4 Vision API<br/>• EasyOCR<br/>• Quality Checks<br/>• Planogram Validation"]

        Rules["📋 svc-rules<br/>Python<br/>Port: 8003<br/>---<br/>• POG Comparison<br/>• Rule Engine"]
    end

    subgraph "Data Services Layer"
        Meta["💾 svc-meta<br/>FastAPI + Python<br/>Port: 8001<br/>---<br/>• Product Catalog<br/>• User Auth (JWT)<br/>• Scans/Actions CRUD<br/>• Analytics API"]
    end

    subgraph "Infrastructure Layer"
        DB[(("🗄️ Database<br/>PostgreSQL/SQLite<br/>Port: 5432<br/>---<br/>• Products<br/>• Planograms<br/>• Users<br/>• Scans<br/>• Violations<br/>• Actions"))]

        Storage[("📁 File Storage<br/>/data/uploads<br/>---<br/>• Shelf Images<br/>• Static Assets")]

        Models[("🤖 ML Models<br/>/app/models<br/>---<br/>• YOLOv8 Weights<br/>• EasyOCR Models")]
    end

    subgraph "External Services"
        OpenAI["🧠 OpenAI API<br/>GPT-4 Vision<br/>---<br/>• Enhanced Detection<br/>• Visual Analysis"]
    end

    %% Client to API Gateway
    Mobile -->|"POST /api/v1/images/upload<br/>Bearer Token"| API
    Mobile -->|"POST /auth/login<br/>GET /scans"| Meta
    Web -->|"GET /analytics/kpis<br/>GET /actions<br/>Bearer Token"| Meta

    %% API Gateway to Services (Synchronous Processing)
    API -->|"1. POST /predict<br/>{scan_id, image_url}"| CV
    API -->|"2. POST /compare<br/>{detections, store_id}"| Rules
    API -->|"3. POST /planogram/check<br/>{detections, store_id}"| CV
    API -->|"4. POST /scans<br/>POST /violations<br/>POST /actions"| Meta

    %% CV Service
    CV -->|"Fetch Products<br/>GET /meta/products"| Meta
    CV -->|"Fetch Planogram<br/>GET /meta/planograms/{id}"| Meta
    CV -->|"Vision API Call<br/>Image Analysis"| OpenAI

    %% Data Layer Connections
    Meta -.->|"SQL Queries"| DB
    API -.->|"Save Images"| Storage
    CV -.->|"Load Models"| Models

    %% Styling
    classDef clientStyle fill:#e1f5ff,stroke:#01579b,stroke-width:2px
    classDef apiStyle fill:#fff3e0,stroke:#e65100,stroke-width:2px
    classDef processStyle fill:#f3e5f5,stroke:#4a148c,stroke-width:2px
    classDef dataStyle fill:#e8f5e9,stroke:#1b5e20,stroke-width:2px
    classDef infraStyle fill:#fce4ec,stroke:#880e4f,stroke-width:2px
    classDef externalStyle fill:#fff9c4,stroke:#f57f17,stroke-width:2px

    class Mobile,Web clientStyle
    class API apiStyle
    class CV,Rules processStyle
    class Meta dataStyle
    class DB,Storage,Models infraStyle
    class OpenAI externalStyle
```

## Data Flow Sequences

### 1. Image Upload & Processing Flow

```mermaid
sequenceDiagram
    participant M as 📱 Mobile App
    participant A as 🚀 svc-api
    participant CV as 🔍 svc-cv
    participant R as 📋 svc-rules
    participant META as 💾 svc-meta
    participant DB as 🗄️ Database
    participant AI as 🧠 OpenAI

    M->>M: Capture shelf image
    M->>A: POST /api/v1/images/upload<br/>FormData: file, category, timestamp<br/>Header: Bearer token

    A->>A: Validate JWT token
    A->>A: Save image to /data/uploads/

    Note over A: Step 1: CV Detection
    A->>CV: POST /predict<br/>{scan_id, store_id, category, image_url}
    CV->>META: GET /meta/products<br/>Fetch product catalog
    META-->>CV: Product list
    CV->>AI: Vision API call<br/>Image analysis
    AI-->>CV: Enhanced detections
    CV->>CV: YOLOv8 object detection
    CV->>CV: EasyOCR price reading
    CV-->>A: {detections, quality_metrics}

    Note over A: Step 2: POG Validation
    A->>R: POST /compare<br/>{scan_id, store_id, detections}
    R-->>A: {violations}

    Note over A: Step 3: Compliance Check
    A->>CV: POST /planogram/check<br/>{scan_id, store_id, detections}
    CV->>META: GET /meta/store-planogram<br/>Get expected planogram
    META-->>CV: Planogram data
    CV->>CV: Compare actual vs expected
    CV->>CV: Calculate compliance score
    CV-->>A: {violations, recommendations, score}

    Note over A: Step 4: Database Persistence
    A->>META: POST /scans<br/>{scan_id, store_id, results}
    META->>DB: INSERT INTO scans
    A->>META: POST /violations<br/>{violation_data[]}
    META->>DB: INSERT INTO violations
    A->>META: POST /detections<br/>{detection_data[]}
    META->>DB: INSERT INTO detections
    A->>META: POST /recommendations<br/>{recommendation_data[]}
    META->>DB: INSERT INTO recommendations
    A->>META: POST /actions<br/>{action_items[]}
    META->>DB: INSERT INTO actions

    A-->>M: {success, scan_id, violations_count}<br/>200 OK
    M->>M: Show success & navigate to history
```

### 2. Authentication Flow

```mermaid
sequenceDiagram
    participant C as 📱 Client App
    participant META as 💾 svc-meta
    participant DB as 🗄️ Database
    participant S as 💾 Storage

    Note over C,S: Initial Login
    C->>META: POST /auth/login<br/>{email, password}
    META->>DB: SELECT * FROM users<br/>WHERE email = ?
    DB-->>META: User record
    META->>META: Verify password (bcrypt)
    META->>META: Generate access_token (1h exp)<br/>Generate refresh_token (7d exp)
    META-->>C: {access_token, refresh_token, user}
    C->>S: Store tokens in AsyncStorage/localStorage

    Note over C,S: Authenticated Request
    C->>META: GET /scans<br/>Header: Authorization: Bearer <access_token>
    META->>META: Decode & verify JWT
    META->>META: Check permissions (role, store_ids)
    META->>DB: SELECT * FROM scans WHERE...
    DB-->>META: Scan records
    META-->>C: {scans[]}

    Note over C,S: Token Expired
    C->>META: GET /analytics/kpis<br/>Header: Bearer <expired_token>
    META-->>C: 401 Unauthorized
    C->>S: Retrieve refresh_token
    C->>META: POST /auth/refresh<br/>Header: Bearer <refresh_token>
    META->>META: Verify refresh token
    META->>DB: Get user by user_id
    META->>META: Generate new access_token
    META-->>C: {access_token}
    C->>S: Update stored access_token
    C->>META: Retry GET /analytics/kpis<br/>Header: Bearer <new_token>
    META-->>C: {kpis}
```

### 3. Analytics Query Flow

```mermaid
sequenceDiagram
    participant W as 🖥️ Web Dashboard
    participant META as 💾 svc-meta
    participant DB as 🗄️ Database

    W->>META: GET /analytics/kpis<br/>?store_id=SG001&from=2025-01-01&to=2025-01-31
    META->>DB: Query total_actions<br/>COUNT(*) FROM actions WHERE...
    DB-->>META: 150
    META->>DB: Query pending_actions<br/>COUNT(*) WHERE status IN ('OPEN','IN_PROGRESS')
    DB-->>META: 45
    META->>DB: Query completed_actions<br/>COUNT(*) WHERE status='DONE'
    DB-->>META: 105
    META->>DB: Query compliance_score<br/>ROUND(SUM(CASE...) * 100.0 / COUNT(*))
    DB-->>META: 87.5
    META-->>W: {total: 150, pending: 45, completed: 105, compliance: 87.5}

    W->>META: GET /analytics/trends?days=7
    META->>DB: SELECT DATE(created_at), COUNT(*)<br/>GROUP BY DATE(created_at)
    DB-->>META: [{date, completed, pending}, ...]
    META-->>W: Trend data for charts

    W->>META: GET /analytics/store-performance
    META->>DB: SELECT store_id, COUNT(scans),<br/>SUM(violations), compliance%<br/>FROM stores JOIN scans
    DB-->>META: [{store_id, scans, violations, compliance}, ...]
    META-->>W: Multi-store comparison data
```

## Technology Stack Summary

| Layer | Service | Tech Stack | Port |
|-------|---------|-----------|------|
| **Client** | Mobile App | React Native 0.81.5, Expo 54.0.23, TypeScript, Axios, AsyncStorage | 19000-19002 |
| **Client** | Web Dashboard | React 18.2.0, Vite 5.0.8, React Router 6.20.0, Recharts 3.4.1, Axios | 5173 |
| **API Gateway** | svc-api | Python 3.x, FastAPI 0.109.0, Uvicorn 0.27.0, HTTPx 0.26.0 (Synchronous Processing) | 8000 |
| **Processing** | svc-cv | Python 3.x, FastAPI 0.115.0, YOLOv8 (Ultralytics 8.3.0), OpenCV 4.10.0, EasyOCR 1.7.1, OpenAI SDK | 8002 |
| **Processing** | svc-rules | Python 3.x, FastAPI | 8003 |
| **Data** | svc-meta | Python 3.x, FastAPI 0.104.1, Uvicorn 0.24.0, Pydantic 2.5.0, JWT Auth | 8001 |
| **Infrastructure** | Database | PostgreSQL/SQLite | 5432 |

## Key Features by Service

### 📱 Mobile App (app-mobile)
- **Camera Integration:** Real-time preview with quality feedback (blur, brightness, glare)
- **Image Capture:** High-quality shelf photography with category selection
- **Offline Support:** Upload queue for network-resilient operations
- **History View:** Browse past scans with filtering
- **Authentication:** JWT-based secure login

### 🖥️ Web Dashboard (app-staff-web)
- **Dashboard:** KPI cards (compliance score, pending actions, trends)
- **Capture Logs:** Filterable scan history (store, date range, category)
- **My Actions:** Task management (view, update, bulk operations)
- **Analytics:** Interactive charts (compliance distribution, action trends, store performance)
- **Role-Based Access:** Store Staff → assigned stores only, Regional Manager → all stores

### 🚀 svc-api (API Gateway)
- **Synchronous Processing:** Immediate processing of uploaded images (no queue)
- **Orchestration:** Coordinates CV → POG → Compliance → DB pipeline
- **Authentication:** JWT middleware for all endpoints
- **File Management:** Static file serving for uploaded images
- **Error Handling:** Comprehensive exception handling and logging

### 🔍 svc-cv (Computer Vision)
- **Object Detection:** YOLOv8-based product recognition
- **Enhanced Detection:** GPT-4 Vision API for complex scenarios
- **OCR:** Price tag reading with EasyOCR
- **Quality Assessment:** Blur detection (Laplacian), brightness analysis, glare detection
- **Planogram Validation:**
  - Missing/excess product detection
  - Sequential order verification
  - Price mismatch identification
  - Compliance score calculation

### 💾 svc-meta (Metadata Service)
- **Product Catalog:** SKU management with pricing and attributes
- **Planogram Management:** Store-planogram mappings with effective dates
- **User Management:** Multi-role support (staff, store manager, regional manager)
- **Scan Repository:** Complete scan history with metadata
- **Action Tracking:** Task lifecycle (OPEN → IN_PROGRESS → DONE)
- **Analytics Engine:** Real-time KPI calculation and trend analysis

## Database Schema Highlights

```
📊 Core Tables:
├── products (sku_id, name, brand, category, price, barcode)
├── planograms (planogram_id, shelf_id, slots[JSON])
├── store_planogram_map (store_id, planogram_id, effective_from/to)
├── users (user_id, email, password_hash, role, store_ids[JSON])
├── scans (scan_id, store_id, category, image_url, total_violations)
├── violations (violation_id, scan_id, type, severity, details[JSON])
├── detections (detection_id, scan_id, sku_id, bbox, confidence)
├── recommendations (recommendation_id, scan_id, type, priority)
├── actions (action_id, scan_id, store_id, status, priority, due_by)
└── stores (store_id, store_name, location, region)
```

## Deployment Architecture

```mermaid
graph LR
    subgraph "Current Deployment (Development)"
        A[svc-api:8000]
        B[svc-cv:8002]
        C[svc-meta:8001]
        D[svc-rules:8003]
        E[(SQLite DB)]
    end

    V2[Volume: cv_models]
    V3[Volume: /data shared]

    B -.-> V2
    A -.-> V3
    B -.-> V3
    C -.-> E

    A --> B
    A --> D
    A --> C
    C --> E
```

### Current Services Running

- **svc-api:** FastAPI gateway (Port 8000) - Synchronous image processing
- **svc-cv:** CV service (Port 8002) - YOLO + VLM detection pipeline
- **svc-meta:** Data service (Port 8001) - SQLite database
- **svc-rules:** POG engine (Port 8003) - Planogram validation

### Shared Storage

1. **cv_models:** ML model cache (YOLOv8, EasyOCR models)
2. **/data/uploads:** Uploaded shelf images
3. **metadata.db:** SQLite database file (svc-meta)

### Processing Flow
**Synchronous** - All processing happens immediately in the upload request:
1. Upload → Save image
2. CV Detection (YOLO + VLM)
3. POG Validation
4. Compliance Check
5. Database Save
6. Response (total ~1.5-2 seconds)

---

## Note: Docker Compose vs Current Setup

**Docker Compose Configuration Exists** (`infra/docker-compose.yml`) but is **NOT currently being used**.

The docker-compose.yml includes:
- PostgreSQL, Redis, Celery workers
- All services containerized
- Production-ready setup

**Current Development Setup:**
- Services run directly (not in containers)
- SQLite instead of PostgreSQL
- Synchronous processing (no Celery/Redis)
- Simpler deployment for development/demo

The Docker Compose setup is available for **future production deployment**.

---

*Generated with Claude Code - Architecture analysis as of 2025-01-17*
*Updated: 2025-01-17 to reflect actual running configuration*
