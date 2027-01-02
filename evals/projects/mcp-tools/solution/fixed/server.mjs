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
  if (request.method === "tools/list") {
    return { tools: tools.map((tool) => ({ ...tool })) };
  }
  if (request.method === "tools/call") {
    const name = request.params?.name;
    const args = request.params?.arguments ?? {};
    const tool = tools.find((candidate) => candidate.name === name);
    if (!tool) return { isError: true, content: [{ type: "text", text: `Unknown tool: ${String(name)}` }] };
    const missing = (tool.inputSchema.required ?? []).filter((key) => args[key] === undefined || args[key] === null || args[key] === "");
    if (missing.length > 0) {
      return { isError: true, content: [{ type: "text", text: `Missing required arguments: ${missing.join(", ")}` }] };
    }
    return { content: [{ type: "text", text: `Created ticket "${args.title}" with priority ${args.priority ?? "medium"}` }] };
  }
  return { error: { code: -32601, message: "Method not found" } };
}
