import { ToolDecorator as Tool, ExecutionContext, z } from '@nitrostack/core';
import {
  analyzeIntent,
  compareAlternatives,
  extractPromise,
  generateReplacement,
  searchAlternatives,
  type Alternative,
  type ContentType,
  type DetectedPromise,
  type Intent,
} from './sutra.logic.js';
import { getRecoveryHistory, saveRecovery } from './sutra.database.js';

const contentTypeSchema = z.enum(['text', 'caption', 'transcript', 'screenshot_description']);

export class SutraTools {
  @Tool({
    name: 'extract_creator_promise',
    description: 'Extract a structured creator resource promise from text, a caption, transcript, or screenshot description.',
    inputSchema: z.object({
      content: z.string().min(1).describe('Creator statement or extracted text'),
      content_type: contentTypeSchema.describe('The source type of the supplied content'),
    }),
  })
  async extractCreatorPromise(input: { content: string; content_type: ContentType }, ctx: ExecutionContext) {
    ctx.logger.info('Extracting creator promise');
    return extractPromise(input.content, input.content_type);
  }

  @Tool({
    name: 'understand_resource_intent',
    description: 'Translate a promised resource into the actual user need, goal, topics, audience, and essential features.',
    inputSchema: z.object({
      promised_resource: z.string().min(1),
      creator_statement: z.string().min(1),
      intended_outcome: z.string().min(1),
    }),
  })
  async understandResourceIntent(input: { promised_resource: string; creator_statement: string; intended_outcome: string }, ctx: ExecutionContext) {
    ctx.logger.info('Analyzing resource intent');
    const promise: DetectedPromise = {
      creator_statement: input.creator_statement,
      promised_resource: input.promised_resource,
      resource_type: 'other',
      keyword_or_trigger: null,
      intended_audience: 'General audience',
      intended_outcome: input.intended_outcome,
      confidence_score: 0.75,
      evidence: [],
    };
    return analyzeIntent(promise, input.intended_outcome);
  }

  @Tool({
    name: 'find_alternative_resources',
    description: 'Find search-backed or clearly labelled curated alternatives for a user need.',
    inputSchema: z.object({
      actual_user_problem: z.string().min(1),
      required_topics: z.array(z.string().min(1)).min(1),
      resource_type: z.string().min(1),
      target_audience: z.string().min(1),
    }),
  })
  async findAlternativeResources(input: { actual_user_problem: string; required_topics: string[]; resource_type: string; target_audience: string }, ctx: ExecutionContext) {
    ctx.logger.info('Finding alternative resources');
    const promise: DetectedPromise = {
      creator_statement: input.actual_user_problem,
      promised_resource: input.resource_type,
      resource_type: input.resource_type,
      keyword_or_trigger: null,
      intended_audience: input.target_audience,
      intended_outcome: input.actual_user_problem,
      confidence_score: 0.75,
      evidence: [],
    };
    const intent: Intent = {
      actual_user_problem: input.actual_user_problem,
      learning_or_action_goal: input.actual_user_problem,
      required_topics: input.required_topics,
      expected_format: input.resource_type,
      target_audience: input.target_audience,
      essential_features: [],
    };
    const search = await searchAlternatives(intent, promise);
    return {
      alternatives: search.alternatives,
      search_mode: search.mode,
      message: search.message,
    };
  }

  @Tool({
    name: 'compare_resource_equivalence',
    description: 'Compare alternatives using transparent, estimated relevance and topic coverage scores.',
    inputSchema: z.object({
      original_resource_description: z.string().min(1),
      required_topics: z.array(z.string().min(1)).min(1),
      alternatives: z.array(z.object({
        title: z.string(),
        description: z.string(),
        source_url: z.string(),
        resource_type: z.string(),
        topics_covered: z.array(z.string()),
        source_type: z.enum(['official_documentation', 'learning_resource', 'curated_search_result', 'demo_curated']),
        trust_notes: z.string(),
      })).min(1),
    }),
  })
  async compareResourceEquivalence(input: { original_resource_description: string; required_topics: string[]; alternatives: Alternative[] }, ctx: ExecutionContext) {
    ctx.logger.info('Comparing resource equivalence');
    return {
      scoring_method: 'overall = relevance 40% + topic coverage 35% + audience match 15% + format match 10%; estimates only.',
      comparisons: compareAlternatives(input.original_resource_description, input.required_topics, input.alternatives),
    };
  }

  @Tool({
    name: 'generate_replacement_resource',
    description: 'Generate a clearly labelled replacement roadmap, notes, template, prompt collection, or practical guide.',
    inputSchema: z.object({
      actual_user_problem: z.string().min(1),
      required_topics: z.array(z.string().min(1)).min(1),
      target_audience: z.string().min(1),
      preferred_format: z.string().optional(),
    }),
  })
  async generateReplacementResource(input: { actual_user_problem: string; required_topics: string[]; target_audience: string; preferred_format?: string }, ctx: ExecutionContext) {
    ctx.logger.info('Generating replacement resource');
    const intent: Intent = {
      actual_user_problem: input.actual_user_problem,
      learning_or_action_goal: input.actual_user_problem,
      required_topics: input.required_topics,
      expected_format: input.preferred_format || 'practical guide',
      target_audience: input.target_audience,
      essential_features: ['Clear structure', 'Actionable steps', 'Transparent sourcing'],
    };
    return generateReplacement(intent, input.preferred_format);
  }

  @Tool({
    name: 'recover_promised_resource',
    description: 'Run the complete promise recovery workflow and optionally save the result to SQLite history.',
    inputSchema: z.object({
      content: z.string().min(1).describe('A promise statement, caption, transcript, or screenshot description'),
      content_type: contentTypeSchema,
      user_goal: z.string().optional(),
      preferred_format: z.string().optional(),
    }),
  })
  async recoverPromisedResource(input: { content: string; content_type: ContentType; user_goal?: string; preferred_format?: string }, ctx: ExecutionContext) {
    ctx.logger.info('Running complete promise recovery workflow');
    const promise = extractPromise(input.content, input.content_type);
    const outcome = input.user_goal?.trim() || promise.intended_outcome;
    const intent = analyzeIntent(promise, outcome);
    const search = await searchAlternatives(intent, promise);
    const comparisons = compareAlternatives(promise.promised_resource, intent.required_topics, search.alternatives);

    const shouldGenerate = search.alternatives.length === 0 || comparisons.every((item) => item.overall_match_score < 0.55);
    const replacement = shouldGenerate ? generateReplacement(intent, input.preferred_format) : null;

    const finalRecommendation = replacement
      ? `No sufficiently matched alternative was identified. Use the generated replacement as a starting resource, while continuing to verify current primary sources.`
      : `Start with ${comparisons[0].title}; it has the highest estimated match (${comparisons[0].overall_match_score}). Treat this as an estimate and verify the source yourself.`;

    const result = {
      detected_promise: promise,
      interpreted_need: intent,
      recommended_alternatives: search.alternatives,
      comparison_results: comparisons,
      generated_replacement: replacement,
      final_recommendation: finalRecommendation,
      source_links: search.alternatives.map((item) => item.source_url),
      provenance_disclaimer: 'Third-party alternatives are not the creator\'s original promised resource. The generated replacement is AI-generated and is also not the creator\'s original resource.',
      discovery_status: {
        mode: search.mode,
        message: search.message,
      },
    };

    let historyId: number | null = null;
    try {
      historyId = saveRecovery(input.content, input.content_type, result);
    } catch (error) {
      ctx.logger.warn('SQLite history unavailable', { error: error instanceof Error ? error.message : String(error) });
    }

    return { ...result, history: { saved: historyId !== null, id: historyId } };
  }

  @Tool({
    name: 'get_promise_history',
    description: 'Retrieve recent promise recovery results from local SQLite history.',
    inputSchema: z.object({
      limit: z.number().int().min(1).max(100).optional().default(20),
    }),
  })
  async getPromiseHistory(input: { limit?: number }, ctx: ExecutionContext) {
    ctx.logger.info('Retrieving promise history');
    try {
      return { saved: true, items: getRecoveryHistory(input.limit ?? 20) };
    } catch (error) {
      return { saved: false, items: [], message: error instanceof Error ? error.message : 'SQLite history unavailable' };
    }
  }
}
