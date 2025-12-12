#!/usr/bin/env node

import { readFileSync } from 'fs';
import { writeFileSync } from 'fs';
import { execSync } from 'child_process';

const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
const CODERABBIT_API_KEY = process.env.CODERABBIT_API_KEY;
const VERCEL_KV_URL = process.env.VERCEL_KV_URL;
const VERCEL_KV_TOKEN = process.env.VERCEL_KV_TOKEN;
const GITHUB_EVENT_PATH = process.env.GITHUB_EVENT_PATH;

if (!GITHUB_TOKEN || !CODERABBIT_API_KEY || !VERCEL_KV_URL || !VERCEL_KV_TOKEN) {
  console.error('Missing required environment variables');
  process.exit(1);
}

async function main() {
  try {
    const event = JSON.parse(readFileSync(GITHUB_EVENT_PATH, 'utf8'));
    const { pull_request: pr, repository: repo } = event;
    
    console.log(`Processing PR #${pr.number} in ${repo.full_name}`);
    
    // Fetch PR files and diff
    const files = await fetchPRFiles(repo.full_name, pr.number);
    const diff = await fetchPRDiff(repo.full_name, pr.number);
    
    // Build CodeRabbit payload
    // NOTE: Adjust this payload structure based on actual CodeRabbit API schema
    const payload = {
      repository: repo.full_name,
      pull_request: pr.number,
      diff: diff,
      files: files.map(f => ({
        filename: f.filename,
        status: f.status,
        patch: f.patch || '',
        additions: f.additions,
        deletions: f.deletions
      }))
    };
    
    // Call CodeRabbit API
    const review = await callCodeRabbit(payload);
    
    // Post summary comment
    await postSummaryComment(repo.full_name, pr.number, review);
    
    // Post inline comments
    if (review.comments && review.comments.length > 0) {
      await postInlineComments(repo.full_name, pr.number, pr.head.sha, review.comments);
    }
    
    // Handle docs generation
    if (review.docs && review.docs.changelog) {
      await generateAndCommitDocs(pr.number, review.docs);
    }
    
    // Write to Vercel KV
    await writeToKV(repo.owner.login, repo.name, pr.number, review, pr);
    
    console.log('PR review completed successfully');
    
  } catch (error) {
    console.error('Error processing PR:', error.message);
    process.exit(1);
  }
}

async function fetchPRFiles(repoFullName, prNumber) {
  const response = await fetch(`https://api.github.com/repos/${repoFullName}/pulls/${prNumber}/files`, {
    headers: {
      'Authorization': `token ${GITHUB_TOKEN}`,
      'Accept': 'application/vnd.github.v3+json'
    }
  });
  
  if (!response.ok) {
    throw new Error(`Failed to fetch PR files: ${response.statusText}`);
  }
  
  return await response.json();
}

async function fetchPRDiff(repoFullName, prNumber) {
  const response = await fetch(`https://api.github.com/repos/${repoFullName}/pulls/${prNumber}`, {
    headers: {
      'Authorization': `token ${GITHUB_TOKEN}`,
      'Accept': 'application/vnd.github.v3.diff'
    }
  });
  
  if (!response.ok) {
    throw new Error(`Failed to fetch PR diff: ${response.statusText}`);
  }
  
  return await response.text();
}

async function callCodeRabbit(payload) {
  // NOTE: Adjust endpoint URL and payload structure based on actual CodeRabbit API
  const response = await fetch('https://api.coderabbit.ai/v1/review', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${CODERABBIT_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });
  
  if (!response.ok) {
    throw new Error(`CodeRabbit API error: ${response.statusText}`);
  }
  
  const result = await response.json();
  
  // NOTE: Adjust response parsing based on actual CodeRabbit API response structure
  return {
    summary: result.summary || 'No summary provided',
    score: Math.min(10, Math.max(0, parseFloat(result.score || 0))),
    comments: result.comments || [],
    patches: result.patches || [],
    docs: result.docs || null
  };
}

async function postSummaryComment(repoFullName, prNumber, review) {
  const score = review.score.toFixed(2);
  const body = `## 🤖 PR Genius Review

**Score: ${score}/10**

${review.summary}

---
⚠️ **Safety Notice**: This is an AI-generated review. Please verify all suggestions before implementing.`;

  const response = await fetch(`https://api.github.com/repos/${repoFullName}/issues/${prNumber}/comments`, {
    method: 'POST',
    headers: {
      'Authorization': `token ${GITHUB_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ body })
  });
  
  if (!response.ok) {
    throw new Error(`Failed to post summary comment: ${response.statusText}`);
  }
  
  console.log('Posted summary comment');
}

async function postInlineComments(repoFullName, prNumber, commitSha, comments) {
  for (const comment of comments) {
    // NOTE: Adjust comment structure based on actual CodeRabbit API response
    const body = `💡 **PR Genius**: ${comment.message}`;
    
    const reviewComment = {
      body,
      commit_id: commitSha,
      path: comment.file,
      line: comment.line
    };
    
    const response = await fetch(`https://api.github.com/repos/${repoFullName}/pulls/${prNumber}/comments`, {
      method: 'POST',
      headers: {
        'Authorization': `token ${GITHUB_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(reviewComment)
    });
    
    if (!response.ok) {
      console.warn(`Failed to post inline comment: ${response.statusText}`);
    }
  }
  
  console.log(`Posted ${comments.length} inline comments`);
}

async function generateAndCommitDocs(prNumber, docs) {
  try {
    // Generate PR documentation
    const prDocContent = `# PR #${prNumber} Review Documentation

${docs.changelog}

Generated by PR Genius on ${new Date().toISOString()}
`;
    
    writeFileSync(`docs/pr-${prNumber}.md`, prDocContent);
    
    // Commit the documentation
    execSync('git config user.name "PR Genius"');
    execSync('git config user.email "pr-genius@github-actions"');
    execSync(`git add docs/pr-${prNumber}.md`);
    execSync(`git commit -m "docs: Add PR #${prNumber} review documentation"`);
    execSync('git push');
    
    console.log(`Generated and committed docs/pr-${prNumber}.md`);
    
  } catch (error) {
    console.warn('Failed to generate/commit docs:', error.message);
  }
}

async function writeToKV(owner, repo, prNumber, review, pr) {
  const key = `pr:${owner}:${repo}:${prNumber}`;
  const record = {
    owner,
    repo,
    prNumber,
    title: pr.title,
    author: pr.user.login,
    score: review.score,
    summary: review.summary.substring(0, 200),
    createdAt: pr.created_at,
    updatedAt: new Date().toISOString(),
    url: pr.html_url
  };
  
  const response = await fetch(`${VERCEL_KV_URL}/${key}`, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${VERCEL_KV_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(record)
  });
  
  if (!response.ok) {
    throw new Error(`Failed to write to KV: ${response.statusText}`);
  }
  
  console.log(`Wrote record to KV: ${key}`);
}

main();