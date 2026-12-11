export type ContentType = 'text' | 'caption' | 'transcript' | 'screenshot_description';

export interface DetectedPromise {
  creator_statement: string;
  promised_resource: string;
  resource_type: string;
  keyword_or_trigger: string | null;
  intended_audience: string;
  intended_outcome: string;
  confidence_score: number;
  evidence: string[];
}

export interface Intent {
  actual_user_problem: string;
  learning_or_action_goal: string;
  required_topics: string[];
  expected_format: string;
  target_audience: string;
  essential_features: string[];
}

export interface Alternative {
  title: string;
  description: string;
  source_url: string;
  resource_type: string;
  topics_covered: string[];
  source_type: 'official_documentation' | 'learning_resource' | 'curated_search_result' | 'demo_curated';
  trust_notes: string;
}

export interface Comparison {
  title: string;
  source_url: string;
  relevance_score: number;
  topic_coverage_score: number;
  audience_match_score: number;
  format_match_score: number;
  overall_match_score: number;
  missing_topics: string[];
  strengths: string[];
  explanation: string;
}

export interface Replacement {
  generated_title: string;
  generated_content: string;
  sections: Array<{ title: string; content: string }>;
  practical_steps: string[];
  recommended_resources: string[];
  limitations: string[];
  provenance_label: string;
}

const TITLE_PATTERNS: Array<[RegExp, string, string, string]> = [
  [/\b(python|py)\b/i, 'Python developer roadmap', 'roadmap', 'python'],
  [/\b(notes?|study\s+material|exam\s+notes?)\b/i, 'Study notes', 'study_notes', 'study'],
  [/\b(prompts?|ai\s+prompts?)\b/i, 'AI prompt collection', 'prompt_collection', 'prompt'],
  [/\b(template|business\s+template)\b/i, 'Template', 'template', 'template'],
  [/\b(roadmap|guide)\b/i, 'Roadmap or guide', 'guide', 'learning'],
];

export function extractPromise(content: string, contentType: ContentType): DetectedPromise {
  const normalized = content.trim();
  if (!normalized) throw new Error('content must not be empty');

  const evidence: string[] = [];
  const urlMatches = normalized.match(/https?:\/\/[^\s]+/gi);
  if (urlMatches?.length) {
    evidence.push(`URL supplied: ${urlMatches[0]}`);
    evidence.push('Accessible text, captions, transcript, screenshot description, or uploaded content is required for promise extraction');
  }
  const triggerMatch = normalized.match(/\b(comment|dm|direct message|message)\s+(?:me\s+)?([a-z][\w-]*)/i);
  const keyword = triggerMatch ? triggerMatch[2].toUpperCase() : null;
  const promiseMatch = normalized.match(/(?:comment|dm|direct message|message)[^.\n]*?(?:i(?:'ll| will)|we(?:'ll| will)).*$/i);
  if (promiseMatch) evidence.push(promiseMatch[0].trim());

  const pdfMatch = normalized.match(/\b(pdf|document|file|roadmap|guide|notes?|template|prompts?|checklist|study\s+material)\b/i);
  if (pdfMatch) evidence.push(`Resource phrase detected: ${pdfMatch[0]}`);
  evidence.push(`Input provided as ${contentType}`);

  let promisedResource = 'Promised resource';
  let resourceType = 'other';
  let domain = 'the requested subject';
  let matchKey = '';

  for (const [pattern, label, type, key] of TITLE_PATTERNS) {
    if (pattern.test(normalized)) {
      promisedResource = label;
      resourceType = type;
      domain = key;
      matchKey = key;
      break;
    }
  }

  if (/\bpdf\b/i.test(normalized)) promisedResource += ' PDF';

  const audience = /beginner|new|fresh|starter/i.test(normalized)
    ? 'Beginners'
    : /exam|student|study/i.test(normalized)
    ? 'Students'
    : 'General audience';

  let intendedOutcome = 'Receive useful guidance or material relevant to the promised topic';
  if (matchKey === 'python') intendedOutcome = 'Learn Python and become job-ready';
  if (matchKey === 'study') intendedOutcome = 'Prepare and study effectively for an exam or course';
  if (matchKey === 'prompt') intendedOutcome = 'Use effective prompts for a practical AI workflow';
  if (matchKey === 'template') intendedOutcome = 'Adapt a reusable template to complete a practical task';

  const confidence = evidence.length >= 2 && (triggerMatch || promiseMatch) ? 0.82 : 0.58;
  return {
    creator_statement: normalized,
    promised_resource: promisedResource,
    resource_type: resourceType,
    keyword_or_trigger: keyword,
    intended_audience: audience,
    intended_outcome: intendedOutcome,
    confidence_score: confidence,
    evidence,
  };
}

export function analyzeIntent(promise: DetectedPromise, intendedOutcome: string): Intent {
  const lower = `${promise.promised_resource} ${promise.creator_statement}`.toLowerCase();
  let topics: string[];
  let problem: string;

  if (/python|roadmap/i.test(lower)) {
    problem = 'A beginner needs a trustworthy sequence for learning Python and applying it in projects.';
    topics = ['Python fundamentals', 'Data structures', 'Libraries', 'Databases', 'APIs', 'Git', 'Deployment', 'Projects', 'Job preparation'];
  } else if (/notes?|study/i.test(lower)) {
    problem = 'The learner needs organized, complete study material for the subject and exam.';
    topics = ['Core concepts', 'Definitions', 'Worked examples', 'Revision summary', 'Practice questions'];
  } else if (/prompt/i.test(lower)) {
    problem = 'The user needs reusable, practical prompts that improve a repeatable AI workflow.';
    topics = ['Role and context', 'Task specification', 'Constraints', 'Input structure', 'Output format', 'Examples', 'Evaluation'];
  } else if (/template/i.test(lower)) {
    problem = 'The user needs a reusable structure that reduces the effort of starting a practical task.';
    topics = ['Purpose', 'Sections', 'Customization fields', 'Example values', 'Usage instructions'];
  } else {
    problem = 'The user needs an accessible and reliable substitute for the creator-promise resource.';
    topics = ['Core concepts', 'Practical examples', 'Action steps', 'Common mistakes', 'Further practice'];
  }

  return {
    actual_user_problem: problem,
    learning_or_action_goal: intendedOutcome || promise.intended_outcome,
    required_topics: topics,
    expected_format: promise.resource_type === 'roadmap' ? 'structured roadmap' : promise.resource_type.replace('_', ' '),
    target_audience: promise.intended_audience,
    essential_features: ['Clear structure', 'Actionable steps', 'Relevant examples', 'Transparent sourcing', 'Current and maintainable information'],
  };
}

export function curatedAlternatives(intent: Intent, promise: DetectedPromise): Alternative[] {
  const lower = `${promise.promised_resource} ${promise.creator_statement}`.toLowerCase();
  if (/python|roadmap/i.test(lower)) {
    return [
      {
        title: 'The official Python Tutorial',
        description: 'A maintained, beginner-friendly introduction to Python from the Python Software Foundation.',
        source_url: 'https://docs.python.org/3/tutorial/',
        resource_type: 'official documentation',
        topics_covered: ['Python fundamentals', 'Data structures', 'Libraries'],
        source_type: 'official_documentation',
        trust_notes: 'Official primary source; availability and currency should be checked directly.',
      },
      {
        title: 'Python Developer Roadmap',
        description: 'A community-maintained visual roadmap covering Python learning paths and adjacent skills.',
        source_url: 'https://roadmap.sh/python',
        resource_type: 'roadmap',
        topics_covered: ['Python fundamentals', 'Libraries', 'APIs', 'Git', 'Deployment', 'Job preparation'],
        source_type: 'learning_resource',
        trust_notes: 'Third-party roadmap; treat recommendations as a guide and verify skills against current requirements.',
      },
    ];
  }
  return [];
}

export async function searchAlternatives(intent: Intent, promise: DetectedPromise): Promise<{ alternatives: Alternative[]; mode: string; message: string }> {
  const key = process.env.TAVILY_API_KEY?.trim();
  if (!key) {
    const alternatives = curatedAlternatives(intent, promise);
    if (alternatives.length) {
      return { alternatives, mode: 'curated_demo', message: 'No search API is configured. Returning clearly labelled curated demo alternatives.' };
    }
    return { alternatives: [], mode: 'demo_no_search', message: 'No TAVILY_API_KEY is configured and no reliable curated result is available for this topic. Add a search-provider key or use the generated replacement.' };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const query = `${intent.actual_user_problem} ${intent.required_topics.slice(0, 5).join(' ')}`;
    const response = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: key, query, search_depth: 'basic', max_results: 5 }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Tavily returned HTTP ${response.status}`);
    const data = await response.json() as { results?: Array<{ title?: string; content?: string; url?: string }> };
    const alternatives: Alternative[] = (data.results || [])
      .filter((item) => typeof item.url === 'string' && typeof item.title === 'string')
      .map((item) => ({
        title: item.title!,
        description: item.content || 'Search result description not provided.',
        source_url: item.url!,
        resource_type: promise.resource_type,
        topics_covered: intent.required_topics.filter((topic) => `${item.title} ${item.content || ''}`.toLowerCase().includes(topic.toLowerCase().split(' ')[0])),
        source_type: 'curated_search_result',
        trust_notes: 'Returned by configured Tavily search. URL existence and source quality require independent verification.',
      }));
    const unique = Array.from(new Map(alternatives.map((item) => [item.source_url, item])).values());
    return { alternatives: unique, mode: 'tavily', message: `Search completed using the configured Tavily provider; ${unique.length} unique result(s) returned.` };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown search-provider error';
    return { alternatives: [], mode: 'search_error', message: `Search provider failed: ${message}` };
  } finally {
    clearTimeout(timeout);
  }
}

export function compareAlternatives(originalDescription: string, requiredTopics: string[], alternatives: Alternative[]): Comparison[] {
  return alternatives.map((alternative) => {
    const haystack = `${alternative.title} ${alternative.description} ${alternative.topics_covered.join(' ')}`.toLowerCase();
    const covered = requiredTopics.filter((topic) => haystack.includes(topic.toLowerCase().split(' ')[0]) || alternative.topics_covered.some((item) => item.toLowerCase() === topic.toLowerCase()));
    const missing = requiredTopics.filter((topic) => !covered.includes(topic));
    const topicCoverage = requiredTopics.length ? covered.length / requiredTopics.length : 0;
    const relevance = originalDescription ? (topicCoverage * 0.75 + 0.15) : topicCoverage;
    const audienceMatch = /python|roadmap|learning|guide/i.test(haystack) ? 0.85 : 0.65;
    const formatMatch = /roadmap|guide|documentation|tutorial/i.test(haystack) ? 0.85 : 0.65;
    const overall = relevance * 0.4 + topicCoverage * 0.35 + audienceMatch * 0.15 + formatMatch * 0.1;

    const strengths = covered.slice(0, 4);
    if (!strengths.length) strengths.push('Matches the general problem area');

    return {
      title: alternative.title,
      source_url: alternative.source_url,
      relevance_score: round(relevance),
      topic_coverage_score: round(topicCoverage),
      audience_match_score: round(audienceMatch),
      format_match_score: round(formatMatch),
      overall_match_score: round(overall),
      missing_topics: missing,
      strengths,
      explanation: `estimate: ${strengths.length} matching topic(s); coverage is based on title, description, and declared topics. This is not an objective guarantee.`, 
    };
  }).sort((a, b) => b.overall_match_score - a.overall_match_score);
}

export function generateReplacement(intent: Intent, preferredFormat?: string): Replacement {
  const format = preferredFormat?.trim() || intent.expected_format;
  const lower = intent.actual_user_problem.toLowerCase();
  let title: string;
  let sections: Replacement['sections'];

  if (/python|job-ready/i.test(lower)) {
    title = 'AI-Generated Beginner-to-Job-Ready Python Roadmap';
    sections = [
      { title: 'Foundation', content: 'Install Python, learn syntax, variables, types, conditions, loops, functions, modules, and debugging.' },
      { title: 'Core Practice', content: 'Practice data structures, file handling, exceptions, classes, testing, and standard-library modules.' },
      { title: 'Applied Skills', content: 'Build CLI tools, work with SQL, use APIs and HTTP, learn Git, and deploy a small web application.' },
      { title: 'Job Preparation', content: 'Create three portfolio projects, write clear READMEs, practice interviews, and prepare a focused resume.' },
    ];
  } else if (/study|exam/i.test(lower)) {
    title = 'AI-Generated Study Notes and Revision Plan';
    sections = intent.required_topics.map((topic) => ({ title: topic, content: `Create a concise explanation, one worked example, and five recall questions for ${topic}.` }));
  } else if (/prompt/i.test(lower)) {
    title = 'AI-Generated Practical Prompt Collection';
    sections = [
      { title: 'Prompt 1: Task Planner', content: 'Act as a practical planning assistant. Ask clarifying questions, create a step-by-step plan, identify risks, and request missing inputs.' },
      { title: 'Prompt 2: Critique and Improve', content: 'Evaluate the supplied work against clear criteria, identify the highest-impact issues, and provide an improved revision.' },
      { title: 'Prompt 3: Structured Research', content: 'Research a topic from provided sources, separate facts from assumptions, and cite every source.' },
    ];
  } else if (/template/i.test(lower)) {
    title = 'AI-Generated Reusable Template';
    sections = intent.required_topics.map((topic, index) => ({
      title: topic,
      content: index === 0
        ? 'Define the task name, owner, audience, objective, deadline, and success criteria.'
        : `Provide a ready-to-use field or checklist for ${topic}, with one example and one instruction for customization.`,
    }));
  } else {
    title = 'AI-Generated Practical Replacement Resource';
    sections = intent.required_topics.map((topic) => ({ title: topic, content: `Explain the concept, provide a practical example, and list one action step for ${topic}.` }));
  }

  const steps = sections.map((section, index) => `Step ${index + 1}: Complete ${section.title} using the section guidance.`);
  return {
    generated_title: title,
    generated_content: `${title}\n\n${sections.map((section) => `## ${section.title}\n${section.content}`).join('\n\n')}`,
    sections,
    practical_steps: steps,
    recommended_resources: ['Use official documentation for the subject when available', 'Cross-check examples against current primary sources'],
    limitations: ['Generated locally from structured heuristics, not from a private creator file', 'May be incomplete; users should verify current details and accuracy'],
    provenance_label: 'AI-generated replacement - not the creator\'s original resource.',
  };
}

export function round(value: number): number {
  return Math.round(Math.min(1, Math.max(0, value)) * 100) / 100;
}
