#!/usr/bin/env node

// Basic smoke test for PR Genius action
console.log('🧪 Running PR Genius smoke tests...');

// Test 1: Environment validation
console.log('✓ Testing environment validation...');
const requiredEnvs = ['GITHUB_TOKEN', 'CODERABBIT_API_KEY', 'VERCEL_KV_URL', 'VERCEL_KV_TOKEN'];
const missingEnvs = requiredEnvs.filter(env => !process.env[env]);

if (missingEnvs.length > 0) {
  console.log(`⚠️  Missing environment variables for full test: ${missingEnvs.join(', ')}`);
  console.log('   Set these to run integration tests');
} else {
  console.log('✓ All required environment variables present');
}

// Test 2: Module imports
console.log('✓ Testing module imports...');
try {
  await import('./index.js');
  console.log('✓ Main module imports successfully');
} catch (error) {
  console.error('❌ Module import failed:', error.message);
  process.exit(1);
}

// Test 3: Sample data validation
console.log('✓ Testing sample data structure...');
try {
  const { readFileSync } = await import('fs');
  const sampleResponse = JSON.parse(readFileSync('../../examples/coderabbit-sample-response.json', 'utf8'));
  const sampleKV = JSON.parse(readFileSync('../../examples/kv-record-sample.json', 'utf8'));
  
  // Validate required fields
  const requiredResponseFields = ['summary', 'score', 'comments'];
  const requiredKVFields = ['owner', 'repo', 'prNumber', 'score'];
  
  const missingResponseFields = requiredResponseFields.filter(field => !(field in sampleResponse));
  const missingKVFields = requiredKVFields.filter(field => !(field in sampleKV));
  
  if (missingResponseFields.length > 0) {
    throw new Error(`Missing response fields: ${missingResponseFields.join(', ')}`);
  }
  
  if (missingKVFields.length > 0) {
    throw new Error(`Missing KV fields: ${missingKVFields.join(', ')}`);
  }
  
  console.log('✓ Sample data structures are valid');
} catch (error) {
  console.error('❌ Sample data validation failed:', error.message);
  process.exit(1);
}

console.log('\n🎉 All smoke tests passed!');
console.log('\nTo run full integration test:');
console.log('1. Set all required environment variables');
console.log('2. Create a test GitHub event file');
console.log('3. Run: GITHUB_EVENT_PATH=test-event.json node index.js');