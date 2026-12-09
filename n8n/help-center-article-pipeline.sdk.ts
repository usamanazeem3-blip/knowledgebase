import { workflow, node, trigger, sticky, newCredential, ifElse, languageModel, expr } from '@n8n/workflow-sdk';

const requestForm = trigger({
  type: 'n8n-nodes-base.formTrigger',
  version: 2.6,
  config: {
    name: 'Article Request Form',
    position: [0, 300],
    parameters: {
      formTitle: 'New help center article',
      formDescription: 'Request a new or rewritten help center article. The pipeline captures screenshots, builds the step GIFs, drafts the article in the house format and sends it for review.',
      formFields: {
        values: [
          { fieldLabel: 'Article title', fieldName: 'title', fieldType: 'text', placeholder: 'How to Invite a Team Member', requiredField: true },
          { fieldLabel: 'Product module', fieldName: 'module', fieldType: 'text', placeholder: 'Team settings', requiredField: true },
          { fieldLabel: 'Help center folder id', fieldName: 'folderId', fieldType: 'text', requiredField: true },
          { fieldLabel: 'Example business (from the customer list, not used by another article)', fieldName: 'exampleBusiness', fieldType: 'text', requiredField: true },
          { fieldLabel: 'What the article covers', fieldName: 'scope', fieldType: 'textarea', placeholder: 'Task sections, sub-cases, questions users ask' },
          { fieldLabel: 'Article ids it replaces (comma-separated)', fieldName: 'replaces', fieldType: 'text' }
        ]
      },
      responseMode: 'onReceived',
      options: {
        appendAttribution: false,
        buttonLabel: 'Start the pipeline',
        respondWithOptions: { values: { respondWith: 'text', formSubmittedText: 'The article request is in the pipeline. You will find the draft in the review queue.' } }
      }
    }
  },
  output: [{ title: 'how to invite a team member', module: 'Team settings', folderId: '1001', exampleBusiness: 'Example Business Co', scope: 'Roles, invite links, resending invites', replaces: '2001, 2002', submittedAt: '2026-12-09T10:00:00.000Z' }]
});

const logRequest = node({
  type: 'n8n-nodes-base.googleSheets',
  version: 4.7,
  config: {
    name: 'Log Raw Request',
    position: [240, 300],
    parameters: {
      resource: 'sheet',
      operation: 'append',
      authentication: 'oAuth2',
      documentId: { __rl: true, mode: 'list', value: '', cachedResultName: 'Help Center Article Tracker' },
      sheetName: { __rl: true, mode: 'name', value: 'Requests' },
      columns: {
        mappingMode: 'autoMapInputData',
        value: {},
        schema: [
          { id: 'title', displayName: 'title', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'module', displayName: 'module', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false },
          { id: 'folderId', displayName: 'folderId', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false },
          { id: 'exampleBusiness', displayName: 'exampleBusiness', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false },
          { id: 'scope', displayName: 'scope', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false },
          { id: 'replaces', displayName: 'replaces', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false },
          { id: 'submittedAt', displayName: 'submittedAt', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false }
        ]
      },
      options: { handlingExtraData: 'insertInNewColumn' }
    },
    credentials: { googleSheetsOAuth2Api: newCredential('Google Sheets account') }
  },
  output: [{ title: 'how to invite a team member', module: 'Team settings' }]
});

const settings = node({
  type: 'n8n-nodes-base.set',
  version: 3.4,
  config: {
    name: 'Pipeline Settings',
    position: [480, 300],
    parameters: {
      mode: 'manual',
      includeOtherFields: false,
      assignments: {
        assignments: [
          { id: 'helpdesk-base', name: 'helpdeskBaseUrl', value: 'https://your-helpdesk.freshdesk.com', type: 'string' },
          { id: 'capture-runner', name: 'captureRunnerUrl', value: 'https://your-capture-runner.example.com/capture', type: 'string' },
          { id: 'public-base', name: 'publicArticleBaseUrl', value: 'https://support.example.com/support/solutions/articles/', type: 'string' }
        ]
      }
    }
  },
  output: [{ helpdeskBaseUrl: 'https://your-helpdesk.freshdesk.com', captureRunnerUrl: 'https://your-capture-runner.example.com/capture', publicArticleBaseUrl: 'https://support.example.com/support/solutions/articles/' }]
});

const normalize = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Normalize Request',
    position: [720, 300],
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: "const f = $('Article Request Form').first().json;\nconst s = $('Pipeline Settings').first().json;\nconst small = ['a','an','the','and','or','but','nor','to','in','on','of','for','with','at','by','from','as','vs','via','into','per'];\nconst words = String(f.title || '').trim().split(/\\s+/);\nconst title = words.map(function (w, i) {\n  const l = w.toLowerCase();\n  if (i > 0 && small.indexOf(l) >= 0) return l;\n  return w.charAt(0).toUpperCase() + w.slice(1);\n}).join(' ');\nconst slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');\nconst replaces = String(f.replaces || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);\nreturn [{ json: {\n  title: title,\n  slug: slug,\n  module: f.module,\n  folderId: String(f.folderId || '').trim(),\n  exampleBusiness: f.exampleBusiness,\n  scope: f.scope || '',\n  replaces: replaces,\n  helpdeskBaseUrl: s.helpdeskBaseUrl,\n  captureRunnerUrl: s.captureRunnerUrl,\n  publicArticleBaseUrl: s.publicArticleBaseUrl\n} }];"
    }
  },
  output: [{ title: 'How to Invite a Team Member', slug: 'how-to-invite-a-team-member', module: 'Team settings', folderId: '1001', exampleBusiness: 'Example Business Co', scope: 'Roles, invite links', replaces: ['2001', '2002'], helpdeskBaseUrl: 'https://your-helpdesk.freshdesk.com', captureRunnerUrl: 'https://your-capture-runner.example.com/capture', publicArticleBaseUrl: 'https://support.example.com/support/solutions/articles/' }]
});

const capture = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Run Capture Toolkit',
    position: [1000, 300],
    parameters: {
      method: 'POST',
      url: expr('{{ $json.captureRunnerUrl }}'),
      authentication: 'genericCredentialType',
      genericAuthType: 'httpTemplatedCustomAuth',
      sendBody: true,
      contentType: 'json',
      specifyBody: 'json',
      jsonBody: expr('{{ JSON.stringify({ slug: $json.slug, title: $json.title, module: $json.module, exampleBusiness: $json.exampleBusiness }) }}'),
      options: { timeout: 1800000 }
    },
    credentials: { httpTemplatedCustomAuth: newCredential('Capture runner token') }
  },
  output: [{ slug: 'how-to-invite-a-team-member', screenshots: 9, gifs: [{ section: '1. Open Team Settings', file: '01-open-team-settings.gif', alt: 'Animated steps: 1, the Settings menu; 2, the Team page; 3, the Invite button', hostedUrl: 'https://cdn.example.com/01-open-team-settings.gif' }] }]
});

const draftModel = languageModel({
  type: '@n8n/n8n-nodes-langchain.lmChatOpenRouter',
  version: 1,
  config: {
    name: 'Article Writer Model',
    position: [1280, 520],
    parameters: { model: 'openai/gpt-4.1-mini', options: { temperature: 0.3 } },
    credentials: { openRouterApi: newCredential('OpenRouter account') }
  }
});

const draftArticle = node({
  type: '@n8n/n8n-nodes-langchain.chainLlm',
  version: 1.9,
  config: {
    name: 'Draft Article in House Format',
    position: [1280, 300],
    parameters: {
      promptType: 'define',
      text: expr("Write a help center article as an HTML body for the help desk editor.\n\n" +
        "Title: {{ $('Normalize Request').first().json.title }}\n" +
        "Product module: {{ $('Normalize Request').first().json.module }}\n" +
        "Example business to use throughout: {{ $('Normalize Request').first().json.exampleBusiness }}\n" +
        "What it covers: {{ $('Normalize Request').first().json.scope }}\n\n" +
        "Step GIFs captured for this article. Use each one once, in its section, as <img src='hostedUrl' alt='alt'>:\n" +
        "{{ JSON.stringify($json.gifs) }}\n\n" +
        "House format, in this order:\n" +
        "1. A one-line summary paragraph.\n" +
        "2. <p class='fd-toc'><strong>In this article</strong></p> and a <ul> of anchor links to every H2.\n" +
        "3. <h2 id='before-you-start'>Before you start</h2>: Who can do this, What you need, Where to find it, then <blockquote><strong>Example:</strong> a short scenario with the example business, named people and $ prices that the rest of the article reuses</blockquote>.\n" +
        "4. Numbered H2 task sections ('1. Open the page') with ordered steps, UI labels in <strong>, and the section GIF.\n" +
        "5. H3 sub-cases ('If the invite email bounces: ...').\n" +
        "6. Field tables with the columns What to enter / What it does.\n" +
        "7. <h2 id='faq'>Common questions</h2> with each question as an H3.\n" +
        "8. <h2 id='troubleshooting'>Troubleshooting</h2> as a table: Problem / Likely cause / What to do.\n" +
        "9. <h2 id='next-steps'>Next steps</h2> with links to related articles.\n\n" +
        "Rules: plain second person. Call example people by name, never he or she. Prices in $. Every H2 has an id that the table of contents links to. Return only the HTML body, with no markdown fences."),
      batching: {}
    },
    subnodes: { model: draftModel }
  },
  output: [{ text: "<p>Invite colleagues to your workspace and choose what they can see.</p><p class='fd-toc'><strong>In this article</strong></p>" }]
});

const houseCheck = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'House-Format Check',
    position: [1560, 300],
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: "const req = $('Normalize Request').first().json;\nconst html = String($input.first().json.text || '').trim().replace(/^\\u0060{3}(?:html)?\\s*|\\s*\\u0060{3}$/g, '');\nconst errors = [];\nconst warnings = [];\nconst sections = [\n  ['In this article', /class=[\"']fd-toc[\"']/],\n  ['Before you start', />\\s*Before you start\\s*</],\n  ['Common questions', />\\s*Common questions\\s*</],\n  ['Troubleshooting', />\\s*Troubleshooting\\s*</],\n  ['Next steps', />\\s*Next steps\\s*</]\n];\nsections.forEach(function (s) { if (!s[1].test(html)) errors.push('missing section: ' + s[0]); });\nif (!/<blockquote[\\s\\S]*?Example:/.test(html)) warnings.push('no Example blockquote');\n(html.match(/<img\\b[^>]*>/g) || []).forEach(function (tag) {\n  const alt = (tag.match(/alt=[\"']([^\"']*)[\"']/) || [])[1] || '';\n  if (!alt.trim()) errors.push('image without alt text');\n});\nconst ids = {};\n(html.match(/\\sid=[\"'][^\"']+[\"']/g) || []).forEach(function (m) { ids[m.slice(5, -1)] = 1; });\n(html.match(/href=[\"']#[^\"']*[\"']/g) || []).forEach(function (m) {\n  const a = m.slice(7, -1);\n  if (/^TODO/.test(a)) errors.push('placeholder link: #' + a);\n  else if (a && !ids[a]) errors.push('link to a missing anchor: #' + a);\n});\nconst text = html.replace(/<[^>]+>/g, ' ');\nif (/\\b(he|she|him|his|hers)\\b/i.test(text)) warnings.push('gendered pronoun: call example people by name');\nif (/(\\u00A3|\\u20AC)/.test(text)) warnings.push('non-dollar price');\nconst firstP = (html.match(/<p[^>]*>([\\s\\S]*?)<\\/p>/) || [])[1] || '';\nconst metaDescription = firstP.replace(/<[^>]+>/g, '').trim().slice(0, 155);\nreturn [{ json: {\n  title: req.title,\n  slug: req.slug,\n  folderId: req.folderId,\n  bodyHtml: html,\n  metaDescription: metaDescription,\n  errors: errors,\n  warnings: warnings,\n  passed: errors.length === 0,\n  checkSummary: errors.length + ' error(s), ' + warnings.length + ' warning(s)' + (errors.length ? ': ' + errors.join('; ') : '')\n} }];"
    }
  },
  output: [{ title: 'How to Invite a Team Member', slug: 'how-to-invite-a-team-member', folderId: '1001', bodyHtml: '<p>Invite colleagues to your workspace.</p>', metaDescription: 'Invite colleagues to your workspace.', errors: [], warnings: [], passed: true, checkSummary: '0 error(s), 0 warning(s)' }]
});

const passesCheck = ifElse({
  version: 2.4,
  config: {
    name: 'Passes House Format?',
    position: [1800, 300],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' },
        conditions: [{ leftValue: expr('{{ $json.passed }}'), operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and'
      }
    }
  }
});

const logFailedCheck = node({
  type: 'n8n-nodes-base.googleSheets',
  version: 4.7,
  config: {
    name: 'Log Failed Check',
    position: [2040, 540],
    parameters: {
      resource: 'sheet',
      operation: 'append',
      authentication: 'oAuth2',
      documentId: { __rl: true, mode: 'list', value: '', cachedResultName: 'Help Center Article Tracker' },
      sheetName: { __rl: true, mode: 'name', value: 'Tracker' },
      columns: {
        mappingMode: 'defineBelow',
        value: { title: expr('{{ $json.title }}'), status: 'Failed house-format check', details: expr('{{ $json.checkSummary }}'), updatedAt: expr('{{ $now.toISO() }}') },
        schema: [
          { id: 'title', displayName: 'title', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'status', displayName: 'status', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false },
          { id: 'details', displayName: 'details', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false },
          { id: 'updatedAt', displayName: 'updatedAt', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false }
        ]
      },
      options: {}
    },
    credentials: { googleSheetsOAuth2Api: newCredential('Google Sheets account') }
  },
  output: [{ title: 'How to Invite a Team Member', status: 'Failed house-format check' }]
});

const createDraft = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Create Help Desk Draft',
    position: [2040, 300],
    parameters: {
      method: 'POST',
      url: expr("{{ $('Normalize Request').first().json.helpdeskBaseUrl }}/api/v2/solutions/folders/{{ $json.folderId }}/articles"),
      authentication: 'genericCredentialType',
      genericAuthType: 'httpBasicAuth',
      sendBody: true,
      contentType: 'json',
      specifyBody: 'json',
      jsonBody: expr('{{ JSON.stringify({ title: $json.title, description: $json.bodyHtml, status: 1, seo_data: { meta_title: $json.title, meta_description: $json.metaDescription } }) }}'),
      options: {}
    },
    credentials: { httpBasicAuth: newCredential('Help desk API key') }
  },
  output: [{ id: 3001, title: 'How to Invite a Team Member', status: 1, folder_id: 1001 }]
});

const addToReviewQueue = node({
  type: 'n8n-nodes-base.googleSheets',
  version: 4.7,
  config: {
    name: 'Add to Review Queue',
    position: [2280, 300],
    parameters: {
      resource: 'sheet',
      operation: 'append',
      authentication: 'oAuth2',
      documentId: { __rl: true, mode: 'list', value: '', cachedResultName: 'Help Center Article Tracker' },
      sheetName: { __rl: true, mode: 'name', value: 'Tracker' },
      columns: {
        mappingMode: 'defineBelow',
        value: {
          title: expr('{{ $json.title }}'),
          status: 'Waiting for review',
          articleId: expr('{{ $json.id }}'),
          draftLink: expr("{{ $('Normalize Request').first().json.helpdeskBaseUrl }}/a/solutions/articles/{{ $json.id }}"),
          approvalForm: expr('{{ $execution.resumeFormUrl }}'),
          details: expr("{{ $('House-Format Check').first().json.checkSummary }}"),
          updatedAt: expr('{{ $now.toISO() }}')
        },
        schema: [
          { id: 'title', displayName: 'title', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'status', displayName: 'status', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false },
          { id: 'articleId', displayName: 'articleId', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false },
          { id: 'draftLink', displayName: 'draftLink', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false },
          { id: 'approvalForm', displayName: 'approvalForm', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false },
          { id: 'details', displayName: 'details', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false },
          { id: 'updatedAt', displayName: 'updatedAt', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false }
        ]
      },
      options: {}
    },
    credentials: { googleSheetsOAuth2Api: newCredential('Google Sheets account') }
  },
  output: [{ title: 'How to Invite a Team Member', status: 'Waiting for review' }]
});

const waitForApproval = node({
  type: 'n8n-nodes-base.wait',
  version: 1.1,
  config: {
    name: 'Wait for Editor Approval',
    position: [2520, 300],
    parameters: {
      resume: 'form',
      formTitle: 'Review the help center draft',
      formDescription: 'Open the draft link from the review queue, check the text, GIFs and links, then approve or ask for changes. Approving publishes the article and retires the articles it replaces.',
      formFields: {
        values: [
          { fieldLabel: 'Decision', fieldType: 'dropdown', fieldOptions: { values: [{ option: 'Approve and publish' }, { option: 'Request changes' }] }, requiredField: true },
          { fieldLabel: 'Notes', fieldType: 'textarea' }
        ]
      },
      responseMode: 'onReceived'
    }
  },
  output: [{ Decision: 'Approve and publish', Notes: '' }]
});

const isApproved = ifElse({
  version: 2.4,
  config: {
    name: 'Approved?',
    position: [2760, 300],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' },
        conditions: [{ leftValue: expr('{{ $json.Decision }}'), operator: { type: 'string', operation: 'equals' }, rightValue: 'Approve and publish' }],
        combinator: 'and'
      }
    }
  }
});

const logChangesRequested = node({
  type: 'n8n-nodes-base.googleSheets',
  version: 4.7,
  config: {
    name: 'Log Changes Requested',
    position: [3000, 540],
    parameters: {
      resource: 'sheet',
      operation: 'append',
      authentication: 'oAuth2',
      documentId: { __rl: true, mode: 'list', value: '', cachedResultName: 'Help Center Article Tracker' },
      sheetName: { __rl: true, mode: 'name', value: 'Tracker' },
      columns: {
        mappingMode: 'defineBelow',
        value: {
          title: expr("{{ $('Normalize Request').first().json.title }}"),
          status: 'Changes requested',
          articleId: expr("{{ $('Create Help Desk Draft').first().json.id }}"),
          details: expr('{{ $json.Notes }}'),
          updatedAt: expr('{{ $now.toISO() }}')
        },
        schema: [
          { id: 'title', displayName: 'title', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'status', displayName: 'status', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false },
          { id: 'articleId', displayName: 'articleId', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false },
          { id: 'details', displayName: 'details', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false },
          { id: 'updatedAt', displayName: 'updatedAt', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false }
        ]
      },
      options: {}
    },
    credentials: { googleSheetsOAuth2Api: newCredential('Google Sheets account') }
  },
  output: [{ title: 'How to Invite a Team Member', status: 'Changes requested' }]
});

const publishArticle = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Publish Article',
    position: [3000, 300],
    parameters: {
      method: 'PUT',
      url: expr("{{ $('Normalize Request').first().json.helpdeskBaseUrl }}/api/v2/solutions/articles/{{ $('Create Help Desk Draft').first().json.id }}"),
      authentication: 'genericCredentialType',
      genericAuthType: 'httpBasicAuth',
      sendBody: true,
      contentType: 'json',
      specifyBody: 'json',
      jsonBody: '{ "status": 2 }',
      options: {}
    },
    credentials: { httpBasicAuth: newCredential('Help desk API key') }
  },
  output: [{ id: 3001, title: 'How to Invite a Team Member', status: 2 }]
});

const replacesOlder = ifElse({
  version: 2.4,
  config: {
    name: 'Replaces Older Articles?',
    position: [3240, 300],
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr("{{ $('Normalize Request').first().json.replaces }}"), operator: { type: 'array', operation: 'notEmpty', singleValue: true } }],
        combinator: 'and'
      }
    }
  }
});

const listReplaced = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'List Replaced Articles',
    position: [3480, 160],
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: "const ids = $('Normalize Request').first().json.replaces || [];\nreturn ids.map(function (id) { return { json: { oldArticleId: id } }; });"
    }
  },
  output: [{ oldArticleId: '2001' }, { oldArticleId: '2002' }]
});

const unpublishOld = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'Unpublish Replaced Article',
    position: [3720, 160],
    parameters: {
      method: 'PUT',
      url: expr("{{ $('Normalize Request').first().json.helpdeskBaseUrl }}/api/v2/solutions/articles/{{ $json.oldArticleId }}"),
      authentication: 'genericCredentialType',
      genericAuthType: 'httpBasicAuth',
      sendBody: true,
      contentType: 'json',
      specifyBody: 'json',
      jsonBody: '{ "status": 1 }',
      options: {}
    },
    credentials: { httpBasicAuth: newCredential('Help desk API key') }
  },
  output: [{ id: 2001, status: 1 }]
});

const collectUnpublished = node({
  type: 'n8n-nodes-base.aggregate',
  version: 1,
  config: {
    name: 'Collect Unpublished',
    position: [3960, 160],
    parameters: { aggregate: 'aggregateAllItemData', destinationFieldName: 'unpublished' }
  },
  output: [{ unpublished: [{ id: 2001, status: 1 }, { id: 2002, status: 1 }] }]
});

const listFolder = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.5,
  config: {
    name: 'List Folder Articles',
    position: [4200, 300],
    executeOnce: true,
    parameters: {
      method: 'GET',
      url: expr("{{ $('Normalize Request').first().json.helpdeskBaseUrl }}/api/v2/solutions/folders/{{ $('Normalize Request').first().json.folderId }}/articles"),
      authentication: 'genericCredentialType',
      genericAuthType: 'httpBasicAuth',
      sendQuery: true,
      specifyQuery: 'keypair',
      queryParameters: { parameters: [{ name: 'per_page', value: '100' }] },
      options: {}
    },
    credentials: { httpBasicAuth: newCredential('Help desk API key') }
  },
  output: [{ id: 3001, title: 'How to Invite a Team Member', status: 2 }, { id: 2001, title: 'Adding Users', status: 1 }]
});

const auditLinks = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Audit Links',
    position: [4440, 300],
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: "const req = $('Normalize Request').first().json;\nconst body = $('House-Format Check').first().json.bodyHtml || '';\nconst status = {};\n$input.all().forEach(function (i) { status[String(i.json.id)] = i.json.status; });\nconst retired = {};\n(req.replaces || []).forEach(function (id) { retired[String(id)] = 1; });\nconst problems = [];\nconst re = /\\/solutions\\/articles\\/(\\d+)/g;\nlet m;\nwhile ((m = re.exec(body)) !== null) {\n  const id = m[1];\n  if (retired[id]) problems.push('links to retired article ' + id);\n  else if (status[id] === 1) problems.push('links to a draft: ' + id);\n}\nconst articleId = $('Create Help Desk Draft').first().json.id;\nreturn [{ json: {\n  title: req.title,\n  articleId: articleId,\n  publicUrl: req.publicArticleBaseUrl + articleId + '-' + req.slug,\n  retiredCount: (req.replaces || []).length,\n  linkProblems: problems,\n  linkCheck: problems.length ? problems.join('; ') : 'All links OK'\n} }];"
    }
  },
  output: [{ title: 'How to Invite a Team Member', articleId: 3001, publicUrl: 'https://support.example.com/support/solutions/articles/3001-how-to-invite-a-team-member', retiredCount: 2, linkProblems: [], linkCheck: 'All links OK' }]
});

const updateTracker = node({
  type: 'n8n-nodes-base.googleSheets',
  version: 4.7,
  config: {
    name: 'Update Tracker',
    position: [4680, 300],
    parameters: {
      resource: 'sheet',
      operation: 'append',
      authentication: 'oAuth2',
      documentId: { __rl: true, mode: 'list', value: '', cachedResultName: 'Help Center Article Tracker' },
      sheetName: { __rl: true, mode: 'name', value: 'Tracker' },
      columns: {
        mappingMode: 'defineBelow',
        value: {
          title: expr('{{ $json.title }}'),
          status: 'Published',
          articleId: expr('{{ $json.articleId }}'),
          draftLink: expr('{{ $json.publicUrl }}'),
          details: expr('Retired {{ $json.retiredCount }} older article(s). Links: {{ $json.linkCheck }}'),
          updatedAt: expr('{{ $now.toISO() }}')
        },
        schema: [
          { id: 'title', displayName: 'title', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true },
          { id: 'status', displayName: 'status', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false },
          { id: 'articleId', displayName: 'articleId', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false },
          { id: 'draftLink', displayName: 'draftLink', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false },
          { id: 'details', displayName: 'details', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false },
          { id: 'updatedAt', displayName: 'updatedAt', required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: false }
        ]
      },
      options: {}
    },
    credentials: { googleSheetsOAuth2Api: newCredential('Google Sheets account') }
  },
  output: [{ title: 'How to Invite a Team Member', status: 'Published' }]
});

const overviewNote = sticky("## Help center article pipeline\n\nTakes an article request from a form to a published, link-checked help center article.\n\n1. **Intake**: the request is logged and the title is put in Title Case\n2. **Capture & GIFs**: the local toolkit captures the product UI and builds numbered step GIFs\n3. **Draft & check**: an LLM writes the article in the house format, then a rule check gates it\n4. **Help desk draft & review**: saved as a draft, an editor approves or asks for changes\n5. **Publish & retire**: published, and the articles it replaces are unpublished\n6. **Link audit & tracker**: links checked, tracker updated\n\n**Set up:** edit *Pipeline Settings*, pick the tracker spreadsheet (sheets *Requests* and *Tracker*), add the help desk API key (basic auth: key as user, X as password) and the capture runner token.", [], { color: 7, position: [-40, -260], width: 760, height: 420 });

const captureNote = sticky("### Capture runner\n\nA small HTTP listener on the capture workstation that runs the toolkit:\n\n- opens the product in a guarded browser session (every write request is blocked)\n- loads display-only clean-up so screenshots show realistic example data\n- captures each step at 1902x1080 through the DevTools protocol\n- builds annotated GIFs from a per-article spec (numbered boxes, cursor, caption)\n- uploads the GIFs and returns their URLs and alt text", [capture], { color: 5 });

const reviewNote = sticky("### Human approval\n\nThe review queue row holds the draft link and the approval form link. Nothing is published until an editor approves.", [waitForApproval], { color: 3 });

export default workflow('help-center-article-pipeline', 'Help Center Article Pipeline (Human-Approved)')
  .add(requestForm)
  .to(logRequest)
  .to(settings)
  .to(normalize)
  .to(capture)
  .to(draftArticle)
  .to(houseCheck)
  .to(passesCheck
    .onTrue(createDraft.to(addToReviewQueue.to(waitForApproval.to(isApproved
      .onTrue(publishArticle.to(replacesOlder
        .onTrue(listReplaced.to(unpublishOld.to(collectUnpublished.to(listFolder))))
        .onFalse(listFolder)))
      .onFalse(logChangesRequested)))))
    .onFalse(logFailedCheck))
  .add(listFolder)
  .to(auditLinks)
  .to(updateTracker)
  .add(overviewNote)
  .add(captureNote)
  .add(reviewNote)
  .group('Intake', [logRequest, settings, normalize], { description: 'Logs the raw request, loads pipeline settings, puts the title in Title Case and builds the slug' })
  .group('Capture & GIFs', [capture], { description: 'Runs the local capture toolkit: guarded browser session, clean-up, screenshots, annotated step GIFs' })
  .group('Draft & check', [draftArticle, draftModel, houseCheck, passesCheck], { description: 'LLM drafts the article in the house format; a rule check gates sections, alt text, anchors and wording' })
  .group('Help desk draft & review', [createDraft, addToReviewQueue, waitForApproval, isApproved], { description: 'Saves a help desk draft, queues it for review and waits for an editor to approve or request changes' })
  .group('Publish & retire', [publishArticle, replacesOlder, listReplaced, unpublishOld, collectUnpublished, listFolder], { description: 'Publishes the article, unpublishes the articles it replaces and lists the folder for the audit' })
  .group('Link audit & tracker', [auditLinks, updateTracker], { description: 'Flags links to drafts or retired articles and records the result in the tracker' });
