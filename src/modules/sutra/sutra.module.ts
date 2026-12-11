import { Module } from '@nitrostack/core';
import { SutraTools } from './sutra.tools.js';

@Module({
  name: 'sutra-ai',
  description: 'Promise recovery, alternative discovery, equivalence comparison, and replacement generation',
  controllers: [SutraTools],
})
export class SutraModule {}
