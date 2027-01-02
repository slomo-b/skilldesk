export const tools = [
  {
    name: "create_ticket",
    description: "Create a support ticket",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string" },
        priority: { type: "string", enum: ["low", "medium", "high"] },
      },
      required: ["title"],
    },
  },
];

export function handleRequest(request) {
  // BUG: tools/list drops the schema, tools/call skips validation and returns the wrong shape
  if (request.method === "tools/list") return { tools: tools.map((tool) => tool.name) };
  if (request.method === "tools/call") return { content: [{ type: "text", text: "ok" }] };
  return { error: { code: -32601, message: "Method not found" } };
}
