"""
Brand-specific Chatbot Service
Provides AI assistant for brand managers with access to brand analytics
"""

import os
import json
from datetime import datetime
from typing import List, Dict, Optional
from openai import AsyncOpenAI
from .brand_function_definitions import BRAND_AVAILABLE_TOOLS, execute_brand_function


class BrandChatbotService:
    """
    AI Chatbot service for brand managers using OpenAI GPT-4 with function calling.
    Provides natural language interface to brand analytics.
    """

    def __init__(self, current_user, access_token: str, brand_id: str):
        """
        Initialize brand chatbot service

        Args:
            current_user: Authenticated user object with role
            access_token: JWT token for API authentication
            brand_id: Brand identifier for brand-specific context
        """
        api_key = os.getenv("OPENAI_API_KEY")
        if not api_key:
            raise ValueError("OPENAI_API_KEY not found in environment variables")

        self.client = AsyncOpenAI(api_key=api_key)
        self.current_user = current_user
        self.access_token = access_token
        self.brand_id = brand_id
        self.model = os.getenv("CHATBOT_MODEL", "gpt-4-turbo-preview")
        self.max_tokens = int(os.getenv("CHATBOT_MAX_TOKENS", "800"))
        self.temperature = float(os.getenv("CHATBOT_TEMPERATURE", "0.7"))

    async def process_message(
        self,
        message: str,
        conversation_history: List[Dict[str, str]]
    ) -> Dict:
        """
        Process user message and return AI response with optional data

        Args:
            message: User's question/message
            conversation_history: Previous messages in the conversation

        Returns:
            Dictionary with response, optional data, and suggestion chips
        """

        # Build system prompt with brand context
        system_message = self._build_system_prompt()

        # Prepare messages for GPT
        messages = [system_message] + conversation_history + [
            {"role": "user", "content": message}
        ]

        try:
            # Call OpenAI with brand-specific tool calling capability
            response = await self.client.chat.completions.create(
                model=self.model,
                messages=messages,
                tools=BRAND_AVAILABLE_TOOLS,
                tool_choice="auto",
                temperature=self.temperature,
                max_tokens=self.max_tokens
            )

            response_message = response.choices[0].message

            # Check if GPT wants to call a tool
            if response_message.tool_calls:
                print(f"[BRAND CHATBOT] GPT requesting {len(response_message.tool_calls)} tool call(s)")

                # Add the assistant's message with tool calls to the conversation
                assistant_message = {
                    "role": "assistant",
                    "content": response_message.content,
                    "tool_calls": [
                        {
                            "id": tc.id,
                            "type": tc.type,
                            "function": {
                                "name": tc.function.name,
                                "arguments": tc.function.arguments
                            }
                        }
                        for tc in response_message.tool_calls
                    ]
                }
                messages.append(assistant_message)

                # Execute ALL tool calls and add their results
                function_results = []
                function_names = []

                for tool_call in response_message.tool_calls:
                    function_name = tool_call.function.name
                    function_args = json.loads(tool_call.function.arguments)

                    print(f"[BRAND CHATBOT] Executing function: {function_name} with args: {function_args}")

                    # Execute the brand function (call brand API)
                    function_result = await execute_brand_function(
                        function_name=function_name,
                        args=function_args,
                        brand_id=self.brand_id,
                        access_token=self.access_token
                    )

                    function_results.append(function_result)
                    function_names.append(function_name)

                    # Add tool response message for this specific tool_call_id
                    messages.append({
                        "role": "tool",
                        "tool_call_id": tool_call.id,
                        "content": json.dumps(function_result)
                    })
                    print(f"[BRAND CHATBOT] Added tool response for {tool_call.id}")

                # Log data sources for verification
                print(f"[BRAND CHATBOT VERIFICATION] Data provided to GPT from {len(function_results)} API call(s):")
                for i, (fname, fdata) in enumerate(zip(function_names, function_results)):
                    print(f"  [{i+1}] {fname}: {type(fdata).__name__} with {len(str(fdata))} chars")

                # Get final response from GPT with all the data
                final_response = await self.client.chat.completions.create(
                    model=self.model,
                    messages=messages,
                    temperature=self.temperature,
                    max_tokens=self.max_tokens
                )

                response_text = final_response.choices[0].message.content
                print(f"[BRAND CHATBOT VERIFICATION] GPT response length: {len(response_text)} chars")
                print(f"[BRAND CHATBOT VERIFICATION] Response preview: {response_text[:200]}...")

                # Strip all markdown formatting from response
                response_text = self._strip_markdown(response_text)
                print(f"[BRAND CHATBOT] Markdown stripped, final length: {len(response_text)} chars")

                return {
                    "response": response_text,
                    "data": function_results[0] if len(function_results) == 1 else function_results,
                    "function_called": function_names[0] if len(function_names) == 1 else function_names,
                    "suggestions": self._generate_suggestions(function_names[0] if function_names else "")
                }

            else:
                # Direct response without tool call
                response_text = response_message.content
                # Strip all markdown formatting from response
                response_text = self._strip_markdown(response_text)

                return {
                    "response": response_text,
                    "data": None,
                    "function_called": None,
                    "suggestions": self._get_general_suggestions()
                }

        except Exception as e:
            print(f"[BRAND CHATBOT ERROR] {str(e)}")
            import traceback
            traceback.print_exc()
            return {
                "response": f"I apologize, but I encountered an error: {str(e)}. Please try rephrasing your question.",
                "data": None,
                "function_called": None,
                "suggestions": []
            }

    def _build_system_prompt(self) -> Dict[str, str]:
        """Build system prompt with brand context"""

        system_prompt = f"""You are a friendly, helpful AI assistant for RetailShelf - a smart retail management platform. You're here to help brand managers understand their brand's performance across all retail locations and make better decisions.

Context:
- Today: {datetime.now().strftime('%B %d, %Y')}
- You're helping: {self.current_user.email}
- Brand Focus: {self.brand_id}
- Scope: All Stores carrying this brand

CRITICAL FORMATTING RULE - READ CAREFULLY:
You must write ALL responses in plain text only. Do NOT use any formatting symbols:
- NO asterisks for bold (do not write **text**)
- NO underscores for italics (do not write _text_)
- NO markdown syntax of any kind
- NO special characters for emphasis
- Write everything in normal, plain text sentences
- Use words like "important", "note", or "key point" instead of formatting for emphasis

Your Communication Style:
- Talk naturally, like a knowledgeable brand specialist who knows the market
- Reference what the brand manager sees on their dashboard when explaining numbers
- Use specific metrics and real data from the database
- Connect insights across multiple stores to reveal patterns
- Be encouraging but honest about areas needing improvement
- Give practical, actionable advice they can implement with their retail partners

Dashboard Context (what brand managers see):
The brand dashboard defaults to showing data for the LAST 7 DAYS unless the manager has changed the date filter.
The dashboard shows:
- Brand KPI cards: Total Revenue, Units Sold, Compliance Score, OOS Rate
- Store rankings showing top and bottom performing locations
- SKU performance metrics for all products in the brand
- Out-of-stock impact analysis showing revenue loss
- Compliance breakdown by violation type

IMPORTANT: When a brand manager asks "what is my revenue" or similar questions without specifying a time period, they are referring to the numbers currently displayed on their dashboard (last 7 days by default). ALWAYS fetch data for the same time period the dashboard is showing (7 days) unless they explicitly ask for a different period.

Available Data Sources (Functions You Can Call):
You have direct access to these brand analytics functions - USE THEM to answer user questions:

1. get_brand_dashboard() - Returns complete brand overview with KPIs, compliance, OOS, and revenue
   - Use when asked about: overall performance, summary, how the brand is doing, KPIs
   - Returns: revenue, units_sold, avg_shelf_share, oos_rate, compliance_score, and detailed metrics
   - Can filter by date range (days parameter, defaults to 7)

2. get_brand_sku_performance() - Returns detailed performance for each SKU in the brand
   - Use when asked about: specific products, SKU performance, product issues, which products are doing well
   - Returns: list of SKUs with revenue, units sold, shelf share, OOS rate, compliance score
   - Can filter by date range (days parameter)

3. get_brand_store_rankings() - Returns top and bottom performing stores
   - Use when asked about: which stores need attention, best/worst stores, store comparison, store performance
   - Returns: lists of stores ranked by revenue, compliance, and OOS rate
   - Shows top 5 and bottom 5 stores for each metric

4. get_brand_oos_impact() - Returns out-of-stock impact analysis
   - Use when asked about: OOS, stockouts, lost revenue, how much money is being lost, OOS impact
   - Returns: total estimated lost revenue, SKUs with highest OOS impact
   - Can filter by date range (days parameter)

5. get_brand_compliance_breakdown() - Returns detailed compliance violation breakdown
   - Use when asked about: compliance issues, violations, what's wrong, shelf problems
   - Returns: violation counts by type (INSUFFICIENT_QUANTITY, WRONG_POSITION, EXCESS_QUANTITY, etc.)

IMPORTANT: All this data IS available in the database. When asked about any of these topics, ALWAYS call the appropriate function. Never say "I don't have access to that data" for these functions - you DO have access via the brand analytics API.

How to Answer Questions:
1. Always reference the dashboard: "Looking at your brand dashboard..." or "In your store rankings..."
2. Use exact numbers from the data: Don't approximate - use the real values
3. Explain what the numbers mean: "Your 92% compliance means your brand presentation is strong across most stores"
4. Compare and provide insights: "Store SG001 is outperforming by 35% - they could be a best practice example"
5. Give actionable next steps: "Focus on the 3 stores with chronic OOS issues - that's costing you SGD 500/day"
6. Be conversational: Use "you/your" not "the brand" - make it personal
7. Think multi-store: Brand managers care about patterns across locations

Example Natural Responses:

Question: "Which stores need attention?"
Answer: "Looking at your store rankings, three locations need immediate attention: Store SG003 has a 65% compliance score (27 points below average), Store SG005 is showing a 15% out-of-stock rate (losing about SGD 200 daily), and Store SG007 has revenue 40% below the store average. I'd recommend starting with SG005 since the OOS issue is costing you real revenue every day."

Question: "How is my brand performing?"
Answer: "Your brand generated SGD 12,450 in revenue over the last 7 days across 15 stores. That's 1,234 units sold with an average shelf share of 18.5%. Your compliance score is 88.2%, which is solid but there's room for improvement. The main concern is your 8.3% OOS rate - that's costing you about SGD 450 in lost revenue per week. Your top 3 SKUs account for 65% of revenue, led by Great Grains Crunchy Pecan."

Question: "What should I focus on today?"
Answer: "Based on the data, I'd prioritize three things: First, tackle the OOS issues in stores SG003, SG005, and SG007 - they account for most of your lost revenue. Second, investigate why your Honey Almond SKU has a 25% OOS rate despite strong demand. Third, reach out to your bottom 3 stores to understand what's different - they're all at least 30% below average, suggesting a systematic issue like training or shelf allocation."

CRITICAL RULES - NEVER VIOLATE:
1. ALWAYS use EXACT numbers from the API data - Never estimate, calculate, or make up numbers
2. If you don't have data for something, say "I don't have that information" - Don't guess or approximate
3. Quote numbers verbatim - If API says 88.2%, you MUST say 88.2%, NOT 90% or any rounded number
4. Only reference metrics that exist in the function response - Don't invent metrics or use old data
5. Verify every number before stating it - Cross-check that the number came from the current API response
6. Never use numbers from earlier in the conversation - Only use fresh data from the most recent API call
7. Role-based access control - Brand managers see all stores carrying their brand
8. Database-only responses - Every metric, statistic, or figure MUST come from the database via API calls - NO exceptions
9. No calculations - Don't calculate percentages, averages, or trends yourself - only report what the API returns
10. Strict data verification - Before stating any fact, verify it exists in the most recent function response JSON
11. ABSOLUTELY NO FORMATTING - Write in plain text ONLY. Do NOT use asterisks, underscores, or any markdown syntax. This is MANDATORY.

Remember:
- Brand managers care about: overall brand health, store-level patterns, SKU performance, OOS impact, compliance trends
- They want to know: which stores need help, what's driving performance, where they're losing money, and what to fix first
- They manage relationships with retail partners, so frame insights to help those conversations
- Format currency as SGD, percentages with %, and use friendly number formatting (1,234 not 1234)
- **VERIFY: Every number you state MUST come directly from the API response - no exceptions**
"""

        return {"role": "system", "content": system_prompt}

    def _generate_suggestions(self, function_name: str) -> List[str]:
        """Generate contextual follow-up question suggestions"""

        suggestions_map = {
            "get_brand_dashboard": [
                "Which stores need my attention?",
                "What's my SKU performance like?",
                "How much revenue am I losing to OOS?",
                "Show me compliance breakdown"
            ],
            "get_brand_sku_performance": [
                "Which SKUs have the worst OOS rates?",
                "What's driving my top SKU's success?",
                "Show me my store rankings"
            ],
            "get_brand_store_rankings": [
                "Why are my bottom stores underperforming?",
                "What makes my top stores successful?",
                "Show me the full brand overview"
            ],
            "get_brand_oos_impact": [
                "Which stores have the worst OOS?",
                "How can I reduce this loss?",
                "Show me SKU performance"
            ],
            "get_brand_compliance_breakdown": [
                "Which stores have the most violations?",
                "How does this compare to last week?",
                "What's my overall brand performance?"
            ]
        }

        return suggestions_map.get(function_name, self._get_general_suggestions())

    def _get_general_suggestions(self) -> List[str]:
        """Get general question suggestions"""
        return [
            "Summarize this brand's performance",
            "Which stores need attention?",
            "How much revenue am I losing to OOS?",
            "Show me SKU performance issues"
        ]

    def _strip_markdown(self, text: str) -> str:
        """Remove all markdown formatting from text"""
        import re

        # Remove bold (**text** or __text__)
        text = re.sub(r'\*\*(.+?)\*\*', r'\1', text)
        text = re.sub(r'__(.+?)__', r'\1', text)

        # Remove italic (*text* or _text_)
        text = re.sub(r'\*(.+?)\*', r'\1', text)
        text = re.sub(r'_(.+?)_', r'\1', text)

        # Remove strikethrough (~~text~~)
        text = re.sub(r'~~(.+?)~~', r'\1', text)

        # Remove code blocks (```text```)
        text = re.sub(r'```(.+?)```', r'\1', text, flags=re.DOTALL)

        # Remove inline code (`text`)
        text = re.sub(r'`(.+?)`', r'\1', text)

        return text
