function generate_hdl(output_dir)
% Optional command for an OWNER'S licensed MATLAB + HDL Coder installation.
% Not run here; does not download tools, acquire a license, or program hardware.
% This is MATLAB-to-HDL generation, NOT a synthesized/placed/routed ASIC.
assert(nargin == 1 && ischar(output_dir) && ~isempty(output_dir));
assert(exist('coder.config', 'file') ~= 0, 'HDL Coder installation required.');
assert(license('test', 'HDL_Coder'), 'A valid local HDL Coder license is required.');
if ~exist(output_dir, 'dir')
    mkdir(output_dir);
end
[ok, output_attributes] = fileattrib(output_dir);
assert(ok && output_attributes.directory, 'Output must be a writable directory.');
output_dir = output_attributes.Name; % Absolute before changing the source cwd.
old_dir = pwd;
cleanup = onCleanup(@() cd(old_dir)); %#ok<NASGU>
cd(fileparts(mfilename('fullpath')));
cfg = coder.config('hdl');
cfg.TargetLanguage = 'VHDL';
cfg.TestBenchName = 'tb_alvc244';
cfg.GenerateHDLTestBench = true;
cfg.SynthesizeGeneratedCode = false;
cfg.AdaptivePipelining = false;
% No persistent state or authored pipeline; inspect generated latency in report.
codegen('-config', cfg, 'alvc244_ref', ...
    '-args', {false(1, 8), false, false}, '-d', output_dir);
end
