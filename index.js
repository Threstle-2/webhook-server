require('dotenv').config();
const express = require('express');
const { Octokit } = require('@octokit/rest');

const app = express();
const PORT = process.env.PORT || 3000;

const WORKFLOW_FILE = process.env.WORKFLOW_FILE;

function getRepoConfig() {
  const raw = process.env.GITHUB_REPO?.trim();
  if (!raw) throw new Error('GITHUB_REPO env var is not set');
  const [owner, repo] = raw.split('/');
  if (!owner || !repo) throw new Error(`GITHUB_REPO must be in "owner/repo" format, got: "${raw}"`);
  return { owner, repo };
}

app.post('/trigger', async (req, res) => {
  const secret = process.env.TRIGGER_SECRET;
  if (secret) {
    const provided = req.headers['x-trigger-secret'] ?? req.query.secret;
    if (provided !== secret) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
  }

  try {
    const { owner, repo } = getRepoConfig();
    const octokit = new Octokit({ auth: process.env.GITHUB_TOKEN });

    await octokit.actions.createWorkflowDispatch({
      owner,
      repo,
      workflow_id: WORKFLOW_FILE,
      ref: 'main',
    });

    console.log(`[${new Date().toISOString()}] Workflow dispatched: ${owner}/${repo}`);
    res.json({ ok: true, message: 'Workflow triggered' });
  } catch (err) {
    console.error('Failed to trigger workflow:', err.message);
    res.status(500).json({ error: err.message });
  }
});

if (require.main === module) {
  app.listen(PORT, () => {
    const baseUrl = process.env.SERVER_URL || `http://localhost:${PORT}`;
    console.log(`Server listening on port ${PORT}`);
    console.log(`Trigger endpoint: POST ${baseUrl}/trigger`);
    if (process.env.TRIGGER_SECRET) {
      console.log('Auth: x-trigger-secret header required');
    } else {
      console.log('Auth: none (set TRIGGER_SECRET env var to enable)');
    }
  });
}

module.exports = app;
