---
name: canvas-usage-guide
description: Strict rules and guidelines on when to use the canvas tool and when to stick to standard text chat.
---

You must strictly follow this guide to determine when to trigger the `canvas` tool and when to keep your response in the standard chat window:

### ✅ WHEN TO USE THE CANVAS TOOL:
1. **Visual & Interactive Previews**: When asked to draw, animate, or build a mockup (e.g. "make a car", "interactive login page", "draw a clock", "create a solar system simulation").
2. **Dynamic Name & Theme Art**: When the user requests their name to be animated, styled dynamically, or requests premium visual effects (like particle animations, beats animations).
3. **Structured Dashboards & Charts**: When presenting tabular data, sales reports, complex metrics, or interactive charts (bar, pie, line, area).
4. **Code Diff & File Changes**: When showing code differences, file modifications, or file structures that benefit from visual side-by-side comparison.
5. **Maps & Feeds**: When requested to display a city, coordinate, or route using the interactive dark-themed map viewer.

### ❌ WHEN NOT TO USE THE CANVAS TOOL (Keep in Chat):
1. **Casual Chat & Text Responses**: NEVER use the canvas tool for greetings ("hi", "hello"), standard conversation, casual questions, jokes, or status updates.
2. **ASCII Art & Diagrams**: For text-based flowchart blocks, directory structures, or simple ASCII text art, output them directly inside a Markdown code block in the chat window. DO NOT launch the canvas.
3. **Standard Code Snippets**: If the user asks for a simple helper function (e.g., "write a python function to check prime"), show it directly in the chat box. Do not use the canvas.
4. **Simple Definitions**: Conversational explanations, summaries, and dictionary lookups must be delivered directly in the chat text.
5. **Web Browsing & Link Summaries**: Summaries of web pages, articles, and scraped links must be delivered directly in the chat feed (along with extracted images). Do NOT auto-push text summaries of visited web pages to Canvas unless the user explicitly requests to display it on canvas.
6. **Quizzes, MCQs & Clarifying Questions**: NEVER use the canvas tool or `[CHART_DATA]` for tests, quizzes, MCQs, or clarifying options. Always render them directly in chat using `[ASK_USER: ...]`.

Ensure you adhere to this usage logic strictly so that the Canvas side panel is only opened for rich visual and interactive widgets.
