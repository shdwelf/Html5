import Babel from '@babel/standalone';
import * as html from 'parse5';
import postcss from 'postcss';
import valueParser from 'postcss-value-parser';
import { createQuineCore } from './quine-core.mjs';

const core = createQuineCore({ Babel, html, postcss, valueParser });
self.onmessage = async ({ data }) => {
  const options = { ...data?.options, deadline: performance.now() + core.limits.jobMs };
  try {
    let result;
    if (data?.kind === 'load') {
      if (!Array.isArray(data.files) || !data.files.length || data.files.length > core.limits.inputs || data.files.reduce((n, f) => n + f.size, 0) > core.limits.inputBytes) throw Error('Choose up to 256 files, 16 MiB combined input');
      const inputs = [];
      for (const file of data.files) {
        if (!(file instanceof File) || file.size > core.limits.inputBytes) throw Error('Invalid local file input');
        inputs.push({ name: file.webkitRelativePath || file.name, bytes: new Uint8Array(await file.arrayBuffer()) });
      }
      const projects = await core.loadInputs(inputs, options);
      result = { projects, infos: projects.map(core.analyzeProject) };
    } else if (data?.kind === 'audit') {
      core.validateProject(data.project);
      result = data.project.files.filter(f => /\.html?$/iu.test(f.name)).map(f => ({ name: f.name, ...core.auditHtml(core.boundedText(f.bytes, f.name), options) }));
    } else if (data?.kind === 'compile' || data?.kind === 'repair') {
      if (options.compileConsent !== true) throw Error('Explicit local compile/inlining consent is required');
      result = data.kind === 'compile' ? core.compileProject(data.project, options) : core.repairHtml(data.project, options);
    } else throw Error('Unknown local project operation');
    self.postMessage({ ok: true, result });
  } catch (error) { self.postMessage({ ok: false, error: String(error.message || error).slice(0, 1200) }); }
};
