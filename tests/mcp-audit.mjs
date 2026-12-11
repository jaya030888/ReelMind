import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const endpoint = process.env.MCP_ENDPOINT || 'http://localhost:3003/mcp';
const client = new Client(
  { name: 'sutra-independent-audit', version: '1.0.0' },
  { capabilities: {} },
);
const transport = new StreamableHTTPClientTransport(new URL(endpoint));

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function parseToolResult(result) {
  assert(result && Array.isArray(result.content), 'Tool returned no MCP content array');
  const text = result.content.find((item) => item.type === 'text')?.text;
  assert(typeof text === 'string', 'Tool returned no text content');
  return JSON.parse(text);
}

async function call(name, args) {
  const result = await client.callTool({ name, arguments: args });
  if (result.isError) {
    return { isError: true, content: result.content };
  }
  return parseToolResult(result);
}

await client.connect(transport);

const catalog = await client.listTools();
const names = new Set(catalog.tools.map((tool) => tool.name));
const required = [
  'extract_creator_promise',
  'understand_resource_intent',
  'find_alternative_resources',
  'compare_resource_equivalence',
  'generate_replacement_resource',
  'recover_promised_resource',
];

console.log(JSON.stringify({ discoveredTools: [...names] }, null, 2));
for (const name of required) assert(names.has(name), `Missing registered tool: ${name}`);

const invalid = await client.callTool({
  name: 'extract_creator_promise',
  arguments: { content: '   ', content_type: 'text' },
});
assert(invalid.isError === true, 'Empty content did not produce an MCP tool error');
console.log('PASS invalid-input handling', JSON.stringify(invalid));

const extraction = await call('extract_creator_promise', {
  content: "Comment PYTHON and I'll send you my beginner roadmap PDF.",
  content_type: 'caption',
});
assert(extraction.promised_resource.toLowerCase().includes('python'), 'Python extraction failed');
console.log('PASS extract_creator_promise', JSON.stringify(extraction));

const intent = await call('understand_resource_intent', {
  promised_resource: extraction.promised_resource,
  creator_statement: extraction.creator_statement,
  intended_outcome: extraction.intended_outcome,
});
assert(intent.required_topics.includes('Python fundamentals'), 'Python intent topics missing');
assert(intent.target_audience === 'Beginners', 'Beginner audience was not inferred');
assert(intent.expected_format === 'structured roadmap', 'Roadmap format was not inferred');
console.log('PASS understand_resource_intent', JSON.stringify(intent));

const finder = await call('find_alternative_resources', {
  actual_user_problem: intent.actual_user_problem,
  required_topics: intent.required_topics,
  resource_type: extraction.resource_type,
  target_audience: intent.target_audience,
});
assert(Array.isArray(finder.alternatives), 'Alternative list missing');
assert(['curated_demo', 'tavily', 'demo_no_search', 'search_error'].includes(finder.search_mode), 'Search mode missing');
console.log('PASS find_alternative_resources', JSON.stringify(finder));

const comparison = await call('compare_resource_equivalence', {
  original_resource_description: extraction.promised_resource,
  required_topics: intent.required_topics,
  alternatives: finder.alternatives,
});
assert(Array.isArray(comparison.comparisons), 'Comparison list missing');
console.log('PASS compare_resource_equivalence', JSON.stringify(comparison));

const replacement = await call('generate_replacement_resource', {
  actual_user_problem: intent.actual_user_problem,
  required_topics: intent.required_topics,
  target_audience: intent.target_audience,
  preferred_format: 'roadmap',
});
assert(replacement.provenance_label.toLowerCase().includes('ai-generated'), 'Replacement provenance missing');
console.log('PASS generate_replacement_resource', JSON.stringify(replacement));

const recovery = await call('recover_promised_resource', {
  content: "Comment PYTHON and I'll send you my beginner roadmap PDF.",
  content_type: 'caption',
  user_goal: 'Become job-ready in Python',
  preferred_format: 'roadmap',
});
assert(recovery.detected_promise && recovery.interpreted_need, 'Recovery sections missing');
assert(recovery.provenance_disclaimer.includes("creator's original"), 'Recovery provenance missing');
console.log('PASS recover_promised_resource', JSON.stringify(recovery));

const history = await call('get_promise_history', { limit: 5 });
assert(Array.isArray(history.items), 'Promise history did not return an items array');
console.log('PASS get_promise_history', JSON.stringify(history));

await client.close();
