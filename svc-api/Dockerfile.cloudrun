FROM python:3.11-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    gcc \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements and install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY . .

# Create directory for uploads and database
RUN mkdir -p /data/uploads

# Expose port (Cloud Run will set PORT env var)
EXPOSE 8080

# Use shell form to allow env var expansion
CMD exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8080} --workers 1
