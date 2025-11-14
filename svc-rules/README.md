# Rules Engine Service

Business logic service for compliance checking and planogram validation.

## Features

- Planogram compliance checking
- Stock level monitoring
- Shelf gap detection
- Custom rule configuration
- Violation alerting

## Development

```bash
pip install -r requirements.txt
uvicorn main:app --reload --port 8002
```

## Docker

```bash
docker build -t retail-shelf-rules .
docker run -p 8002:8002 retail-shelf-rules
```

## API Documentation

Once running, visit:
- http://localhost:8002/docs
