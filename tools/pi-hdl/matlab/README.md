# MATLAB reference / optional HDL Coder handoff

The supplied `.m` files are original source, not a Simulink `.slx` model or an
executed MATLAB/HDL Coder result. Neither MATLAB nor Octave is installed here;
no MATLAB connector is offered in this session.

On an authorized local MATLAB workstation (or Octave for the reference test only),
from the repository root:

```matlab
addpath('tools/pi-hdl/matlab');
addpath('tools/pi-hdl/generated');
tb_alvc244;
```

The reference test checks1,024 binary primitive truth-table vectors and18 board
walking-one vectors. Each MATLAB row vector's **first element is RTL bit0**.
Input types/shapes are fixed logical1×8/1×18 and logical scalar OE controls.
Disabled output state is represented by `y_drive=false`; MATLAB `NaN`, floating
voltages and strings are not silently used as high impedance.

Optional generation, only with a legitimate installed HDL Coder license:

```matlab
generate_hdl(fullfile(tempdir, 'blueberry_hdl_coder'));
```

The function uses `coder.config('hdl')`, a VHDL target, disabled adaptive pipelining,
a testbench and an output directory resolved before changing working directory.
No authored state or pipeline is added; generated latency still requires inspection.
It does not request synthesis, a
device, remote service or programming. Unsupported versions should fail visibly;
inspect the actual HDL Coder report and then re-run the generated HDL's tests.
No evidence from the authored RTL is repurposed as a pass for HDL Coder output.
The wrapper/test sources have not been run in MATLAB or certified by MathWorks.

The MATLAB CLI workflow was checked against
[the MathWorks HDL Coder command-line guide](https://www.mathworks.com/help/hdlcoder/gs/generate-hdl-code-from-matlab-code-using-the-command-line-interface.html).
Only its returned selected chunks support this recipe; it is not an installed
version or license receipt. NI import needs its own target-specific verification.
