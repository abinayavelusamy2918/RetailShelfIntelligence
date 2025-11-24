FROM python:3.11-slim

WORKDIR /app

# Install system dependencies for OpenCV and deep learning
RUN apt-get update && apt-get install -y \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender-dev \
    libgomp1 \
    libgl1 \
    libglib2.0-0 \
    libsm6 \
    libxrender1 \
    libxext6 \
    wget \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements and install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY . .

# Create directories for model weights and uploads
RUN mkdir -p /app/models /app/uploads /tmp/uploads

# Download YOLOv8 model (optional - can be done at runtime)
# RUN python -c "from ultralytics import YOLO; YOLO('yolov8n.pt')"

# Expose port (Cloud Run will set PORT env var)
EXPOSE 8080

# Use shell form to allow env var expansion
CMD exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8080} --workers 1
