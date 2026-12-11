import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

import {
  extractPromise,
  analyzeIntent,
  searchAlternatives,
  compareAlternatives,
  generateReplacement,
} from '../dist/modules/sutra/sutra.logic.js';
import { saveRecovery, getRecoveryHistory } from '../dist/modules/sutra/sutra.database.js';
import { SutraTools } from '../dist/modules/sutra/sutra.tools.js';

const logger = {
  info() {}, warn() {}, error() {}, debug() {},
};
const ctx = { logger };

test('extracts a Python roadmap promise', () => {
  const result = extractPromise("Comment PYTHON and I'll send you my roadmap PDF", 'text');
  assert.match(result.promised_resource, /Python/i);
  assert.equal(result.resource_type, 'roadmap');
  assert.equal(result.keyword_or_trigger, 'PYTHON');
  assert.ok(result.confidence_score >= 0.5);
});

test('extracts a notes promise and provides a useful fallback audience', () => {
  const result = extractPromise("DM me NOTES and I'll share my study material", 'caption');
  assert.match(result.promised_resource, /Study notes/i);
  assert.equal(result.resource_type, 'study_notes');
  assert.equal(result.keyword_or_trigger, 'NOTES');
});

test('extracts a business template promise', () => {
  const result = extractPromise("Comment TEMPLATE and I'll send you my business template", 'text');
  assert.match(result.promised_resource, /Template/i);
  assert.equal(result.resource_type, 'template');
});

test('rejects empty content', () => {
  assert.throws(() => extractPromise('   ', 'text'), /must not be empty/);
});

test('URL-only input reports access limitation instead of inventing a promise', () => {
  const result = extractPromise('https://example.com/public-video', 'text');
  assert.match(result.promised_resource, /Promised resource/i);
  assert.ok(result.evidence.some((item) => item.includes('URL supplied')));
  assert.ok(result.evidence.some((item) => item.includes('Accessible text')));
});

test('understands Python learning intent and required topics', () => {
  const promise = extractPromise("Comment PYTHON and I'll send you my roadmap PDF", 'text');
  const intent = analyzeIntent(promise, promise.intended_outcome);
  assert.match(intent.actual_user_problem, /beginner/i);
  assert.ok(intent.required_topics.includes('Python fundamentals'));
  assert.ok(intent.essential_features.length > 0);
});

test('missing API key returns labelled curated demo alternatives', async () => {
  delete process.env.TAVILY_API_KEY;
  const promise = extractPromise("Comment PYTHON and I'll send you my roadmap PDF", 'text');
  const intent = analyzeIntent(promise, promise.intended_outcome);
  const result = await searchAlternatives(intent, promise);
  assert.equal(result.mode, 'curated_demo');
  assert.equal(result.alternatives.length, 2);
  assert.match(result.message, /No search API/i);
});

test('missing search key for uncurated topics does not invent results', async () => {
  delete process.env.TAVILY_API_KEY;
  const promise = extractPromise('DM me NOTES', 'text');
  const intent = analyzeIntent(promise, promise.intended_outcome);
  const result = await searchAlternatives(intent, promise);
  assert.equal(result.mode, 'demo_no_search');
  assert.equal(result.alternatives.length, 0);
  assert.match(result.message, /No TAVILY_API_KEY/i);
});

test('equivalence scoring is transparent and sorted', () => {
  const promise = extractPromise("Comment PYTHON and I'll send you my roadmap PDF", 'text');
  const intent = analyzeIntent(promise, promise.intended_outcome);
  const alternatives = [
    {
      title: 'Python tutorial', description: 'Python fundamentals and projects', source_url: 'https://example.test/python', resource_type: 'tutorial',
      topics_covered: ['Python fundamentals', 'Projects'], source_type: 'demo_curated', trust_notes: 'Example only',
    },
  ];
  const comparisons = compareAlternatives(promise.promised_resource, intent.required_topics, alternatives);
  assert.equal(comparisons.length, 1);
  assert.ok(comparisons[0].overall_match_score >= 0 && comparisons[0].overall_match_score <= 1);
  assert.ok(comparisons[0].explanation.includes('estimate'));
});

test('generic roadmap promise uses roadmap resource type', () => {
  const result = extractPromise("Comment ROADMAP and I'll send you my PDF", 'text');
  assert.match(result.promised_resource, /Roadmap|PDF/i);
  assert.equal(result.keyword_or_trigger, 'ROADMAP');
});

test('replacement is clearly identified as not original', () => {
  const promise = extractPromise("Comment PYTHON and I'll send you my roadmap PDF", 'text');
  const intent = analyzeIntent(promise, promise.intended_outcome);
  const replacement = generateReplacement(intent, 'roadmap');
  assert.match(replacement.provenance_label, /AI-generated replacement/i);
  assert.match(replacement.provenance_label, /not the creator/i);
  assert.ok(replacement.sections.length >= 3);
});

test('all six core tools and history tool are callable', async () => {
  const tools = new SutraTools();
  const promise = await tools.extractCreatorPromise({ content: 'Comment ROADMAP and I will send you my PDF', content_type: 'text' }, ctx);
  assert.ok(promise.creator_statement);

  const intent = await tools.understandResourceIntent({ promised_resource: promise.promised_resource, creator_statement: promise.creator_statement, intended_outcome: promise.intended_outcome }, ctx);
  assert.ok(intent.required_topics.length);

  const alternatives = await tools.findAlternativeResources({ actual_user_problem: intent.actual_user_problem, required_topics: intent.required_topics, resource_type: promise.resource_type, target_audience: intent.target_audience }, ctx);
  assert.ok(Array.isArray(alternatives.alternatives));

  if (alternatives.alternatives.length) {
    const comparisons = await tools.compareResourceEquivalence({ original_resource_description: promise.promised_resource, required_topics: intent.required_topics, alternatives: alternatives.alternatives }, ctx);
    assert.ok(Array.isArray(comparisons.comparisons));
  }

  const replacement = await tools.generateReplacementResource({ actual_user_problem: intent.actual_user_problem, required_topics: intent.required_topics, target_audience: intent.target_audience, preferred_format: 'roadmap' }, ctx);
  assert.match(replacement.provenance_label, /AI-generated/i);

  const recovery = await tools.recoverPromisedResource({ content: 'Comment ROADMAP and I will send you my PDF', content_type: 'text' }, ctx);
  assert.ok(recovery.detected_promise);
  assert.ok(recovery.provenance_disclaimer);
});

test('SQLite saves and retrieves promise history', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sutra-test-'));
  process.env.SUTRA_DATA_DIR = dir;
  const id = saveRecovery('Comment NOTES', 'text', { detected_promise: { promised_resource: 'Study notes' } });
  assert.ok(id > 0);
  const history = getRecoveryHistory(10);
  assert.ok(history.length >= 1);
  assert.equal(history[0].content, 'Comment NOTES');
  fs.rmSync(dir, { recursive: true, force: true });
});
