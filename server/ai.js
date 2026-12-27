const OLLAMA_URL = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';

export const RECOMMENDED_MODELS = [
  {
    id: 'built-in-lite',
    label: 'Built-in Lite (Instant, No Download)',
    size: '0 MB',
    type: 'builtin',
  },
  {
    id: 'qwen2.5-coder:0.5b',
    label: 'Qwen 2.5 Coder 0.5B (Ultra-Light FIM)',
    size: '~398 MB',
    type: 'ollama',
  },
  {
    id: 'qwen2.5-coder:1.5b',
    label: 'Qwen 2.5 Coder 1.5B (Fast Autocomplete)',
    size: '~986 MB',
    type: 'ollama',
  },
  {
    id: 'qwen2.5-coder:3b',
    label: 'Qwen 2.5 Coder 3B (Balanced & Efficient)',
    size: '~1.9 GB',
    type: 'ollama',
  },
  {
    id: 'qwen2.5-coder:7b',
    label: 'Qwen 2.5 Coder 7B (High Accuracy)',
    size: '~4.7 GB',
    type: 'ollama',
  },
  {
    id: 'deepseek-coder:1.3b',
    label: 'DeepSeek Coder 1.3B (Fast & Light)',
    size: '~776 MB',
    type: 'ollama',
  },
  {
    id: 'deepseek-coder:6.7b',
    label: 'DeepSeek Coder 6.7B (Strong Reasoning)',
    size: '~3.8 GB',
    type: 'ollama',
  },
  {
    id: 'starcoder2:3b',
    label: 'StarCoder2 3B (OpenRAIL-M, Fast)',
    size: '~1.7 GB',
    type: 'ollama',
  },
  {
    id: 'granite4:1b',
    label: 'IBM Granite 4 1B (Hybrid Low-RAM, Apache 2.0)',
    size: '~700 MB',
    type: 'ollama',
  },
  {
    id: 'granite-code:3b',
    label: 'IBM Granite Code 3B (128K Context, Apache 2.0)',
    size: '~2.0 GB',
    type: 'ollama',
  },
];

export async function getAiStatus() {
  let ollamaOnline = false;
  let installedModels = [];

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${OLLAMA_URL}/api/tags`, { signal: controller.signal });
    clearTimeout(timer);

    if (res.ok) {
      ollamaOnline = true;
      const data = await res.json();
      installedModels = (data.models || []).map((m) => m.name);
    }
  } catch {
    ollamaOnline = false;
  }

  return {
    ollamaOnline,
    installedModels,
    models: RECOMMENDED_MODELS.map((m) => ({
      ...m,
      available:
        m.type === 'builtin' ||
        installedModels.some((name) => name === m.id || name.startsWith(`${m.id}:`)),
    })),
  };
}

function generateLiteCompletion(language, prefix) {
  const lines = prefix.split('\n');
  const currentLine = lines[lines.length - 1] || '';
  const trimmed = currentLine.trimStart();
  const indent = currentLine.slice(0, currentLine.length - trimmed.length);

  if (!trimmed) return '';

  const patternsByLang = {
    javascript: [
      { match: /^cons$/, insert: 'ole.log();' },
      { match: /^console\.l$/, insert: 'og();' },
      { match: /^console\.log\($/, insert: '"");' },
      { match: /^func$/, insert: 'tion solve() {\n' + indent + '  \n' + indent + '}' },
      { match: /^function\s+\w+\([^)]*$/, insert: ') {\n' + indent + '  \n' + indent + '}' },
      { match: /^for\s*\($/, insert: 'let i = 0; i < arr.length; i++) {\n' + indent + '  \n' + indent + '}' },
      { match: /^for$/, insert: ' (let i = 0; i < 10; i++) {\n' + indent + '  console.log(i);\n' + indent + '}' },
      { match: /^if\s*\($/, insert: 'condition) {\n' + indent + '  \n' + indent + '}' },
      { match: /^if$/, insert: ' (condition) {\n' + indent + '  \n' + indent + '}' },
      { match: /^try$/, insert: ' {\n' + indent + '  \n' + indent + '} catch (err) {\n' + indent + '  console.error(err);\n' + indent + '}' },
      { match: /^async\s+func/, insert: 'tion fetchData() {\n' + indent + '  \n' + indent + '}' },
      { match: /^=>\s*$/, insert: '{\n' + indent + '  \n' + indent + '}' },
    ],
    python: [
      { match: /^pr$/, insert: 'int()' },
      { match: /^print\($/, insert: '"")' },
      { match: /^def$/, insert: ' solve():\n' + indent + '    pass' },
      { match: /^def\s+\w+\([^)]*$/, insert: '):\n' + indent + '    ' },
      { match: /^for$/, insert: ' i in range(10):\n' + indent + '    print(i)' },
      { match: /^if$/, insert: ' __name__ == "__main__":\n' + indent + '    main()' },
      { match: /^try$/, insert: ':\n' + indent + '    pass\n' + indent + 'except Exception as e:\n' + indent + '    print(e)' },
      { match: /^class$/, insert: ' Solution:\n' + indent + '    def __init__(self):\n' + indent + '        pass' },
    ],
    java: [
      { match: /^sout$/, insert: 'System.out.println();' },
      { match: /^System\.out\.p$/, insert: 'rintln();' },
      { match: /^for$/, insert: ' (int i = 0; i < 10; i++) {\n' + indent + '  System.out.println(i);\n' + indent + '}' },
      { match: /^if$/, insert: ' (condition) {\n' + indent + '  \n' + indent + '}' },
      { match: /^try$/, insert: ' {\n' + indent + '  \n' + indent + '} catch (Exception e) {\n' + indent + '  e.printStackTrace();\n' + indent + '}' },
    ],
    cpp: [
      { match: /^co$/, insert: 'ut << "" << endl;' },
      { match: /^for$/, insert: ' (int i = 0; i < n; i++) {\n' + indent + '  \n' + indent + '}' },
      { match: /^if$/, insert: ' (condition) {\n' + indent + '  \n' + indent + '}' },
      { match: /^#inc$/, insert: 'lude <vector>' },
    ],
  };

  const patterns = patternsByLang[language] || patternsByLang.javascript;
  for (const p of patterns) {
    if (p.match.test(trimmed)) {
      return p.insert;
    }
  }

  return '';
}

function extractCodeBlock(text) {
  const match = text.match(/```(?:\w+)?\n([\s\S]*?)```/);
  return match ? match[1].trim() : null;
}

function generateLiteAgentReply(language, code, prompt) {
  const lower = prompt.toLowerCase();

  if (lower.includes('explain')) {
    const lineCount = code.split('\n').length;
    return {
      reply: `This ${language} snippet has ${lineCount} line(s). Use the Run Code button in the toolbar to execute it and see the output in the console. For deeper LLM explanations, start Ollama and pull a small local model like \`qwen2.5-coder:1.5b\`.`,
      suggestedCode: null,
      engine: 'built-in-lite',
    };
  }

  if (lower.includes('fibonacci')) {
    const templates = {
      javascript: `function fibonacci(n) {\n  const seq = [0, 1];\n  for (let i = 2; i < n; i++) {\n    seq.push(seq[i - 1] + seq[i - 2]);\n  }\n  return seq.slice(0, n);\n}\n\nconsole.log(fibonacci(10));`,
      python: `def fibonacci(n):\n    seq = [0, 1]\n    for _ in range(2, n):\n        seq.append(seq[-1] + seq[-2])\n    return seq[:n]\n\nprint(fibonacci(10))`,
    };
    const generated = templates[language] || templates.javascript;
    return {
      reply: `Here is a clean ${language} Fibonacci generator:`,
      suggestedCode: generated,
      engine: 'built-in-lite',
    };
  }

  if (lower.includes('sort') || lower.includes('binary search')) {
    const templates = {
      javascript: `function binarySearch(arr, target) {\n  let left = 0, right = arr.length - 1;\n  while (left <= right) {\n    const mid = Math.floor((left + right) / 2);\n    if (arr[mid] === target) return mid;\n    if (arr[mid] < target) left = mid + 1;\n    else right = mid - 1;\n  }\n  return -1;\n}\n\nconsole.log(binarySearch([1, 3, 5, 7, 9], 7));`,
      python: `def binary_search(arr, target):\n    left, right = 0, len(arr) - 1\n    while left <= right:\n        mid = (left + right) // 2\n        if arr[mid] == target:\n            return mid\n        if arr[mid] < target:\n            left = mid + 1\n        else:\n            right = mid - 1\n    return -1\n\nprint(binary_search([1, 3, 5, 7, 9], 7))`,
    };
    const generated = templates[language] || templates.javascript;
    return {
      reply: `Here is a ${language} binary search implementation:`,
      suggestedCode: generated,
      engine: 'built-in-lite',
    };
  }

  if (lower.includes('try') || lower.includes('error') || lower.includes('fix')) {
    const wrapped =
      language === 'python'
        ? `try:\n${code
            .split('\n')
            .map((l) => `    ${l}`)
            .join('\n')}\nexcept Exception as err:\n    print("Error:", err)`
        : `try {\n${code
            .split('\n')
            .map((l) => `  ${l}`)
            .join('\n')}\n} catch (err) {\n  console.error("Error:", err);\n}`;
    return {
      reply: `I wrapped your ${language} code in a try/catch error handler:`,
      suggestedCode: wrapped,
      engine: 'built-in-lite',
    };
  }

  const starter =
    language === 'python'
      ? `# Task: ${prompt}\ndef main():\n    print("Ready to implement: ${prompt.replace(/"/g, "'")}")\n\nif __name__ == "__main__":\n    main()`
      : `// Task: ${prompt}\nfunction main() {\n  console.log("Ready to implement: ${prompt.replace(/"/g, "'")}");\n}\n\nmain();`;

  return {
    reply: `Built-in Lite generated a ${language} starter for "${prompt}". For full AI generation, run Ollama locally with \`qwen2.5-coder:1.5b\`.`,
    suggestedCode: starter,
    engine: 'built-in-lite',
  };
}

export async function generateInlineCompletion({ model, language, prefix, suffix }) {
  if (!model || model === 'built-in-lite') {
    return {
      completion: generateLiteCompletion(language, prefix),
      engine: 'built-in-lite',
    };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);

    const prompt = `Complete the following ${language} code. Return ONLY the missing code continuation (no markdown, no explanation).\n\n${prefix.slice(-1200)}`;
    const res = await fetch(`${OLLAMA_URL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        prompt,
        suffix: (suffix || '').slice(0, 400),
        stream: false,
        options: {
          num_predict: 48,
          temperature: 0.2,
          stop: ['\n\n', '```'],
        },
      }),
    });
    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`Ollama returned ${res.status}`);
    }

    const data = await res.json();
    const text = (data.response || '').replace(/^```[\w]*\n?|```$/g, '');
    return {
      completion: text,
      engine: model,
    };
  } catch {
    return {
      completion: generateLiteCompletion(language, prefix),
      engine: 'built-in-lite (fallback)',
    };
  }
}

export async function runAiAgent({ model, language, code, prompt }) {
  if (!model || model === 'built-in-lite') {
    return generateLiteAgentReply(language, code, prompt);
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);

    const res = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        stream: false,
        messages: [
          {
            role: 'system',
            content: `You are a concise coding assistant inside a collaborative ${language} editor. When writing or modifying code, put the full runnable ${language} code inside a single \`\`\`${language} code block.`,
          },
          {
            role: 'user',
            content: `Current editor code (${language}):\n\`\`\`${language}\n${code}\n\`\`\`\n\nRequest: ${prompt}`,
          },
        ],
      }),
    });
    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`Ollama returned ${res.status}`);
    }

    const data = await res.json();
    const reply = data?.message?.content || 'No response from model.';
    return {
      reply,
      suggestedCode: extractCodeBlock(reply),
      engine: model,
    };
  } catch {
    const fallback = generateLiteAgentReply(language, code, prompt);
    return {
      ...fallback,
      reply: `Could not reach local Ollama model "${model}" (make sure Ollama is running and you ran \`ollama pull ${model}\`).\n\n${fallback.reply}`,
    };
  }
}

export async function runCodeReview({ model, language, code }) {
  const findings = [];
  const lines = code.split('\n');

  lines.forEach((line, i) => {
    const lineNum = i + 1;
    if (/\beval\s*\(/.test(line) || /\bexec\s*\(/.test(line)) {
      findings.push({
        severity: 'high',
        line: lineNum,
        message: 'Avoid eval()/exec() as it can execute untrusted code.',
      });
    }
    if (/(api_key|secret|password|token)\s*=\s*['"][^'"]{4,}['"]/i.test(line)) {
      findings.push({
        severity: 'high',
        line: lineNum,
        message: 'Potential hardcoded credential/secret detected.',
      });
    }
    if (language === 'javascript' && /\bvar\s+/.test(line)) {
      findings.push({
        severity: 'low',
        line: lineNum,
        message: 'Prefer `const` or `let` instead of `var`.',
      });
    }
    if (language === 'javascript' && /[^=!]==[^=]/.test(line)) {
      findings.push({
        severity: 'medium',
        line: lineNum,
        message: 'Use strict equality (`===`) instead of loose equality (`==`).',
      });
    }
    if (/TODO|FIXME/i.test(line)) {
      findings.push({
        severity: 'info',
        line: lineNum,
        message: 'Unresolved TODO/FIXME comment.',
      });
    }
  });

  if (lines.length > 5 && !/try\s*[:{]/.test(code)) {
    findings.push({
      severity: 'info',
      line: 1,
      message: 'Consider adding try/catch error handling for runtime safety.',
    });
  }

  let aiSummary = null;
  if (model && model !== 'built-in-lite') {
    const aiRes = await runAiAgent({
      model,
      language,
      code,
      prompt: 'Perform a brief, bulleted code review highlighting bugs, edge cases, and improvements.',
    });
    if (aiRes.engine !== 'built-in-lite') {
      aiSummary = aiRes.reply;
    }
  }

  return {
    findings,
    aiSummary,
    checkedLines: lines.length,
  };
}
