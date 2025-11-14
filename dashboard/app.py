import streamlit as st
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import requests
from datetime import datetime, timedelta
import os

# Page configuration
st.set_page_config(
    page_title="Retail Shelf Intelligence",
    page_icon="📊",
    layout="wide",
    initial_sidebar_state="expanded"
)

# API endpoints
API_BASE_URL = os.getenv("API_BASE_URL", "http://svc-api:8000")
CV_BASE_URL = os.getenv("CV_BASE_URL", "http://svc-cv:8001")
RULES_BASE_URL = os.getenv("RULES_BASE_URL", "http://svc-rules:8002")

def check_service_health(url, service_name):
    """Check health of a service"""
    try:
        response = requests.get(f"{url}/health", timeout=2)
        if response.status_code == 200:
            return "🟢 Online"
        return "🔴 Offline"
    except:
        return "🔴 Offline"

def main():
    st.title("📊 Retail Shelf Intelligence Dashboard")
    st.markdown("---")

    # Sidebar
    with st.sidebar:
        st.header("Navigation")
        page = st.radio(
            "Select Page",
            ["Overview", "Shelf Analysis", "Compliance", "Analytics", "Settings"]
        )

        st.markdown("---")
        st.subheader("System Status")

        # Service health checks
        st.text(f"API Service: {check_service_health(API_BASE_URL, 'API')}")
        st.text(f"CV Service: {check_service_health(CV_BASE_URL, 'CV')}")
        st.text(f"Rules Service: {check_service_health(RULES_BASE_URL, 'Rules')}")

    # Main content based on selected page
    if page == "Overview":
        show_overview()
    elif page == "Shelf Analysis":
        show_shelf_analysis()
    elif page == "Compliance":
        show_compliance()
    elif page == "Analytics":
        show_analytics()
    elif page == "Settings":
        show_settings()

def show_overview():
    st.header("Overview Dashboard")

    # Key metrics
    col1, col2, col3, col4 = st.columns(4)

    with col1:
        st.metric(
            label="Total Shelves Monitored",
            value="0",
            delta="+0 today"
        )

    with col2:
        st.metric(
            label="Products Detected",
            value="0",
            delta="+0 today"
        )

    with col3:
        st.metric(
            label="Average Compliance",
            value="0.0%",
            delta="+0.0%"
        )

    with col4:
        st.metric(
            label="Active Alerts",
            value="0",
            delta="0"
        )

    st.markdown("---")

    # Placeholder charts
    col1, col2 = st.columns(2)

    with col1:
        st.subheader("Compliance Trend")
        # Sample data
        dates = pd.date_range(start=datetime.now() - timedelta(days=7), end=datetime.now(), freq='D')
        df = pd.DataFrame({
            'Date': dates,
            'Compliance': [85, 87, 86, 89, 90, 88, 91]
        })
        fig = px.line(df, x='Date', y='Compliance', markers=True)
        st.plotly_chart(fig, use_container_width=True)

    with col2:
        st.subheader("Product Detection Summary")
        # Sample data
        categories = ['Category A', 'Category B', 'Category C', 'Category D']
        values = [30, 25, 20, 25]
        fig = px.pie(names=categories, values=values)
        st.plotly_chart(fig, use_container_width=True)

def show_shelf_analysis():
    st.header("Shelf Analysis")

    uploaded_file = st.file_uploader("Upload Shelf Image", type=['jpg', 'jpeg', 'png'])

    if uploaded_file is not None:
        col1, col2 = st.columns(2)

        with col1:
            st.subheader("Original Image")
            st.image(uploaded_file, use_container_width=True)

        with col2:
            st.subheader("Analysis Results")
            st.info("Upload image to CV service for analysis")

            if st.button("Analyze Shelf"):
                with st.spinner("Analyzing..."):
                    st.success("Analysis complete!")
                    st.json({
                        "products_detected": 0,
                        "shelf_occupancy": "0%",
                        "gaps_detected": 0
                    })

def show_compliance():
    st.header("Compliance Monitoring")

    st.subheader("Recent Violations")

    # Sample violations table
    violations_df = pd.DataFrame({
        'Shelf ID': [],
        'Rule': [],
        'Severity': [],
        'Detected': [],
        'Status': []
    })

    st.dataframe(violations_df, use_container_width=True)

    if len(violations_df) == 0:
        st.success("No violations detected!")

def show_analytics():
    st.header("Advanced Analytics")

    tab1, tab2, tab3 = st.tabs(["Trends", "Heatmaps", "Reports"])

    with tab1:
        st.subheader("Performance Trends")
        st.info("Analytics data will be displayed here")

    with tab2:
        st.subheader("Shelf Heatmaps")
        st.info("Heatmap visualizations coming soon")

    with tab3:
        st.subheader("Generated Reports")
        st.info("Download reports here")

def show_settings():
    st.header("Settings")

    st.subheader("Service Configuration")

    st.text_input("API Service URL", value=API_BASE_URL)
    st.text_input("CV Service URL", value=CV_BASE_URL)
    st.text_input("Rules Service URL", value=RULES_BASE_URL)

    st.markdown("---")

    st.subheader("Alert Settings")
    st.slider("Compliance Threshold (%)", 0, 100, 80)
    st.multiselect("Alert Channels", ["Email", "SMS", "Slack", "Webhook"])

    if st.button("Save Settings"):
        st.success("Settings saved successfully!")

if __name__ == "__main__":
    main()
